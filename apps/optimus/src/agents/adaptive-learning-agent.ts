/**
 * Adaptive Learning Agent - Optimus Layer
 * Provides personalized learning paths, recommendations, and adaptive difficulty
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface LearningPath {
  userId: string;
  courseSlug: string;
  lessons: string[];
  order: number[];
  difficulty: string;
  currentLesson: string;
  startedAt: number;
}

export interface Recommendation {
  type: 'course' | 'lesson' | 'practice';
  itemId: string;
  reason: string;
  score: number;
}

export interface LearningPreference {
  learningStyle: 'visual' | 'auditory' | 'reading' | 'kinesthetic';
  preferredFormat: string[];
  pace: 'slow' | 'normal' | 'fast';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export class AdaptiveLearningAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('AdaptiveLearningAgent', 'Personalizes learning paths and recommendations', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Create or update a personalized learning path
   */
  async createLearningPath(
    userId: string,
    courseSlug: string,
    context?: AgentContext
  ): Promise<AgentResult<LearningPath>> {
    try {
      // Get user's learning preferences - Try Convex first, fallback to MongoDB
      let preferences: any = null;
      
      const convexPreferences = await this.convexQuery('learningPreferences:get', { userId }, context);
      if (convexPreferences && typeof convexPreferences === 'object' && convexPreferences !== null) {
        preferences = convexPreferences as Record<string, unknown>;
        
        // Backup to MongoDB if available
        if (this.repositories?.learningPreferences) {
          try {
            const existing = await this.repositories.learningPreferences.findByUserId(userId);
            if (!existing) {
              const prefs = convexPreferences as Record<string, unknown>;
              await this.repositories.learningPreferences.upsertPreferences(userId, {
                learningStyle: (typeof prefs.learningStyle === 'string' ? prefs.learningStyle : 'reading') as 'visual' | 'auditory' | 'reading' | 'kinesthetic',
                preferredFormat: (Array.isArray(prefs.preferredFormat) ? prefs.preferredFormat : ['text']) as string[],
                pace: (typeof prefs.pace === 'string' ? prefs.pace : 'normal') as 'slow' | 'normal' | 'fast',
                difficulty: (typeof prefs.difficulty === 'string' ? prefs.difficulty : 'intermediate') as 'beginner' | 'intermediate' | 'advanced',
              });
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for learning preferences', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.learningPreferences) {
          try {
            const mongoPreferences = await this.repositories.learningPreferences.findByUserId(userId);
            if (mongoPreferences) {
              preferences = {
                learningStyle: mongoPreferences.learningStyle,
                preferredFormat: mongoPreferences.preferredFormat,
                pace: mongoPreferences.pace,
                difficulty: mongoPreferences.difficulty,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }
      
      // Get course lessons - try Convex first, fallback to CourseAgent
      let lessons: any[] = await this.convexQuery('lessons:listByCourse', { courseSlug }, context) || [];
      
      // If Convex has no lessons, get from CourseAgent (file system)
      if (!lessons || lessons.length === 0) {
        const { CourseAgent } = await import('./course-agent');
        const courseAgent = new CourseAgent(this.sutradharClient);
        const lessonsResult = await courseAgent.listLessons(courseSlug, context);
        if (lessonsResult.success && lessonsResult.data) {
          lessons = lessonsResult.data.map((l: any) => ({ lessonId: l.id, title: l.title }));
        }
      }
      
      // Analyze user's skill level
      const skillLevel = await this.assessSkillLevel(userId, courseSlug, context);
      
      // Generate personalized path using LLM
      const pathPrompt = `Create a personalized learning path for a user with:
- Learning style: ${preferences?.learningStyle || 'reading'}
- Preferred pace: ${preferences?.pace || 'normal'}
- Skill level: ${skillLevel}
- Course: ${courseSlug}
- Available lessons: ${lessons.map((l: any) => l.lessonId).join(', ')}

Generate an ordered list of lesson IDs that best fits this user's needs. Return JSON: {lessons: string[], order: number[], difficulty: string}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert learning path designer. Return only valid JSON.',
          user: pathPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to generate learning path', ErrorCode.AGENT_EXECUTION_FAILED, context);
      }

      let pathData: any;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        pathData = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse learning path, using default', { error: getErrorMessage(error), userId, courseSlug, ...this.getLogContext(context) });
        // Fallback to default path
        pathData = {
          lessons: lessons.map((l: { lessonId: string }) => l.lessonId),
          order: lessons.map((_: unknown, i: number) => i),
          difficulty: preferences?.difficulty || 'intermediate'
        };
      }

      // Save or update learning path
      const existingPath = await this.convexQuery('learningPaths:get', { userId, courseSlug }, context);
      const existing = existingPath && typeof existingPath === 'object' && existingPath !== null 
        ? existingPath as Record<string, unknown> 
        : null;
      
      const path: LearningPath = {
        userId,
        courseSlug,
        lessons: pathData.lessons || [],
        order: pathData.order || [],
        difficulty: pathData.difficulty || 'intermediate',
        currentLesson: (existing && typeof existing.currentLesson === 'string' ? existing.currentLesson : pathData.lessons[0] || ''),
        startedAt: (existing && typeof existing.startedAt === 'number' ? existing.startedAt : Date.now())
      };

      // Try Convex first, fallback to MongoDB
      await this.convexMutation('learningPaths:upsert', path as unknown as Record<string, unknown>, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.learningPaths) {
        try {
          await this.repositories.learningPaths.upsertPath(
            userId,
            courseSlug,
            {
              lessons: path.lessons,
              order: path.order,
              difficulty: path.difficulty,
            },
            path.currentLesson,
            path.startedAt
          );
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for learning path', { error: getErrorMessage(mongoError), userId, courseSlug });
        }
      }

      return this.success(path);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to create learning path');
      log.error('Failed to create learning path', { error: errorMessage, userId, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get personalized recommendations
   */
  async getRecommendations(
    userId: string,
    limit: number = 5,
    context?: AgentContext
  ): Promise<AgentResult<Recommendation[]>> {
    try {
      // Get user's progress and preferences
      const progress = await this.convexQuery('users:get', { userId }, context);
      const preferences = await this.convexQuery('learningPreferences:get', { userId }, context);
      const recentEvents = await this.convexQuery('events:getRecent', { userId, limit: 20 }, context);
      
      // Analyze learning patterns
      const recentEventsArray = Array.isArray(recentEvents) ? recentEvents.slice(0, 5) : [];
      const progressStreak = progress && typeof progress === 'object' && progress !== null && typeof (progress as Record<string, unknown>).streak === 'number' 
        ? (progress as Record<string, unknown>).streak as number 
        : 0;
      const analysisPrompt = `Analyze this student's learning pattern:
- Preferences: ${JSON.stringify(preferences)}
- Recent activity: ${JSON.stringify(recentEventsArray)}
- Streak: ${progressStreak}

Recommend ${limit} items (courses, lessons, or practice exercises) that would help this student continue learning effectively. 
Return JSON array: [{type: "course"|"lesson"|"practice", itemId: string, reason: string, score: number}]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert educational recommender. Return only valid JSON array.',
          user: analysisPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.success([]);
      }

      let recommendations: Recommendation[] = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        recommendations = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse recommendations, using empty array', { error: getErrorMessage(error), userId, ...this.getLogContext(context) });
        // Fallback: return empty
      }

      // Save recommendations - Try Convex first, backup to MongoDB
      for (const rec of recommendations) {
        try {
          await this.convexMutation('recommendations:create', {
            userId,
            ...rec,
            createdAt: Date.now()
          }, context);
          
          // Backup to MongoDB if available
          if (this.repositories?.recommendations) {
            try {
              await this.repositories.recommendations.createRecommendation(userId, {
                type: rec.type,
                itemId: rec.itemId,
                reason: rec.reason,
                score: rec.score,
              });
            } catch (mongoError: unknown) {
              log.warn('MongoDB backup failed for recommendation', { error: getErrorMessage(mongoError), userId, itemId: rec.itemId });
            }
          }
        } catch (convexError: unknown) {
          // Convex failed, try MongoDB as backup
          if (this.repositories?.recommendations) {
            try {
              await this.repositories.recommendations.createRecommendation(userId, {
                type: rec.type,
                itemId: rec.itemId,
                reason: rec.reason,
                score: rec.score,
              });
              log.info('Recommendation saved to MongoDB backup', { userId, itemId: rec.itemId });
            } catch (mongoError: unknown) {
              log.warn('MongoDB backup also failed for recommendation', { error: getErrorMessage(mongoError), userId });
            }
          }
        }
      }

      return this.success(recommendations.slice(0, limit));
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get recommendations');
      log.error('Failed to get recommendations', { error: errorMessage, userId, limit, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Update learning preferences
   */
  async updatePreferences(
    userId: string,
    preferences: Partial<LearningPreference>,
    context?: AgentContext
  ): Promise<AgentResult<LearningPreference>> {
    try {
      const existing = await this.convexQuery('learningPreferences:get', { userId }, context);
      const existingPrefs = existing && typeof existing === 'object' && existing !== null 
        ? existing as Record<string, unknown> 
        : null;
      
      const updated: LearningPreference = {
        learningStyle: preferences.learningStyle || (existingPrefs && typeof existingPrefs.learningStyle === 'string' ? existingPrefs.learningStyle : 'reading') as 'visual' | 'auditory' | 'reading' | 'kinesthetic',
        preferredFormat: preferences.preferredFormat || (existingPrefs && Array.isArray(existingPrefs.preferredFormat) ? existingPrefs.preferredFormat : ['text']) as string[],
        pace: preferences.pace || (existingPrefs && typeof existingPrefs.pace === 'string' ? existingPrefs.pace : 'normal') as 'slow' | 'normal' | 'fast',
        difficulty: preferences.difficulty || (existingPrefs && typeof existingPrefs.difficulty === 'string' ? existingPrefs.difficulty : 'intermediate') as 'beginner' | 'intermediate' | 'advanced',
      };

      // Try Convex first, fallback to MongoDB
      try {
        await this.convexMutation('learningPreferences:upsert', {
          userId,
          ...updated,
          updatedAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.learningPreferences) {
          try {
            await this.repositories.learningPreferences.upsertPreferences(userId, {
              learningStyle: updated.learningStyle,
              preferredFormat: updated.preferredFormat,
              pace: updated.pace,
              difficulty: updated.difficulty,
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for learning preferences update', { error: getErrorMessage(mongoError), userId });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.learningPreferences) {
          try {
            await this.repositories.learningPreferences.upsertPreferences(userId, {
              learningStyle: updated.learningStyle,
              preferredFormat: updated.preferredFormat,
              pace: updated.pace,
              difficulty: updated.difficulty,
            });
            log.info('Learning preferences updated in MongoDB backup', { userId });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }

      return this.success(updated);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to update preferences');
      log.error('Failed to update preferences', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Assess user's skill level for a course
   */
  async assessSkillLevel(
    userId: string,
    courseSlug: string,
    context?: AgentContext
  ): Promise<string> {
    try {
      // Get quiz attempts and code submissions
      const quizAttempts = await this.convexQuery('quizAttempts:getByUserCourse', { userId, courseSlug }, context);
      const codeSubmissions = await this.convexQuery('codeSubmissions:getByUserCourse', { userId, courseSlug }, context);
      
      // Calculate average performance
      const quizArray = Array.isArray(quizAttempts) ? quizAttempts : [];
      const codeArray = Array.isArray(codeSubmissions) ? codeSubmissions : [];
      const quizScores = quizArray.map((a: unknown) => {
        const attempt = a && typeof a === 'object' ? a as Record<string, unknown> : {};
        return typeof attempt.score === 'number' ? attempt.score : 0;
      });
      const codeScores = codeArray.map((s: unknown) => {
        const submission = s && typeof s === 'object' ? s as Record<string, unknown> : {};
        const results = submission.results && typeof submission.results === 'object' ? submission.results as Record<string, unknown> : {};
        const passed = typeof results.passed === 'number' ? results.passed : 0;
        const total = typeof results.total === 'number' ? results.total : 0;
        return total > 0 ? (passed / total) * 100 : 0;
      });

      const avgQuizScore = quizScores.length > 0 
        ? quizScores.reduce((a: number, b: number) => a + b, 0) / quizScores.length 
        : 0;
      const avgCodeScore = codeScores.length > 0
        ? codeScores.reduce((a: number, b: number) => a + b, 0) / codeScores.length
        : 0;

      const overallScore = (avgQuizScore + avgCodeScore) / 2;

      if (overallScore >= 80) return 'advanced';
      if (overallScore >= 60) return 'intermediate';
      return 'beginner';
    } catch (error) {
      return 'beginner';
    }
  }

  /**
   * Adjust difficulty based on performance
   */
  async adjustDifficulty(
    userId: string,
    courseSlug: string,
    performance: number, // 0-100
    context?: AgentContext
  ): Promise<AgentResult<{ difficulty: string }>> {
    try {
      const currentPath = await this.convexQuery('learningPaths:get', { userId, courseSlug }, context);
      const path = currentPath && typeof currentPath === 'object' && currentPath !== null 
        ? currentPath as Record<string, unknown> 
        : null;
      const currentDifficulty = path && typeof path.difficulty === 'string' ? path.difficulty : 'intermediate';
      
      let newDifficulty = currentDifficulty;
      
      if (performance >= 85 && currentDifficulty !== 'advanced') {
        newDifficulty = 'advanced';
      } else if (performance < 50 && currentDifficulty !== 'beginner') {
        newDifficulty = 'beginner';
      }

      if (newDifficulty !== currentDifficulty) {
        await this.convexMutation('learningPaths:updateDifficulty', {
          userId,
          courseSlug,
          difficulty: newDifficulty
        }, context);
      }

      return this.success({ difficulty: newDifficulty });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to adjust difficulty');
      log.error('Failed to adjust difficulty', { error: errorMessage, userId, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Detect learning style from behavior
   */
  async detectLearningStyle(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<{ learningStyle: string; confidence: number }>> {
    try {
      // Analyze user's interaction patterns
      const events = await this.convexQuery('events:getByUser', { userId, limit: 100 }, context);
      const eventsArray = Array.isArray(events) ? events.slice(0, 20) : [];
      
      const analysisPrompt = `Analyze this student's learning behavior:
${JSON.stringify(eventsArray)}

Determine their learning style (visual, auditory, reading, kinesthetic) and confidence (0-100).
Return JSON: {learningStyle: string, confidence: number}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert in learning psychology. Return only valid JSON.',
          user: analysisPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.success({ learningStyle: 'reading', confidence: 50 });
      }

      let result: any;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        result = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse learning style, using default', { error: getErrorMessage(error), userId, ...this.getLogContext(context) });
        result = { learningStyle: 'reading', confidence: 50 };
      }

      return this.success(result);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to detect learning style');
      log.error('Failed to detect learning style', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

