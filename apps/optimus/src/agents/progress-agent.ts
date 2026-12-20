/**
 * Progress Agent - Optimus Layer
 * Uses Sutradhar orchestrator for data operations
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface ProgressData {
  streak: number;
  badges: string[];
  recentEvents: Array<{ type: string; timestamp: number }>;
}

export class ProgressAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('ProgressAgent', 'Tracks and reports user progress', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  async getProgress(userId: string, context?: AgentContext): Promise<AgentResult<ProgressData>> {
    try {
      // Check if this is a guest user
      const isGuest = userId.startsWith('GUEST_');
      
      // Try Convex first, fallback to MongoDB
      let user: { streak?: number; badges?: string[] } | null = null;
      
      const convexUser = await this.convexQuery('users:get', { userId: userId }, context) as { streak?: number; badges?: string[] } | null;
      if (convexUser) {
        user = convexUser;
        
        // Backup to MongoDB if available
        if (this.repositories?.users) {
          try {
            const mongoUser = await this.repositories.users.getById(userId);
            if (!mongoUser) {
              // User doesn't exist in MongoDB, create backup (but skip for guests to avoid unnecessary DB writes)
              if (!isGuest) {
                await this.repositories.users.createOrGet(userId, `User ${userId}`);
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for user query', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.users) {
          try {
            const mongoUser = await this.repositories.users.getById(userId);
            if (mongoUser) {
              user = {
                streak: mongoUser.streak,
                badges: mongoUser.badges,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      // For guest users, return default progress instead of error (god mode)
      if (!user && isGuest) {
        return this.success({
          streak: 0,
          badges: [],
          recentEvents: []
        });
      }
      
      // For non-guest users, return error if not found
      if (!user) {
        return this.error('User not found', ErrorCode.USER_NOT_FOUND, context);
      }
      
      // Get recent events (from MongoDB if available)
      let recentEvents: Array<{ type: string; timestamp: number }> = [];
      if (this.repositories?.events) {
        try {
          const mongoEvents = await this.repositories.events.findRecent(userId, 20);
          recentEvents = mongoEvents.map(e => ({
            type: e.type,
            timestamp: e.ts,
          }));
        } catch (mongoError: unknown) {
          log.warn('MongoDB events query failed', { error: getErrorMessage(mongoError), userId });
          // Fallback to Convex
          try {
            const convexEvents = await this.convexQuery('events:getRecent', { userId, limit: 20 }, context) as Array<{ type: string; ts: number }> | null;
            if (convexEvents) {
              recentEvents = convexEvents.map(e => ({
                type: e.type,
                timestamp: e.ts,
              }));
            }
          } catch (convexError: unknown) {
            log.warn('Convex events query also failed', { error: getErrorMessage(convexError), userId });
          }
        }
      } else {
        // No MongoDB, try Convex
        try {
          const convexEvents = await this.convexQuery('events:getRecent', { userId, limit: 20 }, context) as Array<{ type: string; ts: number }> | null;
          if (convexEvents) {
            recentEvents = convexEvents.map(e => ({
              type: e.type,
              timestamp: e.ts,
            }));
          }
        } catch (convexError: unknown) {
          log.warn('Convex events query failed', { error: getErrorMessage(convexError), userId });
        }
      }
      
      return this.success({
        streak: user.streak || 0,
        badges: user.badges || [],
        recentEvents
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get progress');
      log.error('Failed to get progress', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  async updateStreak(userId: string, increment: number, context?: AgentContext): Promise<AgentResult<{ streak: number }>> {
    try {
      // Try Convex first, fallback to MongoDB
      let streak = 0;
      
      const result = await this.convexMutation('users:updateStreak', {
        userId: userId,
        increment: increment
      }) as { streak?: number } | null;
      
      if (result) {
        streak = result.streak || 0;
        
        // Backup to MongoDB if available
        if (this.repositories?.users) {
          try {
            await this.repositories.users.updateStreak(userId, increment);
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for streak update', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.users) {
          try {
            const updated = await this.repositories.users.updateStreak(userId, increment);
            if (updated) {
              const user = await this.repositories.users.getById(userId);
              streak = user?.streak || 0;
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      return this.success({ streak });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to update streak');
      log.error('Failed to update streak', { error: errorMessage, userId, increment, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  async awardBadge(userId: string, badge: string, context?: AgentContext): Promise<AgentResult<{ awarded: boolean }>> {
    try {
      // Try Convex first, fallback to MongoDB
      let awarded = false;
      
      await this.convexMutation('users:awardBadge', {
        userId: userId,
        badge: badge
      });
      awarded = true;
      
      // Backup to MongoDB if available
      if (this.repositories?.users) {
        try {
          await this.repositories.users.addBadge(userId, badge);
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for badge award', { error: getErrorMessage(mongoError), userId, badge });
        }
      }
      
      // Also create achievement record if repositories available
      if (this.repositories?.achievements && awarded) {
        try {
          await this.repositories.achievements.createAchievement({
            userId,
            badgeId: badge,
            badgeType: 'completion',
          });
        } catch (achievementError: unknown) {
          // Non-fatal - log but continue
          log.warn('Failed to create achievement record in MongoDB', { error: getErrorMessage(achievementError), userId, badge });
        }
      }
      
      return this.success({ awarded });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to award badge');
      log.error('Failed to award badge', { error: errorMessage, userId, badge, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  async logEvent(
    userId: string, 
    type: string, 
    payload: Record<string, unknown>, 
    context?: AgentContext
  ): Promise<AgentResult<{ logged: boolean }>> {
    try {
      const timestamp = Date.now();
      
      // Try Convex first, fallback to MongoDB
      try {
        await this.convexMutation('events:create', {
          userId: userId,
          type: type,
          payload: payload,
          timestamp: timestamp
        });
        
        // Backup to MongoDB if available
        if (this.repositories?.events) {
          try {
            await this.repositories.events.createEvent(userId, type, payload, timestamp);
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for event logging', { error: getErrorMessage(mongoError), userId, type });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.events) {
          try {
            await this.repositories.events.createEvent(userId, type, payload, timestamp);
            log.info('Event logged to MongoDB backup', { userId, type });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed for event logging', { error: getErrorMessage(mongoError), userId, type });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }
      
      return this.success({ logged: true });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to log event');
      log.error('Failed to log event', { error: errorMessage, userId, type, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_WRITE_FAILED, context);
    }
  }
}
