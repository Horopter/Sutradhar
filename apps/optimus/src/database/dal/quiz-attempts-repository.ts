/**
 * Quiz Attempts Repository - Quiz attempt data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface QuizAttemptDocument {
  _id?: string;
  userId: string;
  quizId: string;
  score: number;
  answers: Record<string, string | number>;
  startedAt: number;
  finishedAt: number;
}

export class QuizAttemptsRepository extends BaseRepository<QuizAttemptDocument> {
  constructor(db: Db) {
    super(db, 'quizAttempts');
  }

  /**
   * Find attempts by user
   */
  async findByUser(userId: string): Promise<QuizAttemptDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { finishedAt: -1 } }
    );
  }

  /**
   * Find attempts by quiz
   */
  async findByQuiz(quizId: string): Promise<QuizAttemptDocument[]> {
    return await this.findMany(
      { quizId } as any,
      { sort: { finishedAt: -1 } }
    );
  }

  /**
   * Find attempts by user and quiz
   */
  async findByUserAndQuiz(
    userId: string,
    quizId: string
  ): Promise<QuizAttemptDocument[]> {
    return await this.findMany(
      { userId, quizId } as any,
      { sort: { finishedAt: -1 } }
    );
  }

  /**
   * Find attempts by user and course
   */
  async findByUserAndCourse(
    userId: string,
    courseSlug: string
  ): Promise<QuizAttemptDocument[]> {
    // First get all quiz IDs for the course
    // Note: This requires a join or separate query to quizzes collection
    // For now, we'll return all user attempts and filter in application layer
    // In production, consider denormalizing courseSlug into quizAttempts
    return await this.findByUser(userId);
  }

  /**
   * Get user's best attempt for a quiz
   */
  async getBestAttempt(
    userId: string,
    quizId: string
  ): Promise<QuizAttemptDocument | null> {
    const attempts = await this.findByUserAndQuiz(userId, quizId);
    if (attempts.length === 0) {
      return null;
    }
    return attempts.reduce((best, current) =>
      current.score > best.score ? current : best
    );
  }

  /**
   * Create a new quiz attempt
   */
  async createAttempt(
    data: Omit<QuizAttemptDocument, '_id'>
  ): Promise<string> {
    return await this.insertOne(data);
  }
}

