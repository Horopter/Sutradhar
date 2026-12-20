/**
 * Gamification Agent - Optimus Layer
 * Manages badges, points, achievements, and leaderboards
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface Achievement {
  badgeId: string;
  badgeName: string;
  badgeType: 'completion' | 'mastery' | 'consistency' | 'special';
  badgeIcon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface PointsTransaction {
  userId: string;
  amount: number;
  source: string;
  description: string;
}

export interface LeaderboardEntry {
  userId: string;
  score: number;
  rank: number;
}

export class GamificationAgent extends BaseAgent {
  // Badge definitions
  private badgeDefinitions: Record<string, Achievement> = {
    // Completion badges
    'first_lesson': { badgeId: 'first_lesson', badgeName: 'First Steps', badgeType: 'completion', badgeIcon: '🎯', rarity: 'common' },
    'first_quiz': { badgeId: 'first_quiz', badgeName: 'Quiz Master', badgeType: 'completion', badgeIcon: '📝', rarity: 'common' },
    'first_code': { badgeId: 'first_code', badgeName: 'Code Warrior', badgeType: 'completion', badgeIcon: '💻', rarity: 'common' },
    'course_complete': { badgeId: 'course_complete', badgeName: 'Course Graduate', badgeType: 'completion', badgeIcon: '🎓', rarity: 'rare' },
    
    // Mastery badges
    'perfect_quiz': { badgeId: 'perfect_quiz', badgeName: 'Perfect Score', badgeType: 'mastery', badgeIcon: '⭐', rarity: 'rare' },
    'fast_learner': { badgeId: 'fast_learner', badgeName: 'Speed Demon', badgeType: 'mastery', badgeIcon: '⚡', rarity: 'rare' },
    'code_master': { badgeId: 'code_master', badgeName: 'Code Master', badgeType: 'mastery', badgeIcon: '👑', rarity: 'epic' },
    
    // Consistency badges
    'streak_7': { badgeId: 'streak_7', badgeName: 'Week Warrior', badgeType: 'consistency', badgeIcon: '🔥', rarity: 'common' },
    'streak_30': { badgeId: 'streak_30', badgeName: 'Monthly Master', badgeType: 'consistency', badgeIcon: '🔥🔥', rarity: 'rare' },
    'streak_100': { badgeId: 'streak_100', badgeName: 'Century Club', badgeType: 'consistency', badgeIcon: '🔥🔥🔥', rarity: 'epic' },
    
    // Special badges
    'early_adopter': { badgeId: 'early_adopter', badgeName: 'Early Adopter', badgeType: 'special', badgeIcon: '🌱', rarity: 'legendary' },
    'helper': { badgeId: 'helper', badgeName: 'Community Helper', badgeType: 'special', badgeIcon: '🤝', rarity: 'rare' },
    'mentor': { badgeId: 'mentor', badgeName: 'Mentor', badgeType: 'special', badgeIcon: '🎓', rarity: 'epic' }
  };

  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('GamificationAgent', 'Manages achievements, points, and leaderboards', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Award a badge to a user
   */
  async awardBadge(
    userId: string,
    badgeId: string,
    context?: AgentContext
  ): Promise<AgentResult<Achievement>> {
    try {
      const badgeDef = this.badgeDefinitions[badgeId];
      if (!badgeDef) {
        return this.error(`Badge ${badgeId} not found`);
      }

      // Check if already earned - Try Convex first, fallback to MongoDB
      let alreadyEarned = false;
      
      const existing = await this.convexQuery('achievements:getByBadge', {
        userId,
        badgeId
      }, context);
      alreadyEarned = !!existing;
      
      // Also check MongoDB as backup verification
      if (this.repositories?.achievements && !alreadyEarned) {
        try {
          alreadyEarned = await this.repositories.achievements.hasBadge(userId, badgeId);
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup check failed', { error: getErrorMessage(mongoError), userId, badgeId });
        }
      }

      if (alreadyEarned) {
        return this.success(badgeDef);
      }

      // Award badge - Try Convex first, fallback to MongoDB
      await this.convexMutation('achievements:create', {
        userId,
        ...badgeDef,
        earnedAt: Date.now()
      }, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.achievements) {
        try {
          await this.repositories.achievements.createAchievement({
            userId,
            badgeId,
            badgeType: badgeDef.badgeType,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for achievement creation', { error: getErrorMessage(mongoError), userId, badgeId });
        }
      }

      // Award points for badge
      await this.addPoints(userId, this.getBadgePoints(badgeDef.rarity), `badge_${badgeId}`, context);

      return this.success(badgeDef);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to award badge');
      log.error('Failed to award badge', { error: errorMessage, userId, badgeId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Check and award badges based on user activity
   */
  async checkAndAwardBadges(
    userId: string,
    eventType: string,
    eventData: any,
    context?: AgentContext
  ): Promise<AgentResult<Achievement[]>> {
    try {
      const awarded: Achievement[] = [];
      const user = await this.convexQuery('users:get', { userId }, context);
      const events = await this.convexQuery('events:getByUser', { userId, limit: 100 }, context);
      const quizAttempts = await this.convexQuery('quizAttempts:getByUser', { userId }, context);
      const codeSubmissions = await this.convexQuery('codeSubmissions:getByUser', { userId }, context);

      const eventsArray = Array.isArray(events) ? events : [];
      const quizAttemptsArray = Array.isArray(quizAttempts) ? quizAttempts : [];
      const codeSubmissionsArray = Array.isArray(codeSubmissions) ? codeSubmissions : [];
      const userObj = user && typeof user === 'object' && user !== null ? user as Record<string, unknown> : null;

      // Check completion badges
      if (eventType === 'lesson_complete' && eventsArray.filter((e: any) => e.type === 'lesson_complete').length === 1) {
        const result = await this.awardBadge(userId, 'first_lesson', context);
        if (result.success) awarded.push(result.data!);
      }

      if (eventType === 'quiz_attempt' && quizAttemptsArray.length === 1) {
        const result = await this.awardBadge(userId, 'first_quiz', context);
        if (result.success) awarded.push(result.data!);
      }

      if (eventType === 'code_submit' && codeSubmissionsArray.length === 1) {
        const result = await this.awardBadge(userId, 'first_code', context);
        if (result.success) awarded.push(result.data!);
      }

      // Check mastery badges
      if (eventType === 'quiz_attempt' && eventData?.score === 100) {
        const result = await this.awardBadge(userId, 'perfect_quiz', context);
        if (result.success) awarded.push(result.data!);
      }

      // Check consistency badges
      const streak = (userObj && typeof userObj.streak === 'number' ? userObj.streak : 0);
      if (streak === 7) {
        const result = await this.awardBadge(userId, 'streak_7', context);
        if (result.success) awarded.push(result.data!);
      } else if (streak === 30) {
        const result = await this.awardBadge(userId, 'streak_30', context);
        if (result.success) awarded.push(result.data!);
      } else if (streak === 100) {
        const result = await this.awardBadge(userId, 'streak_100', context);
        if (result.success) awarded.push(result.data!);
      }

      return this.success(awarded);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to check badges');
      log.error('Failed to check badges', { error: errorMessage, userId, eventType, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Add points to user
   */
  async addPoints(
    userId: string,
    amount: number,
    source: string,
    context?: AgentContext
  ): Promise<AgentResult<{ totalPoints: number }>> {
    try {
      const description = this.getPointsDescription(source, amount);
      
      // Try Convex first, fallback to MongoDB
      await this.convexMutation('points:create', {
        userId,
        amount,
        source,
        description,
        createdAt: Date.now()
      }, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.pointsTransactions) {
        try {
          await this.repositories.pointsTransactions.createTransaction({
            userId,
            amount,
            reason: description,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for points transaction', { error: getErrorMessage(mongoError), userId });
        }
      }

      // Update leaderboard
      await this.updateLeaderboard(userId, amount, context);

      const totalPoints = await this.getTotalPoints(userId, context);

      return this.success({ totalPoints });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to add points');
      log.error('Failed to add points', { error: errorMessage, userId, amount, source, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get user's total points
   */
  async getTotalPoints(
    userId: string,
    context?: AgentContext
  ): Promise<number> {
    try {
      // Try Convex first, fallback to MongoDB
      const points = await this.convexQuery('points:getByUser', { userId }, context);
      const pointsArray = Array.isArray(points) ? points : [];
      const total = pointsArray.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
      
      // Verify with MongoDB backup if available
      if (this.repositories?.pointsTransactions && total > 0) {
        try {
          const mongoTotal = await this.repositories.pointsTransactions.getTotalPoints(userId);
          // If MongoDB has different total, log warning (data sync issue)
          if (Math.abs(mongoTotal - total) > 0.01) {
            log.warn('Points total mismatch between Convex and MongoDB', { userId, convex: total, mongo: mongoTotal });
          }
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup check failed', { error: getErrorMessage(mongoError), userId });
        }
      }
      
      return total;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Get user's achievements
   */
  async getUserAchievements(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<Achievement[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let achievements: Achievement[] = [];
      
      const convexAchievements = await this.convexQuery('achievements:getByUser', { userId }, context) as Achievement[] | null;
      if (convexAchievements) {
        achievements = convexAchievements;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.achievements && achievements.length > 0) {
          try {
            // Verify achievements exist in MongoDB
            for (const achievement of achievements) {
              const exists = await this.repositories.achievements.hasBadge(userId, achievement.badgeId);
              if (!exists) {
                // Achievement missing in MongoDB, create backup
                await this.repositories.achievements.createAchievement({
                  userId,
                  badgeId: achievement.badgeId,
                  badgeType: achievement.badgeType,
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.achievements) {
          try {
            const mongoAchievements = await this.repositories.achievements.findByUser(userId);
            achievements = mongoAchievements.map(a => {
              const badgeDef = this.badgeDefinitions[a.badgeId];
              return badgeDef || {
                badgeId: a.badgeId,
                badgeName: a.badgeId,
                badgeType: a.badgeType,
                badgeIcon: '🏆',
                rarity: 'common',
              };
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      return this.success(achievements);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get achievements');
      log.error('Failed to get achievements', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get leaderboard
   */
  async getLeaderboard(
    type: 'global' | 'course' | 'weekly' | 'monthly',
    courseSlug?: string,
    limit: number = 100,
    context?: AgentContext
  ): Promise<AgentResult<LeaderboardEntry[]>> {
    try {
      const period = type === 'weekly' ? 'week' : type === 'monthly' ? 'month' : 'all_time';
      
      // Try Convex first, fallback to MongoDB
      let entries: LeaderboardEntry[] = [];
      
      const convexEntries = await this.convexQuery('leaderboards:get', {
        type,
        courseSlug,
        period,
        limit
      }, context) as LeaderboardEntry[] | null;
      
      if (convexEntries) {
        entries = convexEntries;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.leaderboards && entries.length > 0) {
          try {
            for (const entry of entries) {
              await this.repositories.leaderboards.upsertEntry({
                type,
                courseSlug,
                userId: entry.userId,
                score: entry.score,
                rank: entry.rank,
                period,
              });
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed for leaderboard', { error: getErrorMessage(mongoError), type, period });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.leaderboards) {
          try {
            const mongoEntries = courseSlug 
              ? await this.repositories.leaderboards.findByCourseAndPeriod(courseSlug, period, limit)
              : await this.repositories.leaderboards.findByTypeAndPeriod(type, period, limit);
            
            entries = mongoEntries.map(e => ({
              userId: e.userId,
              score: e.score,
              rank: e.rank,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), type, period });
          }
        }
      }

      return this.success(entries);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get leaderboard');
      log.error('Failed to get leaderboard', { error: errorMessage, type, courseSlug, limit, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Get user's rank
   */
  async getUserRank(
    userId: string,
    type: 'global' | 'course' | 'weekly' | 'monthly',
    courseSlug?: string,
    context?: AgentContext
  ): Promise<AgentResult<{ rank: number; score: number }>> {
    try {
      const leaderboard = await this.getLeaderboard(type, courseSlug, 1000, context);
      
      if (!leaderboard.success || !leaderboard.data) {
        return this.error('Failed to get leaderboard');
      }

      const entry = leaderboard.data.find((e: LeaderboardEntry) => e.userId === userId);
      
      if (!entry) {
        return this.success({ rank: 0, score: 0 });
      }

      return this.success({ rank: entry.rank, score: entry.score });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get rank');
      log.error('Failed to get rank', { error: errorMessage, userId, type, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Update leaderboard
   */
  private async updateLeaderboard(
    userId: string,
    pointsAdded: number,
    context?: AgentContext
  ): Promise<void> {
    try {
      const totalPoints = await this.getTotalPoints(userId, context);
      
      // Update global leaderboard - Try Convex first, backup to MongoDB
      try {
        await this.convexMutation('leaderboards:upsert', {
          type: 'global',
          userId,
          score: totalPoints,
          period: 'all_time',
          updatedAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.leaderboards) {
          try {
            await this.repositories.leaderboards.upsertEntry({
              type: 'global',
              userId,
              score: totalPoints,
              rank: 0, // Will be recalculated
              period: 'all_time',
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for global leaderboard', { error: getErrorMessage(mongoError), userId });
          }
        }
      } catch (convexError: unknown) {
        if (this.repositories?.leaderboards) {
          try {
            await this.repositories.leaderboards.upsertEntry({
              type: 'global',
              userId,
              score: totalPoints,
              rank: 0,
              period: 'all_time',
            });
            log.info('Global leaderboard updated in MongoDB backup', { userId });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }

      // Update weekly leaderboard
      try {
        await this.convexMutation('leaderboards:upsert', {
          type: 'weekly',
          userId,
          score: totalPoints,
          period: 'week',
          updatedAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.leaderboards) {
          try {
            await this.repositories.leaderboards.upsertEntry({
              type: 'weekly',
              userId,
              score: totalPoints,
              rank: 0,
              period: 'week',
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for weekly leaderboard', { error: getErrorMessage(mongoError), userId });
          }
        }
      } catch (convexError: unknown) {
        if (this.repositories?.leaderboards) {
          try {
            await this.repositories.leaderboards.upsertEntry({
              type: 'weekly',
              userId,
              score: totalPoints,
              rank: 0,
              period: 'week',
            });
            log.info('Weekly leaderboard updated in MongoDB backup', { userId });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }

      // Recalculate ranks
      await this.recalculateRanks('global', undefined, context);
      await this.recalculateRanks('weekly', undefined, context);
    } catch (error) {
      // Non-fatal
    }
  }

  /**
   * Recalculate ranks for a leaderboard
   */
  private async recalculateRanks(
    type: string,
    courseSlug: string | undefined,
    context?: AgentContext
  ): Promise<void> {
    try {
      const period = type === 'weekly' ? 'week' : type === 'monthly' ? 'month' : 'all_time';
      const entries = await this.convexQuery('leaderboards:getAll', { type, courseSlug, period }, context);
      const entriesArray = Array.isArray(entries) ? entries : [];
      
      entriesArray.sort((a: any, b: any) => (b.score || 0) - (a.score || 0));
      
      for (let i = 0; i < entriesArray.length; i++) {
        await this.convexMutation('leaderboards:updateRank', {
          type,
          courseSlug,
          userId: entriesArray[i].userId,
          rank: i + 1,
          period
        }, context);
      }
    } catch (error) {
      // Non-fatal
    }
  }

  /**
   * Get points description
   */
  private getPointsDescription(source: string, amount: number): string {
    const descriptions: Record<string, string> = {
      'lesson_complete': `Completed a lesson (+${amount} points)`,
      'quiz_pass': `Passed a quiz (+${amount} points)`,
      'quiz_perfect': `Perfect quiz score! (+${amount} points)`,
      'code_submit': `Submitted code (+${amount} points)`,
      'code_pass': `Code passed all tests (+${amount} points)`,
      'streak_bonus': `Daily streak bonus (+${amount} points)`,
      'badge_common': `Earned a badge (+${amount} points)`,
      'badge_rare': `Earned a rare badge (+${amount} points)`,
      'badge_epic': `Earned an epic badge (+${amount} points)`,
      'badge_legendary': `Earned a legendary badge (+${amount} points)`
    };

    return descriptions[source] || `Earned ${amount} points`;
  }

  /**
   * Get badge points value
   */
  private getBadgePoints(rarity: string): number {
    const points: Record<string, number> = {
      'common': 10,
      'rare': 50,
      'epic': 100,
      'legendary': 500
    };
    return points[rarity] || 10;
  }

  /**
   * Get points for activity
   */
  getActivityPoints(activityType: string, performance?: number): number {
    const basePoints: Record<string, number> = {
      'lesson_complete': 10,
      'quiz_pass': 20,
      'quiz_perfect': 50,
      'code_submit': 15,
      'code_pass': 30,
      'forum_post': 5,
      'forum_reply': 3
    };

    const base = basePoints[activityType] || 5;
    
    // Bonus for performance
    if (performance !== undefined && performance >= 90) {
      return Math.round(base * 1.5);
    }
    
    return base;
  }
}

