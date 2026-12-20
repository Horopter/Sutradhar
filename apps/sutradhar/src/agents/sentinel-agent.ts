/**
 * Sentinel Agent - Sutradhar Layer
 * 
 * Centralized guardrail and protection system
 * Monitors ALL requests to protect users and system
 * 
 * Why it's an agent:
 * - Consistent with system architecture (all functionality is agent-based)
 * - Orchestrated by Sutradhar (load balancing, health checks, metrics)
 * - Can be distributed and scaled independently
 * - Follows the three-layer architecture (Sutradhar = orchestrator)
 */

import { IAgent, AgentTask, AgentResult, HealthStatus } from '../orchestrator/types';
import { SentinelService } from '../services/sentinel-service';

class SentinelAgent implements IAgent {
  id = 'sentinel-agent';
  type = 'sentinel';
  version = '1.0.0';
  private sentinelService: SentinelService;

  constructor() {
    // Sentinel agent creates its own service instance
    // The service contains the core protection logic
    this.sentinelService = new SentinelService();
  }

  capabilities(): string[] {
    return ['check', 'getMetrics', 'clearMetrics'];
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    const startTime = Date.now();

    try {
      switch (task.type) {
        case 'check':
          const { input, context } = task.payload;
          const result = await this.sentinelService.checkRequest(input, context);
          
          return {
            success: result.allowed,
            data: result,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'getMetrics':
          const { userId, sessionId } = task.payload;
          const metrics = this.sentinelService.getAbuseMetrics(userId, sessionId);
          
          return {
            success: true,
            data: metrics,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'clearMetrics':
          const { userId: clearUserId, sessionId: clearSessionId } = task.payload;
          this.sentinelService.clearMetrics(clearUserId, clearSessionId);
          
          return {
            success: true,
            data: { cleared: true },
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        default:
          return {
            success: false,
            error: `Unknown task type: ${task.type}`,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
            },
          };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Sentinel agent execution failed',
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  async health(): Promise<HealthStatus> {
    try {
      // Sentinel is always healthy (it's a stateless checker)
      return {
        status: 'healthy',
        lastCheck: Date.now(),
      };
    } catch (error: any) {
      return {
        status: 'unhealthy',
        lastCheck: Date.now(),
        error: error.message,
      };
    }
  }
}

export { SentinelAgent };

