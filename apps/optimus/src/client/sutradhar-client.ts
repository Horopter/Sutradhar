/**
 * Sutradhar Client - For Optimus to communicate with Sutradhar Orchestrator
 * Enhanced with retry logic and circuit breakers
 */

import fetch from 'node-fetch';
import { AgentDefinition, AgentTask, AgentResult } from '../sutradhar-client/types';
import { retryWithBackoff } from '../utils/retry';
import { withCircuitBreaker } from '../utils/circuit-breaker';
import { withTimeout, TIMEOUT_CONFIG } from '../utils/timeout-config';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export class SutradharClient {
  private baseUrl: string;
  private executeTaskWithResilience: (agentId: string, task: AgentTask) => Promise<AgentResult>;

  constructor(baseUrl: string = process.env.SUTRADHAR_URL || 'http://localhost:3999') {
    this.baseUrl = baseUrl;
    
    // Wrap executeTask with circuit breaker and retry
    this.executeTaskWithResilience = withCircuitBreaker(
      'sutradhar-execute-task',
      async (agentId: string, task: AgentTask): Promise<AgentResult> => {
        return retryWithBackoff(
          async () => this.executeTaskInternal(agentId, task),
          {
            maxAttempts: 3,
            baseDelay: 1000,
            maxDelay: 10000,
            jitter: true,
            onRetry: (attempt, error, delay) => {
              log.warn('Retrying Sutradhar task execution', {
                attempt,
                agentId,
                taskId: task.id,
                delay,
                error: getErrorMessage(error),
              });
            },
          }
        ).then(result => {
          if (!result.success) {
            return {
              success: false,
              error: result.error || 'Failed to execute task',
            };
          }
          return result.data as AgentResult;
        });
      },
      {
        failureThreshold: 5,
        successThreshold: 2,
        timeout: 60000, // 1 minute
        resetTimeout: 30000, // 30 seconds
      }
    );
  }

  /**
   * Register an agent with Sutradhar
   */
  async registerAgent(definition: AgentDefinition): Promise<{ ok: boolean; agent?: unknown; error?: string }> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/orchestrator/agents/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(definition),
      });

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.SUTRADHAR_REGISTER,
        `Register agent: ${definition.id}`
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json() as { ok: boolean; agents?: unknown[]; error?: string };
      return result;
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to register agent');
      if (errorMessage.includes('timed out')) {
        log.error('Agent registration timeout', { agentId: definition.id, timeout: TIMEOUT_CONFIG.SUTRADHAR_REGISTER });
      } else {
        log.error('Failed to register agent', { error: errorMessage, agentId: definition.id });
      }
      return {
        ok: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Execute a task via Sutradhar orchestrator (with resilience)
   */
  async executeTask(agentId: string, task: AgentTask): Promise<AgentResult> {
    return this.executeTaskWithResilience(agentId, task);
  }

  /**
   * Internal method for executing task (without resilience wrapper)
   */
  private async executeTaskInternal(agentId: string, task: AgentTask): Promise<AgentResult> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/orchestrator/tasks/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, task }),
      });

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.SUTRADHAR_EXECUTE,
        `Execute task: ${task.id} via ${agentId}`
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json() as AgentResult;
      return result;
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to execute task');
      if (errorMessage.includes('timed out')) {
        log.error('Sutradhar task execution timeout', {
          agentId,
          taskId: task.id,
          timeout: TIMEOUT_CONFIG.SUTRADHAR_EXECUTE,
        });
      } else {
        log.error('Sutradhar task execution failed', {
          error: errorMessage,
          agentId,
          taskId: task.id,
        });
      }
      throw error;
    }
  }

  /**
   * Get agent by ID
   */
  async getAgent(agentId: string): Promise<{ ok: boolean; agent?: unknown; error?: string }> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/orchestrator/agents/${agentId}`);

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.HTTP_REQUEST,
        `Get agent: ${agentId}`
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json() as { ok: boolean; agents?: unknown[]; error?: string };
      return result;
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get agent');
      if (errorMessage.includes('timed out')) {
        log.error('Get agent timeout', { agentId, timeout: TIMEOUT_CONFIG.HTTP_REQUEST });
      } else {
        log.error('Failed to get agent', { error: errorMessage, agentId });
      }
      return {
        ok: false,
        error: errorMessage,
      };
    }
  }

  /**
   * List all agents
   */
  async listAgents(): Promise<{ ok: boolean; agents?: unknown[]; error?: string }> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/orchestrator/agents`);

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.HTTP_REQUEST,
        'List agents'
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json() as { ok: boolean; agents?: unknown[]; error?: string };
      return result;
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to list agents');
      if (errorMessage.includes('timed out')) {
        log.error('List agents timeout', { timeout: TIMEOUT_CONFIG.HTTP_REQUEST });
      } else {
        log.error('Failed to list agents', { error: errorMessage });
      }
      return {
        ok: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Check agent health
   */
  async checkHealth(agentId: string): Promise<{ ok: boolean; health?: unknown; error?: string }> {
    try {
      const fetchPromise = fetch(`${this.baseUrl}/orchestrator/agents/${agentId}/health`);

      const response = await withTimeout(
        fetchPromise,
        TIMEOUT_CONFIG.SUTRADHAR_HEALTH,
        `Health check: ${agentId}`
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json() as { ok: boolean; health?: unknown; error?: string };
      return result;
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to check health');
      if (errorMessage.includes('timed out')) {
        log.error('Health check timeout', { agentId, timeout: TIMEOUT_CONFIG.SUTRADHAR_HEALTH });
      } else {
        log.error('Failed to check health', { error: errorMessage, agentId });
      }
      return {
        ok: false,
        error: errorMessage,
      };
    }
  }
}

