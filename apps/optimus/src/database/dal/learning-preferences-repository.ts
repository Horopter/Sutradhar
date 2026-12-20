/**
 * Learning Preferences Repository - User learning preferences data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface LearningPreferencesDocument {
  _id?: string;
  userId: string;
  learningStyle: 'visual' | 'auditory' | 'reading' | 'kinesthetic';
  preferredFormat: string[]; // ["video", "text", "interactive"]
  pace: 'slow' | 'normal' | 'fast';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  updatedAt: number;
}

export class LearningPreferencesRepository extends BaseRepository<LearningPreferencesDocument> {
  constructor(db: Db) {
    super(db, 'learningPreferences');
  }

  /**
   * Find preferences by user ID
   */
  async findByUserId(userId: string): Promise<LearningPreferencesDocument | null> {
    return await this.findOne({ userId } as any);
  }

  /**
   * Upsert preferences (create or update)
   */
  async upsertPreferences(
    userId: string,
    preferences: Omit<LearningPreferencesDocument, '_id' | 'userId' | 'updatedAt'>
  ): Promise<string> {
    const now = Date.now();
    return await this.upsert(
      { userId } as any,
      {
        userId,
        ...preferences,
        updatedAt: now,
      }
    );
  }

  /**
   * Update preferences
   */
  async updatePreferences(
    userId: string,
    updates: Partial<Omit<LearningPreferencesDocument, '_id' | 'userId' | 'updatedAt'>>
  ): Promise<boolean> {
    return await this.updateOne(
      { userId } as any,
      {
        $set: {
          ...updates,
          updatedAt: Date.now(),
        },
      } as any
    );
  }
}

