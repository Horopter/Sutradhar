/**
 * Accessibility Settings - Store and retrieve user accessibility preferences
 */

import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

export const get = query({
  args: {
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('accessibilitySettings')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .first();
  },
});

export const upsert = mutation({
  args: {
    userId: v.string(),
    fontSize: v.string(),
    highContrast: v.boolean(),
    colorBlindMode: v.string(),
    screenReader: v.boolean(),
    reduceMotion: v.boolean(),
    dyslexiaFont: v.boolean(),
    colorOverlay: v.string(),
    letterSpacing: v.string(),
    wordSpacing: v.string(),
    lineHeight: v.string(),
    simplifiedLanguage: v.boolean(),
    stepByStepGuidance: v.boolean(),
    clearInstructions: v.boolean(),
    reduceDistractions: v.boolean(),
    readingAssistance: v.boolean(),
    textToSpeech: v.boolean(),
    speechToText: v.boolean(),
    alternativeInput: v.boolean(),
    visualAlerts: v.boolean(),
    captions: v.boolean(),
    subtitles: v.boolean(),
    keyboardNavigation: v.boolean(),
    focusIndicators: v.boolean(),
    errorAnnouncements: v.boolean(),
    updatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('accessibilitySettings')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        fontSize: args.fontSize,
        highContrast: args.highContrast,
        colorBlindMode: args.colorBlindMode,
        screenReader: args.screenReader,
        reduceMotion: args.reduceMotion,
        dyslexiaFont: args.dyslexiaFont,
        colorOverlay: args.colorOverlay,
        letterSpacing: args.letterSpacing,
        wordSpacing: args.wordSpacing,
        lineHeight: args.lineHeight,
        simplifiedLanguage: args.simplifiedLanguage,
        stepByStepGuidance: args.stepByStepGuidance,
        clearInstructions: args.clearInstructions,
        reduceDistractions: args.reduceDistractions,
        readingAssistance: args.readingAssistance,
        textToSpeech: args.textToSpeech,
        speechToText: args.speechToText,
        alternativeInput: args.alternativeInput,
        visualAlerts: args.visualAlerts,
        captions: args.captions,
        subtitles: args.subtitles,
        keyboardNavigation: args.keyboardNavigation,
        focusIndicators: args.focusIndicators,
        errorAnnouncements: args.errorAnnouncements,
        updatedAt: args.updatedAt,
      });
      return existing._id;
    } else {
      return await ctx.db.insert('accessibilitySettings', {
        userId: args.userId,
        fontSize: args.fontSize,
        highContrast: args.highContrast,
        colorBlindMode: args.colorBlindMode,
        screenReader: args.screenReader,
        reduceMotion: args.reduceMotion,
        dyslexiaFont: args.dyslexiaFont,
        colorOverlay: args.colorOverlay,
        letterSpacing: args.letterSpacing,
        wordSpacing: args.wordSpacing,
        lineHeight: args.lineHeight,
        simplifiedLanguage: args.simplifiedLanguage,
        stepByStepGuidance: args.stepByStepGuidance,
        clearInstructions: args.clearInstructions,
        reduceDistractions: args.reduceDistractions,
        readingAssistance: args.readingAssistance,
        textToSpeech: args.textToSpeech,
        speechToText: args.speechToText,
        alternativeInput: args.alternativeInput,
        visualAlerts: args.visualAlerts,
        captions: args.captions,
        subtitles: args.subtitles,
        keyboardNavigation: args.keyboardNavigation,
        focusIndicators: args.focusIndicators,
        errorAnnouncements: args.errorAnnouncements,
        updatedAt: args.updatedAt,
      });
    }
  },
});

