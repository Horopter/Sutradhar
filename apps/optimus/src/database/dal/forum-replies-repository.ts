/**
 * Forum Replies Repository - Forum reply data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface ForumReplyDocument {
  _id?: string;
  replyId?: string; // Reply ID (same as _id for compatibility)
  postId: string;
  userId: string;
  content: string;
  upvotes: number;
  isAccepted: boolean;
  createdAt: number;
  updatedAt: number;
}

export class ForumRepliesRepository extends BaseRepository<ForumReplyDocument> {
  constructor(db: Db) {
    super(db, 'forumReplies');
  }

  /**
   * Find replies by post ID
   */
  async findByPost(postId: string, limit: number = 50): Promise<ForumReplyDocument[]> {
    return await this.findMany(
      { postId } as any,
      { sort: { createdAt: 1 }, limit }
    );
  }

  /**
   * Find replies by user ID
   */
  async findByUser(userId: string, limit: number = 50): Promise<ForumReplyDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { createdAt: -1 }, limit }
    );
  }

  /**
   * Find reply by ID
   */
  async findByReplyId(replyId: string): Promise<ForumReplyDocument | null> {
    // Try by replyId field first, then by _id
    const byReplyId = await this.findOne({ replyId } as any);
    if (byReplyId) return byReplyId;
    return await this.findById(replyId);
  }

  /**
   * Create a new reply
   */
  async createReply(
    postId: string,
    userId: string,
    content: string
  ): Promise<string> {
    const replyId = `reply-${postId}-${Date.now()}`;
    const now = Date.now();
    
    const doc: Omit<ForumReplyDocument, '_id'> = {
      replyId,
      postId,
      userId,
      content,
      upvotes: 0,
      isAccepted: false,
      createdAt: now,
      updatedAt: now,
    };
    
    const id = await this.insertOne(doc);
    return id;
  }

  /**
   * Update reply
   */
  async updateReply(
    replyId: string,
    updates: Partial<Omit<ForumReplyDocument, '_id' | 'replyId' | 'postId' | 'userId' | 'createdAt'>>
  ): Promise<boolean> {
    return await this.updateOne(
      { replyId } as any,
      {
        $set: {
          ...updates,
          updatedAt: Date.now(),
        },
      } as any
    );
  }

  /**
   * Upvote reply
   */
  async upvoteReply(replyId: string): Promise<boolean> {
    return await this.updateOne(
      { replyId } as any,
      {
        $inc: { upvotes: 1 } as any,
        $set: { updatedAt: Date.now() } as any,
      }
    );
  }

  /**
   * Mark reply as accepted
   */
  async markAsAccepted(replyId: string): Promise<boolean> {
    return await this.updateOne(
      { replyId } as any,
      {
        $set: {
          isAccepted: true,
          updatedAt: Date.now(),
        } as any,
      }
    );
  }

  /**
   * Delete reply
   */
  async deleteReply(replyId: string): Promise<boolean> {
    return await this.deleteOne({ replyId } as any);
  }
}

