/**
 * Voice Profiles Repository - Voice profile data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface VoiceProfileDocument {
  _id?: string;
  id: string; // Profile ID (same as _id for compatibility)
  userId: string;
  name: string;
  provider: 'openai' | 'livekit' | 'browser' | 'azure' | 'google';
  
  // OpenAI TTS settings
  openaiVoice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
  openaiModel?: 'tts-1' | 'tts-1-hd';
  
  // Generic voice characteristics
  gender?: 'male' | 'female' | 'neutral';
  age?: 'young' | 'adult' | 'mature';
  pitch?: number; // 0.0 to 2.0
  rate?: number; // 0.1 to 10.0
  volume?: number; // 0.0 to 1.0
  
  // Language and accent
  language?: string; // ISO 639-1 code
  accent?: string;
  
  // Subject-specific settings
  subject?: string;
  courseSlug?: string;
  
  // Metadata
  description?: string;
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
}

export class VoiceProfilesRepository extends BaseRepository<VoiceProfileDocument> {
  constructor(db: Db) {
    super(db, 'voiceProfiles');
  }

  /**
   * Find profile by ID
   */
  async findByProfileId(profileId: string): Promise<VoiceProfileDocument | null> {
    // Try by id field first, then by _id
    const byId = await this.findOne({ id: profileId } as any);
    if (byId) return byId;
    return await this.findById(profileId);
  }

  /**
   * Find all profiles for a user
   */
  async findByUserId(userId: string): Promise<VoiceProfileDocument[]> {
    return await this.findMany({ userId } as any, { sort: { createdAt: -1 } });
  }

  /**
   * Find default profile for a user
   */
  async findDefaultByUserId(userId: string): Promise<VoiceProfileDocument | null> {
    return await this.findOne({ userId, isDefault: true } as any);
  }

  /**
   * Find profile by subject/course
   */
  async findBySubject(userId: string, subject: string): Promise<VoiceProfileDocument | null> {
    return await this.findOne({ userId, subject } as any);
  }

  /**
   * Create a new voice profile
   */
  async createProfile(
    userId: string,
    profile: Omit<VoiceProfileDocument, '_id' | 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<string> {
    const profileId = `voice-${userId}-${Date.now()}`;
    const now = Date.now();
    
    const doc: Omit<VoiceProfileDocument, '_id'> = {
      id: profileId,
      userId,
      ...profile,
      createdAt: now,
      updatedAt: now,
    };
    
    const id = await this.insertOne(doc);
    return id;
  }

  /**
   * Update a voice profile
   */
  async updateProfile(
    profileId: string,
    updates: Partial<Omit<VoiceProfileDocument, '_id' | 'id' | 'userId' | 'createdAt'>>
  ): Promise<boolean> {
    return await this.updateOne(
      { id: profileId } as any,
      {
        $set: {
          ...updates,
          updatedAt: Date.now(),
        },
      } as any
    );
  }

  /**
   * Set default profile (unset others)
   */
  async setDefault(userId: string, profileId: string): Promise<boolean> {
    // Unset all defaults for this user
    await this.updateMany(
      { userId, isDefault: true } as any,
      { $set: { isDefault: false, updatedAt: Date.now() } } as any
    );
    
    // Set this profile as default
    return await this.updateProfile(profileId, { isDefault: true });
  }

  /**
   * Delete a voice profile
   */
  async deleteProfile(profileId: string): Promise<boolean> {
    return await this.deleteOne({ id: profileId } as any);
  }

  /**
   * Update many documents (helper for setDefault)
   */
  private async updateMany(filter: any, update: any): Promise<void> {
    await this.getCollection().updateMany(filter, update);
  }
}

