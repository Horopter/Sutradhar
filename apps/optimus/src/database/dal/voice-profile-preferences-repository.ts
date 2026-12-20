/**
 * Voice Profile Preferences Repository - Voice profile preferences data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface VoiceProfilePreferencesDocument {
  _id?: string;
  userId: string;
  defaultProfileId?: string;
  subjectProfiles: Record<string, string>; // subject/courseSlug -> profileId
  updatedAt: number;
}

export class VoiceProfilePreferencesRepository extends BaseRepository<VoiceProfilePreferencesDocument> {
  constructor(db: Db) {
    super(db, 'voiceProfilePreferences');
  }

  /**
   * Find preferences by user ID
   */
  async findByUserId(userId: string): Promise<VoiceProfilePreferencesDocument | null> {
    return await this.findOne({ userId } as any);
  }

  /**
   * Upsert preferences (create or update)
   */
  async upsertPreferences(
    userId: string,
    preferences: Omit<VoiceProfilePreferencesDocument, '_id' | 'userId' | 'updatedAt'>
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
    updates: Partial<Omit<VoiceProfilePreferencesDocument, '_id' | 'userId' | 'updatedAt'>>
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

