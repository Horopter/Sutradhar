/**
 * Leaderboards Repository - Leaderboard entries data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LeaderboardDocument {
  _id?: string;
  type: 'global' | 'course' | 'weekly' | 'monthly';
  courseSlug?: string;
  userId: string;
  score: number;
  rank: number;
  period: 'week' | 'month' | 'all_time';
  updatedAt: number;
}

export class LeaderboardsRepository extends BaseRepository<LeaderboardDocument> {
  constructor(db: Db) {
    super(db, 'leaderboards');
  }

  /**
   * Find leaderboard entries by type and period
   */
  async findByTypeAndPeriod(
    type: 'global' | 'course' | 'weekly' | 'monthly',
    period: 'week' | 'month' | 'all_time',
    limit: number = 100
  ): Promise<LeaderboardDocument[]> {
    return await this.findMany(
      { type, period } as any,
      { sort: { score: -1 }, limit }
    );
  }

  /**
   * Find leaderboard entries by course and period
   */
  async findByCourseAndPeriod(
    courseSlug: string,
    period: 'week' | 'month' | 'all_time',
    limit: number = 100
  ): Promise<LeaderboardDocument[]> {
    return await this.findMany(
      { courseSlug, period } as any,
      { sort: { score: -1 }, limit }
    );
  }

  /**
   * Find user's rank by type
   */
  async findByUserAndType(userId: string, type: 'global' | 'course' | 'weekly' | 'monthly'): Promise<LeaderboardDocument | null> {
    return await this.findOne({ userId, type } as any);
  }

  /**
   * Upsert leaderboard entry
   */
  async upsertEntry(
    entry: Omit<LeaderboardDocument, '_id' | 'updatedAt'>
  ): Promise<string> {
    const now = Date.now();
    const filter: any = {
      userId: entry.userId,
      type: entry.type,
      period: entry.period,
    };
    if (entry.courseSlug) {
      filter.courseSlug = entry.courseSlug;
    }
    
    return await this.upsert(
      filter,
      {
        ...entry,
        updatedAt: now,
      }
    );
  }

  /**
   * Update user's score and rank
   */
  async updateScoreAndRank(
    userId: string,
    type: 'global' | 'course' | 'weekly' | 'monthly',
    period: 'week' | 'month' | 'all_time',
    score: number,
    rank: number,
    courseSlug?: string
  ): Promise<boolean> {
    const filter: any = { userId, type, period };
    if (courseSlug) {
      filter.courseSlug = courseSlug;
    }
    
    return await this.updateOne(
      filter,
      {
        $set: {
          score,
          rank,
          updatedAt: Date.now(),
        } as any
      }
    );
  }
}

