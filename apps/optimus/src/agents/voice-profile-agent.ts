/**
 * Voice Profile Agent - Optimus Layer
 * 
 * Manages voice profiles for users, allowing per-subject voice selection
 * Supports multiple TTS providers (OpenAI, LiveKit, browser SpeechSynthesis)
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export type VoiceProvider = 'openai' | 'livekit' | 'browser' | 'azure' | 'google';
export type OpenAIVoice = 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
export type VoiceGender = 'male' | 'female' | 'neutral';
export type VoiceAge = 'young' | 'adult' | 'mature';

export interface VoiceProfile {
  id: string;
  userId: string;
  name: string;
  provider: VoiceProvider;
  
  // OpenAI TTS settings
  openaiVoice?: OpenAIVoice;
  openaiModel?: 'tts-1' | 'tts-1-hd';
  
  // Generic voice characteristics
  gender?: VoiceGender;
  age?: VoiceAge;
  pitch?: number; // 0.0 to 2.0
  rate?: number; // 0.1 to 10.0
  volume?: number; // 0.0 to 1.0
  
  // Language and accent
  language?: string; // ISO 639-1 code (e.g., 'en', 'es', 'fr')
  accent?: string; // e.g., 'us', 'uk', 'au'
  
  // Subject-specific settings
  subject?: string; // Course slug or subject name (e.g., 'mathematics', 'history')
  courseSlug?: string; // Specific course
  
  // Metadata
  description?: string;
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VoiceProfilePreferences {
  userId: string;
  defaultProfileId?: string;
  subjectProfiles: Record<string, string>; // subject/courseSlug -> profileId
  updatedAt: number;
}

export class VoiceProfileAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('VoiceProfileAgent', 'Manages voice profiles and per-subject voice preferences', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Get voice profile by ID
   */
  async getProfile(
    profileId: string,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfile>> {
    try {
      // Try Convex first, fallback to MongoDB
      let profile: VoiceProfile | null = null;
      
      const convexProfile = await this.convexQuery('voiceProfiles:get', { profileId }, context) as VoiceProfile | null;
      if (convexProfile) {
        profile = convexProfile;
        
        // Backup to MongoDB if available
        if (this.repositories?.voiceProfiles) {
          try {
            const existing = await this.repositories.voiceProfiles.findByProfileId(profileId);
            if (!existing) {
              // Profile doesn't exist in MongoDB, create backup
              await this.repositories.voiceProfiles.createProfile(convexProfile.userId, {
                name: convexProfile.name,
                provider: convexProfile.provider,
                openaiVoice: convexProfile.openaiVoice,
                openaiModel: convexProfile.openaiModel,
                gender: convexProfile.gender,
                age: convexProfile.age,
                pitch: convexProfile.pitch,
                rate: convexProfile.rate,
                volume: convexProfile.volume,
                language: convexProfile.language,
                accent: convexProfile.accent,
                subject: convexProfile.subject,
                courseSlug: convexProfile.courseSlug,
                description: convexProfile.description,
                isDefault: convexProfile.isDefault,
              });
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for voice profile query', { error: getErrorMessage(mongoError), profileId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.voiceProfiles) {
          try {
            const mongoProfile = await this.repositories.voiceProfiles.findByProfileId(profileId);
            if (mongoProfile) {
              profile = {
                id: mongoProfile.id,
                userId: mongoProfile.userId,
                name: mongoProfile.name,
                provider: mongoProfile.provider,
                openaiVoice: mongoProfile.openaiVoice,
                openaiModel: mongoProfile.openaiModel,
                gender: mongoProfile.gender,
                age: mongoProfile.age,
                pitch: mongoProfile.pitch,
                rate: mongoProfile.rate,
                volume: mongoProfile.volume,
                language: mongoProfile.language,
                accent: mongoProfile.accent,
                subject: mongoProfile.subject,
                courseSlug: mongoProfile.courseSlug,
                description: mongoProfile.description,
                isDefault: mongoProfile.isDefault,
                createdAt: mongoProfile.createdAt,
                updatedAt: mongoProfile.updatedAt,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), profileId });
          }
        }
      }
      
      if (!profile) {
        return this.error('Voice profile not found');
      }

      return this.success(profile);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get voice profile');
      log.error('Failed to get voice profile', { error: errorMessage, profileId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * List all voice profiles for a user
   */
  async listProfiles(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfile[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let profiles: VoiceProfile[] = [];
      
      const convexProfiles = await this.convexQuery('voiceProfiles:getByUser', { userId }, context) as VoiceProfile[] | null;
      if (convexProfiles) {
        profiles = convexProfiles;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.voiceProfiles && profiles.length > 0) {
          try {
            // Verify profiles exist in MongoDB
            for (const profile of profiles) {
              const existing = await this.repositories.voiceProfiles.findByProfileId(profile.id);
              if (!existing) {
                // Profile missing in MongoDB, create backup
                await this.repositories.voiceProfiles.createProfile(profile.userId, {
                  name: profile.name,
                  provider: profile.provider,
                  openaiVoice: profile.openaiVoice,
                  openaiModel: profile.openaiModel,
                  gender: profile.gender,
                  age: profile.age,
                  pitch: profile.pitch,
                  rate: profile.rate,
                  volume: profile.volume,
                  language: profile.language,
                  accent: profile.accent,
                  subject: profile.subject,
                  courseSlug: profile.courseSlug,
                  description: profile.description,
                  isDefault: profile.isDefault,
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed for voice profiles list', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.voiceProfiles) {
          try {
            const mongoProfiles = await this.repositories.voiceProfiles.findByUserId(userId);
            profiles = mongoProfiles.map(p => ({
              id: p.id,
              userId: p.userId,
              name: p.name,
              provider: p.provider,
              openaiVoice: p.openaiVoice,
              openaiModel: p.openaiModel,
              gender: p.gender,
              age: p.age,
              pitch: p.pitch,
              rate: p.rate,
              volume: p.volume,
              language: p.language,
              accent: p.accent,
              subject: p.subject,
              courseSlug: p.courseSlug,
              description: p.description,
              isDefault: p.isDefault,
              createdAt: p.createdAt,
              updatedAt: p.updatedAt,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      return this.success(profiles);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to list voice profiles');
      log.error('Failed to list voice profiles', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Create a new voice profile
   */
  async createProfile(
    userId: string,
    profile: Omit<VoiceProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfile>> {
    try {
      const profileId = `voice-${userId}-${Date.now()}`;
      
      const newProfile: VoiceProfile = {
        ...profile,
        id: profileId,
        userId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      // Try Convex first, fallback to MongoDB
      await this.convexMutation('voiceProfiles:create', newProfile as unknown as Record<string, unknown>, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.voiceProfiles) {
        try {
          await this.repositories.voiceProfiles.createProfile(userId, {
            name: newProfile.name,
            provider: newProfile.provider,
            openaiVoice: newProfile.openaiVoice,
            openaiModel: newProfile.openaiModel,
            gender: newProfile.gender,
            age: newProfile.age,
            pitch: newProfile.pitch,
            rate: newProfile.rate,
            volume: newProfile.volume,
            language: newProfile.language,
            accent: newProfile.accent,
            subject: newProfile.subject,
            courseSlug: newProfile.courseSlug,
            description: newProfile.description,
            isDefault: newProfile.isDefault,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for voice profile creation', { error: getErrorMessage(mongoError), userId, profileId });
        }
      }

      return this.success(newProfile);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create voice profile');
      log.error('Failed to create voice profile', { error: errorMessage, userId, profileName: profile.name, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Update a voice profile
   */
  async updateProfile(
    profileId: string,
    updates: Partial<Omit<VoiceProfile, 'id' | 'userId' | 'createdAt'>>,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfile>> {
    try {
      const existing = await this.getProfile(profileId, context);
      if (!existing.success || !existing.data) {
        return this.error('Voice profile not found');
      }

      const updated: VoiceProfile = {
        ...existing.data,
        ...updates,
        updatedAt: Date.now(),
      };

      // Try Convex first, fallback to MongoDB
      await this.convexMutation('voiceProfiles:update', {
        profileId,
        ...updated,
      }, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.voiceProfiles) {
        try {
          await this.repositories.voiceProfiles.updateProfile(profileId, {
            name: updated.name,
            provider: updated.provider,
            openaiVoice: updated.openaiVoice,
            openaiModel: updated.openaiModel,
            gender: updated.gender,
            age: updated.age,
            pitch: updated.pitch,
            rate: updated.rate,
            volume: updated.volume,
            language: updated.language,
            accent: updated.accent,
            subject: updated.subject,
            courseSlug: updated.courseSlug,
            description: updated.description,
            isDefault: updated.isDefault,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for voice profile update', { error: getErrorMessage(mongoError), profileId });
        }
      }

      return this.success(updated);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to update voice profile');
      log.error('Failed to update voice profile', { error: errorMessage, profileId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Delete a voice profile
   */
  async deleteProfile(
    profileId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ deleted: boolean }>> {
    try {
      // Try Convex first
      await this.convexMutation('voiceProfiles:deleteMutation', ({ profileId } as unknown as Record<string, unknown>), context);
      
      // Backup: Delete from MongoDB if available
      if (this.repositories?.voiceProfiles) {
        try {
          await this.repositories.voiceProfiles.deleteProfile(profileId);
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup delete failed for voice profile', { error: getErrorMessage(mongoError), profileId });
        }
      }

      return this.success({ deleted: true });
    } catch (error: unknown) {
      // If Convex fails, try MongoDB as backup
      if (this.repositories?.voiceProfiles) {
        try {
          const deleted = await this.repositories.voiceProfiles.deleteProfile(profileId);
          if (deleted) {
            log.info('Voice profile deleted from MongoDB backup', { profileId });
            return this.success({ deleted: true });
          }
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup delete also failed', { error: getErrorMessage(mongoError), profileId });
        }
      }
      
      const errorMessage = getErrorMessage(error, 'Failed to delete voice profile');
      log.error('Failed to delete voice profile', { error: errorMessage, profileId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get user's voice profile preferences
   */
  async getPreferences(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfilePreferences>> {
    try {
      // Try Convex first, fallback to MongoDB
      let preferences: VoiceProfilePreferences | null = null;
      
      const convexPreferences = await this.convexQuery('voiceProfilePreferences:get', { userId }, context) as VoiceProfilePreferences | null;
      if (convexPreferences) {
        preferences = convexPreferences;
        
        // Backup to MongoDB if available
        if (this.repositories?.voiceProfilePreferences) {
          try {
            const existing = await this.repositories.voiceProfilePreferences.findByUserId(userId);
            if (!existing) {
              // Preferences don't exist in MongoDB, create backup
              await this.repositories.voiceProfilePreferences.upsertPreferences(userId, {
                defaultProfileId: convexPreferences.defaultProfileId,
                subjectProfiles: convexPreferences.subjectProfiles,
              });
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for voice preferences query', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.voiceProfilePreferences) {
          try {
            const mongoPreferences = await this.repositories.voiceProfilePreferences.findByUserId(userId);
            if (mongoPreferences) {
              preferences = {
                userId: mongoPreferences.userId,
                defaultProfileId: mongoPreferences.defaultProfileId,
                subjectProfiles: mongoPreferences.subjectProfiles,
                updatedAt: mongoPreferences.updatedAt,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      if (!preferences) {
        // Return default preferences
        return this.success({
          userId,
          defaultProfileId: undefined,
          subjectProfiles: {},
          updatedAt: Date.now(),
        });
      }

      return this.success(preferences);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get voice preferences');
      log.error('Failed to get voice preferences', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Update voice profile preferences
   */
  async updatePreferences(
    userId: string,
    updates: Partial<VoiceProfilePreferences>,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfilePreferences>> {
    try {
      const existing = await this.getPreferences(userId, context);
      if (!existing.success || !existing.data) {
        return this.error('Failed to get existing preferences');
      }

      const updated: VoiceProfilePreferences = {
        ...existing.data,
        ...updates,
        userId,
        updatedAt: Date.now(),
      };

      // Try Convex first, fallback to MongoDB
      try {
        await this.convexMutation('voiceProfilePreferences:upsert', updated as unknown as Record<string, unknown>, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.voiceProfilePreferences) {
          try {
            await this.repositories.voiceProfilePreferences.upsertPreferences(userId, {
              defaultProfileId: updated.defaultProfileId,
              subjectProfiles: updated.subjectProfiles,
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for voice preferences update', { error: getErrorMessage(mongoError), userId });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.voiceProfilePreferences) {
          try {
            await this.repositories.voiceProfilePreferences.upsertPreferences(userId, {
              defaultProfileId: updated.defaultProfileId,
              subjectProfiles: updated.subjectProfiles,
            });
            log.info('Voice preferences updated in MongoDB backup', { userId });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed for voice preferences update', { error: getErrorMessage(mongoError), userId });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }

      return this.success(updated);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to update voice preferences');
      log.error('Failed to update voice preferences', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get voice profile for a specific subject/course
   */
  async getProfileForSubject(
    userId: string,
    subjectOrCourseSlug: string,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfile | null>> {
    try {
      // Get user preferences
      const preferencesResult = await this.getPreferences(userId, context);
      if (!preferencesResult.success || !preferencesResult.data) {
        return this.error('Failed to get voice preferences');
      }

      const preferences = preferencesResult.data;

      // Check for subject-specific profile
      const profileId = preferences.subjectProfiles[subjectOrCourseSlug] || preferences.defaultProfileId;

      if (!profileId) {
        // Return default OpenAI voice profile
        return this.success({
          id: 'default',
          userId,
          name: 'Default Voice',
          provider: 'openai',
          openaiVoice: 'alloy',
          openaiModel: 'tts-1',
          pitch: 1.0,
          rate: 1.0,
          volume: 1.0,
          language: 'en',
          isDefault: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }

      const profileResult = await this.getProfile(profileId, context);
      if (!profileResult.success || !profileResult.data) {
        // Fallback to default
        return this.success({
          id: 'default',
          userId,
          name: 'Default Voice',
          provider: 'openai',
          openaiVoice: 'alloy',
          openaiModel: 'tts-1',
          pitch: 1.0,
          rate: 1.0,
          volume: 1.0,
          language: 'en',
          isDefault: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }

      return this.success(profileResult.data);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get voice profile for subject');
      log.error('Failed to get voice profile for subject', { error: errorMessage, userId, subjectOrCourseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Set voice profile for a specific subject/course
   */
  async setProfileForSubject(
    userId: string,
    subjectOrCourseSlug: string,
    profileId: string,
    context?: AgentContext
  ): Promise<AgentResult<VoiceProfilePreferences>> {
    try {
      const preferencesResult = await this.getPreferences(userId, context);
      if (!preferencesResult.success || !preferencesResult.data) {
        return this.error('Failed to get voice preferences');
      }

      const preferences = preferencesResult.data;
      const updatedSubjectProfiles = {
        ...preferences.subjectProfiles,
        [subjectOrCourseSlug]: profileId,
      };

      return await this.updatePreferences(
        userId,
        { subjectProfiles: updatedSubjectProfiles },
        context
      );
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to set voice profile for subject');
      log.error('Failed to set voice profile for subject', { error: errorMessage, userId, subjectOrCourseSlug, profileId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get available voice options for a provider
   */
  async getAvailableVoices(
    provider: VoiceProvider,
    context?: AgentContext
  ): Promise<AgentResult<{ voices: Array<{ id: string; name: string; gender?: VoiceGender; language?: string }> }>> {
    try {
      let voices: Array<{ id: string; name: string; gender?: VoiceGender; language?: string }> = [];

      switch (provider) {
        case 'openai':
          voices = [
            { id: 'alloy', name: 'Alloy', gender: 'neutral', language: 'en' },
            { id: 'echo', name: 'Echo', gender: 'male', language: 'en' },
            { id: 'fable', name: 'Fable', gender: 'male', language: 'en' },
            { id: 'onyx', name: 'Onyx', gender: 'male', language: 'en' },
            { id: 'nova', name: 'Nova', gender: 'female', language: 'en' },
            { id: 'shimmer', name: 'Shimmer', gender: 'female', language: 'en' },
          ];
          break;

        case 'browser':
          // Browser SpeechSynthesis voices are dynamic, return common ones
          voices = [
            { id: 'default', name: 'Default System Voice', language: 'en' },
            { id: 'google-us', name: 'Google US English', gender: 'female', language: 'en' },
            { id: 'samantha', name: 'Samantha', gender: 'female', language: 'en' },
            { id: 'alex', name: 'Alex', gender: 'male', language: 'en' },
          ];
          break;

        case 'livekit':
          // LiveKit TTS voices (if available)
          voices = [
            { id: 'default', name: 'Default LiveKit Voice', language: 'en' },
          ];
          break;

        default:
          voices = [{ id: 'default', name: 'Default Voice', language: 'en' }];
      }

      return this.success({ voices });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get available voices');
      log.error('Failed to get available voices', { error: errorMessage, provider, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

