/**
 * Base Agent Interface for Optimus
 * Agents use SutradharClient to execute tasks via orchestrator
 * All requests are monitored by Sentinel Service for protection
 */

import { SutradharClient } from '../client/sutradhar-client';
import { AgentTask, AgentResult } from '../sutradhar-client/types';
import { SentinelService, SentinelContext, SentinelResult } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { getRepositories as getRepositoriesFromServer } from '../server';
import { log, LogContext } from '../log';
import { ErrorCode, createErrorResponse, getUserFriendlyMessage, type ErrorContext } from '../utils/error-codes';

export { AgentResult } from '../sutradhar-client/types';

export interface AgentContext {
  userId?: string;
  sessionId?: string;
  requestId?: string;
  grade?: number;
  studentGrade?: number;
  age?: number;
  courseSlug?: string;
  lessonId?: string;
  subject?: string;
  language?: string;
  [key: string]: unknown;
}

export abstract class BaseAgent {
  protected name: string;
  protected description: string;
  protected sutradharClient: SutradharClient;
  protected sentinel: SentinelService;
  protected accessibilityAgent?: AccessibilityAgent;
  private _repositories?: Repositories | null;

  constructor(
    name: string, 
    description: string, 
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    this.name = name;
    this.description = description;
    this.sutradharClient = sutradharClient;
    // Create sentinel if not provided (for backward compatibility)
    this.sentinel = sentinel || new SentinelService(sutradharClient);
    this.accessibilityAgent = accessibilityAgent || undefined;
    this._repositories = repositories;
  }

  /**
   * Get repositories dynamically (handles late MongoDB initialization)
   * This ensures agents always get the latest repositories, even if MongoDB
   * initializes after agent creation. Agents can use this.repositories as normal.
   */
  protected get repositories(): Repositories | null {
    // If repositories are already cached and available, use them
    if (this._repositories) {
      return this._repositories;
    }
    
    // Otherwise, try to get them from the server (MongoDB may have initialized)
    const repos = getRepositoriesFromServer();
    if (repos) {
      // Cache for future use
      this._repositories = repos;
    }
    
    return repos;
  }

  /**
   * Get agent metadata
   */
  getInfo() {
    return {
      name: this.name,
      description: this.description,
      type: this.constructor.name,
    };
  }

  /**
   * Validate context
   */
  protected validateContext(context?: AgentContext): AgentContext {
    return context || {};
  }

  /**
   * Create success result
   */
  protected success<T>(data: T, metadata?: Record<string, unknown>): AgentResult<T> {
    return {
      success: true,
      data,
      metadata,
    };
  }

  /**
   * Create error result
   */
  protected error(
    error: string, 
    code: ErrorCode = ErrorCode.INTERNAL_ERROR,
    context?: AgentContext,
    metadata?: Record<string, unknown>
  ): AgentResult {
    const errorContext: ErrorContext = {
      requestId: context?.requestId,
      userId: context?.userId,
      agentId: this.name,
      ...(context || {}),
    };
    
    const errorResponse = createErrorResponse(code, error, errorContext);
    const userMessage = getUserFriendlyMessage(code, error);
    
    return {
      success: false,
      error: userMessage,
      metadata: {
        ...metadata,
        errorCode: errorResponse.code,
        errorContext: errorResponse.context,
        timestamp: errorResponse.timestamp,
        originalMessage: error,
      },
    };
  }

  /**
   * Execute a task via Sutradhar orchestrator
   * All requests are monitored by Sentinel Agent for protection
   */
  protected async executeViaSutradhar(
    agentId: string,
    taskType: string,
    payload: Record<string, unknown>,
    context?: AgentContext
  ): Promise<AgentResult> {
    // Extract user input from payload for sentinel check
    const userInput = this.extractUserInput(payload);
    
    // Check with Sentinel Agent (via Sutradhar) before processing
    if (userInput) {
      const sentinelContext: SentinelContext = {
        ...context,
        agentName: this.name,
        action: taskType,
      };
      
      // Use Sentinel Agent via Sutradhar (proper orchestration)
      const sentinelCheckResult = await this.sutradharClient.executeTask('sentinel-agent', {
        id: `sentinel-${Date.now()}`,
        type: 'check',
        payload: {
          input: userInput,
          context: sentinelContext,
        },
        context: {
          requestId: context?.requestId,
          userId: context?.userId,
          sessionId: context?.sessionId,
        },
      });

      if (sentinelCheckResult.success && sentinelCheckResult.data) {
        const sentinelCheck = sentinelCheckResult.data as SentinelResult;
        
        if (!sentinelCheck.allowed) {
          return {
            success: false,
            error: sentinelCheck.reason || 'Request blocked by safety system',
            metadata: {
              sentinel: true,
              severity: sentinelCheck.severity,
              ...sentinelCheck.metadata,
            },
          };
        }
      } else {
        // Fallback: use local sentinel service if agent unavailable
        const sentinelCheck = await this.sentinel.checkRequest(userInput, sentinelContext);
        
        if (!sentinelCheck.allowed) {
          return {
            success: false,
            error: sentinelCheck.reason || 'Request blocked by safety system',
            metadata: {
              sentinel: true,
              severity: sentinelCheck.severity,
              ...sentinelCheck.metadata,
            },
          };
        }
      }
    }

    const task: AgentTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: taskType,
      payload,
      context: {
        sessionId: context?.sessionId,
        userId: context?.userId,
        requestId: context?.requestId,
      },
    };

    const result = await this.sutradharClient.executeTask(agentId, task);
    
    // Apply accessibility adaptations if available and user ID provided
    if (this.accessibilityAgent && context?.userId && result.success && result.data) {
      const responseText = this.extractResponseText(result.data);
      if (responseText) {
        const adaptResult = await this.accessibilityAgent.adaptAgentResponse(
          responseText,
          context.userId,
          this.name,
          context
        );
        
        if (adaptResult.success && adaptResult.data) {
          // Merge adapted response back into result
          return {
            ...result,
            data: {
              ...result.data,
              text: adaptResult.data.adaptedResponse,
              originalText: responseText,
              audioUrl: adaptResult.data.audioUrl,
              adaptations: adaptResult.data.adaptations,
            },
          };
        }
      }
    }
    
    return result;
  }

  /**
   * Extract response text from agent result for accessibility adaptation
   */
  protected extractResponseText(data: unknown): string | null {
    if (typeof data === 'string') {
      return data;
    }
    if (data && typeof data === 'object' && data !== null) {
      const obj = data as Record<string, unknown>;
      if ('text' in obj && typeof obj.text === 'string') {
        return obj.text;
      }
      if ('answer' in obj && typeof obj.answer === 'string') {
        return obj.answer;
      }
      if ('response' in obj && typeof obj.response === 'string') {
        return obj.response;
      }
      if ('message' in obj && typeof obj.message === 'string') {
        return obj.message;
      }
      if ('feedback' in obj && typeof obj.feedback === 'string') {
        return obj.feedback;
      }
    }
    return null;
  }

  /**
   * Extract user input from payload for sentinel checking
   */
  private extractUserInput(payload: unknown): string | null {
    if (typeof payload === 'string') {
      return payload;
    }
    
    if (typeof payload === 'object' && payload !== null) {
      const obj = payload as Record<string, unknown>;
      // Common fields that contain user input
      const inputFields = ['query', 'question', 'text', 'input', 'prompt', 'user', 'message', 'code'];
      
      for (const field of inputFields) {
        if (field in obj && typeof obj[field] === 'string') {
          return obj[field] as string;
        }
      }
      
      // Check nested objects
      if ('payload' in obj && obj.payload) {
        return this.extractUserInput(obj.payload);
      }
    }
    
    return null;
  }

  /**
   * Execute a Convex query via Sutradhar data-agent
   */
  protected async convexQuery<T = unknown>(
    path: string, 
    args: Record<string, unknown> = {}, 
    context?: AgentContext
  ): Promise<T | null> {
    try {
      const result = await this.executeViaSutradhar(
        'data-agent',
        'query',
        { path, args },
        context
      );

      if (!result.success) {
        log.warn('Convex query failed', { 
          path, 
          error: result.error,
          agentId: this.name,
          ...this.getLogContext(context)
        });
        return null;
      }

      return result.data as T;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('Convex query exception', { 
        path, 
        error: errorMessage,
        agentId: this.name,
        ...this.getLogContext(context)
      });
      return null;
    }
  }

  /**
   * Execute a Convex mutation via Sutradhar data-agent
   */
  protected async convexMutation<T = unknown>(
    path: string, 
    args: Record<string, unknown> = {}, 
    context?: AgentContext
  ): Promise<T | null> {
    try {
      const result = await this.executeViaSutradhar(
        'data-agent',
        'mutation',
        { path, args },
        context
      );

      if (!result.success) {
        log.warn('Convex mutation failed', { 
          path, 
          error: result.error,
          agentId: this.name,
          ...this.getLogContext(context)
        });
        return null;
      }

      return result.data as T;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('Convex mutation exception', { 
        path, 
        error: errorMessage,
        agentId: this.name,
        ...this.getLogContext(context)
      });
      return null;
    }
  }

  /**
   * Get log context from agent context
   */
  protected getLogContext(context?: AgentContext): LogContext {
    return {
      userId: context?.userId,
      requestId: context?.requestId,
      sessionId: context?.sessionId,
      courseSlug: context?.courseSlug,
      lessonId: context?.lessonId,
    };
  }
}
