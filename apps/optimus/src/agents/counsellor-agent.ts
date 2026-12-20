/**
 * Counsellor Agent - Optimus Layer
 * 
 * Handles student anxiety, panic, and emotional support
 * - Detects panic/anxiety in student messages
 * - Provides empathetic, calming guidance
 * - Uses PII agent to anonymize sensitive interactions
 * - Maintains privacy and confidentiality
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

interface CounsellorContext extends AgentContext {
  grade?: number;
  studentGrade?: number;
  age?: number;
  previousInteractions?: number;
  urgencyLevel?: 'low' | 'medium' | 'high' | 'critical';
}

export class CounsellorAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('CounsellorAgent', 'Empathetic counsellor for student anxiety and panic support', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Handle student message - detect anxiety/panic and provide support
   */
  async handleMessage(
    message: string,
    context?: CounsellorContext
  ): Promise<AgentResult<{
    response: string;
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
    detectedAnxiety: boolean;
    recommendations: string[];
    anonymizedMessage?: string;
  }>> {
    try {
      // Step 1: Anonymize PII before processing
      const anonymizeResult = await this.executeViaSutradhar(
        'pii-agent',
        'anonymize',
        {
          text: message,
        },
        context
      );

      const anonymizedMessage = anonymizeResult.success && anonymizeResult.data
        ? anonymizeResult.data.anonymizedText
        : message;

      // Step 2: Detect anxiety/panic level
      const anxietyDetection = await this.detectAnxiety(anonymizedMessage, context);

      // Step 3: Generate empathetic response based on anxiety level
      const response = await this.generateResponse(
        anonymizedMessage,
        anxietyDetection.urgencyLevel,
        anxietyDetection.detectedAnxiety,
        context
      );

      // Step 4: Generate recommendations
      const recommendations = await this.generateRecommendations(
        anxietyDetection.urgencyLevel,
        anxietyDetection.detectedAnxiety,
        context
      );

      // Step 5: Save anonymized interaction (for privacy)
      if (context?.userId) {
        await this.saveAnonymizedInteraction(
          anonymizedMessage,
          response,
          anxietyDetection.urgencyLevel,
          context
        );
      }

      return this.success({
        response,
        urgencyLevel: anxietyDetection.urgencyLevel,
        detectedAnxiety: anxietyDetection.detectedAnxiety,
        recommendations,
        anonymizedMessage,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to handle message');
      return this.error(errorMessage);
    }
  }

  /**
   * Detect anxiety and panic in message
   */
  private async detectAnxiety(
    message: string,
    context?: CounsellorContext
  ): Promise<{ detectedAnxiety: boolean; urgencyLevel: 'low' | 'medium' | 'high' | 'critical' }> {
    try {
      const detectionPrompt = `Analyze the following student message for signs of anxiety, panic, stress, or emotional distress.

Message: "${message}"

Detect:
1. Panic indicators: "can't", "overwhelmed", "panic", "freaking out", "too much", "impossible", "stuck", "help"
2. Anxiety indicators: "worried", "nervous", "scared", "afraid", "anxious", "stressed"
3. Urgency indicators: "urgent", "emergency", "now", "immediately", "desperate"
4. Emotional distress: crying, frustration, hopelessness, giving up

Determine urgency level:
- "critical": Immediate danger, self-harm mentions, severe panic
- "high": Strong panic, overwhelming anxiety, urgent distress
- "medium": Moderate anxiety, stress, worry
- "low": Mild concern, general questions

Return ONLY a JSON object:
{
  "detectedAnxiety": true|false,
  "urgencyLevel": "low|medium|high|critical",
  "indicators": ["list of detected indicators"]
}`;

      const result = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an anxiety detection system. Return only valid JSON.',
          user: detectionPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!result.success || !result.data) {
        // Fallback: simple keyword detection
        return this.fallbackAnxietyDetection(message);
      }

      try {
        const text = result.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const detection = JSON.parse(jsonMatch ? jsonMatch[0] : text);
        
        return {
          detectedAnxiety: detection.detectedAnxiety || false,
          urgencyLevel: detection.urgencyLevel || 'low',
        };
      } catch (parseError) {
        return this.fallbackAnxietyDetection(message);
      }
    } catch (error) {
      return this.fallbackAnxietyDetection(message);
    }
  }

  /**
   * Fallback anxiety detection using keywords
   */
  private fallbackAnxietyDetection(message: string): {
    detectedAnxiety: boolean;
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
  } {
    const lowerMessage = message.toLowerCase();

    // Critical indicators
    const criticalKeywords = ['self-harm', 'suicide', 'end it', 'kill myself', 'hurt myself'];
    if (criticalKeywords.some((kw) => lowerMessage.includes(kw))) {
      return { detectedAnxiety: true, urgencyLevel: 'critical' };
    }

    // High urgency
    const highKeywords = ['panic', 'freaking out', 'overwhelmed', 'can\'t do this', 'impossible', 'stuck', 'help me'];
    if (highKeywords.some((kw) => lowerMessage.includes(kw))) {
      return { detectedAnxiety: true, urgencyLevel: 'high' };
    }

    // Medium urgency
    const mediumKeywords = ['worried', 'nervous', 'anxious', 'stressed', 'scared', 'afraid'];
    if (mediumKeywords.some((kw) => lowerMessage.includes(kw))) {
      return { detectedAnxiety: true, urgencyLevel: 'medium' };
    }

    // Low urgency
    const lowKeywords = ['concerned', 'unsure', 'confused', 'question'];
    if (lowKeywords.some((kw) => lowerMessage.includes(kw))) {
      return { detectedAnxiety: true, urgencyLevel: 'low' };
    }

    return { detectedAnxiety: false, urgencyLevel: 'low' };
  }

  /**
   * Generate empathetic response
   */
  private async generateResponse(
    message: string,
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical',
    detectedAnxiety: boolean,
    context?: CounsellorContext
  ): Promise<string> {
    const grade = context?.grade || context?.studentGrade;
    const gradeContext = grade ? ` The student is in grade ${grade}.` : '';

    const systemPrompt = `You are a compassionate, empathetic school counsellor.${gradeContext}

Your approach:
- Be EXTREMELY calm, patient, and understanding
- Never dismiss or minimize their feelings
- Validate their emotions ("It's okay to feel this way")
- Use calming, reassuring language
- Break down overwhelming situations into manageable steps
- Offer practical, age-appropriate coping strategies
- For critical situations, provide immediate support and resources
- Never promise outcomes you can't guarantee
- Encourage them to take deep breaths
- Remind them they're not alone

Urgency Level: ${urgencyLevel}
${urgencyLevel === 'critical' ? '⚠️ CRITICAL: Provide immediate support and crisis resources. Encourage contacting a trusted adult or crisis hotline.' : ''}
${urgencyLevel === 'high' ? '⚠️ HIGH: Provide strong emotional support and calming techniques.' : ''}

Remember: Your calm presence can help them feel safe.`;

    const userPrompt = `Student message: "${message}"

Provide a compassionate, empathetic response that:
1. Validates their feelings
2. Offers calm reassurance
3. Provides practical coping strategies
4. Encourages them to take things one step at a time
${urgencyLevel === 'critical' ? '5. Provides crisis resources and encourages contacting a trusted adult' : ''}

Keep the response warm, supportive, and age-appropriate.`;

    const result = await this.executeViaSutradhar(
      'llm-agent',
      'chat',
      {
        system: systemPrompt,
        user: userPrompt,
        provider: 'openai',
        model: 'gpt-4o-mini',
      },
      context
    );

    if (!result.success || !result.data) {
      return this.fallbackResponse(urgencyLevel);
    }

    return result.data.text || this.fallbackResponse(urgencyLevel);
  }

  /**
   * Fallback response templates
   */
  private fallbackResponse(urgencyLevel: 'low' | 'medium' | 'high' | 'critical'): string {
    const responses = {
      critical: `I'm here with you, and I want to make sure you're safe. Your feelings are valid, and it's important that you talk to someone you trust right now - a parent, teacher, or counselor. You can also reach out to a crisis hotline at 988 (in the US) or your local emergency services. You don't have to go through this alone.`,
      high: `I hear you, and I want you to know that your feelings are completely valid. It's okay to feel overwhelmed - many students feel this way. Let's take a deep breath together. Can you try breathing in for 4 counts, holding for 4, and breathing out for 4? Sometimes breaking things down into smaller steps can help. What's one small thing you can do right now?`,
      medium: `Thank you for sharing how you're feeling. It's completely normal to feel worried or stressed sometimes. Remember, you're not alone in this. Let's think about what might help you feel a bit better. Sometimes talking it through or taking a short break can make a difference.`,
      low: `I'm here to listen and help. It sounds like you might be feeling a bit concerned, and that's okay. Sometimes just talking about what's on your mind can help. What would you like to explore together?`,
    };

    return responses[urgencyLevel];
  }

  /**
   * Generate recommendations based on anxiety level
   */
  private async generateRecommendations(
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical',
    detectedAnxiety: boolean,
    context?: CounsellorContext
  ): Promise<string[]> {
    const recommendations: string[] = [];

    if (urgencyLevel === 'critical') {
      recommendations.push('Contact a trusted adult immediately (parent, teacher, counselor)');
      recommendations.push('Reach out to a crisis hotline: 988 (US) or your local emergency services');
      recommendations.push('You are not alone - there are people who want to help');
    } else if (urgencyLevel === 'high') {
      recommendations.push('Take deep breaths: In for 4, hold for 4, out for 4');
      recommendations.push('Take a short break - step away for a few minutes');
      recommendations.push('Break the task into smaller, manageable steps');
      recommendations.push('Consider talking to a teacher or counselor');
    } else if (urgencyLevel === 'medium') {
      recommendations.push('Practice deep breathing exercises');
      recommendations.push('Take one step at a time - you don\'t have to do everything at once');
      recommendations.push('Remember that it\'s okay to ask for help');
      recommendations.push('Consider taking a short break to clear your mind');
    } else {
      recommendations.push('Take things one step at a time');
      recommendations.push('Remember that learning is a process - it\'s okay to make mistakes');
      recommendations.push('Don\'t hesitate to ask questions when you need help');
    }

    return recommendations;
  }

  /**
   * Save anonymized interaction (privacy-preserving)
   */
  private async saveAnonymizedInteraction(
    anonymizedMessage: string,
    response: string,
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical',
    context?: CounsellorContext
  ): Promise<void> {
    try {
      if (!context?.userId) {
        return;
      }

      // Try Convex first, fallback to MongoDB
      await this.executeViaSutradhar(
        'data-agent',
        'mutation',
        {
          path: 'counsellorInteractions:save',
          args: {
            userId: context.userId,
            anonymizedMessage,
            response,
            urgencyLevel,
            timestamp: Date.now(),
          },
        },
        context
      );
      
      // Backup to MongoDB if available
      if (this.repositories?.counsellorInteractions) {
        try {
          await this.repositories.counsellorInteractions.createInteraction({
            userId: context.userId,
            anonymizedMessage,
            response,
            urgencyLevel,
            detectedAnxiety: urgencyLevel === 'high' || urgencyLevel === 'critical',
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for counsellor interaction', { error: getErrorMessage(mongoError), userId: context.userId });
        }
      }
    } catch (error) {
      // Non-fatal - just log
      const userId = context?.userId || 'unknown';
      log.warn('Failed to save counsellor interaction', { error: getErrorMessage(error), userId, ...this.getLogContext(context) });
      
      // Try MongoDB as backup if Convex failed
      if (this.repositories?.counsellorInteractions && context?.userId) {
        try {
          await this.repositories.counsellorInteractions.createInteraction({
            userId: context.userId,
            anonymizedMessage,
            response,
            urgencyLevel,
            detectedAnxiety: urgencyLevel === 'high' || urgencyLevel === 'critical',
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup also failed for counsellor interaction', { error: getErrorMessage(mongoError), userId });
        }
      }
    }
  }

  /**
   * Get interaction history (anonymized)
   */
  async getHistory(
    context?: CounsellorContext
  ): Promise<AgentResult<Array<{
    anonymizedMessage: string;
    response: string;
    urgencyLevel: string;
    timestamp: number;
  }>>> {
    try {
      if (!context?.userId) {
        return this.error('User ID required');
      }

      const result = await this.executeViaSutradhar(
        'data-agent',
        'query',
        {
          path: 'counsellorInteractions:getHistory',
          args: {
            userId: context.userId,
          },
        },
        context
      );

      if (result.success && result.data) {
        const data = Array.isArray(result.data) ? result.data : [];
        return this.success(data.map((item: any) => ({
          anonymizedMessage: item.anonymizedMessage || '',
          response: item.response || '',
          urgencyLevel: item.urgencyLevel || 'low',
          timestamp: item.timestamp || Date.now(),
        })));
      }

      return this.success([]);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get history');
      return this.error(errorMessage);
    }
  }
}

