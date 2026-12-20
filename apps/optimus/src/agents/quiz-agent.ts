/**
 * Quiz Agent - Optimus Layer
 * Uses Sutradhar orchestrator for data operations
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { Quiz } from '../types/common';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface QuizAttempt {
  userId: string;
  quizId: string;
  answers: Record<string, number>;
  startedAt: number;
  finishedAt: number;
}

export interface QuizResult {
  score: number;
  total: number;
  passed: boolean;
}

export class QuizAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('QuizAgent', 'Manages quizzes and quiz attempts', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Get quiz by ID
   */
  async getQuiz(quizId: string, context?: AgentContext): Promise<AgentResult<Quiz>> {
    try {
      // Try Convex first, fallback to MongoDB
      let quiz: Quiz | null = null;
      
      const convexQuiz = await this.convexQuery('quizzes:get', { quizId: quizId }, context) as Quiz | null;
      if (convexQuiz) {
        quiz = convexQuiz;
        
        // Backup to MongoDB if available
        if (this.repositories?.quizzes) {
          try {
            const existing = await this.repositories.quizzes.findByQuizId(quizId);
            if (!existing) {
              // Quiz doesn't exist in MongoDB, create backup
              await this.repositories.quizzes.upsertQuiz(
                convexQuiz.courseSlug,
                convexQuiz.id,
                {
                  title: convexQuiz.title,
                  questions: convexQuiz.questions,
                }
              );
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for quiz query', { error: getErrorMessage(mongoError), quizId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.quizzes) {
          try {
            const mongoQuiz = await this.repositories.quizzes.findByQuizId(quizId);
            if (mongoQuiz) {
              quiz = {
                id: mongoQuiz.quizId || mongoQuiz._id || quizId,
                courseSlug: mongoQuiz.courseSlug,
                title: mongoQuiz.title,
                questions: mongoQuiz.questions,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), quizId });
          }
        }
      }
      
      if (!quiz) {
        return this.error('Quiz not found', ErrorCode.CONTENT_NOT_FOUND, context);
      }
      
      return this.success(quiz);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get quiz');
      log.error('Failed to get quiz', { error: errorMessage, quizId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Submit quiz attempt
   */
  async submitAttempt(attempt: QuizAttempt, context?: AgentContext): Promise<AgentResult<QuizResult>> {
    try {
      // Get quiz first
      const quizResult = await this.getQuiz(attempt.quizId, context);
      if (!quizResult.success || !quizResult.data) {
        return this.error('Quiz not found');
      }
      
      const quiz = quizResult.data as Quiz;
      const questions = quiz.questions || [];
      let correct = 0;
      
      // Calculate score
      for (let i = 0; i < questions.length; i++) {
        const question = questions[i];
        const userAnswer = attempt.answers[i];
        if (question.correctAnswer === userAnswer) {
          correct++;
        }
      }
      
      const score = (correct / questions.length) * 100;
      const maxScore = questions.length * 100;
      const passed = score >= 70; // Default pass score
      
      // Try Convex first, fallback to MongoDB
      await this.convexMutation('quizAttempts:create', {
        ...attempt,
        score,
        passed,
        correct,
        total: questions.length
      });
      
      // Backup to MongoDB if available
      if (this.repositories?.quizAttempts) {
        try {
          await this.repositories.quizAttempts.createAttempt({
            userId: attempt.userId,
            quizId: attempt.quizId,
            score,
            answers: attempt.answers,
            startedAt: attempt.startedAt,
            finishedAt: attempt.finishedAt,
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for quiz attempt save', { error: getErrorMessage(mongoError) });
        }
      }
      
      return this.success({
        score,
        passed,
        correct,
        total: questions.length
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to submit attempt');
      log.error('Failed to submit attempt', { error: errorMessage, quizId: attempt.quizId, userId: attempt.userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get user's quiz attempts
   */
  async getUserAttempts(userId: string, context?: AgentContext): Promise<AgentResult<QuizAttempt[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let attempts: QuizAttempt[] = [];
      
      const convexAttempts = await this.convexQuery('quizAttempts:getByUser', { userId: userId }, context) as QuizAttempt[] | null;
      if (convexAttempts) {
        attempts = convexAttempts;
        
        // Backup to MongoDB if available (no-op for reads, but we could sync)
        if (this.repositories?.quizAttempts) {
          // Read operations don't need backup, but we verify MongoDB is accessible
          try {
            await this.repositories.quizAttempts.findByUser(userId);
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup check failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.quizAttempts) {
          try {
            const mongoAttempts = await this.repositories.quizAttempts.findByUser(userId);
            attempts = mongoAttempts.map(a => {
              const score = a.score || 0;
              return {
                id: a._id || '',
                userId: a.userId,
                quizId: a.quizId,
                answers: a.answers,
                score,
                maxScore: score, // Will be calculated properly in production
                startedAt: a.startedAt,
                finishedAt: a.finishedAt,
              } as QuizAttempt;
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      return this.success(attempts);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get user attempts');
      log.error('Failed to get user attempts', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
