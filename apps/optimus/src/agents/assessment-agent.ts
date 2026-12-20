/**
 * Assessment Agent - Optimus Layer
 * Advanced quiz generation, dynamic assessment, and code review
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { QuizQuestion, QuizAttempt, CodeSubmission, Lesson } from '../types/common';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export interface DynamicQuiz {
  quizId: string;
  courseSlug: string;
  lessonId: string;
  questions: QuizQuestion[];
  difficulty: string;
}

export interface CodeReviewStyle {
  readability?: number;
  maintainability?: number;
  bestPractices?: number;
  issues?: Array<{ type: string; message: string; line?: number }>;
}

export interface CodeReviewCorrectness {
  logic?: number;
  edgeCases?: number;
  efficiency?: number;
  issues?: Array<{ type: string; message: string; line?: number }>;
}

export interface CodeReview {
  submissionId: string;
  style: CodeReviewStyle;
  correctness: CodeReviewCorrectness;
  suggestions: string[];
  score: number;
}

export interface GradingRubric {
  questionId: string;
  question: string;
  maxPoints: number;
  criteria: Array<{
    criterion: string;
    points: number;
    description: string;
  }>;
  partialCredit?: boolean;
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

export class AssessmentAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('AssessmentAgent', 'Advanced assessment, grading, and dynamic quiz generation', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Generate adaptive quiz based on user performance
   */
  async generateAdaptiveQuiz(
    userId: string,
    courseSlug: string,
    lessonId: string,
    context?: AgentContext
  ): Promise<AgentResult<DynamicQuiz>> {
    let difficulty: string = 'intermediate'; // Declare outside try for catch block access
    try {
      // Get user's performance history
      const quizAttempts = await this.convexQuery('quizAttempts:getByUserCourse', {
        userId,
        courseSlug
      }, context);

      const avgScore = quizAttempts && Array.isArray(quizAttempts) && quizAttempts.length > 0
        ? (quizAttempts as QuizAttempt[]).reduce((sum: number, a) => sum + (a.score || 0), 0) / quizAttempts.length
        : 50;

      // Determine difficulty
      if (avgScore >= 80) {
        difficulty = 'advanced';
      } else if (avgScore >= 60) {
        difficulty = 'intermediate';
      } else {
        difficulty = 'beginner';
      }

      // Get lesson content with fallback to file system
      let lesson = await this.convexQuery('lessons:get', { courseSlug, lessonId }, context) as Lesson | null;
      
      if (!lesson || !lesson.body) {
        // Fallback to CourseAgent (file system)
        const { CourseAgent } = await import('./course-agent');
        const courseAgent = new CourseAgent(this.sutradharClient);
        const lessonResult = await courseAgent.getLesson(courseSlug, lessonId, context);
        if (!lessonResult.success || !lessonResult.data) {
          return this.error('Lesson not found');
        }
        lesson = lessonResult.data as Lesson;
      }

      if (!lesson) {
        return this.error('Lesson not found');
      }

      // Generate questions using LLM
      const prompt = `Generate 5 ${difficulty}-level quiz questions based on this lesson. User's average score is ${avgScore.toFixed(1)}%.

Title: ${lesson.title || 'Untitled Lesson'}
Content: ${(lesson.body || '').substring(0, 3000)}

Create questions that:
- Match the user's skill level (${difficulty})
- Test understanding of key concepts
- Include 4 multiple choice options
- Provide clear explanations

Return JSON array: [{question: string, options: string[], correctAnswer: number, explanation: string}]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert quiz creator. Return only valid JSON array.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to generate quiz');
      }

      let questions: QuizQuestion[] = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        questions = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse quiz questions');
        log.error('Failed to parse quiz questions', { error: errorMessage, lessonId, courseSlug, ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      const quizId = `adaptive-${lessonId}-${Date.now()}`;

      const quiz: DynamicQuiz = {
        quizId,
        courseSlug,
        lessonId,
        questions,
        difficulty
      };

      // Save quiz
      await this.convexMutation('dynamicQuizzes:create', {
        ...quiz,
        generatedAt: Date.now(),
        generatedBy: 'ai'
      }, context);

      return this.success(quiz);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate adaptive quiz');
      log.error('Failed to generate adaptive quiz', { error: errorMessage, lessonId, courseSlug, difficulty, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Review code submission
   */
  async reviewCode(
    submissionId: string,
    code: string,
    assignmentPrompt: string,
    context?: AgentContext
  ): Promise<AgentResult<CodeReview>> {
    try {
      // Get submission
      const submission = await this.convexQuery('codeSubmissions:get', { submissionId }, context);
      
      if (!submission) {
        return this.error('Submission not found');
      }

      // Analyze code using LLM
      const reviewPrompt = `Review this code submission:

Assignment: ${assignmentPrompt}

Code:
\`\`\`
${code}
\`\`\`

Provide a comprehensive review covering:
1. Code style and readability
2. Correctness and logic
3. Suggestions for improvement
4. Overall score (0-100)

Return JSON: {
  style: {readability: number, formatting: number, comments: string},
  correctness: {logic: number, edgeCases: string, bugs: string[]},
  suggestions: string[],
  score: number
}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert code reviewer. Return only valid JSON.',
          user: reviewPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to review code');
      }

      let review: CodeReview;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const reviewData = JSON.parse(jsonMatch ? jsonMatch[0] : text);
        
        review = {
          submissionId,
          style: reviewData.style || {},
          correctness: reviewData.correctness || {},
          suggestions: reviewData.suggestions || [],
          score: reviewData.score || 70
        };
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse code review');
        log.error('Failed to parse code review', { error: errorMessage, submissionId, ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      // Save review
      await this.convexMutation('codeReviews:create', {
        submissionId,
        reviewerId: 'ai',
        feedback: review,
        score: review.score,
        createdAt: Date.now()
      }, context);

      return this.success(review);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to review code');
      log.error('Failed to review code', { error: errorMessage, submissionId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Generate feedback on quiz attempt
   */
  async generateQuizFeedback(
    userId: string,
    quizId: string,
    answers: Record<string, number>,
    context?: AgentContext
  ): Promise<AgentResult<{ feedback: string; strengths: string[]; weaknesses: string[] }>> {
    let score = 0; // Declare outside try for catch block access
    try {
      const quiz = await this.convexQuery('quizzes:get', { quizId }, context);
      
      if (!quiz || typeof quiz !== 'object') {
        return this.error('Quiz not found');
      }

      const quizObj = quiz as Record<string, unknown>;
      // Calculate score
      const questions = Array.isArray(quizObj.questions) ? quizObj.questions : [];
      let correct = 0;
      const incorrectQuestions: QuizQuestion[] = [];

      for (let i = 0; i < questions.length; i++) {
        if (questions[i].correctAnswer === answers[i]) {
          correct++;
        } else {
          incorrectQuestions.push(questions[i]);
        }
      }

      score = (correct / questions.length) * 100;

      // Generate feedback using LLM
      const feedbackPrompt = `Generate personalized feedback for a quiz attempt:

Score: ${score.toFixed(1)}% (${correct}/${questions.length} correct)
Questions missed: ${incorrectQuestions.length}

Incorrect questions:
${incorrectQuestions.map((q, i) => `${i + 1}. ${q.question}`).join('\n')}

Provide:
1. Overall feedback (encouraging but constructive)
2. List of strengths (what they did well)
3. List of areas for improvement (specific topics to review)

Return JSON: {feedback: string, strengths: string[], weaknesses: string[]}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a supportive tutor. Return only valid JSON.',
          user: feedbackPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to generate feedback');
      }

      let result: { feedback?: string; strengths?: string[]; weaknesses?: string[] } | null = null;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        result = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        log.warn('Failed to parse feedback, using default', { error: getErrorMessage(error), score, ...this.getLogContext(context) });
        result = {
          feedback: score >= 70 ? 'Good job!' : 'Keep practicing!',
          strengths: [],
          weaknesses: []
        };
      }

      // Ensure all required fields are present
      const finalResult = {
        feedback: result?.feedback || (score >= 70 ? 'Good job!' : 'Keep practicing!'),
        strengths: Array.isArray(result?.strengths) ? result.strengths : [],
        weaknesses: Array.isArray(result?.weaknesses) ? result.weaknesses : []
      };

      return this.success(finalResult);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate feedback');
      log.error('Failed to generate feedback', { error: errorMessage, score, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Assess skill level from performance
   */
  async assessSkill(
    userId: string,
    skillName: string,
    context?: AgentContext
  ): Promise<AgentResult<{ level: number; confidence: number; improvementRate: number }>> {
    try {
      // Get all related activities
      const quizAttempts = await this.convexQuery('quizAttempts:getByUser', { userId }, context);
      const codeSubmissions = await this.convexQuery('codeSubmissions:getByUser', { userId }, context);
      const events = await this.convexQuery('events:getByUser', { userId, limit: 100 }, context);

      // Calculate metrics
      const quizAttemptsArray = Array.isArray(quizAttempts) ? quizAttempts : [];
      const codeSubmissionsArray = Array.isArray(codeSubmissions) ? codeSubmissions : [];
      const quizScores = quizAttemptsArray.map((a: unknown) => {
        const attempt = a && typeof a === 'object' && a !== null ? a as Record<string, unknown> : {};
        return typeof attempt.score === 'number' ? attempt.score : 0;
      });
      const codeScores = codeSubmissionsArray.map((s: unknown) => {
        const submission = s && typeof s === 'object' && s !== null ? s as Record<string, unknown> : {};
        const results = submission.results && typeof submission.results === 'object' && submission.results !== null 
          ? submission.results as Record<string, unknown> 
          : {};
        const passed = typeof results.passed === 'number' ? results.passed : 0;
        const total = typeof results.total === 'number' ? results.total : 0;
        return total > 0 ? (passed / total) * 100 : 0;
      });

      const avgQuiz = quizScores.length > 0
        ? quizScores.reduce((a: number, b: number) => a + b, 0) / quizScores.length
        : 0;
      const avgCode = codeScores.length > 0
        ? codeScores.reduce((a: number, b: number) => a + b, 0) / codeScores.length
        : 0;

      const overallLevel = Math.round((avgQuiz * 0.4 + avgCode * 0.6));

      // Calculate improvement rate (compare recent vs older)
      const recentScores = [...quizScores.slice(-10), ...codeScores.slice(-10)];
      const olderScores = [...quizScores.slice(0, -10), ...codeScores.slice(0, -10)];

      const recentAvg = recentScores.length > 0
        ? recentScores.reduce((a: number, b: number) => a + b, 0) / recentScores.length
        : 0;
      const olderAvg = olderScores.length > 0
        ? olderScores.reduce((a: number, b: number) => a + b, 0) / olderScores.length
        : 0;

      const improvementRate = recentAvg - olderAvg;

      // Confidence based on data points
      const confidence = Math.min(100, Math.max(30, (quizScores.length + codeScores.length) * 5));

      // Save assessment - Try Convex first, backup to MongoDB
      try {
        await this.convexMutation('skillAssessments:upsert', {
          userId,
          skillName,
          level: overallLevel,
          confidence,
          improvementRate,
          lastAssessedAt: Date.now()
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.skillAssessments) {
          try {
            await this.repositories.skillAssessments.upsertAssessment(userId, skillName, {
              level: overallLevel,
              confidence,
              improvementRate,
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for skill assessment', { error: getErrorMessage(mongoError), userId, skillName });
          }
        }
      } catch (convexError: unknown) {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.skillAssessments) {
          try {
            await this.repositories.skillAssessments.upsertAssessment(userId, skillName, {
              level: overallLevel,
              confidence,
              improvementRate,
            });
            log.info('Skill assessment saved to MongoDB backup', { userId, skillName });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), userId, skillName });
            throw convexError; // Re-throw original error
          }
        } else {
          throw convexError; // Re-throw if no MongoDB backup available
        }
      }

      return this.success({
        level: overallLevel,
        confidence,
        improvementRate: Math.round(improvementRate * 10) / 10
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to assess skill level');
      log.error('Failed to assess skill level', { error: errorMessage, userId, skillName, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Generate practice questions based on weak areas
   */
  async generatePracticeQuestions(
    userId: string,
    courseSlug: string,
    weakTopics: string[],
    numQuestions: number = 5,
    context?: AgentContext
  ): Promise<AgentResult<{ questions: QuizQuestion[] }>> {
    try {
      const prompt = `Generate ${numQuestions} practice questions focusing on these weak areas:
${weakTopics.join(', ')}

Create questions that:
- Target these specific topics
- Start at beginner level and gradually increase
- Include explanations
- Help reinforce understanding

Return JSON array: [{question: string, options: string[], correctAnswer: number, explanation: string, topic: string}]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert educator. Return only valid JSON array.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to generate practice questions');
      }

      let questions: QuizQuestion[] = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        questions = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse questions');
        log.error('Failed to parse questions', { error: errorMessage, courseSlug, weakTopics: weakTopics.join(','), ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      return this.success({ questions });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate practice questions');
      log.error('Failed to generate practice questions', { error: errorMessage, courseSlug, weakTopics: weakTopics.join(','), ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Extract questions from document (PDF, image, or text)
   */
  async extractQuestions(
    document: string | Buffer, // base64, URL, or text
    documentType: 'pdf' | 'image' | 'text',
    language?: string,
    context?: AgentContext
  ): Promise<AgentResult<{ questions: Array<{ id: string; question: string; type: string; options?: string[] }> }>> {
    try {
      let extractedText = '';

      // Step 1: Extract text based on document type
      if (documentType === 'text') {
        extractedText = typeof document === 'string' ? document : document.toString('utf-8');
      } else if (documentType === 'image') {
        // Use OCR agent for images
        const ocrResult = await this.executeViaSutradhar(
          'ocr-agent',
          'extractFromImage',
          {
            image: document,
            language,
          },
          context
        );

        if (!ocrResult.success || !ocrResult.data) {
          return this.error('Failed to extract text from image');
        }

        extractedText = (ocrResult.data as { text?: string }).text || '';
      } else if (documentType === 'pdf') {
        // Use OCR agent for PDFs
        const ocrResult = await this.executeViaSutradhar(
          'ocr-agent',
          'extractFromPDF',
          {
            pdf: document,
            language,
          },
          context
        );

        if (!ocrResult.success || !ocrResult.data) {
          return this.error('Failed to extract text from PDF');
        }

        extractedText = (ocrResult.data as { text?: string }).text || '';
      }

      if (!extractedText || extractedText.trim().length === 0) {
        return this.error('No text extracted from document');
      }

      // Step 2: Use LLM to extract questions
      const prompt = `Extract all questions from the following document text. The document may contain:
- Multiple choice questions
- Short answer questions
- Essay questions
- Fill-in-the-blank questions
- True/False questions
- Mathematical problems

Document text:
${extractedText.substring(0, 8000)} ${extractedText.length > 8000 ? '...' : ''}

${language ? `The document is in: ${language}` : 'Detect the language automatically'}

Return a JSON array of questions:
[
  {
    "id": "q1",
    "question": "the question text",
    "type": "multiple_choice|short_answer|essay|true_false|fill_blank",
    "options": ["option1", "option2", ...] // only for multiple_choice
  }
]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert at extracting questions from documents. Return only valid JSON array.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to extract questions');
      }

      let questions: QuizQuestion[] = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        questions = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse extracted questions');
        log.error('Failed to parse extracted questions', { error: errorMessage, ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      return this.success({ questions });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to extract questions');
      log.error('Failed to extract questions', { error: errorMessage, documentType, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Generate rubric for questions (or accept user-provided rubric)
   */
  async generateRubric(
    questions: Array<{ id: string; question: string; type: string }>,
    userRubric?: GradingRubric[],
    context?: AgentContext
  ): Promise<AgentResult<{ rubric: GradingRubric[] }>> {
    try {
      // If user provided rubric, use it (with validation)
      if (userRubric && userRubric.length > 0) {
        // Validate rubric matches questions
        const questionIds = new Set(questions.map((q) => q.id));
        const rubricIds = new Set(userRubric.map((r) => r.questionId));

        const missing = [...questionIds].filter((id) => !rubricIds.has(id));
        if (missing.length > 0) {
          return this.error(`Rubric missing for questions: ${missing.join(', ')}`);
        }

        return this.success({ rubric: userRubric });
      }

      // Generate rubric using LLM
      const prompt = `Generate a detailed grading rubric for these questions:

${questions.map((q, i) => `${i + 1}. [${q.id}] ${q.question} (Type: ${q.type})`).join('\n')}

For each question, create a rubric with:
- Maximum points (based on question type and complexity)
- Grading criteria (what earns points)
- Partial credit options (if applicable)

Return JSON array:
[
  {
    "questionId": "q1",
    "question": "the question text",
    "maxPoints": number,
    "criteria": [
      {
        "criterion": "criterion name",
        "points": number,
        "description": "what earns these points"
      }
    ],
    "partialCredit": true/false
  }
]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert educator creating grading rubrics. Return only valid JSON array.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to generate rubric');
      }

      let rubric: GradingRubric[] = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        rubric = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse rubric');
        log.error('Failed to parse rubric', { error: errorMessage, ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      return this.success({ rubric });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate rubric');
      log.error('Failed to generate rubric', { error: errorMessage, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Grade answer sheet (PDF, image, or text) using rubric
   */
  async gradeAnswerSheet(
    answerSheet: string | Buffer, // base64, URL, or text
    answerSheetType: 'pdf' | 'image' | 'text',
    rubric: GradingRubric[],
    language?: string,
    context?: AgentContext
  ): Promise<AgentResult<GradingResult>> {
    try {
      let extractedText = '';

      // Step 1: Extract text from answer sheet
      if (answerSheetType === 'text') {
        extractedText = typeof answerSheet === 'string' ? answerSheet : answerSheet.toString('utf-8');
      } else if (answerSheetType === 'image') {
        // Use OCR agent for images (handles cursive handwriting)
        const ocrResult = await this.executeViaSutradhar(
          'ocr-agent',
          'extractFromImage',
          {
            image: answerSheet,
            language,
          },
          context
        );

        if (!ocrResult.success || !ocrResult.data) {
          return this.error('Failed to extract text from answer sheet image');
        }

        extractedText = (ocrResult.data as { text?: string }).text || '';
        
        // Log if handwriting was detected (for debugging)
        if ((ocrResult.data as any).isHandwriting) {
          log.info('Handwriting detected in answer sheet', {
            isCursive: (ocrResult.data as { isCursive?: boolean }).isCursive,
            confidence: (ocrResult.data as { confidence?: number }).confidence,
            ...this.getLogContext(context)
          });
        }
      } else if (answerSheetType === 'pdf') {
        // Use OCR agent for PDFs
        const ocrResult = await this.executeViaSutradhar(
          'ocr-agent',
          'extractFromPDF',
          {
            pdf: answerSheet,
            language,
          },
          context
        );

        if (!ocrResult.success || !ocrResult.data) {
          return this.error('Failed to extract text from answer sheet PDF');
        }

        extractedText = (ocrResult.data as { text?: string }).text || '';
      }

      if (!extractedText || extractedText.trim().length === 0) {
        return this.error('No text extracted from answer sheet');
      }

      // Step 2: Match answers to questions and grade using rubric
      const prompt = `Grade this answer sheet using the provided rubric.

Answer Sheet Text:
${extractedText.substring(0, 8000)} ${extractedText.length > 8000 ? '...' : ''}

Rubric:
${JSON.stringify(rubric, null, 2)}

For each question in the rubric:
1. Find the student's answer in the answer sheet
2. Grade it according to the rubric criteria
3. Award points based on how well the answer meets each criterion
4. Provide specific feedback for each question

${language ? `The answer sheet is in: ${language}` : 'Detect the language automatically'}

Return JSON:
{
  "totalScore": number,
  "maxScore": number,
  "percentage": number,
  "questionGrades": [
    {
      "questionId": "q1",
      "question": "the question",
      "studentAnswer": "extracted student answer",
      "score": number,
      "maxPoints": number,
      "feedback": "detailed feedback",
      "criteria": [
        {
          "criterion": "criterion name",
          "awarded": true/false,
          "points": number
        }
      ]
    }
  ],
  "overallFeedback": "overall feedback for the student"
}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert grader. Be fair, consistent, and provide constructive feedback. Return only valid JSON.',
          user: prompt,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to grade answer sheet');
      }

      let gradingResult: GradingResult;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const resultData = JSON.parse(jsonMatch ? jsonMatch[0] : text);
        
        gradingResult = {
          submissionId: `grading-${Date.now()}`,
          totalScore: resultData.totalScore || 0,
          maxScore: resultData.maxScore || rubric.reduce((sum, r) => sum + r.maxPoints, 0),
          percentage: resultData.percentage || 0,
          questionGrades: resultData.questionGrades || [],
          overallFeedback: resultData.overallFeedback || '',
          rubric,
        };

        // Calculate percentage if not provided
        if (!gradingResult.percentage && gradingResult.maxScore > 0) {
          gradingResult.percentage = Math.round((gradingResult.totalScore / gradingResult.maxScore) * 100);
        }
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error, 'Failed to parse grading results');
        log.error('Failed to parse grading results', { error: errorMessage, ...this.getLogContext(context) });
        return this.error(errorMessage);
      }

      return this.success(gradingResult);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to grade answer sheet');
      log.error('Failed to grade answer sheet', { error: errorMessage, answerSheetType, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}

