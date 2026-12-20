/**
 * Voice Agent - Optimus Layer
 * Integrates with Sutradhar voice agent and tutoring agent
 * Handles voice interactions: explaining pages, solving doubts, sending notifications
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { TutoringAgent } from './tutoring-agent';
import { NotificationAgent } from './notification-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

interface VoiceContext extends AgentContext {
  lessonId?: string;
  courseSlug?: string;
  pageUrl?: string;
  pageContent?: string;
}

export class VoiceAgent extends BaseAgent {
  private tutoringAgent: TutoringAgent;
  private notificationAgent: NotificationAgent;

  constructor(
    sutradharClient: SutradharClient,
    sentinel?: SentinelService,
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null,
    tutoringAgent?: TutoringAgent,
    notificationAgent?: NotificationAgent
  ) {
    super('VoiceAgent', 'Voice interaction agent for explaining pages, solving doubts, and sending notifications', sutradharClient, sentinel, accessibilityAgent, repositories);
    
    // Initialize tutoring and notification agents if not provided
    this.tutoringAgent = tutoringAgent || new TutoringAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
    this.notificationAgent = notificationAgent || new NotificationAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Explain a page using voice (TTS)
   */
  async explainPage(
    pageContent: string,
    pageUrl?: string,
    context?: VoiceContext
  ): Promise<AgentResult<{ explanation: string; audioUrl?: string }>> {
    try {
      // Use tutoring agent to generate explanation
      const explanationPrompt = `Please explain the following page content in a clear, educational manner suitable for students. Keep it concise (2-3 minutes when spoken) and focus on key concepts:

${pageContent.substring(0, 3000)}

Provide a clear, engaging explanation that helps students understand the main concepts.`;

      const tutoringResult = await this.tutoringAgent.answer(explanationPrompt, {
        ...context,
        courseSlug: context?.courseSlug,
        lessonId: context?.lessonId,
      });

      if (!tutoringResult.success || !tutoringResult.data) {
        return this.error(tutoringResult.error || 'Failed to generate explanation');
      }

      const explanation = tutoringResult.data.answer || '';

      // Generate TTS audio using voice agent
      let audioUrl: string | undefined;
      try {
        const ttsResult = await this.executeViaSutradhar(
          'voice-agent',
          'synthesize',
          {
            text: explanation,
            voice: 'alloy',
            language: 'en-US',
            roomId: context?.sessionId,
            participantId: context?.userId,
          },
          context
        );

        if (ttsResult.success && ttsResult.data?.audioUrl) {
          audioUrl = ttsResult.data.audioUrl;
        }
      } catch (error) {
        log.warn('Failed to generate TTS audio, returning text only', { error: getErrorMessage(error), ...this.getLogContext(context) });
      }

      return this.success({
        explanation,
        audioUrl,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to explain page');
      log.error('Failed to explain page', { error: errorMessage, pageUrl, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Solve a doubt using voice (STT input, TTS output)
   */
  async solveDoubt(
    audioData: string, // Base64 encoded audio
    audioUrl?: string,
    context?: VoiceContext
  ): Promise<AgentResult<{ answer: string; audioUrl?: string }>> {
    try {
      // First, transcribe the audio using voice agent
      const sttResult = await this.executeViaSutradhar(
        'voice-agent',
        'transcribe',
        {
          audioData,
          audioUrl,
          language: 'en-US',
          roomId: context?.sessionId,
          participantId: context?.userId,
        },
        context
      );

      if (!sttResult.success || !sttResult.data) {
        return this.error(sttResult.error || 'Failed to transcribe audio');
      }

      const question = sttResult.data.text || '';

      if (!question.trim()) {
        return this.error('No speech detected in audio');
      }

      // Use tutoring agent to answer the question
      const tutoringResult = await this.tutoringAgent.answer(question, {
        ...context,
        courseSlug: context?.courseSlug,
        lessonId: context?.lessonId,
      });

      if (!tutoringResult.success || !tutoringResult.data) {
        return this.error(tutoringResult.error || 'Failed to answer question');
      }

      const answer = tutoringResult.data.answer || '';

      // Generate TTS audio for the answer
      let answerAudioUrl: string | undefined;
      try {
        const ttsResult = await this.executeViaSutradhar(
          'voice-agent',
          'synthesize',
          {
            text: answer,
            voice: 'alloy',
            language: 'en-US',
            roomId: context?.sessionId,
            participantId: context?.userId,
          },
          context
        );

        if (ttsResult.success && ttsResult.data?.audioUrl) {
          answerAudioUrl = ttsResult.data.audioUrl;
        }
      } catch (error) {
        log.warn('Failed to generate TTS audio for answer, returning text only', { error: getErrorMessage(error), ...this.getLogContext(context) });
      }

      return this.success({
        answer,
        audioUrl: answerAudioUrl,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to solve doubt');
      log.error('Failed to solve doubt', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Send Slack notification via voice command
   */
  async sendSlackNotification(
    message: string,
    channelId?: string,
    context?: VoiceContext
  ): Promise<AgentResult<{ messageId: string }>> {
    try {
      const result = await this.notificationAgent.sendSlackMessage(
        message,
        channelId,
        context
      );

      if (!result.success) {
        return this.error(result.error || 'Failed to send Slack notification');
      }

      return this.success({
        messageId: result.data?.messageId || 'unknown',
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to send Slack notification');
      log.error('Failed to send Slack notification', { error: errorMessage, channelId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Handle voice command (intent detection and routing)
   */
  async handleVoiceCommand(
    audioData: string,
    audioUrl?: string,
    context?: VoiceContext
  ): Promise<AgentResult<{ intent: string; response: string; audioUrl?: string }>> {
    try {
      // Transcribe audio
      const sttResult = await this.executeViaSutradhar(
        'voice-agent',
        'transcribe',
        {
          audioData,
          audioUrl,
          language: 'en-US',
          roomId: context?.sessionId,
          participantId: context?.userId,
        },
        context
      );

      if (!sttResult.success || !sttResult.data) {
        return this.error(sttResult.error || 'Failed to transcribe audio');
      }

      const command = sttResult.data.text || '';

      if (!command.trim()) {
        return this.error('No speech detected in audio');
      }

      // Detect intent using LLM
      const intentPrompt = `Analyze the following voice command and determine the intent:

Command: "${command}"

Possible intents:
1. "explain" - User wants to explain the current page
2. "doubt" or "question" - User has a question/doubt about the lesson
3. "slack" - User wants to send a Slack notification
4. "unknown" - Intent cannot be determined

Respond ONLY with a JSON object:
{
  "intent": "explain|doubt|slack|unknown",
  "message": "extracted message or question"
}`;

      const intentResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an intent classifier. Respond only with valid JSON.',
          user: intentPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!intentResult.success || !intentResult.data) {
        return this.error('Failed to detect intent');
      }

      let intentData: any;
      try {
        const text = intentResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        intentData = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (e) {
        intentData = { intent: 'doubt', message: command };
      }

      const intent = intentData.intent || 'doubt';
      const message = intentData.message || command;

      // Route to appropriate handler
      let response = '';
      let responseAudioUrl: string | undefined;

      switch (intent) {
        case 'explain': {
          if (!context?.pageContent) {
            response = 'I need page content to explain. Please provide the page content.';
          } else {
            const explainResult = await this.explainPage(context.pageContent, context.pageUrl, context);
            if (explainResult.success && explainResult.data) {
              response = explainResult.data.explanation;
              responseAudioUrl = explainResult.data.audioUrl;
            } else {
              response = explainResult.error || 'Failed to explain page';
            }
          }
          break;
        }

        case 'doubt':
        case 'question': {
          const doubtResult = await this.solveDoubt('', '', { ...context });
          // Re-use the transcribed question
          const questionResult = await this.tutoringAgent.answer(message, context);
          if (questionResult.success && questionResult.data) {
            response = questionResult.data.answer;
            // Generate TTS
            const ttsResult = await this.executeViaSutradhar(
              'voice-agent',
              'synthesize',
              {
                text: response,
                voice: 'alloy',
                language: 'en-US',
              },
              context
            );
            if (ttsResult.success && ttsResult.data?.audioUrl) {
              responseAudioUrl = ttsResult.data.audioUrl;
            }
          } else {
            response = questionResult.error || 'Failed to answer question';
          }
          break;
        }

        case 'slack': {
          const slackResult = await this.sendSlackNotification(message, undefined, context);
          if (slackResult.success) {
            response = `Slack notification sent successfully! Message ID: ${slackResult.data?.messageId}`;
          } else {
            response = slackResult.error || 'Failed to send Slack notification';
          }
          // Generate TTS for response
          const ttsResult = await this.executeViaSutradhar(
            'voice-agent',
            'synthesize',
            {
              text: response,
              voice: 'alloy',
              language: 'en-US',
            },
            context
          );
          if (ttsResult.success && ttsResult.data?.audioUrl) {
            responseAudioUrl = ttsResult.data.audioUrl;
          }
          break;
        }

        default: {
          response = 'I didn\'t understand that command. Please try asking a question, requesting an explanation, or sending a Slack notification.';
          // Generate TTS
          const ttsResult = await this.executeViaSutradhar(
            'voice-agent',
            'synthesize',
            {
              text: response,
              voice: 'alloy',
              language: 'en-US',
            },
            context
          );
          if (ttsResult.success && ttsResult.data?.audioUrl) {
            responseAudioUrl = ttsResult.data.audioUrl;
          }
        }
      }

      return this.success({
        intent,
        response,
        audioUrl: responseAudioUrl,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to handle voice command');
      log.error('Failed to handle voice command', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

