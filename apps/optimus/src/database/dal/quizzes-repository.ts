/**
 * Quizzes Repository - Quiz data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'true-false' | 'fill-in-the-blank' | 'coding';
  options?: string[];
  correctAnswer: string | number;
  explanation?: string;
  points: number;
}

export interface QuizDocument {
  _id?: string;
  courseSlug: string;
  quizId: string;
  title: string;
  questions: QuizQuestion[];
  passScore?: number;
}

export class QuizzesRepository extends BaseRepository<QuizDocument> {
  constructor(db: Db) {
    super(db, 'quizzes');
  }

  /**
   * Find quiz by quiz ID
   */
  async findByQuizId(quizId: string): Promise<QuizDocument | null> {
    return await this.findOne({ quizId } as any);
  }

  /**
   * Find all quizzes for a course
   */
  async findByCourse(courseSlug: string): Promise<QuizDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { quizId: 1 } }
    );
  }

  /**
   * Upsert quiz (create or update)
   */
  async upsertQuiz(
    courseSlug: string,
    quizId: string,
    data: Omit<QuizDocument, '_id' | 'courseSlug' | 'quizId'>
  ): Promise<string> {
    return await this.upsert(
      { courseSlug, quizId } as any,
      { courseSlug, quizId, ...data } as QuizDocument
    );
  }
}

