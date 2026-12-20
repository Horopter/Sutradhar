/**
 * Images Repository - Image data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface ImageDocument {
  _id?: string;
  courseSlug: string;
  url: string;
  source: 'moss' | 'local' | 'external';
  caption: string;
  cachedAt?: number;
}

export class ImagesRepository extends BaseRepository<ImageDocument> {
  constructor(db: Db) {
    super(db, 'images');
  }

  /**
   * Find images by course
   */
  async findByCourse(courseSlug: string): Promise<ImageDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { cachedAt: -1 } }
    );
  }

  /**
   * Find image by URL
   */
  async findByUrl(url: string): Promise<ImageDocument | null> {
    return await this.findOne({ url } as any);
  }

  /**
   * Upsert image (create or update)
   */
  async upsertImage(
    courseSlug: string,
    url: string,
    data: Omit<ImageDocument, '_id' | 'courseSlug' | 'url'>
  ): Promise<string> {
    return await this.upsert(
      { courseSlug, url } as any,
      { courseSlug, url, ...data, cachedAt: Date.now() } as ImageDocument
    );
  }

  /**
   * Delete images by course
   */
  async deleteByCourse(courseSlug: string): Promise<number> {
    const result = await this.collection.deleteMany({ courseSlug } as any);
    return result.deletedCount || 0;
  }
}

