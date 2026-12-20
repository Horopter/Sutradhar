/**
 * Learning Sessions Repository - Learning session data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LearningSessionDocument {
  _id?: string;
  userId: string;
  startedAt: number;
  endedAt?: number;
  duration: number; // seconds
  activityType: 'lesson' | 'quiz' | 'code' | 'forum' | 'tutoring' | 'other';
  itemsCompleted: string[];
  engagementScore?: number;
}

export class LearningSessionsRepository extends BaseRepository<LearningSessionDocument> {
  constructor(db: Db) {
    super(db, 'learningSessions');
  }

  /**
   * Find sessions by user
   */
  async findByUser(userId: string): Promise<LearningSessionDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { startedAt: -1 }, limit: 100 }
    );
  }

  /**
   * Find active sessions (not ended)
   */
  async findActiveSessions(userId: string): Promise<LearningSessionDocument[]> {
    return await this.findMany({
      userId,
      endedAt: { $exists: false },
    } as any);
  }

  /**
   * Find sessions by activity type
   */
  async findByActivityType(
    userId: string,
    activityType: LearningSessionDocument['activityType']
  ): Promise<LearningSessionDocument[]> {
    return await this.findMany(
      { userId, activityType } as any,
      { sort: { startedAt: -1 } }
    );
  }

  /**
   * Create a new session
   */
  async createSession(
    data: Omit<LearningSessionDocument, '_id'>
  ): Promise<string> {
    return await this.insertOne(data);
  }

  /**
   * End a session
   */
  async endSession(
    sessionId: string,
    endedAt: number,
    duration: number
  ): Promise<boolean> {
    return await this.updateById(
      sessionId,
      {
        $set: { endedAt, duration },
      } as any
    );
  }

  /**
   * Get total time spent by user
   */
  async getTotalTimeSpent(userId: string): Promise<number> {
    const sessions = await this.findByUser(userId);
    return sessions.reduce((total, session) => total + (session.duration || 0), 0);
  }
}

