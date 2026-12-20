/**
 * Voice Profiles - Store and retrieve user voice profiles
 */

import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

export const get = query({
  args: {
    profileId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('voiceProfiles')
      .filter((q) => q.eq(q.field('id'), args.profileId))
      .first();
  },
});

export const getByUser = query({
  args: {
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('voiceProfiles')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .collect();
  },
});

export const create = mutation({
  args: {
    id: v.string(),
    userId: v.string(),
    name: v.string(),
    provider: v.string(),
    openaiVoice: v.optional(v.string()),
    openaiModel: v.optional(v.string()),
    gender: v.optional(v.string()),
    age: v.optional(v.string()),
    pitch: v.optional(v.number()),
    rate: v.optional(v.number()),
    volume: v.optional(v.number()),
    language: v.optional(v.string()),
    accent: v.optional(v.string()),
    subject: v.optional(v.string()),
    courseSlug: v.optional(v.string()),
    description: v.optional(v.string()),
    isDefault: v.optional(v.boolean()),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert('voiceProfiles', args);
  },
});

export const update = mutation({
  args: {
    profileId: v.string(),
    id: v.string(),
    userId: v.string(),
    name: v.string(),
    provider: v.string(),
    openaiVoice: v.optional(v.string()),
    openaiModel: v.optional(v.string()),
    gender: v.optional(v.string()),
    age: v.optional(v.string()),
    pitch: v.optional(v.number()),
    rate: v.optional(v.number()),
    volume: v.optional(v.number()),
    language: v.optional(v.string()),
    accent: v.optional(v.string()),
    subject: v.optional(v.string()),
    courseSlug: v.optional(v.string()),
    description: v.optional(v.string()),
    isDefault: v.optional(v.boolean()),
    createdAt: v.number(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('voiceProfiles')
      .filter((q) => q.eq(q.field('id'), args.profileId))
      .first();

    if (!existing) {
      throw new Error('Voice profile not found');
    }

    await ctx.db.patch(existing._id, {
      name: args.name,
      provider: args.provider,
      openaiVoice: args.openaiVoice,
      openaiModel: args.openaiModel,
      gender: args.gender,
      age: args.age,
      pitch: args.pitch,
      rate: args.rate,
      volume: args.volume,
      language: args.language,
      accent: args.accent,
      subject: args.subject,
      courseSlug: args.courseSlug,
      description: args.description,
      isDefault: args.isDefault,
      updatedAt: args.updatedAt,
    });

    return existing._id;
  },
});

export const deleteMutation = mutation({
  args: {
    profileId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('voiceProfiles')
      .filter((q) => q.eq(q.field('id'), args.profileId))
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { deleted: true };
    }

    return { deleted: false };
  },
});

