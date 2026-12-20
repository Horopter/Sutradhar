/**
 * Tutoring Interactions Repository - Tutoring interaction data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface TutoringInteractionDocument {
  _id?: string;
  userId: string;
  lessonId?: string;
  courseSlug?: string;
  question: string;
  answer: string;
  timestamp: number;
  userLevel?: 'beginner' | 'intermediate' | 'advanced';
}

export class TutoringInteractionsRepository extends BaseRepository<TutoringInteractionDocument> {
  constructor(db: Db) {
    super(db, 'tutoringInteractions');
  }

  /**
   * Find interactions by user
   */
  async findByUser(userId: string): Promise<TutoringInteractionDocument[]> {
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
  ): Promise<TutoringInteractionDocument[]> {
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
  ): Promise<TutoringInteractionDocument[]> {
    return await this.findMany(
      { userId, courseSlug } as any,
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Create a new interaction
   */
  async createInteraction(
    data: Omit<TutoringInteractionDocument, '_id' | 'timestamp'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      timestamp: Date.now(),
    } as TutoringInteractionDocument);
  }
}

