/**
 * Sentinel Middleware - Route-level protection
 * 
 * Applies sentinel checks to all incoming requests before they reach agents
 * Provides additional layer of protection at the API boundary
 */

import { Request, Response, NextFunction } from 'express';
import { SentinelService, SentinelContext } from '../services/sentinel-service';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { SutradharClient } from '../client/sutradhar-client';

export function createSentinelMiddleware(sentinel: SentinelService, sutradharClient?: SutradharClient) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Skip sentinel for health checks and non-user-input routes
      if (req.path === '/health' || req.method === 'GET' && !req.query.query) {
        return next();
      }

      // Extract user input from request body
      const userInput = extractUserInput(req);
      
      if (!userInput) {
        // No user input to check, proceed
        return next();
      }

      // Extract context from request
      const gradeValue = req.body.grade || req.body.studentGrade || (typeof req.query.grade === 'string' ? parseInt(req.query.grade, 10) : req.query.grade) || undefined;
      const ageValue = req.body.age || (typeof req.query.age === 'string' ? parseInt(req.query.age, 10) : req.query.age) || undefined;
      
      const context: SentinelContext = {
        userId: req.body.userId || (typeof req.query.userId === 'string' ? req.query.userId : undefined),
        sessionId: req.body.sessionId || (typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined) || req.headers['x-session-id'] as string,
        requestId: req.headers['x-request-id'] as string,
        grade: typeof gradeValue === 'number' ? gradeValue : undefined,
        studentGrade: typeof gradeValue === 'number' ? gradeValue : undefined,
        age: typeof ageValue === 'number' ? ageValue : undefined,
        courseSlug: req.body.courseSlug || req.params.courseSlug || (typeof req.query.courseSlug === 'string' ? req.query.courseSlug : undefined),
        subject: req.body.subject || (typeof req.query.subject === 'string' ? req.query.subject : undefined),
        agentName: extractAgentName(req.path),
        action: req.method,
      };

      // Check with Sentinel Agent (via Sutradhar) if available, otherwise use service
      let sentinelCheck;
      
      if (sutradharClient) {
        try {
          const agentResult = await sutradharClient.executeTask('sentinel-agent', {
            id: `sentinel-middleware-${Date.now()}`,
            type: 'check',
            payload: {
              input: userInput,
              context,
            },
            context: {
              requestId: context.requestId,
              userId: context.userId,
              sessionId: context.sessionId,
            },
          });

          if (agentResult.success && agentResult.data) {
            sentinelCheck = agentResult.data as any;
          }
        } catch (error) {
          // Fall through to service
        }
      }

      // Fallback to service if agent unavailable
      if (!sentinelCheck) {
        sentinelCheck = await sentinel.checkRequest(userInput, context);
      }

      if (!sentinelCheck.allowed) {
        return res.status(403).json({
          ok: false,
          error: sentinelCheck.reason || 'Request blocked by safety system',
          sentinel: true,
          severity: sentinelCheck.severity,
          metadata: sentinelCheck.metadata,
        });
      }

      // Request allowed, proceed
      next();
    } catch (error: any) {
      // On error, log but allow (graceful degradation)
      log.error('Sentinel middleware error', { error: getErrorMessage(error) });
      next();
    }
  };
}

/**
 * Extract user input from request
 */
function extractUserInput(req: Request): string | null {
  // Check common fields
  const inputFields = ['query', 'question', 'text', 'input', 'prompt', 'user', 'message', 'code', 'answer'];
  
  for (const field of inputFields) {
    if (req.body[field] && typeof req.body[field] === 'string') {
      return req.body[field];
    }
  }

  // Check query parameters
  if (req.query.query && typeof req.query.query === 'string') {
    return req.query.query;
  }

  return null;
}

/**
 * Extract agent name from route path
 */
function extractAgentName(path: string): string {
  // Map routes to agent names
  if (path.includes('/lesson/') && path.includes('/query')) return 'tutoring';
  if (path.includes('/quiz/')) return 'quiz';
  if (path.includes('/assessment/')) return 'assessment';
  if (path.includes('/code/')) return 'code';
  if (path.includes('/content/')) return 'content-generation';
  if (path.includes('/learning/')) return 'adaptive-learning';
  if (path.includes('/social/')) return 'social';
  if (path.includes('/analytics/')) return 'analytics';
  
  return 'unknown';
}

