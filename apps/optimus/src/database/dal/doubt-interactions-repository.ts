/**
 * Doubt Interactions Repository - Doubt interaction data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface DoubtInteractionDocument {
  _id?: string;
  userId: string;
  lessonId?: string;
  courseSlug?: string;
  doubt: string;
  answer: string;
  confidence: 'high' | 'medium' | 'low';
  lessonCompleted: boolean;
  timestamp: number;
  userLevel?: 'beginner' | 'intermediate' | 'advanced';
}

export class DoubtInteractionsRepository extends BaseRepository<DoubtInteractionDocument> {
  constructor(db: Db) {
    super(db, 'doubts');
  }

  /**
   * Find interactions by user
   */
  async findByUser(userId: string): Promise<DoubtInteractionDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { timestamp: -1 }, limit: 100 }
    );
  }

  /**
   * Find interactions by user and lesson
   */
  async findByUserAndLesson(
    userId: string,
    lessonId: string
  ): Promise<DoubtInteractionDocument[]> {
    return await this.findMany(
      { userId, lessonId } as any,
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Find interactions by user and course
   */
  async findByUserAndCourse(
    userId: string,
    courseSlug: string
  ): Promise<DoubtInteractionDocument[]> {
    return await this.findMany(
      { userId, courseSlug } as any,
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Create a new interaction
   */
  async createInteraction(
    data: Omit<DoubtInteractionDocument, '_id' | 'timestamp'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      timestamp: Date.now(),
    } as DoubtInteractionDocument);
  }
}

