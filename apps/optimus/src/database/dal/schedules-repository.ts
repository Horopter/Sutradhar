/**
 * Schedules Repository - Study schedule data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface ScheduleDocument {
  _id?: string;
  userId: string;
  planId: string;
  title?: string;
  startISO?: string;
  endISO?: string;
  courseSlug?: string;
  createdAt: number;
}

export class SchedulesRepository extends BaseRepository<ScheduleDocument> {
  constructor(db: Db) {
    super(db, 'schedules');
  }

  /**
   * Find schedules by user
   */
  async findByUser(userId: string): Promise<ScheduleDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Find schedule by plan ID
   */
  async findByPlanId(planId: string): Promise<ScheduleDocument | null> {
    return await this.findOne({ planId } as any);
  }

  /**
   * Find schedules by user and course
   */
  async findByUserAndCourse(
    userId: string,
    courseSlug: string
  ): Promise<ScheduleDocument[]> {
    return await this.findMany(
      { userId, courseSlug } as any,
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Create a new schedule
   */
  async createSchedule(
    data: Omit<ScheduleDocument, '_id'>
  ): Promise<string> {
    return await this.insertOne(data);
  }

  /**
   * Delete schedule by plan ID
   */
  async deleteByPlanId(planId: string): Promise<boolean> {
    return await this.deleteOne({ planId } as any);
  }
}

