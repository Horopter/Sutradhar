/**
 * Study Groups Repository - Study group management data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface StudyGroupDocument {
  _id?: string;
  id?: string; // Group ID (same as _id for compatibility)
  name: string;
  courseSlug: string;
  description: string;
  createdBy: string;
  memberIds: string[];
  createdAt: number;
  isPublic: boolean;
}

export class StudyGroupsRepository extends BaseRepository<StudyGroupDocument> {
  constructor(db: Db) {
    super(db, 'studyGroups');
  }

  /**
   * Find group by ID
   */
  async findByGroupId(groupId: string): Promise<StudyGroupDocument | null> {
    // Try by id field first, then by _id
    const byId = await this.findOne({ id: groupId } as any);
    if (byId) return byId;
    return await this.findById(groupId);
  }

  /**
   * Find groups by course
   */
  async findByCourse(courseSlug: string, limit: number = 50): Promise<StudyGroupDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { createdAt: -1 }, limit }
    );
  }

  /**
   * Find groups by creator
   */
  async findByCreator(userId: string, limit: number = 50): Promise<StudyGroupDocument[]> {
    return await this.findMany(
      { createdBy: userId } as any,
      { sort: { createdAt: -1 }, limit }
    );
  }

  /**
   * Find public groups
   */
  async findPublicGroups(courseSlug?: string, limit: number = 50): Promise<StudyGroupDocument[]> {
    const filter: any = { isPublic: true };
    if (courseSlug) {
      filter.courseSlug = courseSlug;
    }
    return await this.findMany(filter, { sort: { createdAt: -1 }, limit });
  }

  /**
   * Create a new study group
   */
  async createGroup(
    group: Omit<StudyGroupDocument, '_id' | 'id' | 'createdAt'>
  ): Promise<string> {
    const groupId = `group-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const now = Date.now();
    
    const doc: Omit<StudyGroupDocument, '_id'> = {
      id: groupId,
      ...group,
      createdAt: now,
    };
    
    const id = await this.insertOne(doc);
    return id;
  }

  /**
   * Update group
   */
  async updateGroup(
    groupId: string,
    updates: Partial<Omit<StudyGroupDocument, '_id' | 'id' | 'createdAt' | 'createdBy'>>
  ): Promise<boolean> {
    return await this.updateOne(
      { id: groupId } as any,
      {
        $set: updates,
      } as any
    );
  }

  /**
   * Add member to group
   */
  async addMember(groupId: string, userId: string): Promise<boolean> {
    return await this.updateOne(
      { id: groupId } as any,
      {
        $addToSet: { memberIds: userId } as any,
      }
    );
  }

  /**
   * Remove member from group
   */
  async removeMember(groupId: string, userId: string): Promise<boolean> {
    return await this.updateOne(
      { id: groupId } as any,
      {
        $pull: { memberIds: userId } as any,
      }
    );
  }

  /**
   * Delete group
   */
  async deleteGroup(groupId: string): Promise<boolean> {
    return await this.deleteOne({ id: groupId } as any);
  }
}

