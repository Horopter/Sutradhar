/**
 * Tutoring Interactions - Track student interactions with TutoringAgent
 * Used by DoubtSolverAgent to determine if lesson has been completed
 */

import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

export const logInteraction = mutation({
  args: {
    userId: v.string(),
    lessonId: v.string(),
    courseSlug: v.string(),
    question: v.string(),
    timestamp: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('tutoringInteractions', {
      userId: args.userId,
      lessonId: args.lessonId,
      courseSlug: args.courseSlug,
      question: args.question,
      timestamp: args.timestamp,
    });
  },
});

export const getLessonInteractions = query({
  args: {
    userId: v.string(),
    lessonId: v.string(),
    courseSlug: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('tutoringInteractions')
      .withIndex('by_user_lesson', (q) =>
        q.eq('userId', args.userId).eq('lessonId', args.lessonId)
      )
      .collect();
  },
});

