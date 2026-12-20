/**
 * Analytics Agent - Optimus Layer
 * Provides learning analytics, predictions, and insights
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface LearningAnalytics {
  userId: string;
  date: string;
  timeSpent: number;
  lessonsCompleted: number;
  quizzesPassed: number;
  codeSubmissions: number;
  averageScore: number;
  engagementScore: number;
}

export interface LearningSession {
  userId: string;
  startedAt: number;
  endedAt: number;
  duration: number;
  activityType: string;
  itemsCompleted: string[];
  engagementScore: number;
}

export interface PredictiveInsight {
  type: 'completion_probability' | 'at_risk' | 'optimal_time' | 'difficulty_prediction';
  value: number;
  confidence: number;
  explanation: string;
}

export class AnalyticsAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('AnalyticsAgent', 'Provides learning analytics and predictive insights', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Get comprehensive learning analytics for a user
   */
  async getAnalytics(
    userId: string,
    startDate?: string,
    endDate?: string,
    context?: AgentContext
  ): Promise<AgentResult<LearningAnalytics[]>> {
    try {
      const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const end = endDate || new Date().toISOString().split('T')[0];

      // Try Convex first, fallback to MongoDB
      let analytics: LearningAnalytics[] = [];
      
      const convexAnalytics = await this.convexQuery('learningAnalytics:getRange', {
        userId,
        startDate: start,
        endDate: end
      }, context) as LearningAnalytics[] | null;
      
      if (convexAnalytics) {
        analytics = convexAnalytics;
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.learningAnalytics && analytics.length > 0) {
          try {
            // Sync analytics to MongoDB
            for (const analytic of analytics) {
              await this.repositories.learningAnalytics.upsertAnalytics(
                analytic.userId,
                analytic.date,
                {
                  timeSpent: analytic.timeSpent,
                  lessonsCompleted: analytic.lessonsCompleted,
                  quizzesPassed: analytic.quizzesPassed,
                  codeSubmissions: analytic.codeSubmissions,
                  averageScore: analytic.averageScore,
                  engagementScore: analytic.engagementScore,
                  errors: (analytic as unknown as Record<string, unknown>).errors as number | undefined,
                  inputMethod: (analytic as unknown as Record<string, unknown>).inputMethod as 'text' | 'voice' | 'code' | undefined,
                }
              );
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for analytics sync', { error: getErrorMessage(mongoError), userId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.learningAnalytics) {
          try {
            const mongoAnalytics = await this.repositories.learningAnalytics.findByUserDateRange(userId, start, end);
            analytics = mongoAnalytics.map(a => ({
              userId: a.userId,
              date: a.date,
              timeSpent: a.timeSpent,
              lessonsCompleted: a.lessonsCompleted,
              quizzesPassed: a.quizzesPassed,
              codeSubmissions: a.codeSubmissions,
              averageScore: a.averageScore,
              engagementScore: a.engagementScore,
              errors: a.errors,
              inputMethod: a.inputMethod,
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId });
          }
        }
      }

      return this.success(analytics);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get analytics');
      const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const end = endDate || new Date().toISOString().split('T')[0];
      log.error('Failed to get analytics', { error: errorMessage, userId, startDate: start, endDate: end, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Track a learning session
   */
  async trackSession(
    userId: string,
    activityType: string,
    itemsCompleted: string[],
    context?: AgentContext
  ): Promise<AgentResult<LearningSession>> {
    try {
      const sessionStart = (typeof context?.sessionStartTime === 'number' ? context.sessionStartTime : Date.now());
      const sessionEnd = Date.now();
      const duration = Math.floor((sessionEnd - sessionStart) / 1000);

      // Calculate engagement score
      const engagementScore = await this.calculateEngagementScore(
        userId,
        duration,
        itemsCompleted.length,
        activityType,
        context
      );

      const session: LearningSession = {
        userId,
        startedAt: sessionStart,
        endedAt: sessionEnd,
        duration,
        activityType,
        itemsCompleted,
        engagementScore
      };

      await this.convexMutation('learningSessions:create', session as unknown as Record<string, unknown>, context);

      // Update daily analytics
      await this.updateDailyAnalytics(userId, session, context);

      return this.success(session);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to track session');
      log.error('Failed to track session', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Predict course completion probability
   */
  async predictCompletion(
    userId: string,
    courseSlug: string,
    context?: AgentContext
  ): Promise<AgentResult<PredictiveInsight>> {
    try {
      // Get user progress
      const progress = await this.convexQuery('users:get', { userId }, context);
      const path = await this.convexQuery('learningPaths:get', { userId, courseSlug }, context);
      const events = await this.convexQuery('events:getByUserCourse', { userId, courseSlug, limit: 50 }, context);
      const analytics = await this.convexQuery('learningAnalytics:getRecent', { userId, days: 7 }, context);

      const progressObj = progress && typeof progress === 'object' && progress !== null ? progress as Record<string, unknown> : null;
      const pathObj = path && typeof path === 'object' && path !== null ? path as Record<string, unknown> : null;
      const eventsArray = Array.isArray(events) ? events : [];
      const analyticsArray = Array.isArray(analytics) ? analytics.slice(0, 7) : [];

      const analysisPrompt = `Predict course completion probability for a student:
- Streak: ${(progressObj && typeof progressObj.streak === 'number' ? progressObj.streak : 0)}
- Current lesson: ${(pathObj && typeof pathObj.currentLesson === 'string' ? pathObj.currentLesson : 'none')}
- Recent activity: ${eventsArray.length} events
- Recent engagement: ${JSON.stringify(analyticsArray)}

Return JSON: {type: "completion_probability", value: number (0-100), confidence: number (0-100), explanation: string}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert in educational analytics. Return only valid JSON.',
          user: analysisPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to predict completion');
      }

      let insight: PredictiveInsight;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        insight = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse completion prediction, using default', { error: getErrorMessage(error), userId, courseSlug, ...this.getLogContext(context) });
        insight = {
          type: 'completion_probability',
          value: 50,
          confidence: 50,
          explanation: 'Unable to determine'
        };
      }

      return this.success(insight);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to predict completion');
      log.error('Failed to predict completion', { error: errorMessage, userId, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Detect at-risk students
   */
  async detectAtRisk(
    userId: string,
    courseSlug: string,
    context?: AgentContext
  ): Promise<AgentResult<PredictiveInsight>> {
    try {
      const analytics = await this.convexQuery('learningAnalytics:getRecent', { userId, days: 14 }, context);
      const sessions = await this.convexQuery('learningSessions:getRecent', { userId, days: 14 }, context);
      const progress = await this.convexQuery('users:get', { userId }, context);

      // Calculate risk factors
      const sessionsArray = Array.isArray(sessions) ? sessions : [];
      const analyticsArray = Array.isArray(analytics) ? analytics : [];
      
      const daysSinceLastActivity = sessionsArray.length > 0
        ? (() => {
            const lastSession = sessionsArray[sessionsArray.length - 1];
            const sessionObj = lastSession && typeof lastSession === 'object' && lastSession !== null 
              ? lastSession as Record<string, unknown> 
              : null;
            const startedAt = sessionObj && typeof sessionObj.startedAt === 'number' ? sessionObj.startedAt : Date.now();
            return Math.floor((Date.now() - startedAt) / (1000 * 60 * 60 * 24));
          })()
        : 999;
      
      const avgEngagement = analyticsArray.length > 0
        ? analyticsArray.reduce((sum: number, a: unknown) => {
            const analytic = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
            const score = typeof analytic.engagementScore === 'number' ? analytic.engagementScore : 0;
            return sum + score;
          }, 0) / analyticsArray.length
        : 0;

      const progressObj = progress && typeof progress === 'object' && progress !== null ? progress as Record<string, unknown> : null;
      const streak = (progressObj && typeof progressObj.streak === 'number' ? progressObj.streak : 0);

      const riskFactors = {
        daysSinceLastActivity,
        avgEngagement,
        streak,
        recentDecline: analyticsArray.length >= 2
          ? (() => {
              const last = analyticsArray[analyticsArray.length - 1];
              const first = analyticsArray[0];
              const lastObj = last && typeof last === 'object' && last !== null ? last as Record<string, unknown> : {};
              const firstObj = first && typeof first === 'object' && first !== null ? first as Record<string, unknown> : {};
              const lastScore = typeof lastObj.engagementScore === 'number' ? lastObj.engagementScore : 0;
              const firstScore = typeof firstObj.engagementScore === 'number' ? firstObj.engagementScore : 0;
              return lastScore < firstScore;
            })()
          : false
      };

      const analysisPrompt = `Assess student risk level:
${JSON.stringify(riskFactors)}

Return JSON: {type: "at_risk", value: number (0-100, where 0=low risk, 100=high risk), confidence: number, explanation: string}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert in student retention. Return only valid JSON.',
          user: analysisPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to detect risk');
      }

      let insight: PredictiveInsight;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        insight = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse at-risk prediction, using default', { error: getErrorMessage(error), userId, daysSinceLastActivity, ...this.getLogContext(context) });
        insight = {
          type: 'at_risk',
          value: daysSinceLastActivity > 7 ? 70 : 30,
          confidence: 60,
          explanation: daysSinceLastActivity > 7 ? 'No activity in over a week' : 'Active student'
        };
      }

      return this.success(insight);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to detect at-risk status');
      log.error('Failed to detect at-risk status', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Get optimal learning times
   */
  async getOptimalLearningTimes(
    userId: string,
    context?: AgentContext
  ): Promise<AgentResult<PredictiveInsight>> {
    try {
      const sessions = await this.convexQuery('learningSessions:getByUser', { userId, limit: 100 }, context);
      const sessionsArray = Array.isArray(sessions) ? sessions : [];

      if (sessionsArray.length === 0) {
        return this.success({
          type: 'optimal_time',
          value: 14, // 2 PM default
          confidence: 30,
          explanation: 'Not enough data to determine optimal time'
        });
      }

      // Analyze session times
      const hourCounts: Record<number, number> = {};
      let totalEngagement = 0;

      for (const session of sessionsArray) {
        const sessionObj = session && typeof session === 'object' && session !== null ? session as Record<string, unknown> : {};
        const startedAt = typeof sessionObj.startedAt === 'number' ? sessionObj.startedAt : Date.now();
        const engagementScore = typeof sessionObj.engagementScore === 'number' ? sessionObj.engagementScore : 0;
        const hour = new Date(startedAt).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + engagementScore;
        totalEngagement += engagementScore;
      }

      // Find hour with highest engagement
      let bestHour = 14;
      let bestScore = 0;
      for (const [hour, score] of Object.entries(hourCounts)) {
        if (score > bestScore) {
          bestScore = score;
          bestHour = parseInt(hour);
        }
      }

      const confidence = Math.min(90, Math.max(50, sessionsArray.length * 2));

      return this.success({
        type: 'optimal_time',
        value: bestHour,
        confidence,
        explanation: `Best learning time based on ${sessionsArray.length} sessions`
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get optimal learning times');
      log.error('Failed to get optimal learning times', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Generate weekly/monthly report
   */
  async generateReport(
    userId: string,
    period: 'week' | 'month',
    context?: AgentContext
  ): Promise<AgentResult<any>> {
    try {
      const days = period === 'week' ? 7 : 30;
      const analytics = await this.convexQuery('learningAnalytics:getRecent', { userId, days }, context);
      const sessions = await this.convexQuery('learningSessions:getRecent', { userId, days }, context);
      const progress = await this.convexQuery('users:get', { userId }, context);

      const analyticsArray = Array.isArray(analytics) ? analytics : [];
      const sessionsArray = Array.isArray(sessions) ? sessions : [];
      const progressObj = progress && typeof progress === 'object' && progress !== null ? progress as Record<string, unknown> : null;

      const totalTime = analyticsArray.reduce((sum: number, a: unknown) => {
        const analytic = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
        return sum + (typeof analytic.timeSpent === 'number' ? analytic.timeSpent : 0);
      }, 0);
      const totalLessons = analyticsArray.reduce((sum: number, a: unknown) => {
        const analytic = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
        return sum + (typeof analytic.lessonsCompleted === 'number' ? analytic.lessonsCompleted : 0);
      }, 0);
      const totalQuizzes = analyticsArray.reduce((sum: number, a: unknown) => {
        const analytic = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
        return sum + (typeof analytic.quizzesPassed === 'number' ? analytic.quizzesPassed : 0);
      }, 0);
      const avgScore = analyticsArray.length > 0
        ? analyticsArray.reduce((sum: number, a: unknown) => {
            const analytic = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
            return sum + (typeof analytic.averageScore === 'number' ? analytic.averageScore : 0);
          }, 0) / analyticsArray.length
        : 0;

      const report = {
        period,
        totalTimeSpent: totalTime,
        lessonsCompleted: totalLessons,
        quizzesPassed: totalQuizzes,
        averageScore: Math.round(avgScore),
        currentStreak: (progressObj && typeof progressObj.streak === 'number' ? progressObj.streak : 0),
        sessions: sessionsArray.length,
        engagementTrend: this.calculateTrend(analyticsArray, 'engagementScore'),
        scoreTrend: this.calculateTrend(analyticsArray, 'averageScore'),
        topActivities: this.getTopActivities(sessionsArray as LearningSession[]),
        recommendations: await this.getRecommendationsForReport(userId, analyticsArray, context)
      };

      return this.success(report);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate report');
      log.error('Failed to generate report', { error: errorMessage, userId, ...this.getLogContext(context) });
      return this.error(errorMessage, ErrorCode.DATABASE_QUERY_FAILED, context);
    }
  }

  /**
   * Calculate engagement score
   */
  private async calculateEngagementScore(
    userId: string,
    duration: number,
    itemsCompleted: number,
    activityType: string,
    context?: AgentContext
  ): Promise<number> {
    // Base score from duration (max 60 points)
    const durationScore = Math.min(60, duration / 60);
    
    // Items completed (max 30 points)
    const itemsScore = Math.min(30, itemsCompleted * 5);
    
    // Activity type bonus (max 10 points)
    const typeBonus = activityType === 'code' ? 10 : activityType === 'quiz' ? 7 : 5;

    return Math.round(Math.min(100, durationScore + itemsScore + typeBonus));
  }

  /**
   * Update daily analytics
   */
  private async updateDailyAnalytics(
    userId: string,
    session: LearningSession,
    context?: AgentContext
  ): Promise<void> {
    const date = new Date().toISOString().split('T')[0];
    
    const existing = await this.convexQuery('learningAnalytics:getByDate', { userId, date }, context);
    
    if (existing && typeof existing === 'object' && existing !== null) {
      const existingObj = existing as Record<string, unknown>;
      const timeSpent = typeof existingObj.timeSpent === 'number' ? existingObj.timeSpent : 0;
      const lessonsCompleted = typeof existingObj.lessonsCompleted === 'number' ? existingObj.lessonsCompleted : 0;
      const quizzesPassed = typeof existingObj.quizzesPassed === 'number' ? existingObj.quizzesPassed : 0;
      const codeSubmissions = typeof existingObj.codeSubmissions === 'number' ? existingObj.codeSubmissions : 0;
      const engagementScore = typeof existingObj.engagementScore === 'number' ? existingObj.engagementScore : 0;
      
      await this.convexMutation('learningAnalytics:update', {
        userId,
        date,
        timeSpent: timeSpent + Math.floor(session.duration / 60),
        lessonsCompleted: session.activityType === 'lesson' 
          ? lessonsCompleted + session.itemsCompleted.length 
          : lessonsCompleted,
        quizzesPassed: session.activityType === 'quiz'
          ? quizzesPassed + session.itemsCompleted.length
          : quizzesPassed,
        codeSubmissions: session.activityType === 'code'
          ? codeSubmissions + session.itemsCompleted.length
          : codeSubmissions,
        engagementScore: Math.round((engagementScore + session.engagementScore) / 2)
      }, context);
    } else {
      await this.convexMutation('learningAnalytics:create', {
        userId,
        date,
        timeSpent: Math.floor(session.duration / 60),
        lessonsCompleted: session.activityType === 'lesson' ? session.itemsCompleted.length : 0,
        quizzesPassed: session.activityType === 'quiz' ? session.itemsCompleted.length : 0,
        codeSubmissions: session.activityType === 'code' ? session.itemsCompleted.length : 0,
        averageScore: 0,
        engagementScore: session.engagementScore
      }, context);
    }
  }

  /**
   * Calculate trend (improving/declining)
   */
  private calculateTrend(data: any[], field: string): 'improving' | 'declining' | 'stable' {
    if (data.length < 2) return 'stable';
    
    const firstHalf = data.slice(0, Math.floor(data.length / 2));
    const secondHalf = data.slice(Math.floor(data.length / 2));
    
    const firstAvg = firstHalf.reduce((sum, d) => sum + (d[field] || 0), 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, d) => sum + (d[field] || 0), 0) / secondHalf.length;
    
    const diff = secondAvg - firstAvg;
    if (diff > 5) return 'improving';
    if (diff < -5) return 'declining';
    return 'stable';
  }

  /**
   * Get top activities
   */
  private getTopActivities(sessions: LearningSession[]): string[] {
    const activityCounts: Record<string, number> = {};
    
    for (const session of sessions) {
      activityCounts[session.activityType] = (activityCounts[session.activityType] || 0) + 1;
    }
    
    return Object.entries(activityCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([type]) => type);
  }

  /**
   * Get recommendations for report
   */
  private async getRecommendationsForReport(
    userId: string,
    analytics: any[],
    context?: AgentContext
  ): Promise<string[]> {
    if (!analytics || analytics.length === 0) {
      return ['Start your learning journey!'];
    }

    const recent = analytics[analytics.length - 1];
    const recommendations: string[] = [];

    if (recent.engagementScore < 50) {
      recommendations.push('Try increasing your study time to improve engagement');
    }
    
    if (recent.averageScore < 60) {
      recommendations.push('Review previous lessons to strengthen your understanding');
    }

    if (recent.lessonsCompleted === 0) {
      recommendations.push('Complete at least one lesson this week');
    }

    return recommendations.length > 0 ? recommendations : ['Keep up the great work!'];
  }
}

