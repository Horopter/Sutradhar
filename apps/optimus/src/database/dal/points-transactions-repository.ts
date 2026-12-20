/**
 * Points Transactions Repository - Points transaction data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface PointsTransactionDocument {
  _id?: string;
  userId: string;
  amount: number; // Can be positive (earned) or negative (spent)
  reason: string;
  timestamp: number;
  courseSlug?: string;
  lessonId?: string;
}

export class PointsTransactionsRepository extends BaseRepository<PointsTransactionDocument> {
  constructor(db: Db) {
    super(db, 'pointsTransactions');
  }

  /**
   * Find transactions by user
   */
  async findByUser(userId: string): Promise<PointsTransactionDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { timestamp: -1 }, limit: 100 }
    );
  }

  /**
   * Get user's total points
   */
  async getTotalPoints(userId: string): Promise<number> {
    const transactions = await this.findByUser(userId);
    return transactions.reduce((total, t) => total + t.amount, 0);
  }

  /**
   * Get points for a specific time range
   */
  async getPointsInRange(
    userId: string,
    startTime: number,
    endTime: number
  ): Promise<number> {
    const transactions = await this.findMany({
      userId,
      timestamp: { $gte: startTime, $lte: endTime },
    } as any);
    return transactions.reduce((total, t) => total + t.amount, 0);
  }

  /**
   * Create a new transaction
   */
  async createTransaction(
    data: Omit<PointsTransactionDocument, '_id' | 'timestamp'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      timestamp: Date.now(),
    } as PointsTransactionDocument);
  }
}

