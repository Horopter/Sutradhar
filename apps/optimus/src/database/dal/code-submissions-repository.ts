/**
 * Code Submissions Repository - Code submission data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface CodeRunResult {
  passed: number;
  total: number;
  cases: Array<{
    name: string;
    passed: boolean;
    error?: string;
    expected?: unknown;
    actual?: unknown;
  }>;
}

export interface CodeSubmissionDocument {
  _id?: string;
  userId: string;
  assignmentId: string;
  code: string;
  results: CodeRunResult;
  createdAt: number;
}

export class CodeSubmissionsRepository extends BaseRepository<CodeSubmissionDocument> {
  constructor(db: Db) {
    super(db, 'codeSubmissions');
  }

  /**
   * Find submissions by user
   */
  async findByUser(userId: string): Promise<CodeSubmissionDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Find submissions by assignment
   */
  async findByAssignment(assignmentId: string): Promise<CodeSubmissionDocument[]> {
    return await this.findMany(
      { assignmentId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Find submissions by user and assignment
   */
  async findByUserAndAssignment(
    userId: string,
    assignmentId: string
  ): Promise<CodeSubmissionDocument[]> {
    return await this.findMany(
      { userId, assignmentId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Get user's best submission for an assignment
   */
  async getBestSubmission(
    userId: string,
    assignmentId: string
  ): Promise<CodeSubmissionDocument | null> {
    const submissions = await this.findByUserAndAssignment(userId, assignmentId);
    if (submissions.length === 0) {
      return null;
    }
    return submissions.reduce((best, current) => {
      const bestScore = best.results.passed / best.results.total;
      const currentScore = current.results.passed / current.results.total;
      return currentScore > bestScore ? current : best;
    });
  }

  /**
   * Create a new submission
   */
  async createSubmission(
    data: Omit<CodeSubmissionDocument, '_id' | 'createdAt'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      createdAt: Date.now(),
    } as CodeSubmissionDocument);
  }
}

