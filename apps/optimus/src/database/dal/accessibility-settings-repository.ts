/**
 * Accessibility Settings Repository - Accessibility settings data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface AccessibilitySettingsDocument {
  _id?: string;
  userId: string;
  
  // Visual impairments
  fontSize: 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge';
  highContrast: boolean;
  colorBlindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  screenReader: boolean;
  reduceMotion: boolean;
  
  // Dyslexia support
  dyslexiaFont: boolean;
  colorOverlay: 'none' | 'yellow' | 'blue' | 'green' | 'pink' | 'purple';
  letterSpacing: 'normal' | 'wide' | 'extra-wide';
  wordSpacing: 'normal' | 'wide' | 'extra-wide';
  lineHeight: 'normal' | 'relaxed' | 'extra-relaxed';
  
  // Cognitive disabilities
  simplifiedLanguage: boolean;
  stepByStepGuidance: boolean;
  clearInstructions: boolean;
  reduceDistractions: boolean;
  readingAssistance: boolean;
  
  // Speech impairments
  textToSpeech: boolean;
  speechToText: boolean;
  alternativeInput: boolean;
  
  // Hearing impairments
  visualAlerts: boolean;
  captions: boolean;
  subtitles: boolean;
  
  // General
  keyboardNavigation: boolean;
  focusIndicators: boolean;
  errorAnnouncements: boolean;
  
  updatedAt: number;
}

export class AccessibilitySettingsRepository extends BaseRepository<AccessibilitySettingsDocument> {
  constructor(db: Db) {
    super(db, 'accessibilitySettings');
  }

  /**
   * Find settings by user ID
   */
  async findByUserId(userId: string): Promise<AccessibilitySettingsDocument | null> {
    return await this.findOne({ userId } as any);
  }

  /**
   * Upsert settings (create or update)
   */
  async upsertSettings(
    userId: string,
    settings: Omit<AccessibilitySettingsDocument, '_id' | 'userId' | 'updatedAt'>
  ): Promise<string> {
    return await this.upsert(
      { userId } as any,
      {
        userId,
        ...settings,
        updatedAt: Date.now(),
      } as AccessibilitySettingsDocument
    );
  }
}

