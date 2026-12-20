/**
 * Code Assignments Repository - Code assignment data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface CodeTest {
  name: string;
  code: string;
  expected?: unknown;
  actual?: unknown;
}

export interface CodeAssignmentDocument {
  _id?: string;
  courseSlug: string;
  assignmentId: string;
  title: string;
  prompt: string;
  starterCode?: string;
  language: string;
  tests: CodeTest[];
}

export class CodeAssignmentsRepository extends BaseRepository<CodeAssignmentDocument> {
  constructor(db: Db) {
    super(db, 'codeAssignments');
  }

  /**
   * Find assignment by assignment ID
   */
  async findByAssignmentId(
    assignmentId: string
  ): Promise<CodeAssignmentDocument | null> {
    return await this.findOne({ assignmentId } as any);
  }

  /**
   * Find all assignments for a course
   */
  async findByCourse(courseSlug: string): Promise<CodeAssignmentDocument[]> {
    return await this.findMany(
      { courseSlug } as any,
      { sort: { assignmentId: 1 } }
    );
  }

  /**
   * Upsert assignment (create or update)
   */
  async upsertAssignment(
    courseSlug: string,
    assignmentId: string,
    data: Omit<CodeAssignmentDocument, '_id' | 'courseSlug' | 'assignmentId'>
  ): Promise<string> {
    return await this.upsert(
      { courseSlug, assignmentId } as any,
      { courseSlug, assignmentId, ...data } as CodeAssignmentDocument
    );
  }

  /**
   * List all assignments
   */
  async listAll(): Promise<CodeAssignmentDocument[]> {
    return await this.findMany({} as any, { sort: { courseSlug: 1, assignmentId: 1 } });
  }
}

