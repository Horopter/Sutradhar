/**
 * MongoDB Index Definitions
 * 
 * Optimized indexes for all collections based on query patterns
 * Following BCDR best practices:
 * - Compound indexes for common query patterns
 * - Sparse indexes for optional fields
 * - TTL indexes for time-based data
 * - Text indexes for search
 */

import { Db } from 'mongodb';
import { log } from '../../log';
import { getErrorMessage } from '../../utils/error-handler';

export interface IndexDefinition {
  keys: Record<string, 1 | -1 | 'text'>;
  options?: {
    name?: string;
    unique?: boolean;
    sparse?: boolean;
    background?: boolean;
    expireAfterSeconds?: number;
    partialFilterExpression?: Record<string, any>;
  };
}

/**
 * Index definitions for all collections
 */
export const collectionIndexes: Record<string, IndexDefinition[]> = {
  // Users collection
  users: [
    {
      keys: { email: 1 },
      options: { unique: true, name: 'idx_users_email' },
    },
    {
      keys: { role: 1, createdAt: -1 },
      options: { name: 'idx_users_role_created' },
    },
    {
      keys: { lastLoginAt: -1 },
      options: { name: 'idx_users_last_login' },
    },
  ],

  // Courses collection
  courses: [
    {
      keys: { slug: 1 },
      options: { unique: true, name: 'idx_courses_slug' },
    },
  ],

  // Lessons collection
  lessons: [
    {
      keys: { courseSlug: 1, lessonId: 1 },
      options: { unique: true, name: 'idx_lessons_course_lesson' },
    },
    {
      keys: { courseSlug: 1 },
      options: { name: 'idx_lessons_course' },
    },
  ],

  // Quizzes collection
  quizzes: [
    {
      keys: { quizId: 1 },
      options: { unique: true, name: 'idx_quizzes_quiz_id' },
    },
    {
      keys: { courseSlug: 1 },
      options: { name: 'idx_quizzes_course' },
    },
  ],

  // Quiz attempts collection
  quizAttempts: [
    {
      keys: { userId: 1, quizId: 1, finishedAt: -1 },
      options: { name: 'idx_quiz_attempts_user_quiz_time' },
    },
    {
      keys: { userId: 1, finishedAt: -1 },
      options: { name: 'idx_quiz_attempts_user_time' },
    },
    {
      keys: { quizId: 1, score: -1 },
      options: { name: 'idx_quiz_attempts_quiz_score' },
    },
  ],

  // Code assignments collection
  codeAssignments: [
    {
      keys: { assignmentId: 1 },
      options: { unique: true, name: 'idx_code_assignments_assignment_id' },
    },
    {
      keys: { courseSlug: 1 },
      options: { name: 'idx_code_assignments_course' },
    },
  ],

  // Code submissions collection
  codeSubmissions: [
    {
      keys: { userId: 1, assignmentId: 1, createdAt: -1 },
      options: { name: 'idx_code_submissions_user_assignment_time' },
    },
    {
      keys: { userId: 1, createdAt: -1 },
      options: { name: 'idx_code_submissions_user_time' },
    },
    {
      keys: { assignmentId: 1, createdAt: -1 },
      options: { name: 'idx_code_submissions_assignment_time' },
    },
  ],

  // Events collection (with TTL for old events)
  events: [
    {
      keys: { userId: 1, ts: -1 },
      options: { name: 'idx_events_user_time' },
    },
    {
      keys: { type: 1, ts: -1 },
      options: { name: 'idx_events_type_time' },
    },
    {
      keys: { ts: 1 },
      options: { 
        name: 'idx_events_ttl',
        expireAfterSeconds: 31536000, // 1 year TTL
      },
    },
  ],

  // Learning paths collection
  learningPaths: [
    {
      keys: { userId: 1, courseSlug: 1 },
      options: { unique: true, name: 'idx_learning_paths_user_course' },
    },
    {
      keys: { userId: 1, startedAt: -1 },
      options: { name: 'idx_learning_paths_user_started' },
    },
  ],

  // Learning preferences collection
  learningPreferences: [
    {
      keys: { userId: 1 },
      options: { unique: true, name: 'idx_learning_preferences_user' },
    },
  ],

  // Skill assessments collection
  skillAssessments: [
    {
      keys: { userId: 1, skillName: 1 },
      options: { unique: true, name: 'idx_skill_assessments_user_skill' },
    },
    {
      keys: { userId: 1, lastAssessedAt: -1 },
      options: { name: 'idx_skill_assessments_user_assessed' },
    },
  ],

  // Recommendations collection
  recommendations: [
    {
      keys: { userId: 1, createdAt: -1 },
      options: { name: 'idx_recommendations_user_created' },
    },
    {
      keys: { userId: 1, type: 1, score: -1 },
      options: { name: 'idx_recommendations_user_type_score' },
    },
  ],

  // Achievements collection
  achievements: [
    {
      keys: { userId: 1, earnedAt: -1 },
      options: { name: 'idx_achievements_user_earned' },
    },
    {
      keys: { badgeId: 1 },
      options: { name: 'idx_achievements_badge' },
    },
  ],

  // Points collection
  points: [
    {
      keys: { userId: 1, createdAt: -1 },
      options: { name: 'idx_points_user_created' },
    },
    {
      keys: { userId: 1, source: 1 },
      options: { name: 'idx_points_user_source' },
    },
  ],

  // Leaderboards collection
  leaderboards: [
    {
      keys: { type: 1, period: 1, score: -1 },
      options: { name: 'idx_leaderboards_type_period_score' },
    },
    {
      keys: { courseSlug: 1, period: 1, score: -1 },
      options: { name: 'idx_leaderboards_course_period_score' },
    },
    {
      keys: { userId: 1, type: 1 },
      options: { name: 'idx_leaderboards_user_type' },
    },
  ],

  // Learning analytics collection
  learningAnalytics: [
    {
      keys: { userId: 1, date: -1 },
      options: { unique: true, name: 'idx_learning_analytics_user_date' },
    },
    {
      keys: { date: 1, engagementScore: -1 },
      options: { name: 'idx_learning_analytics_date_engagement' },
    },
  ],

  // Learning sessions collection
  learningSessions: [
    {
      keys: { userId: 1, startedAt: -1 },
      options: { name: 'idx_learning_sessions_user_started' },
    },
    {
      keys: { activityType: 1, startedAt: -1 },
      options: { name: 'idx_learning_sessions_type_started' },
    },
  ],

  // Study groups collection
  studyGroups: [
    {
      keys: { courseSlug: 1, createdAt: -1 },
      options: { name: 'idx_study_groups_course_created' },
    },
    {
      keys: { createdBy: 1 },
      options: { name: 'idx_study_groups_creator' },
    },
  ],

  // Study group members collection
  studyGroupMembers: [
    {
      keys: { groupId: 1, userId: 1 },
      options: { unique: true, name: 'idx_study_group_members_group_user' },
    },
    {
      keys: { userId: 1 },
      options: { name: 'idx_study_group_members_user' },
    },
  ],

  // Forum posts collection
  forumPosts: [
    {
      keys: { lessonId: 1, createdAt: -1 },
      options: { name: 'idx_forum_posts_lesson_created' },
    },
    {
      keys: { courseSlug: 1, createdAt: -1 },
      options: { name: 'idx_forum_posts_course_created' },
    },
    {
      keys: { userId: 1, createdAt: -1 },
      options: { name: 'idx_forum_posts_user_created' },
    },
    {
      keys: { title: 'text', content: 'text' },
      options: { name: 'idx_forum_posts_text_search' },
    },
  ],

  // Forum replies collection
  forumReplies: [
    {
      keys: { postId: 1, createdAt: -1 },
      options: { name: 'idx_forum_replies_post_created' },
    },
    {
      keys: { userId: 1 },
      options: { name: 'idx_forum_replies_user' },
    },
  ],

  // Tutoring interactions collection
  tutoringInteractions: [
    {
      keys: { userId: 1, lessonId: 1, timestamp: -1 },
      options: { name: 'idx_tutoring_interactions_user_lesson_time' },
    },
    {
      keys: { userId: 1, courseSlug: 1, timestamp: -1 },
      options: { name: 'idx_tutoring_interactions_user_course_time' },
    },
  ],

  // Doubts collection
  doubts: [
    {
      keys: { userId: 1, lessonId: 1, timestamp: -1 },
      options: { name: 'idx_doubts_user_lesson_time' },
    },
    {
      keys: { userId: 1, courseSlug: 1, timestamp: -1 },
      options: { name: 'idx_doubts_user_course_time' },
    },
  ],

  // Counsellor interactions collection
  counsellorInteractions: [
    {
      keys: { userId: 1, timestamp: -1 },
      options: { name: 'idx_counsellor_interactions_user_time' },
    },
    {
      keys: { urgencyLevel: 1, timestamp: -1 },
      options: { name: 'idx_counsellor_interactions_urgency_time' },
    },
  ],

  // Accessibility settings collection
  accessibilitySettings: [
    {
      keys: { userId: 1 },
      options: { unique: true, name: 'idx_accessibility_settings_user' },
    },
  ],

  // Voice profiles collection
  voiceProfiles: [
    {
      keys: { id: 1 },
      options: { unique: true, name: 'idx_voice_profiles_id' },
    },
    {
      keys: { userId: 1 },
      options: { name: 'idx_voice_profiles_user' },
    },
    {
      keys: { userId: 1, isDefault: 1 },
      options: { name: 'idx_voice_profiles_user_default' },
    },
    {
      keys: { userId: 1, subject: 1 },
      options: { name: 'idx_voice_profiles_user_subject' },
    },
  ],

  // Generated content collection
  generatedContent: [
    {
      keys: { courseSlug: 1, lessonId: 1 },
      options: { name: 'idx_generated_content_course_lesson' },
    },
    {
      keys: { courseSlug: 1 },
      options: { name: 'idx_generated_content_course' },
    },
    {
      keys: { contentType: 1, courseSlug: 1, lessonId: 1, version: -1 },
      options: { name: 'idx_generated_content_type_version' },
    },
  ],

  // Voice profile preferences collection
  voiceProfilePreferences: [
    {
      keys: { userId: 1 },
      options: { unique: true, name: 'idx_voice_profile_preferences_user' },
    },
  ],

  // Progress tracking (if exists)
  progress: [
    {
      keys: { userId: 1, courseSlug: 1, lessonId: 1 },
      options: { unique: true, name: 'idx_progress_user_course_lesson' },
    },
    {
      keys: { userId: 1, courseSlug: 1, completedAt: -1 },
      options: { name: 'idx_progress_user_course_completed' },
    },
  ],
};

/**
 * Create all indexes for a collection
 */
export async function createIndexes(db: Db, collectionName: string): Promise<void> {
  const indexes = collectionIndexes[collectionName];
  if (!indexes) {
    log.warn('No indexes defined for collection', { collectionName });
    return;
  }

  const collection = db.collection(collectionName);
  
  for (const indexDef of indexes) {
    try {
      await collection.createIndex(indexDef.keys, indexDef.options);
      log.info('Created index', { collectionName, indexName: indexDef.options?.name || 'unnamed' });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error);
      if ((error as { code?: number })?.code === 85) {
        // Index already exists with different options
        log.warn('Index already exists with different options', { collectionName, indexName: indexDef.options?.name });
      } else {
        log.error('Failed to create index', { collectionName, indexName: indexDef.options?.name, error: errorMessage });
      }
    }
  }
}

/**
 * Create all indexes for all collections
 */
export async function createAllIndexes(db: Db): Promise<void> {
  const collectionNames = Object.keys(collectionIndexes);
  
  for (const collectionName of collectionNames) {
    await createIndexes(db, collectionName);
  }
  
  log.info('Created indexes for collections', { count: collectionNames.length });
}

