/**
 * Recommendations Repository - Personalized recommendations data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface RecommendationDocument {
  _id?: string;
  userId: string;
  type: 'course' | 'lesson' | 'practice';
  itemId: string;
  reason: string;
  score: number; // 0-100
  createdAt: number;
  viewedAt?: number;
}

export class RecommendationsRepository extends BaseRepository<RecommendationDocument> {
  constructor(db: Db) {
    super(db, 'recommendations');
  }

  /**
   * Find recommendations by user
   */
  async findByUser(userId: string, limit: number = 50): Promise<RecommendationDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { createdAt: -1 }, limit }
    );
  }

  /**
   * Find recommendations by type
   */
  async findByUserAndType(userId: string, type: 'course' | 'lesson' | 'practice', limit: number = 20): Promise<RecommendationDocument[]> {
    return await this.findMany(
      { userId, type } as any,
      { sort: { score: -1, createdAt: -1 }, limit }
    );
  }

  /**
   * Create a new recommendation
   */
  async createRecommendation(
    userId: string,
    recommendation: Omit<RecommendationDocument, '_id' | 'userId' | 'createdAt' | 'viewedAt'>
  ): Promise<string> {
    const doc: Omit<RecommendationDocument, '_id'> = {
      userId,
      ...recommendation,
      createdAt: Date.now(),
    };
    
    return await this.insertOne(doc);
  }

  /**
   * Mark recommendation as viewed
   */
  async markAsViewed(userId: string, itemId: string): Promise<boolean> {
    return await this.updateOne(
      { userId, itemId } as any,
      {
        $set: {
          viewedAt: Date.now(),
        },
      } as any
    );
  }

  /**
   * Delete recommendation
   */
  async deleteRecommendation(userId: string, itemId: string): Promise<boolean> {
    return await this.deleteOne({ userId, itemId } as any);
  }
}

