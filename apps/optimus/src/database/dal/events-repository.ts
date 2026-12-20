/**
 * Events Repository - Event tracking data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface EventDocument {
  _id?: string;
  userId: string;
  type: string; // "lesson_view" | "quiz_attempt" | "code_submit" | etc.
  payload: Record<string, unknown>;
  ts: number; // timestamp
}

export class EventsRepository extends BaseRepository<EventDocument> {
  constructor(db: Db) {
    super(db, 'events');
  }

  /**
   * Find events by user
   */
  async findByUser(userId: string, limit: number = 100): Promise<EventDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { ts: -1 }, limit }
    );
  }

  /**
   * Find events by type
   */
  async findByType(userId: string, type: string, limit: number = 100): Promise<EventDocument[]> {
    return await this.findMany(
      { userId, type } as any,
      { sort: { ts: -1 }, limit }
    );
  }

  /**
   * Find recent events
   */
  async findRecent(userId: string, limit: number = 20): Promise<EventDocument[]> {
    return await this.findByUser(userId, limit);
  }

  /**
   * Find events by user and course
   */
  async findByUserCourse(userId: string, courseSlug: string, limit: number = 50): Promise<EventDocument[]> {
    return await this.findMany(
      { userId, 'payload.courseSlug': courseSlug } as any,
      { sort: { ts: -1 }, limit }
    );
  }

  /**
   * Create a new event
   */
  async createEvent(
    userId: string,
    type: string,
    payload: Record<string, unknown> = {},
    timestamp?: number
  ): Promise<string> {
    const doc: Omit<EventDocument, '_id'> = {
      userId,
      type,
      payload,
      ts: timestamp || Date.now(),
    };
    
    return await this.insertOne(doc);
  }
}

