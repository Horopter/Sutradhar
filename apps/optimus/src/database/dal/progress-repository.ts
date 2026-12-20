/**
 * Progress Repository - User progress tracking data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface ProgressDocument {
  _id?: string;
  userId: string;
  courseSlug: string;
  lessonId?: string;
  completionPercentage: number;
  timeSpent: number; // in seconds
  lastAccessedAt: number;
  completedAt?: number;
}

export class ProgressRepository extends BaseRepository<ProgressDocument> {
  constructor(db: Db) {
    super(db, 'progress');
  }

  /**
   * Find progress by user, course, and lesson
   */
  async findByUserCourseLesson(
    userId: string,
    courseSlug: string,
    lessonId: string
  ): Promise<ProgressDocument | null> {
    return await this.findOne({
      userId,
      courseSlug,
      lessonId,
    } as any);
  }

  /**
   * Find all progress for a user in a course
   */
  async findByUserAndCourse(
    userId: string,
    courseSlug: string
  ): Promise<ProgressDocument[]> {
    return await this.findMany(
      { userId, courseSlug } as any,
      { sort: { lastAccessedAt: -1 } }
    );
  }

  /**
   * Find all progress for a user
   */
  async findByUser(userId: string): Promise<ProgressDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { lastAccessedAt: -1 } }
    );
  }

  /**
   * Upsert progress (create or update)
   */
  async upsertProgress(
    userId: string,
    courseSlug: string,
    lessonId: string | undefined,
    data: Omit<ProgressDocument, '_id' | 'userId' | 'courseSlug' | 'lessonId'>
  ): Promise<string> {
    const filter: any = { userId, courseSlug };
    if (lessonId) {
      filter.lessonId = lessonId;
    }
    
    return await this.upsert(
      filter,
      { userId, courseSlug, lessonId, ...data } as ProgressDocument
    );
  }

  /**
   * Update time spent
   */
  async incrementTimeSpent(
    userId: string,
    courseSlug: string,
    lessonId: string | undefined,
    seconds: number
  ): Promise<boolean> {
    const filter: any = { userId, courseSlug };
    if (lessonId) {
      filter.lessonId = lessonId;
    }
    
    return await this.updateOne(
      filter,
      {
        $inc: { timeSpent: seconds },
        $set: { lastAccessedAt: Date.now() },
      } as any
    );
  }
}

