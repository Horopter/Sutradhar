/**
 * Data Access Layer - Export all repositories
 */

import { Db } from 'mongodb';
import { UsersRepository } from './users-repository';
import { CoursesRepository } from './courses-repository';
import { LessonsRepository } from './lessons-repository';
import { QuizzesRepository } from './quizzes-repository';
import { QuizAttemptsRepository } from './quiz-attempts-repository';
import { CodeAssignmentsRepository } from './code-assignments-repository';
import { ProgressRepository } from './progress-repository';
import { LearningAnalyticsRepository } from './learning-analytics-repository';
import { LearningSessionsRepository } from './learning-sessions-repository';
import { SchedulesRepository } from './schedules-repository';
import { ForumPostsRepository } from './forum-posts-repository';
import { ImagesRepository } from './images-repository';
import { CodeSubmissionsRepository } from './code-submissions-repository';
import { AchievementsRepository } from './achievements-repository';
import { PointsTransactionsRepository } from './points-transactions-repository';
import { TutoringInteractionsRepository } from './tutoring-interactions-repository';
import { DoubtInteractionsRepository } from './doubt-interactions-repository';
import { CounsellorInteractionsRepository } from './counsellor-interactions-repository';
import { AccessibilitySettingsRepository } from './accessibility-settings-repository';
import { VoiceProfilesRepository } from './voice-profiles-repository';
import { LearningPathsRepository } from './learning-paths-repository';
import { GeneratedContentRepository } from './generated-content-repository';
import { EventsRepository } from './events-repository';
import { VoiceProfilePreferencesRepository } from './voice-profile-preferences-repository';
import { LearningPreferencesRepository } from './learning-preferences-repository';
import { SkillAssessmentsRepository } from './skill-assessments-repository';
import { RecommendationsRepository } from './recommendations-repository';
import { LeaderboardsRepository } from './leaderboards-repository';
import { StudyGroupsRepository } from './study-groups-repository';
import { StudyGroupMembersRepository } from './study-group-members-repository';
import { ForumRepliesRepository } from './forum-replies-repository';

// Export all repositories
export { BaseRepository } from './base-repository';
export { UsersRepository, type UserDocument } from './users-repository';
export { CoursesRepository, type CourseDocument } from './courses-repository';
export { LessonsRepository, type LessonDocument } from './lessons-repository';
export { QuizzesRepository, type QuizDocument, type QuizQuestion } from './quizzes-repository';
export { QuizAttemptsRepository, type QuizAttemptDocument } from './quiz-attempts-repository';
export { CodeAssignmentsRepository, type CodeAssignmentDocument, type CodeTest } from './code-assignments-repository';
export { ProgressRepository, type ProgressDocument } from './progress-repository';
export { LearningAnalyticsRepository, type LearningAnalyticsDocument } from './learning-analytics-repository';
export { LearningSessionsRepository, type LearningSessionDocument } from './learning-sessions-repository';
export { SchedulesRepository, type ScheduleDocument } from './schedules-repository';
export { ForumPostsRepository, type ForumPostDocument } from './forum-posts-repository';
export { ImagesRepository, type ImageDocument } from './images-repository';
export { CodeSubmissionsRepository, type CodeSubmissionDocument, type CodeRunResult } from './code-submissions-repository';
export { AchievementsRepository, type AchievementDocument } from './achievements-repository';
export { PointsTransactionsRepository, type PointsTransactionDocument } from './points-transactions-repository';
export { TutoringInteractionsRepository, type TutoringInteractionDocument } from './tutoring-interactions-repository';
export { DoubtInteractionsRepository, type DoubtInteractionDocument } from './doubt-interactions-repository';
export { CounsellorInteractionsRepository, type CounsellorInteractionDocument } from './counsellor-interactions-repository';
export { AccessibilitySettingsRepository, type AccessibilitySettingsDocument } from './accessibility-settings-repository';
export { VoiceProfilesRepository, type VoiceProfileDocument } from './voice-profiles-repository';
export { LearningPathsRepository, type LearningPathDocument } from './learning-paths-repository';
export { GeneratedContentRepository, type GeneratedContentDocument } from './generated-content-repository';
export { EventsRepository, type EventDocument } from './events-repository';
export { VoiceProfilePreferencesRepository, type VoiceProfilePreferencesDocument } from './voice-profile-preferences-repository';
export { LearningPreferencesRepository, type LearningPreferencesDocument } from './learning-preferences-repository';
export { SkillAssessmentsRepository, type SkillAssessmentDocument } from './skill-assessments-repository';
export { RecommendationsRepository, type RecommendationDocument } from './recommendations-repository';
export { LeaderboardsRepository, type LeaderboardDocument } from './leaderboards-repository';
export { StudyGroupsRepository, type StudyGroupDocument } from './study-groups-repository';
export { StudyGroupMembersRepository, type StudyGroupMemberDocument } from './study-group-members-repository';
export { ForumRepliesRepository, type ForumReplyDocument } from './forum-replies-repository';

/**
 * Initialize all repositories
 */
export function initRepositories(db: Db) {
  return {
    users: new UsersRepository(db),
    courses: new CoursesRepository(db),
    lessons: new LessonsRepository(db),
    quizzes: new QuizzesRepository(db),
    quizAttempts: new QuizAttemptsRepository(db),
    codeAssignments: new CodeAssignmentsRepository(db),
    progress: new ProgressRepository(db),
    learningAnalytics: new LearningAnalyticsRepository(db),
    learningSessions: new LearningSessionsRepository(db),
    schedules: new SchedulesRepository(db),
    forumPosts: new ForumPostsRepository(db),
    images: new ImagesRepository(db),
    codeSubmissions: new CodeSubmissionsRepository(db),
    achievements: new AchievementsRepository(db),
    pointsTransactions: new PointsTransactionsRepository(db),
    tutoringInteractions: new TutoringInteractionsRepository(db),
    doubtInteractions: new DoubtInteractionsRepository(db),
    counsellorInteractions: new CounsellorInteractionsRepository(db),
    accessibilitySettings: new AccessibilitySettingsRepository(db),
    voiceProfiles: new VoiceProfilesRepository(db),
    learningPaths: new LearningPathsRepository(db),
    generatedContent: new GeneratedContentRepository(db),
    events: new EventsRepository(db),
    voiceProfilePreferences: new VoiceProfilePreferencesRepository(db),
    learningPreferences: new LearningPreferencesRepository(db),
    skillAssessments: new SkillAssessmentsRepository(db),
    recommendations: new RecommendationsRepository(db),
    leaderboards: new LeaderboardsRepository(db),
    studyGroups: new StudyGroupsRepository(db),
    studyGroupMembers: new StudyGroupMembersRepository(db),
    forumReplies: new ForumRepliesRepository(db),
  };
}

export type Repositories = ReturnType<typeof initRepositories>;

