/**
 * Forum Posts Repository - Forum post data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface ForumPostDocument {
  _id?: string;
  userId: string;
  lessonId?: string;
  courseSlug?: string;
  title: string;
  content: string;
  url?: string;
  createdAt: number;
  updatedAt?: number;
  likes?: number;
  replies?: number;
}

export class ForumPostsRepository extends BaseRepository<ForumPostDocument> {
  constructor(db: Db) {
    super(db, 'forumPosts');
  }

  /**
   * Find posts by lesson
   */
  async findByLesson(lessonId: string): Promise<ForumPostDocument[]> {
    return await this.findMany(
      { lessonId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Find posts by course
   */
  async findByCourse(courseSlug: string): Promise<ForumPostDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Find posts by user
   */
  async findByUser(userId: string): Promise<ForumPostDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Create a new post
   */
  async createPost(
    data: Omit<ForumPostDocument, '_id' | 'createdAt'>
  ): Promise<string> {
    const now = Date.now();
    return await this.insertOne({
      ...data,
      createdAt: now,
      likes: 0,
      replies: 0,
    } as ForumPostDocument);
  }

  /**
   * Increment likes
   */
  async incrementLikes(postId: string): Promise<boolean> {
    return await this.updateById(
      postId,
      { $inc: { likes: 1 } } as any
    );
  }

  /**
   * Increment replies
   */
  async incrementReplies(postId: string): Promise<boolean> {
    return await this.updateById(
      postId,
      { $inc: { replies: 1 } } as any
    );
  }
}

