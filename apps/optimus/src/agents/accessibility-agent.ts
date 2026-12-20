/**
 * Accessibility Agent - Optimus Layer
 * 
 * Handles accessibility features for users with:
 * - Dyslexia: Font adjustments, color overlays, text-to-speech, simplified language
 * - Cognitive disabilities: Simplified UI, step-by-step guidance, clear instructions
 * - Speech impairments: Text input, alternative communication
 * - Visual impairments: Screen reader support, high contrast, font size, color adjustments
 * - Hearing impairments: Visual indicators, captions
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { type Repositories } from '../database/dal';
import { VoiceProfile } from './voice-profile-agent';
import { LearningAnalytics } from '../types/common';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export interface AccessibilitySettings {
  userId: string;
  
  // Visual impairments
  fontSize: 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge';
  highContrast: boolean;
  colorBlindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  screenReader: boolean;
  reduceMotion: boolean;
  
  // Dyslexia support
  dyslexiaFont: boolean; // Use OpenDyslexic or similar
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
  alternativeInput: boolean; // Voice commands, gestures, etc.
  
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

export interface AccessibilityContext {
  settings: AccessibilitySettings;
  userNeeds: Array<'dyslexia' | 'cognitive' | 'speech' | 'visual' | 'hearing' | 'motor'>;
}

export class AccessibilityAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('AccessibilityAgent', 'Comprehensive accessibility support for all users', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Get user accessibility settings
   */
  async getSettings(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<AccessibilitySettings>> {
    try {
      // Try Convex first, fallback to MongoDB
      let settings: AccessibilitySettings | null = null;
      
      const convexSettings = await this.convexQuery('accessibilitySettings:get', { userId }, context) as AccessibilitySettings | null;
      if (convexSettings) {
        settings = convexSettings;
        
        // Backup to MongoDB if available
        if (this.repositories?.accessibilitySettings) {
          try {
            const existing = await this.repositories.accessibilitySettings.findByUserId(userId);
            if (!existing) {
              // Settings don't exist in MongoDB, create backup
              await this.repositories.accessibilitySettings.upsertSettings(userId, convexSettings);
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for accessibility settings query', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.accessibilitySettings) {
          try {
            const mongoSettings = await this.repositories.accessibilitySettings.findByUserId(userId);
            if (mongoSettings) {
              settings = {
                userId: mongoSettings.userId,
                fontSize: mongoSettings.fontSize,
                highContrast: mongoSettings.highContrast,
                colorBlindMode: mongoSettings.colorBlindMode,
                screenReader: mongoSettings.screenReader,
                reduceMotion: mongoSettings.reduceMotion,
                dyslexiaFont: mongoSettings.dyslexiaFont,
                colorOverlay: mongoSettings.colorOverlay,
                letterSpacing: mongoSettings.letterSpacing,
                wordSpacing: mongoSettings.wordSpacing,
                lineHeight: mongoSettings.lineHeight,
                simplifiedLanguage: mongoSettings.simplifiedLanguage,
                stepByStepGuidance: mongoSettings.stepByStepGuidance,
                clearInstructions: mongoSettings.clearInstructions,
                reduceDistractions: mongoSettings.reduceDistractions,
                readingAssistance: mongoSettings.readingAssistance,
                textToSpeech: mongoSettings.textToSpeech,
                speechToText: mongoSettings.speechToText,
                alternativeInput: mongoSettings.alternativeInput,
                visualAlerts: mongoSettings.visualAlerts,
                captions: mongoSettings.captions,
                subtitles: mongoSettings.subtitles,
                keyboardNavigation: mongoSettings.keyboardNavigation,
                focusIndicators: mongoSettings.focusIndicators,
                errorAnnouncements: mongoSettings.errorAnnouncements,
                updatedAt: mongoSettings.updatedAt,
              };
            } else {
              settings = this.getDefaultSettings(userId);
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
            settings = this.getDefaultSettings(userId);
          }
        } else {
          settings = this.getDefaultSettings(userId);
        }
      }
      
      if (!settings) {
        // Return default settings
        return this.success(this.getDefaultSettings(userId));
      }

      return this.success(settings);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get accessibility settings');
      log.error('Failed to get accessibility settings', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Update accessibility settings
   */
  async updateSettings(
    userId: string,
    updates: Partial<AccessibilitySettings>,
    context?: AgentContext
  ): Promise<AgentResult<AccessibilitySettings>> {
    try {
      const currentSettings = await this.getSettings(userId, context);
      if (!currentSettings.success || !currentSettings.data) {
        return this.error('Failed to get current settings');
      }

      const newSettings: AccessibilitySettings = {
        ...currentSettings.data,
        ...updates,
        userId,
        updatedAt: Date.now(),
      };

      // Try Convex first, fallback to MongoDB
      await this.convexMutation('accessibilitySettings:upsert', newSettings as unknown as Record<string, unknown>, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.accessibilitySettings) {
        try {
          await this.repositories.accessibilitySettings.upsertSettings(userId, newSettings);
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for accessibility settings update', { error: getErrorMessage(mongoError), userId });
        }
      }

      return this.success(newSettings);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to update accessibility settings');
      log.error('Failed to update accessibility settings', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Adapt content for accessibility
   */
  async adaptContent(
    content: string,
    userId: string,
    contentType: 'lesson' | 'question' | 'feedback' | 'instruction' | 'general',
    context?: AgentContext
  ): Promise<AgentResult<{
    adaptedContent: string;
    audioUrl?: string; // For text-to-speech
    simplifiedVersion?: string;
    adaptations: string[];
  }>> {
    try {
      const settingsResult = await this.getSettings(userId, context);
      if (!settingsResult.success || !settingsResult.data) {
        return this.error('Failed to get accessibility settings');
      }

      const settings = settingsResult.data;
      const adaptations: string[] = [];

      let adaptedContent = content;

      // Step 1: Simplify language if needed
      if (settings.simplifiedLanguage) {
        const simplified = await this.simplifyLanguage(content, contentType, context);
        if (simplified.success && simplified.data) {
          adaptedContent = simplified.data;
          adaptations.push('simplified_language');
        }
      }

      // Step 2: Add step-by-step guidance if needed
      if (settings.stepByStepGuidance && contentType === 'instruction') {
        const guided = await this.addStepByStepGuidance(adaptedContent, context);
        if (guided.success && guided.data) {
          adaptedContent = guided.data;
          adaptations.push('step_by_step');
        }
      }

      // Step 3: Generate text-to-speech if needed
      let audioUrl: string | undefined;
      if (settings.textToSpeech) {
        const ttsResult = await this.generateTextToSpeech(adaptedContent, settings, context);
        if (ttsResult.success && ttsResult.data) {
          audioUrl = ttsResult.data.audioUrl;
          adaptations.push('text_to_speech');
        }
      }

      // Step 4: Create simplified version for cognitive disabilities
      let simplifiedVersion: string | undefined;
      if (settings.readingAssistance || settings.simplifiedLanguage) {
        simplifiedVersion = adaptedContent; // Already simplified above
      }

      return this.success({
        adaptedContent,
        audioUrl,
        simplifiedVersion,
        adaptations,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to adapt content');
      log.error('Failed to adapt content', { error: errorMessage, userId, contentType, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Simplify language for cognitive disabilities
   */
  private async simplifyLanguage(
    content: string,
    contentType: string,
    context?: AgentContext
  ): Promise<AgentResult<string>> {
    try {
      const prompt = `Simplify this ${contentType} content to make it easier to understand. 

Guidelines:
- Use shorter sentences (max 15 words)
- Use simple, everyday words
- Avoid jargon and technical terms (or explain them)
- Break complex ideas into smaller parts
- Use active voice
- Be clear and direct
- Keep the same meaning and information

Original content:
${content}

Return the simplified version:`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert at simplifying content for accessibility. Make content clear and easy to understand while preserving all information.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to simplify content');
      }

      return this.success(llmResult.data.text || content);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to simplify language');
      log.error('Failed to simplify language', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Add step-by-step guidance
   */
  private async addStepByStepGuidance(
    content: string,
    context?: AgentContext
  ): Promise<AgentResult<string>> {
    try {
      const prompt = `Convert these instructions into clear, numbered step-by-step guidance.

Guidelines:
- Break into small, manageable steps
- Number each step clearly
- Use action verbs (Click, Type, Select, etc.)
- Be specific and clear
- One action per step

Instructions:
${content}

Return numbered steps:`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert at creating clear, step-by-step instructions for accessibility.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to add step-by-step guidance');
      }

      return this.success(llmResult.data.text || content);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to add step-by-step guidance');
      log.error('Failed to add step-by-step guidance', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Generate text-to-speech audio
   */
  private async generateTextToSpeech(
    text: string,
    settings: AccessibilitySettings,
    context?: AgentContext
  ): Promise<AgentResult<{ audioUrl: string }>> {
    // Get voice profile for subject/course if available
    let voiceProfile: VoiceProfile | null = null;
    try {
      if (context?.userId && (context?.courseSlug || context?.subject)) {
        try {
          const { VoiceProfileAgent } = await import('./voice-profile-agent');
          const voiceProfileAgent = new VoiceProfileAgent(this.sutradharClient, this.sentinel);
          const subjectOrCourse = context.courseSlug || context.subject || 'general';
          const profileResult = await voiceProfileAgent.getProfileForSubject(
            context.userId,
            subjectOrCourse,
            context
          );
          if (profileResult.success && profileResult.data) {
            voiceProfile = profileResult.data;
          }
        } catch (error) {
          // Non-fatal - use default voice
          log.warn('Failed to get voice profile, using default', { error: getErrorMessage(error), userId: context?.userId, ...this.getLogContext(context) });
        }
      }

      // Determine provider and voice settings
      const provider = voiceProfile?.provider || 'openai';
      const openaiVoice = voiceProfile?.openaiVoice || 'alloy';
      const openaiModel = voiceProfile?.openaiModel || 'tts-1';

      if (provider === 'openai') {
        const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
        if (!OPENAI_API_KEY) {
          return this.error('OPENAI_API_KEY not configured for text-to-speech');
        }

        const nodeFetch = await import('node-fetch');
        const fetchFn = nodeFetch.default;

        const response = await fetchFn('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: openaiModel,
            input: text.substring(0, 4096), // TTS API limit
            voice: openaiVoice,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          return this.error(`TTS API error: ${errorText}`);
        }

        // Convert response to base64 or save to storage
        const audioBuffer = await response.arrayBuffer();
        const audioBase64 = Buffer.from(audioBuffer).toString('base64');
        const audioDataUri = `data:audio/mp3;base64,${audioBase64}`;

        return this.success({
          audioUrl: audioDataUri,
        });
      } else if (provider === 'browser') {
        // Browser SpeechSynthesis - return instructions for frontend
        return this.success({
          audioUrl: `browser://${JSON.stringify({
            text,
            voice: voiceProfile?.name || 'default',
            pitch: voiceProfile?.pitch || 1.0,
            rate: voiceProfile?.rate || 1.0,
            volume: voiceProfile?.volume || 1.0,
            lang: voiceProfile?.language || 'en-US',
          })}`,
        });
      } else {
        // Other providers (azure, google, amazon) not fully implemented - use OpenAI as fallback
        log.warn('TTS provider not fully implemented, using OpenAI fallback', { provider, userId: context?.userId, ...this.getLogContext(context) });
        
        // Fallback to OpenAI
        const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
        if (!OPENAI_API_KEY) {
          return this.error('OPENAI_API_KEY not configured for text-to-speech');
        }

        const nodeFetch = await import('node-fetch');
        const fetchFn = nodeFetch.default;

        const response = await fetchFn('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'tts-1',
            input: text.substring(0, 4096),
            voice: 'alloy',
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          return this.error(`TTS API error: ${errorText}`);
        }

        const audioBuffer = await response.arrayBuffer();
        const audioBase64 = Buffer.from(audioBuffer).toString('base64');
        const audioDataUri = `data:audio/mp3;base64,${audioBase64}`;

        return this.success({
          audioUrl: audioDataUri,
        });
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate text-to-speech');
      const provider = voiceProfile?.provider || 'openai';
      log.error('Failed to generate text-to-speech', { error: errorMessage, provider, userId: context?.userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Convert speech to text (for mute users or speech input)
   */
  async speechToText(
    audioData: string | Buffer, // base64 or audio buffer
    language?: string,
    context?: AgentContext
  ): Promise<AgentResult<{ text: string; confidence: number }>> {
    try {
      // Use OpenAI Whisper API for speech-to-text
      const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
      if (!OPENAI_API_KEY) {
        return this.error('OPENAI_API_KEY not configured for speech-to-text');
      }

      const nodeFetch = await import('node-fetch');
      const fetchFn = nodeFetch.default;

      // Prepare audio data
      let audioBuffer: Buffer;
      if (typeof audioData === 'string') {
        if (audioData.startsWith('data:audio')) {
          // Extract base64 from data URI
          const base64Data = audioData.split(',')[1];
          audioBuffer = Buffer.from(base64Data, 'base64');
        } else {
          audioBuffer = Buffer.from(audioData, 'base64');
        }
      } else {
        audioBuffer = audioData;
      }

      // Create form data for multipart/form-data
      const FormDataModule = await import('form-data');
      // Handle both default export and named export cases
      const FormDataConstructor = (FormDataModule as any).default?.default || (FormDataModule as any).default || FormDataModule;
      const form = new FormDataConstructor();
      form.append('file', audioBuffer, {
        filename: 'audio.webm',
        contentType: 'audio/webm',
      });
      form.append('model', 'whisper-1');
      if (language) {
        form.append('language', language);
      }

      const response = await fetchFn('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          ...form.getHeaders(),
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: form,
      });

      if (!response.ok) {
        const errorText = await response.text();
        return this.error(`Whisper API error: ${errorText}`);
      }

      const data = await response.json() as { text?: string };
      return this.success({
        text: data.text || '',
        confidence: 0.95, // Whisper doesn't provide confidence, estimate
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to convert speech to text');
      log.error('Failed to convert speech to text', { error: errorMessage, language, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get default accessibility settings
   */
  private getDefaultSettings(userId: string): AccessibilitySettings {
    return {
      userId,
      fontSize: 'medium',
      highContrast: false,
      colorBlindMode: 'none',
      screenReader: false,
      reduceMotion: false,
      dyslexiaFont: false,
      colorOverlay: 'none',
      letterSpacing: 'normal',
      wordSpacing: 'normal',
      lineHeight: 'normal',
      simplifiedLanguage: false,
      stepByStepGuidance: false,
      clearInstructions: true,
      reduceDistractions: false,
      readingAssistance: false,
      textToSpeech: false,
      speechToText: false,
      alternativeInput: false,
      visualAlerts: false,
      captions: false,
      subtitles: false,
      keyboardNavigation: true,
      focusIndicators: true,
      errorAnnouncements: true,
      updatedAt: Date.now(),
    };
  }

  /**
   * Detect user needs from interaction patterns
   */
  async detectNeeds(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ needs: Array<'dyslexia' | 'cognitive' | 'speech' | 'visual' | 'hearing' | 'motor'> }>> {
    try {
      // Analyze user interaction patterns to suggest accessibility needs
      const needs: Array<'dyslexia' | 'cognitive' | 'speech' | 'visual' | 'hearing' | 'motor'> = [];

      // Get user settings to see if they've already configured accessibility
      const settingsResult = await this.getSettings(userId, context);
      if (settingsResult.success && settingsResult.data) {
        const settings = settingsResult.data;
        
        // Detect based on existing settings
        if (settings.dyslexiaFont || settings.colorOverlay !== 'none') {
          needs.push('dyslexia');
        }
        if (settings.simplifiedLanguage || settings.stepByStepGuidance) {
          needs.push('cognitive');
        }
        if (settings.textToSpeech || settings.speechToText) {
          needs.push('speech');
        }
        if (settings.screenReader || settings.highContrast || settings.fontSize !== 'medium') {
          needs.push('visual');
        }
        if (settings.captions || settings.visualAlerts) {
          needs.push('hearing');
        }
        if (settings.keyboardNavigation || settings.alternativeInput) {
          needs.push('motor');
        }
      }

      // Analyze interaction patterns via analytics
      try {
        const analyticsResult = await this.executeViaSutradhar(
          'data-agent',
          'query',
          {
            path: 'learningAnalytics:getUserAnalytics',
            args: { userId, limit: 100 }
          },
          context
        );

        if (analyticsResult.success && analyticsResult.data) {
          const analytics = (analyticsResult.data || []) as LearningAnalytics[];
          
          // Analyze patterns
          const avgTimePerTask = analytics.reduce((sum, a) => sum + (a.timeSpent || 0), 0) / analytics.length;
          const errorRate = analytics.filter(a => (a.errors || 0) > 0).length / analytics.length;
          const textInputUsage = analytics.filter(a => a.inputMethod === 'text').length / analytics.length;
          const voiceInputUsage = analytics.filter(a => a.inputMethod === 'voice').length / analytics.length;

          // Heuristic-based detection
          if (avgTimePerTask > 300000 && errorRate > 0.3) { // 5+ minutes per task, 30%+ errors
            if (!needs.includes('cognitive')) needs.push('cognitive');
          }
          if (textInputUsage < 0.3 && voiceInputUsage > 0.5) { // Low text, high voice
            if (!needs.includes('speech')) needs.push('speech');
          }
          if (errorRate > 0.4 && avgTimePerTask > 600000) { // High errors, 10+ min per task
            if (!needs.includes('dyslexia')) needs.push('dyslexia');
          }
        }
      } catch (analyticsError: unknown) {
        // Non-fatal - continue without analytics
        log.warn('Failed to analyze user patterns for accessibility needs', { error: getErrorMessage(analyticsError), userId, ...this.getLogContext(context) });
      }

      // Use LLM to analyze if we have interaction data
      if (needs.length === 0) {
        try {
          const llmResult = await this.executeViaSutradhar(
            'llm-agent',
            'chat',
            {
              system: 'You are an accessibility expert. Analyze user interaction patterns and suggest accessibility needs.',
              user: `Based on user ID ${userId}, suggest accessibility needs. Return JSON: {"needs": ["dyslexia"|"cognitive"|"speech"|"visual"|"hearing"|"motor"]}`,
              provider: 'openai',
              model: 'gpt-4o-mini'
            },
            context
          );

          if (llmResult.success && llmResult.data) {
            const text = llmResult.data.text || '{}';
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { needs: [] };
            if (result.needs && Array.isArray(result.needs)) {
              needs.push(...result.needs.filter((n: string) => 
                ['dyslexia', 'cognitive', 'speech', 'visual', 'hearing', 'motor'].includes(n)
              ));
            }
          }
        } catch (llmError: unknown) {
          // Non-fatal - continue without LLM analysis
          log.warn('Failed to use LLM for accessibility needs detection', { error: getErrorMessage(llmError), userId, ...this.getLogContext(context) });
        }
      }

      return this.success({ needs: Array.from(new Set(needs)) }); // Remove duplicates
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to detect needs');
      log.error('Failed to detect accessibility needs', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Apply accessibility adaptations to agent responses
   */
  async adaptAgentResponse(
    response: string,
    userId: string,
    agentName: string,
    context?: AgentContext
  ): Promise<AgentResult<{
    adaptedResponse: string;
    audioUrl?: string;
    adaptations: string[];
  }>> {
    try {
      const adaptResult = await this.adaptContent(response, userId, 'general', context);
      
      if (!adaptResult.success || !adaptResult.data) {
        return this.error('Failed to adapt response');
      }

      return this.success({
        adaptedResponse: adaptResult.data.adaptedContent,
        audioUrl: adaptResult.data.audioUrl,
        adaptations: adaptResult.data.adaptations,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to adapt agent response');
      log.error('Failed to adapt agent response', { error: errorMessage, userId, agentName, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

