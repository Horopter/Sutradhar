/**
 * Voice Profile Preferences - Per-subject voice selection
 */

import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

export const get = query({
  args: {
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('voiceProfilePreferences')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .first();
  },
});

export const upsert = mutation({
  args: {
    userId: v.string(),
    defaultProfileId: v.optional(v.string()),
    subjectProfiles: v.any(), // Record<string, string>
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('voiceProfilePreferences')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        defaultProfileId: args.defaultProfileId,
        subjectProfiles: args.subjectProfiles,
        updatedAt: args.updatedAt,
      });
      return existing._id;
    } else {
      return await ctx.db.insert('voiceProfilePreferences', {
        userId: args.userId,
        defaultProfileId: args.defaultProfileId,
        subjectProfiles: args.subjectProfiles || {},
        updatedAt: args.updatedAt,
      });
    }
  },
});

