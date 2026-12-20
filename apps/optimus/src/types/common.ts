/**
 * Common Type Definitions for Optimus
 * Eliminates use of 'any' types throughout the codebase
 */

// Generic result types
export interface SuccessResult<T = unknown> {
  success: true;
  data: T;
  metadata?: Record<string, unknown>;
}

export interface ErrorResult {
  success: false;
  error: string;
  code?: string;
  metadata?: Record<string, unknown>;
}

export type Result<T = unknown> = SuccessResult<T> | ErrorResult;

// Database types
export interface DatabaseDocument {
  _id?: string;
  createdAt?: number;
  updatedAt?: number;
}

// User types
export interface User extends DatabaseDocument {
  userId: string;
  email?: string;
  name?: string;
  grade?: number;
  age?: number;
  preferences?: Record<string, unknown>;
  lastLoginAt?: number;
  streak?: number;
  badges?: string[];
}

// Course types
export interface Course extends DatabaseDocument {
  slug: string;
  title: string;
  description?: string;
  coverImg?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

export interface Lesson extends DatabaseDocument {
  id: string;
  title: string;
  description?: string;
  content?: string;
  body?: string;
  courseSlug: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  assets?: string[];
}

// Progress types
export interface Progress extends DatabaseDocument {
  userId: string;
  courseSlug: string;
  lessonId?: string;
  completed: boolean;
  completionPercentage: number;
  timeSpent: number;
  lastAccessedAt: number;
}

// Quiz types
export interface Quiz extends DatabaseDocument {
  id: string;
  courseSlug: string;
  lessonId?: string;
  title: string;
  questions: QuizQuestion[];
  timeLimit?: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'true-false' | 'fill-in-the-blank' | 'coding';
  options?: string[];
  correctAnswer: string | number;
  explanation?: string;
  points: number;
}

export interface QuizAttempt extends DatabaseDocument {
  userId: string;
  quizId: string;
  answers: Record<string, string | number>;
  score: number;
  maxScore: number;
  startedAt: number;
  finishedAt: number;
}

// Code types
export interface CodeAssignment extends DatabaseDocument {
  id: string;
  courseSlug: string;
  title: string;
  description: string;
  language: string;
  starterCode?: string;
  tests: CodeTest[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface CodeTest {
  name: string;
  code: string;
  expected?: unknown;
  actual?: unknown;
}

export interface CodeSubmission extends DatabaseDocument {
  userId: string;
  assignmentId: string;
  code: string;
  results: CodeRunResult;
  createdAt: number;
}

export interface CodeRunResult {
  passed: number;
  total: number;
  cases: Array<{
    name: string;
    passed: boolean;
    error?: string;
    expected?: unknown;
    actual?: unknown;
  }>;
}

// Analytics types
export interface LearningAnalytics extends DatabaseDocument {
  userId: string;
  date: number; // timestamp
  timeSpent: number;
  lessonsCompleted: number;
  quizzesPassed: number;
  averageScore: number;
  engagementScore: number;
  errors?: number;
  inputMethod?: 'text' | 'voice' | 'code';
}

// Gamification types
export interface Achievement extends DatabaseDocument {
  userId: string;
  badgeId: string;
  badgeType: 'completion' | 'mastery' | 'consistency' | 'special';
  earnedAt: number;
}

export interface PointsTransaction extends DatabaseDocument {
  userId: string;
  amount: number;
  reason: string;
  timestamp: number;
}

// Social types
export interface ForumPost extends DatabaseDocument {
  userId: string;
  courseSlug?: string;
  lessonId?: string;
  title: string;
  text: string;
  tags?: string[];
  upvotes: number;
  createdAt: number;
}

export interface ForumReply extends DatabaseDocument {
  userId: string;
  postId: string;
  text: string;
  upvotes: number;
  createdAt: number;
}

export interface StudyGroup extends DatabaseDocument {
  name: string;
  description?: string;
  courseSlug?: string;
  createdBy: string;
  memberIds: string[];
  createdAt: number;
}

// Content generation types
export interface GeneratedContent extends DatabaseDocument {
  userId: string;
  courseSlug: string;
  lessonId?: string;
  type: 'summary' | 'flashcard' | 'quiz' | 'practice' | 'notes';
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: number;
}

// Assessment types
export interface GradingRubric {
  questionId: string;
  question: string;
  maxPoints: number;
  criteria: Array<{
    criterion: string;
    points: number;
    description: string;
  }>;
}

export interface GradingResult {
  submissionId: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  questionGrades: Array<{
    questionId: string;
    question: string;
    studentAnswer: string;
    score: number;
    maxPoints: number;
    feedback: string;
    criteria: Array<{
      criterion: string;
      awarded: boolean;
      points: number;
    }>;
  }>;
  overallFeedback: string;
  rubric: GradingRubric[];
}

// Accessibility types
export interface AccessibilitySettings extends DatabaseDocument {
  userId: string;
  fontSize: 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge';
  highContrast: boolean;
  colorBlindMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  screenReader: boolean;
  reduceMotion: boolean;
  dyslexiaFont: boolean;
  colorOverlay: 'none' | 'yellow' | 'blue' | 'green' | 'pink' | 'purple';
  letterSpacing: 'normal' | 'wide' | 'extra-wide';
  wordSpacing: 'normal' | 'wide' | 'extra-wide';
  lineHeight: 'normal' | 'relaxed' | 'extra-relaxed';
  simplifiedLanguage: boolean;
  stepByStepGuidance: boolean;
  clearInstructions: boolean;
  reduceDistractions: boolean;
  readingAssistance: boolean;
  textToSpeech: boolean;
  speechToText: boolean;
  alternativeInput: boolean;
  visualAlerts: boolean;
  captions: boolean;
  subtitles: boolean;
  keyboardNavigation: boolean;
  focusIndicators: boolean;
  errorAnnouncements: boolean;
  updatedAt: number;
}

// Convex query/mutation result types
export interface ConvexQueryResult<T = unknown> {
  data?: T;
  success?: boolean;
  error?: string;
}

export interface ConvexMutationResult<T = unknown> {
  data?: T;
  success?: boolean;
  error?: string;
  id?: string;
}

// Error types
export class OptimusError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OptimusError';
  }
}

// Utility type guards
export function isSuccessResult<T>(result: Result<T>): result is SuccessResult<T> {
  return result.success === true;
}

export function isErrorResult(result: Result): result is ErrorResult {
  return result.success === false;
}

