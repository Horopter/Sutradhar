/**
 * Achievements Repository - Achievement data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface AchievementDocument {
  _id?: string;
  userId: string;
  badgeId: string;
  badgeType: 'completion' | 'mastery' | 'consistency' | 'special';
  earnedAt: number;
  courseSlug?: string;
  lessonId?: string;
}

export class AchievementsRepository extends BaseRepository<AchievementDocument> {
  constructor(db: Db) {
    super(db, 'achievements');
  }

  /**
   * Find achievements by user
   */
  async findByUser(userId: string): Promise<AchievementDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { earnedAt: -1 } }
    );
  }

  /**
   * Find achievements by badge type
   */
  async findByBadgeType(
    userId: string,
    badgeType: AchievementDocument['badgeType']
  ): Promise<AchievementDocument[]> {
    return await this.findMany(
      { userId, badgeType } as any,
      { sort: { earnedAt: -1 } }
    );
  }

  /**
   * Check if user has a specific badge
   */
  async hasBadge(userId: string, badgeId: string): Promise<boolean> {
    const achievement = await this.findOne({
      userId,
      badgeId,
    } as any);
    return achievement !== null;
  }

  /**
   * Create a new achievement
   */
  async createAchievement(
    data: Omit<AchievementDocument, '_id' | 'earnedAt'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      earnedAt: Date.now(),
    } as AchievementDocument);
  }
}

