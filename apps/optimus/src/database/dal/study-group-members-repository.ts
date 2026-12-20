/**
 * Study Group Members Repository - Study group membership data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface StudyGroupMemberDocument {
  _id?: string;
  groupId: string;
  userId: string;
  role: 'admin' | 'member';
  joinedAt: number;
}

export class StudyGroupMembersRepository extends BaseRepository<StudyGroupMemberDocument> {
  constructor(db: Db) {
    super(db, 'studyGroupMembers');
  }

  /**
   * Find members by group ID
   */
  async findByGroup(groupId: string): Promise<StudyGroupMemberDocument[]> {
    return await this.findMany(
      { groupId } as any,
      { sort: { joinedAt: 1 } }
    );
  }

  /**
   * Find groups by user ID
   */
  async findByUser(userId: string): Promise<StudyGroupMemberDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { joinedAt: -1 } }
    );
  }

  /**
   * Find membership by group and user
   */
  async findByGroupAndUser(groupId: string, userId: string): Promise<StudyGroupMemberDocument | null> {
    return await this.findOne({ groupId, userId } as any);
  }

  /**
   * Add member to group
   */
  async addMember(
    groupId: string,
    userId: string,
    role: 'admin' | 'member' = 'member'
  ): Promise<string> {
    const doc: Omit<StudyGroupMemberDocument, '_id'> = {
      groupId,
      userId,
      role,
      joinedAt: Date.now(),
    };
    
    return await this.insertOne(doc);
  }

  /**
   * Update member role
   */
  async updateRole(groupId: string, userId: string, role: 'admin' | 'member'): Promise<boolean> {
    return await this.updateOne(
      { groupId, userId } as any,
      {
        $set: { role } as any,
      }
    );
  }

  /**
   * Remove member from group
   */
  async removeMember(groupId: string, userId: string): Promise<boolean> {
    return await this.deleteOne({ groupId, userId } as any);
  }

  /**
   * Check if user is member of group
   */
  async isMember(groupId: string, userId: string): Promise<boolean> {
    const member = await this.findByGroupAndUser(groupId, userId);
    return !!member;
  }
}

