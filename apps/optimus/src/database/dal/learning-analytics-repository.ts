/**
 * Learning Analytics Repository - Learning analytics data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LearningAnalyticsDocument {
  _id?: string;
  userId: string;
  date: string; // YYYY-MM-DD format
  timeSpent: number; // minutes
  lessonsCompleted: number;
  quizzesPassed: number;
  codeSubmissions: number;
  averageScore: number;
  engagementScore: number; // 0-100
  errors?: number;
  inputMethod?: 'text' | 'voice' | 'code';
}

export class LearningAnalyticsRepository extends BaseRepository<LearningAnalyticsDocument> {
  constructor(db: Db) {
    super(db, 'learningAnalytics');
  }

  /**
   * Find analytics by user and date
   */
  async findByUserAndDate(
    userId: string,
    date: string
  ): Promise<LearningAnalyticsDocument | null> {
    return await this.findOne({
      userId,
      date,
    } as any);
  }

  /**
   * Find analytics by user within date range
   */
  async findByUserDateRange(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<LearningAnalyticsDocument[]> {
    return await this.findMany(
      {
        userId,
        date: { $gte: startDate, $lte: endDate },
      } as any,
      { sort: { date: -1 } }
    );
  }

  /**
   * Find all analytics for a user
   */
  async findByUser(userId: string): Promise<LearningAnalyticsDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { date: -1 }, limit: 100 }
    );
  }

  /**
   * Upsert analytics (create or update)
   */
  async upsertAnalytics(
    userId: string,
    date: string,
    data: Omit<LearningAnalyticsDocument, '_id' | 'userId' | 'date'>
  ): Promise<string> {
    return await this.upsert(
      { userId, date } as any,
      { userId, date, ...data } as LearningAnalyticsDocument
    );
  }

  /**
   * Get average engagement score for a user
   */
  async getAverageEngagement(userId: string): Promise<number> {
    const analytics = await this.findByUser(userId);
    if (analytics.length === 0) {
      return 0;
    }
    const sum = analytics.reduce((acc, a) => acc + (a.engagementScore || 0), 0);
    return sum / analytics.length;
  }
}

