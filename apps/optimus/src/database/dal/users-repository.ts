/**
 * Users Repository - User data access layer
 */

import { Db } from 'mongodb';
import { BaseRepository } from './base-repository';

export interface UserDocument {
  _id?: string;
  email: string;
  name: string;
  role: 'user' | 'guest' | 'admin';
  createdAt: number;
  lastLoginAt: number;
  streak: number;
  badges: string[];
  userId?: string; // Alias for _id for compatibility
}

export class UsersRepository extends BaseRepository<UserDocument> {
  constructor(db: Db) {
    super(db, 'users');
  }

  /**
   * Find user by email
   */
  async findByEmail(email: string): Promise<UserDocument | null> {
    return await this.findOne({ email } as any);
  }

  /**
   * Create guest user
   */
  async createGuest(): Promise<UserDocument> {
    const guestId = `guest_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const now = Date.now();
    
    const user: Omit<UserDocument, '_id'> = {
      email: `guest_${guestId}@masterbolt.local`,
      name: `Guest ${guestId.substring(6, 12)}`,
      role: 'guest',
      createdAt: now,
      lastLoginAt: now,
      streak: 0,
      badges: [],
    };

    const id = await this.insertOne(user);
    return { ...user, _id: id, userId: id };
  }

  /**
   * Create or get user by email
   */
  async createOrGet(email: string, name?: string): Promise<UserDocument> {
    const existing = await this.findByEmail(email);
    
    if (existing) {
      // Update last login
      await this.updateById(existing._id!, { $set: { lastLoginAt: Date.now() } } as any);
      return { ...existing, userId: existing._id };
    }

    const now = Date.now();
    const user: Omit<UserDocument, '_id'> = {
      email,
      name: name || email.split('@')[0],
      role: 'user',
      createdAt: now,
      lastLoginAt: now,
      streak: 0,
      badges: [],
    };

    const id = await this.insertOne(user);
    return { ...user, _id: id, userId: id };
  }

  /**
   * Update user streak
   */
  async updateStreak(userId: string, increment: number = 1): Promise<boolean> {
    return await this.updateById(userId, { $inc: { streak: increment } } as any);
  }

  /**
   * Add badge to user
   */
  async addBadge(userId: string, badge: string): Promise<boolean> {
    return await this.updateById(userId, { $addToSet: { badges: badge } } as any);
  }

  /**
   * Get user by ID (with userId alias)
   */
  async getById(userId: string): Promise<UserDocument | null> {
    const user = await this.findById(userId);
    if (user) {
      return { ...user, userId: user._id };
    }
    return null;
  }
}

