/**
 * Generated Content Repository - Generated content data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface GeneratedContentDocument {
  _id?: string;
  contentType: 'lesson' | 'quiz' | 'example' | 'summary' | 'flashcard';
  courseSlug: string;
  lessonId: string;
  content: Record<string, unknown>; // JSON content
  generatedBy: string; // userId or 'system'
  createdAt: number;
  version: number;
}

export class GeneratedContentRepository extends BaseRepository<GeneratedContentDocument> {
  constructor(db: Db) {
    super(db, 'generatedContent');
  }

  /**
   * Find content by course and lesson
   */
  async findByCourseAndLesson(
    courseSlug: string,
    lessonId: string,
    contentType?: GeneratedContentDocument['contentType']
  ): Promise<GeneratedContentDocument[]> {
    const filter: any = { courseSlug, lessonId };
    if (contentType) {
      filter.contentType = contentType;
    }
    return await this.findMany(filter, { sort: { createdAt: -1 } });
  }

  /**
   * Find content by course
   */
  async findByCourse(courseSlug: string): Promise<GeneratedContentDocument[]> {
    return await this.findMany({ courseSlug } as any, { sort: { createdAt: -1 } });
  }

  /**
   * Find latest version of content
   */
  async findLatest(
    courseSlug: string,
    lessonId: string,
    contentType: GeneratedContentDocument['contentType']
  ): Promise<GeneratedContentDocument | null> {
    const contents = await this.findByCourseAndLesson(courseSlug, lessonId, contentType);
    if (contents.length === 0) {
      return null;
    }
    // Sort by version and return latest
    return contents.sort((a, b) => b.version - a.version)[0];
  }

  /**
   * Create generated content
   */
  async createContent(
    contentType: GeneratedContentDocument['contentType'],
    courseSlug: string,
    lessonId: string,
    content: Record<string, unknown>,
    generatedBy: string = 'system',
    version: number = 1
  ): Promise<string> {
    const doc: Omit<GeneratedContentDocument, '_id'> = {
      contentType,
      courseSlug,
      lessonId,
      content,
      generatedBy,
      createdAt: Date.now(),
      version,
    };
    return await this.insertOne(doc);
  }

  /**
   * Upsert content (create or update version)
   */
  async upsertContent(
    contentType: GeneratedContentDocument['contentType'],
    courseSlug: string,
    lessonId: string,
    content: Record<string, unknown>,
    generatedBy: string = 'system'
  ): Promise<string> {
    const existing = await this.findLatest(courseSlug, lessonId, contentType);
    
    if (existing) {
      // Create new version
      const newVersion = existing.version + 1;
      return await this.createContent(contentType, courseSlug, lessonId, content, generatedBy, newVersion);
    } else {
      // Create first version
      return await this.createContent(contentType, courseSlug, lessonId, content, generatedBy, 1);
    }
  }
}

