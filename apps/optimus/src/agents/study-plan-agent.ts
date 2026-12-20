/**
 * Study Plan Agent - Optimus Layer
 * Uses Sutradhar orchestrator for calendar and scheduling
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export interface Schedule {
  userId: string;
  planId: string;
  courseSlug?: string | null;
  createdAt: number;
}

export class StudyPlanAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('StudyPlanAgent', 'Creates spaced repetition study plans', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  async createPlan(userId: string, courseSlug?: string, context?: AgentContext): Promise<AgentResult<{ planId: string }>> {
    try {
      const planId = `plan_${userId}_${Date.now()}`;
      
      // Use Sutradhar action agent to create calendar events via Composio
      const result = await this.executeViaSutradhar(
        'action-agent',
        'execute',
        {
          actionType: 'calendar',
          payload: {
            title: `Study Plan: ${courseSlug || 'General'}`,
            description: 'Scheduled study session',
            startISO: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
            endISO: new Date(Date.now() + 86400000 + 3600000).toISOString(),
            sessionId: context?.sessionId
          }
        },
        context
      );
      
      // Save plan to database even if calendar creation fails (graceful degradation)
      // Try Convex first, fallback to MongoDB
      try {
        await this.convexMutation('schedules:create', {
          userId,
          planId,
          courseSlug: courseSlug || null,
          createdAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.schedules) {
          try {
            await this.repositories.schedules.createSchedule({
              userId,
              planId,
              courseSlug: courseSlug || undefined,
              createdAt: Date.now(),
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for study plan', { error: getErrorMessage(mongoError), userId, planId, courseSlug });
          }
        }
      } catch (dbError: unknown) {
        log.warn('Failed to save study plan to database', { error: getErrorMessage(dbError), userId, planId, courseSlug, ...this.getLogContext(context) });
        
        // Try MongoDB as backup if Convex failed
        if (this.repositories?.schedules) {
          try {
            await this.repositories.schedules.createSchedule({
              userId,
              planId,
              courseSlug: courseSlug || undefined,
              createdAt: Date.now(),
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed for study plan', { error: getErrorMessage(mongoError), userId, planId, courseSlug });
          }
        }
      }
      
      if (!result.success) {
        // Return plan ID even if calendar creation failed (non-critical)
        return this.success({ planId });
      }
      
      return this.success({ planId });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create study plan');
      log.error('Failed to create study plan', { error: errorMessage, userId, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  async getUserSchedules(userId: string, context?: AgentContext): Promise<AgentResult<Schedule[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let schedules: Schedule[] = [];
      
      const convexSchedules = await this.convexQuery('schedules:getByUser', { userId: userId }, context) as Schedule[] | null;
      if (convexSchedules) {
        schedules = convexSchedules;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.schedules && schedules.length > 0) {
          try {
            // Verify schedules exist in MongoDB
            for (const schedule of schedules) {
              const existing = await this.repositories.schedules.findByUser(userId);
              if (!existing || !existing.find(s => s.planId === schedule.planId)) {
                // Schedule missing in MongoDB, create backup
                await this.repositories.schedules.createSchedule({
                  userId,
                  planId: schedule.planId,
                  courseSlug: schedule.courseSlug || undefined,
                  createdAt: schedule.createdAt || Date.now(),
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.schedules) {
          try {
            const mongoSchedules = await this.repositories.schedules.findByUser(userId);
            schedules = mongoSchedules.map(s => ({
              userId: s.userId,
              planId: s.planId,
              courseSlug: s.courseSlug || undefined,
              createdAt: s.createdAt,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      return this.success(schedules);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get user schedules');
      log.error('Failed to get user schedules', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
