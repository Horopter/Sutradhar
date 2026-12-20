/**
 * Courses Repository - Course data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface CourseDocument {
  _id?: string;
  slug: string;
  title: string;
  description: string;
  coverImg?: string;
}

export class CoursesRepository extends BaseRepository<CourseDocument> {
  constructor(db: Db) {
    super(db, 'courses');
  }

  /**
   * Find course by slug
   */
  async findBySlug(slug: string): Promise<CourseDocument | null> {
    return await this.findOne({ slug } as any);
  }

  /**
   * Upsert course (create or update)
   */
  async upsertBySlug(
    slug: string,
    data: Omit<CourseDocument, '_id' | 'slug'>
  ): Promise<string> {
    return await this.upsert(
      { slug } as any,
      { slug, ...data } as CourseDocument
    );
  }

  /**
   * List all courses
   */
  async listAll(): Promise<CourseDocument[]> {
    return await this.findMany({} as any, { sort: { title: 1 } });
  }
}

