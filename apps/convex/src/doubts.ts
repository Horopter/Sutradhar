/**
 * Doubts - Track doubts solved by DoubtSolverAgent
 */

import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

export const save = mutation({
  args: {
    userId: v.string(),
    courseSlug: v.string(),
    lessonId: v.string(),
    doubt: v.string(),
    answer: v.string(),
    timestamp: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('doubts', {
      userId: args.userId,
      courseSlug: args.courseSlug,
      lessonId: args.lessonId,
      doubt: args.doubt,
      answer: args.answer,
      timestamp: args.timestamp,
    });
  },
});

export const getHistory = query({
  args: {
    userId: v.string(),
    courseSlug: v.string(),
    lessonId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.lessonId) {
      return await ctx.db
        .query('doubts')
        .withIndex('by_user_lesson', (q) =>
          q.eq('userId', args.userId).eq('lessonId', args.lessonId)
        )
        .order('desc')
        .collect();
    } else {
      return await ctx.db
        .query('doubts')
        .withIndex('by_user_course', (q) =>
          q.eq('userId', args.userId).eq('courseSlug', args.courseSlug)
        )
        .order('desc')
        .collect();
    }
  },
});

