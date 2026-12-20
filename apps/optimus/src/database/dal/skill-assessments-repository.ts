/**
 * Skill Assessments Repository - Skill level assessments data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface SkillAssessmentDocument {
  _id?: string;
  userId: string;
  skillName: string;
  level: number; // 0-100
  confidence: number; // 0-100
  lastAssessedAt: number;
  improvementRate: number;
}

export class SkillAssessmentsRepository extends BaseRepository<SkillAssessmentDocument> {
  constructor(db: Db) {
    super(db, 'skillAssessments');
  }

  /**
   * Find assessment by user and skill
   */
  async findByUserAndSkill(userId: string, skillName: string): Promise<SkillAssessmentDocument | null> {
    return await this.findOne({ userId, skillName } as any);
  }

  /**
   * Find all assessments for a user
   */
  async findByUser(userId: string): Promise<SkillAssessmentDocument[]> {
    return await this.findMany({ userId } as any, { sort: { lastAssessedAt: -1 } });
  }

  /**
   * Upsert assessment (create or update)
   */
  async upsertAssessment(
    userId: string,
    skillName: string,
    assessment: Omit<SkillAssessmentDocument, '_id' | 'userId' | 'skillName' | 'lastAssessedAt'>
  ): Promise<string> {
    const now = Date.now();
    return await this.upsert(
      { userId, skillName } as any,
      {
        userId,
        skillName,
        ...assessment,
        lastAssessedAt: now,
      }
    );
  }

  /**
   * Update assessment
   */
  async updateAssessment(
    userId: string,
    skillName: string,
    updates: Partial<Omit<SkillAssessmentDocument, '_id' | 'userId' | 'skillName' | 'lastAssessedAt'>>
  ): Promise<boolean> {
    return await this.updateOne(
      { userId, skillName } as any,
      {
        $set: {
          ...updates,
          lastAssessedAt: Date.now(),
        },
      } as any
    );
  }
}

