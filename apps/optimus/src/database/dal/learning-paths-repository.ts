/**
 * Learning Paths Repository - Learning path data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LearningPathDocument {
  _id?: string;
  userId: string;
  courseSlug: string;
  pathData: {
    lessons: string[];
    order: number[];
    difficulty: string;
  };
  currentLesson: string;
  startedAt: number;
  completedAt?: number;
}

export class LearningPathsRepository extends BaseRepository<LearningPathDocument> {
  constructor(db: Db) {
    super(db, 'learningPaths');
  }

  /**
   * Find learning path by user and course
   */
  async findByUserAndCourse(
    userId: string,
    courseSlug: string
  ): Promise<LearningPathDocument | null> {
    return await this.findOne({ userId, courseSlug } as any);
  }

  /**
   * Find all learning paths for a user
   */
  async findByUserId(userId: string): Promise<LearningPathDocument[]> {
    return await this.findMany({ userId } as any, { sort: { startedAt: -1 } });
  }

  /**
   * Upsert learning path (create or update)
   */
  async upsertPath(
    userId: string,
    courseSlug: string,
    pathData: {
      lessons: string[];
      order: number[];
      difficulty: string;
    },
    currentLesson?: string,
    startedAt?: number
  ): Promise<string> {
    const existing = await this.findByUserAndCourse(userId, courseSlug);
    
    if (existing) {
      // Update existing path
      await this.updateOne(
        { userId, courseSlug } as any,
        {
          $set: {
            pathData,
            currentLesson: currentLesson || existing.currentLesson,
            startedAt: startedAt || existing.startedAt,
          },
        } as any
      );
      return existing._id!;
    } else {
      // Create new path
      const doc: Omit<LearningPathDocument, '_id'> = {
        userId,
        courseSlug,
        pathData,
        currentLesson: currentLesson || pathData.lessons[0] || '',
        startedAt: startedAt || Date.now(),
      };
      return await this.insertOne(doc);
    }
  }

  /**
   * Update current lesson
   */
  async updateCurrentLesson(
    userId: string,
    courseSlug: string,
    currentLesson: string
  ): Promise<boolean> {
    return await this.updateOne(
      { userId, courseSlug } as any,
      { $set: { currentLesson } } as any
    );
  }

  /**
   * Mark path as completed
   */
  async markCompleted(userId: string, courseSlug: string): Promise<boolean> {
    return await this.updateOne(
      { userId, courseSlug } as any,
      { $set: { completedAt: Date.now() } } as any
    );
  }
}

