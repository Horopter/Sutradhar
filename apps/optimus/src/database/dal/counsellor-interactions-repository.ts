/**
 * Counsellor Interactions Repository - Counsellor interaction data access layer
 * All PII is anonymized before storage
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface CounsellorInteractionDocument {
  _id?: string;
  userId: string;
  anonymizedMessage: string;
  response: string;
  urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
  timestamp: number;
  detectedAnxiety: boolean;
}

export class CounsellorInteractionsRepository extends BaseRepository<CounsellorInteractionDocument> {
  constructor(db: Db) {
    super(db, 'counsellorInteractions');
  }

  /**
   * Find interactions by user
   */
  async findByUser(userId: string): Promise<CounsellorInteractionDocument[]> {
    return await this.findMany(
      { userId } as any,
      { sort: { timestamp: -1 }, limit: 100 }
    );
  }

  /**
   * Find interactions by urgency level
   */
  async findByUrgencyLevel(
    urgencyLevel: CounsellorInteractionDocument['urgencyLevel']
  ): Promise<CounsellorInteractionDocument[]> {
    return await this.findMany(
      { urgencyLevel } as any,
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Find critical interactions
   */
  async findCriticalInteractions(): Promise<CounsellorInteractionDocument[]> {
    return await this.findMany(
      { urgencyLevel: 'critical' } as any,
      { sort: { timestamp: -1 } }
    );
  }

  /**
   * Create a new interaction
   */
  async createInteraction(
    data: Omit<CounsellorInteractionDocument, '_id' | 'timestamp'>
  ): Promise<string> {
    return await this.insertOne({
      ...data,
      timestamp: Date.now(),
    } as CounsellorInteractionDocument);
  }
}

