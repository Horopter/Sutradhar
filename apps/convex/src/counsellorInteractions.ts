/**
 * Counsellor Interactions - Track anonymized counsellor interactions
 * All PII is anonymized before storage
 */

import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

export const save = mutation({
  args: {
    userId: v.string(),
    anonymizedMessage: v.string(),
    response: v.string(),
    urgencyLevel: v.string(), // 'low' | 'medium' | 'high' | 'critical'
    timestamp: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('counsellorInteractions', {
      userId: args.userId,
      anonymizedMessage: args.anonymizedMessage,
      response: args.response,
      urgencyLevel: args.urgencyLevel,
      timestamp: args.timestamp,
    });
  },
});

export const getHistory = query({
  args: {
    userId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit || 50;
    return await ctx.db
      .query('counsellorInteractions')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .order('desc')
      .take(limit);
  },
});

