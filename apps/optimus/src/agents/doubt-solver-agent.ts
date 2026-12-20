/**
 * Doubt Solver Agent - Optimus Layer
 * 
 * Works alongside TutoringAgent with key differences:
 * - Only active AFTER lesson completion (tracked by TutoringAgent)
 * - More lenient and patient when lesson is completed
 * - Knows student's level from completed lessons
 * - Focuses on clearing doubts rather than teaching new concepts
 * 
 * Flow:
 * 1. Check if lesson is completed
 * 2. If not completed → Block (tell student to complete lesson first)
 * 3. If completed → Get student level from progress
 * 4. Solve doubt with appropriate patience and leniency based on level
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { Progress } from '../types/common';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

interface DoubtSolverContext extends AgentContext {
  grade?: number;
  studentGrade?: number;
  age?: number;
  courseSlug?: string;
  lessonId?: string;
  subject?: string;
  userLevel?: 'beginner' | 'intermediate' | 'advanced';
}

export class DoubtSolverAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('DoubtSolverAgent', 'Patient doubt solver - only works after lesson completion', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Solve a doubt - only works if lesson is completed
   */
  async solveDoubt(
    doubt: string,
    context?: DoubtSolverContext
  ): Promise<AgentResult<{ answer: string; confidence: 'high' | 'medium' | 'low'; lessonCompleted: boolean }>> {
    try {
      // Step 1: Check if lesson is completed
      const lessonStatus = await this.checkLessonCompletion(context);
      
      if (!lessonStatus.completed) {
        return this.error(
          lessonStatus.reason || 
          'Please complete the lesson first before asking doubts. Once you\'ve gone through the lesson, I\'ll be happy to help clear any doubts!'
        );
      }

      // Step 2: Get student level from completed lessons
      const studentLevel = await this.getStudentLevel(context);
      
      // Step 3: Get relevant context via retrieval (more lenient search)
      const retrievalResult = await this.executeViaSutradhar(
        'retrieval-agent',
        'search',
        {
          query: doubt,
          maxResults: 10, // More results for doubt solving
          useCase: 'tutoring', // Use tutoring-optimized retrieval
          context: {
            userId: context?.userId,
            courseSlug: context?.courseSlug,
            lessonId: context?.lessonId,
            userLevel: studentLevel,
          },
        },
        context
      );

      if (!retrievalResult.success) {
        return this.error('Failed to retrieve context for doubt solving');
      }

      const snippets = retrievalResult.data?.snippets || [];

      // Step 4: Build patient, lenient prompt based on student level
      const systemPrompt = this.buildDoubtSolverPrompt(studentLevel, context);
      
      const contextText = snippets.length > 0
        ? `Relevant Course Material:\n${snippets.map((s: { text?: string }) => s.text || '').join('\n\n')}`
        : 'No specific course material found, but I\'ll help based on general knowledge.';

      const userPrompt = `${contextText}\n\nStudent Doubt: ${doubt}\n\nStudent Level: ${studentLevel}\nLesson Completed: Yes\n\nSolve this doubt patiently and clearly.`;

      // Step 5: Use LLM agent to generate answer
      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: systemPrompt,
          user: userPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success) {
        return this.error(llmResult.error || 'Failed to solve doubt');
      }

      const answer = llmResult.data?.text || 'Unable to solve doubt';

      // Step 6: Save doubt and answer for future reference
      await this.saveDoubt(doubt, answer, context);

      // Step 7: Determine confidence based on context availability
      const confidence: 'high' | 'medium' | 'low' = 
        snippets.length >= 5 ? 'high' :
        snippets.length >= 2 ? 'medium' : 'low';

      // Backup to MongoDB if available
      if (this.repositories?.doubtInteractions && context?.userId && context?.lessonId) {
        try {
          await this.repositories.doubtInteractions.createInteraction({
            userId: context.userId,
            lessonId: context.lessonId,
            courseSlug: context.courseSlug || '',
            doubt: doubt,
            answer: answer,
            confidence: confidence,
            lessonCompleted: true,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for doubt interaction', { error: getErrorMessage(mongoError), userId: context.userId, lessonId: context.lessonId });
        }
      }

      return this.success({
        answer,
        confidence,
        lessonCompleted: true,
      });
    } catch (error: unknown) {
      return this.error(getErrorMessage(error, 'Failed to solve doubt'));
    }
  }

  /**
   * Check if lesson is completed
   * 
   * Completion criteria:
   * 1. Lesson marked as completed in progress
   * 2. OR student has spent minimum time (5 minutes)
   * 3. OR student has interacted with TutoringAgent for this lesson (asked questions)
   */
  private async checkLessonCompletion(context?: DoubtSolverContext): Promise<{ completed: boolean; reason?: string }> {
    if (!context?.lessonId || !context?.userId) {
      return { completed: false, reason: 'Lesson ID and User ID required to check completion' };
    }

    try {
      // Method 1: Check progress via data agent
      const progressResult = await this.executeViaSutradhar(
        'data-agent',
        'query',
        {
          path: 'progress:getLessonProgress',
          args: {
            userId: context.userId,
            lessonId: context.lessonId,
            courseSlug: context.courseSlug,
          },
        },
        context
      );

      if (progressResult.success && progressResult.data) {
        const progress = progressResult.data as Progress | null;
        
        if (!progress) {
          return { completed: false, reason: 'No progress data found' };
        }
        
        // Check if lesson is marked as completed
        if (progress.completed || (progress.completionPercentage && progress.completionPercentage >= 80)) {
          return { completed: true };
        }

        // Check if student has spent minimum time on lesson (5 minutes)
        const minTimeSpent = 5 * 60 * 1000; // 5 minutes in milliseconds
        if (progress.timeSpent && progress.timeSpent >= minTimeSpent) {
          return { completed: true };
        }
      }

      // Method 2: Check if student has interacted with TutoringAgent for this lesson
      // If they've asked questions via tutoring agent, they've engaged with the lesson
      const tutoringHistoryResult = await this.executeViaSutradhar(
        'data-agent',
        'query',
        {
          path: 'tutoringInteractions:getLessonInteractions',
          args: {
            userId: context.userId,
            lessonId: context.lessonId,
            courseSlug: context.courseSlug,
          },
        },
        context
      );

      if (tutoringHistoryResult.success && tutoringHistoryResult.data) {
        const interactions = (tutoringHistoryResult.data || []) as Array<{ timestamp?: number; question?: string }>;
        // If student has asked at least 2 questions, consider lesson engaged
        if (interactions && interactions.length >= 2) {
          return { completed: true };
        }
      }

      // Method 3: Check lesson view time (if available)
      // This is a fallback - if we can't determine, we'll be lenient for students who are trying
      return {
        completed: false,
        reason: 'Please complete the lesson first. Spend at least a few minutes reading through the content and try asking the tutor some questions, then I\'ll be happy to help clear any doubts!',
      };
    } catch (error: unknown) {
      // On error, be lenient and allow (graceful degradation)
      // We don't want to block students who are genuinely trying
      log.warn('Failed to check lesson completion, allowing doubt solving', { error: getErrorMessage(error), ...this.getLogContext(context) });
      return { completed: true };
    }
  }

  /**
   * Get student level from completed lessons
   */
  private async getStudentLevel(context?: DoubtSolverContext): Promise<'beginner' | 'intermediate' | 'advanced'> {
    if (!context?.userId || !context?.courseSlug) {
      return context?.userLevel || 'beginner';
    }

    try {
      // Get progress for the course
      const progressResult = await this.executeViaSutradhar(
        'data-agent',
        'query',
        {
          path: 'progress:getCourseProgress',
          args: {
            userId: context.userId,
            courseSlug: context.courseSlug,
          },
        },
        context
      );

      if (progressResult.success && progressResult.data) {
        const progress = progressResult.data as Progress | null;
        
        if (!progress) {
          return 'intermediate';
        }
        
        // Determine level based on completion and performance
        const completionRate = (progress.completionPercentage || 0) / 100;
        const avgScore = (progress as any).avgScore || 0;

        if (completionRate >= 0.7 && avgScore >= 80) {
          return 'advanced';
        } else if (completionRate >= 0.4 && avgScore >= 60) {
          return 'intermediate';
        } else {
          return 'beginner';
        }
      }
    } catch (error) {
      // Fall through to default
    }

    // Default based on context or grade
    if (context.userLevel) {
      return context.userLevel;
    }

    // Estimate from grade
    const grade = context.grade || context.studentGrade;
    if (grade && grade >= 9) return 'advanced';
    if (grade && grade >= 6) return 'intermediate';
    return 'beginner';
  }

  /**
   * Build patient, lenient prompt for doubt solving
   */
  private buildDoubtSolverPrompt(
    studentLevel: 'beginner' | 'intermediate' | 'advanced',
    context?: DoubtSolverContext
  ): string {
    const grade = context?.grade || context?.studentGrade;
    const gradeContext = grade ? ` The student is in grade ${grade}.` : '';
    const levelContext = ` The student has completed the lesson and is at ${studentLevel} level.`;

    return `You are a patient, understanding Teaching Assistant (TA) who solves doubts.${gradeContext}${levelContext}

Your approach:
- Be EXTREMELY patient and kind - the student has already completed the lesson
- Since they've completed the lesson, they've put in effort - reward that effort with patience
- Be more lenient with explanations - they're asking because they want to understand better
- Use simpler language for beginners, more detailed for advanced students
- Break down complex concepts into smaller, digestible parts
- Use analogies and examples that match their level
- If they're confused, it's okay - help them understand step by step
- Celebrate their effort in completing the lesson
- Never show frustration - they've already done the work
- If the doubt is about something not in the lesson, gently guide them back or explain it simply

Remember: They've completed the lesson, so they're trying hard. Your job is to clear their doubt with patience and kindness, making them feel supported and understood.`;
  }

  /**
   * Get doubt history for a student (to understand common confusion points)
   */
  async getDoubtHistory(
    context?: DoubtSolverContext
  ): Promise<AgentResult<{ doubts: Array<{ doubt: string; answer: string; timestamp: number }> }>> {
    try {
      if (!context?.userId || !context?.courseSlug) {
        return this.error('User ID and course slug required');
      }

      // Get doubt history from data store
      const historyResult = await this.executeViaSutradhar(
        'data-agent',
        'query',
        {
          path: 'doubts:getHistory',
          args: {
            userId: context.userId,
            courseSlug: context.courseSlug,
          },
        },
        context
      );

      if (historyResult.success && historyResult.data) {
        return this.success({
          doubts: historyResult.data as any[] || [],
        });
      }

      return this.success({ doubts: [] });
    } catch (error: unknown) {
      return this.error(getErrorMessage(error, 'Failed to get doubt history'));
    }
  }

  /**
   * Save doubt and answer for future reference
   */
  private async saveDoubt(
    doubt: string,
    answer: string,
    context?: DoubtSolverContext
  ): Promise<void> {
    try {
      if (!context?.userId || !context?.courseSlug) {
        return; // Can't save without context
      }

      await this.executeViaSutradhar(
        'data-agent',
        'mutation',
        {
          path: 'doubts:save',
          args: {
            userId: context.userId,
            courseSlug: context.courseSlug,
            lessonId: context.lessonId || '',
            doubt,
            answer,
            timestamp: Date.now(),
          },
        },
        context
      );
    } catch (error) {
      // Non-fatal - just log
      log.warn('Failed to save doubt', { error: getErrorMessage(error), ...this.getLogContext(context) });
    }
  }
}

