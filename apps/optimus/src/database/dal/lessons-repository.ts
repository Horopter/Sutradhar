/**
 * Lessons Repository - Lesson data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LessonDocument {
  _id?: string;
  courseSlug: string;
  lessonId: string;
  title: string;
  body: string;
  assets?: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export class LessonsRepository extends BaseRepository<LessonDocument> {
  constructor(db: Db) {
    super(db, 'lessons');
  }

  /**
   * Find lesson by course and lesson ID
   */
  async findByCourseAndLesson(
    courseSlug: string,
    lessonId: string
  ): Promise<LessonDocument | null> {
    return await this.findOne({
      courseSlug,
      lessonId,
    } as any);
  }

  /**
   * Find all lessons for a course
   */
  async findByCourse(courseSlug: string): Promise<LessonDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { lessonId: 1 } }
    );
  }

  /**
   * Upsert lesson (create or update)
   */
  async upsertLesson(
    courseSlug: string,
    lessonId: string,
    data: Omit<LessonDocument, '_id' | 'courseSlug' | 'lessonId'>
  ): Promise<string> {
    return await this.upsert(
      { courseSlug, lessonId } as any,
      { courseSlug, lessonId, ...data } as LessonDocument
    );
  }
}

