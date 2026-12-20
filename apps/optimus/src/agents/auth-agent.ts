/**
 * Auth Agent - Optimus Layer
 * Uses Sutradhar orchestrator via SutradharClient
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { User } from '../types/common';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import crypto from 'crypto';

// For now, we'll use a simple approach - later this can use Convex via Sutradhar
// Magic link tokens (in-memory for demo, use Redis in production)
const magicTokens = new Map<string, { email: string; expiresAt: number }>();

export class AuthAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('AuthAgent', 'Handles user authentication (guest, magic link, verification)', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Create a guest user session
   */
  async createGuest(context?: AgentContext): Promise<AgentResult<{ user: User; userId: string; sessionId: string }>> {
    try {
      // Generate GUEST_<NONCE> format using crypto for secure nonce
      const nonce = crypto.randomBytes(16).toString('hex');
      const guestId = `GUEST_${nonce}`;
      const sessionId = `GUEST_${nonce}`;
      
      // Try Convex first, fallback to MongoDB
      let userId = guestId;
      let user: User;
      
      const result = await this.convexMutation('users:createGuest', {
        userId: guestId,
        sessionId
      }, context).catch(() => null) as { userId?: string; user?: User; skipped?: boolean } | null;
      
      if (result && result.userId && !result.skipped) {
        userId = result.userId;
        user = result.user || {
          userId: guestId,
          email: undefined,
          name: `Guest User`,
          lastLoginAt: Date.now(),
        };
        
        // Backup to MongoDB if available
        if (this.repositories?.users) {
          try {
            await this.repositories.users.createGuest();
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for guest creation', { error: getErrorMessage(mongoError) });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.users) {
          try {
            const createdUser = await this.repositories.users.createGuest();
            userId = createdUser.userId || createdUser._id || guestId;
            user = {
              userId,
              email: createdUser.email,
              name: createdUser.name,
              lastLoginAt: createdUser.lastLoginAt || Date.now(),
            };
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed, using local fallback', { error: getErrorMessage(mongoError) });
            // Final fallback - local only
            user = {
              userId: guestId,
              email: undefined,
              name: `Guest User`,
              lastLoginAt: Date.now(),
            };
          }
        } else {
          // No MongoDB, use local fallback
          user = {
            userId: guestId,
            email: undefined,
            name: `Guest User`,
            lastLoginAt: Date.now(),
          };
        }
      }
      
      return this.success({
        user,
        userId: guestId,
        sessionId,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create guest session');
      log.error('Failed to create guest session', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Send magic link email
   */
  async sendMagicLink(email: string, context?: AgentContext): Promise<AgentResult<{ message: string }>> {
    try {
      // Generate token
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 3600000; // 1 hour
      magicTokens.set(token, { email, expiresAt });

      // Use Sutradhar email agent to send email
      const emailResult = await this.executeViaSutradhar(
        'email-agent',
        'send',
        {
          to: email,
          subject: 'Masterbolt - Magic Link Login',
          text: `Click this link to login: ${process.env.MASTERBOLT_URL || 'http://localhost:3777'}/auth/verify?token=${token}`,
        },
        context
      );

      if (!emailResult.success) {
        return this.error(emailResult.error || 'Failed to send magic link email');
      }

      return this.success({
        message: 'Magic link sent successfully',
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to send magic link');
      log.error('Failed to send magic link', { error: errorMessage, email, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Verify magic link token
   */
  async verifyToken(token: string, context?: AgentContext): Promise<AgentResult<{ user: User; userId: string; sessionId: string }>> {
    try {
      const tokenData = magicTokens.get(token);
      
      if (!tokenData) {
        return this.error('Invalid or expired token');
      }

      if (Date.now() > tokenData.expiresAt) {
        magicTokens.delete(token);
        return this.error('Token has expired');
      }

      // Clean up token
      magicTokens.delete(token);

      // Try Convex first, fallback to MongoDB
      const userId = `USER_${crypto.randomBytes(16).toString('hex')}`;
      const sessionId = `SESSION_${crypto.randomBytes(16).toString('hex')}`;
      
      let user: User;
      
      const result = await this.convexMutation('users:createOrUpdate', {
        userId,
        email: tokenData.email,
        sessionId
      }, context).catch(() => null) as { user?: User; userId?: string; sessionId?: string } | null;
      
      if (result?.user) {
        user = result.user;
        
        // Backup to MongoDB if available
        if (this.repositories?.users) {
          try {
            await this.repositories.users.createOrGet(tokenData.email, user.name);
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for user creation', { error: getErrorMessage(mongoError) });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.users) {
          try {
            const createdUser = await this.repositories.users.createOrGet(tokenData.email);
            user = {
              userId: createdUser.userId || createdUser._id || userId,
              email: createdUser.email,
              name: createdUser.name,
              lastLoginAt: createdUser.lastLoginAt || Date.now(),
            };
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed, using local fallback', { error: getErrorMessage(mongoError) });
            // Final fallback - local only
            user = {
              userId,
              email: tokenData.email,
              name: tokenData.email.split('@')[0],
              lastLoginAt: Date.now(),
            };
          }
        } else {
          // No MongoDB, use local fallback
          user = {
            userId,
            email: tokenData.email,
            name: tokenData.email.split('@')[0],
            lastLoginAt: Date.now(),
          };
        }
      }

      return this.success({
        user,
        userId,
        sessionId,
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to verify token');
      log.error('Failed to verify token', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

