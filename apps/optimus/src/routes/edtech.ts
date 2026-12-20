/**
 * EdTech API Routes - Optimus Layer
 * Uses SutradharClient to execute agents via orchestrator
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { SutradharClient } from '../client/sutradhar-client';
import { validate, requestSizeLimit } from '../middleware/validation-middleware';
import { schemas, Validator, stringValidators } from '../utils/validation';
import { AuthAgent } from '../agents/auth-agent';
import { CourseAgent } from '../agents/course-agent';
import { TutoringAgent } from '../agents/tutoring-agent';
import { QuizAgent } from '../agents/quiz-agent';
import { CodeAgent } from '../agents/code-agent';
import { ProgressAgent } from '../agents/progress-agent';
import { ImageAgent } from '../agents/image-agent';
import { StudyPlanAgent } from '../agents/study-plan-agent';
import { NotificationAgent } from '../agents/notification-agent';
import { AdaptiveLearningAgent } from '../agents/adaptive-learning-agent';
import { AnalyticsAgent } from '../agents/analytics-agent';
import { GamificationAgent } from '../agents/gamification-agent';
import { ContentGenerationAgent } from '../agents/content-generation-agent';
import { SocialAgent } from '../agents/social-agent';
import { AssessmentAgent } from '../agents/assessment-agent';
import { DoubtSolverAgent } from '../agents/doubt-solver-agent';
import { CounsellorAgent } from '../agents/counsellor-agent';
import { AccessibilityAgent } from '../agents/accessibility-agent';
import { VoiceProfileAgent } from '../agents/voice-profile-agent';
import { SentinelService } from '../services/sentinel-service';
import { type Repositories } from '../database/dal';
import { getRepositories } from '../server';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { withTimeout, TIMEOUT_CONFIG } from '../utils/timeout-config';

const router = Router();

// Apply request size limit globally (10MB)
router.use(requestSizeLimit(10 * 1024 * 1024));

// Initialize Sutradhar client
const sutradharClient = new SutradharClient(process.env.SUTRADHAR_URL || 'http://localhost:3999');

// Initialize Sentinel Service (monitors ALL requests)
const sentinel = new SentinelService(sutradharClient);

// Initialize Accessibility Agent (shared across all agents)
const accessibilityAgent = new AccessibilityAgent(sutradharClient, sentinel);

// Initialize Voice Profile Agent
const voiceProfileAgent = new VoiceProfileAgent(sutradharClient, sentinel, accessibilityAgent);

// Get MongoDB repositories (if available)
const repositories = getRepositories();

// Initialize agents with Sutradhar client, Sentinel, Accessibility Agent, and Repositories
const authAgent = new AuthAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const courseAgent = new CourseAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const tutoringAgent = new TutoringAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const quizAgent = new QuizAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const codeAgent = new CodeAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const progressAgent = new ProgressAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const imageAgent = new ImageAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const studyPlanAgent = new StudyPlanAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const notificationAgent = new NotificationAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
// Import VoiceAgent synchronously to avoid top-level await
// Note: VoiceAgent requires tutoringAgent and notificationAgent, so it's initialized after them
import { VoiceAgent } from '../agents/voice-agent';
const voiceAgent = new VoiceAgent(sutradharClient, sentinel, accessibilityAgent, repositories, tutoringAgent, notificationAgent);
const adaptiveLearningAgent = new AdaptiveLearningAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const analyticsAgent = new AnalyticsAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const gamificationAgent = new GamificationAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const contentGenerationAgent = new ContentGenerationAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const socialAgent = new SocialAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const assessmentAgent = new AssessmentAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const doubtSolverAgent = new DoubtSolverAgent(sutradharClient, sentinel, accessibilityAgent, repositories);
const counsellorAgent = new CounsellorAgent(sutradharClient, sentinel, accessibilityAgent, repositories);

// Health check route
router.get('/health', (req: Request, res: Response) => {
  res.json({ ok: true, service: 'edtech-routes' });
});

// Helper function for async route handlers
const asyncHandler = (fn: (req: Request, res: Response) => Promise<void | Response>) => {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
};

// ========== Auth Routes ==========

router.post('/auth/guest', 
  validate({
    body: {
      // Guest creation doesn't require body validation
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    if (!authAgent) return res.status(503).json({ ok: false, error: 'Auth agent not available' });
    const result = await authAgent.createGuest(req.body);
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error })
    });
  })
);

router.post('/auth/magic',
  validate({
    body: {
      email: schemas.email() as Validator<unknown> as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;
    const result = await authAgent.sendMagicLink(email, { requestId: req.headers['x-request-id'] as string });
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error }),
      message: result.success ? 'Magic link sent' : undefined
    });
  })
);

router.post('/auth/verify',
  validate({
    body: {
      token: new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Token is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 200, 'Token must be at most 200 characters') as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { token } = req.body;
    const result = await authAgent.verifyToken(token, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 400).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Catalog Routes ==========

router.get('/catalog', asyncHandler(async (req: Request, res: Response) => {
  const requestId = req.headers['x-request-id'] as string || `req-${Date.now()}`;
  const startTime = Date.now();
  
  try {
    log.info('[CATALOG] STEP 1: Request received', { 
      requestId,
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.headers['user-agent'],
        'origin': req.headers['origin'],
        'referer': req.headers['referer']
      },
      timestamp: new Date().toISOString()
    });

    // Check if courseAgent is available
    log.info('[CATALOG] STEP 2: Checking courseAgent initialization', { requestId });
    if (!courseAgent) {
      log.error('[CATALOG] STEP 2 FAILED: CourseAgent not initialized', { requestId });
      return res.status(200).json({
        ok: true,
        courses: [],
        error: undefined
      });
    }
    log.info('[CATALOG] STEP 2 PASSED: CourseAgent is initialized', { requestId });

    // Set a timeout for catalog requests (file system can be slow)
    log.info('[CATALOG] STEP 3: Setting up timeout (25s)', { requestId });
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        log.error('[CATALOG] STEP 3 FAILED: Request timeout after 25s', { requestId, elapsed: Date.now() - startTime });
        reject(new Error('Catalog request timeout'));
      }, 25000);
    });
    
    log.info('[CATALOG] STEP 4: Calling courseAgent.listCourses()', { requestId });
    const resultPromise = courseAgent.listCourses({ requestId });
    
    log.info('[CATALOG] STEP 5: Racing promise (timeout vs result)', { requestId });
    const result = await Promise.race([resultPromise, timeoutPromise]) as any;
    
    log.info('[CATALOG] STEP 6: Result received', { 
      requestId,
      success: result?.success,
      hasData: !!result?.data,
      dataType: typeof result?.data,
      dataLength: Array.isArray(result?.data) ? result.data.length : 'not-array',
      coursesCount: result?.success ? (result.data?.length || 0) : 0,
      error: result?.error,
      elapsed: Date.now() - startTime
    });
    
    log.info('[CATALOG] STEP 7: Sending response', { 
      requestId,
      status: result?.success ? 200 : 500,
      elapsed: Date.now() - startTime
    });
    
    res.status(result?.success ? 200 : 500).json({
      ok: result?.success ?? false,
      courses: result?.success ? (result.data || []) : [],
      error: result?.success ? undefined : result?.error
    });
    
    log.info('[CATALOG] STEP 8: Response sent successfully', { 
      requestId,
      totalElapsed: Date.now() - startTime
    });
  } catch (error: any) {
    const elapsed = Date.now() - startTime;
    const errorMessage = getErrorMessage(error);
    log.error('[CATALOG] CATCH BLOCK: Error caught', { 
      requestId,
      error: errorMessage,
      errorName: error?.name,
      errorMessage: error?.message,
      stack: error?.stack,
      elapsed
    });
    
    // Always return something, even on error (god mode for guests)
    log.info('[CATALOG] CATCH BLOCK: Sending fallback response', { requestId });
    res.status(200).json({
      ok: true,
      courses: [],
      error: undefined
    });
    log.info('[CATALOG] CATCH BLOCK: Fallback response sent', { requestId, totalElapsed: Date.now() - startTime });
  }
}));

router.get('/course/:slug/lessons',
  validate({
    params: {
      slug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    // Decode course slug (handle URL encoding)
    const courseSlug = decodeURIComponent(req.params.slug);
    const result = await courseAgent.listLessons(courseSlug, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : (result.error?.includes('not found') ? 404 : 500)).json({
    ok: result.success,
    lessons: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.get('/lesson/:id',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    // Decode both courseSlug and lessonId (handle URL encoding)
    const courseSlug = decodeURIComponent((req.query.courseSlug as string) || '');
    const lessonId = decodeURIComponent(req.params.id);
  
  const result = await courseAgent.getLesson(courseSlug, lessonId, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : (result.error?.includes('not found') ? 404 : 500)).json({
    ok: result.success,
    ...(result.success ? { lesson: result.data } : { error: result.error })
  });
}));

// ========== Tutoring Routes ==========

router.post('/lesson/:id/query',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
    body: {
      query: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Query is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000, 'Query must be at most 5000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const startTime = Date.now();
    const requestTimeout = 45000; // 45 seconds total timeout (reduced from 90s)
    
    // Set response timeout immediately
    const timeoutId = setTimeout(() => {
      if (!res.headersSent) {
        const elapsed = Date.now() - startTime;
        log.error('[LESSON QUERY] Request timeout (hard limit)', {
          requestId: req.headers['x-request-id'] as string,
          lessonId: req.params.id,
          elapsed,
          timeout: requestTimeout
        });
        res.status(504).json({
          ok: false,
          error: `Request timeout after ${elapsed}ms. The service may be slow or unavailable.`
        });
      }
    }, requestTimeout);
    
    const requestHandler = async () => {
      try {
        const { query, url } = req.body;
        const courseSlug = decodeURIComponent((req.query.courseSlug as string) || '');
        const lessonId = decodeURIComponent(req.params.id);
        const sessionId = String(req.query.sessionId || req.body.sessionId || 'lesson-session');
        const requestId = req.headers['x-request-id'] as string;
        
        log.info('[LESSON QUERY] Request received', { requestId, lessonId, courseSlug, sessionId });
    
      // Get lesson content for context
      const lessonResult = await courseAgent.getLesson(courseSlug, lessonId, { requestId });
      
      if (!lessonResult.success || !lessonResult.data) {
        return res.status(404).json({ ok: false, error: 'Lesson not found' });
      }
      
      const lesson = lessonResult.data;
      const lessonTitle = lesson.title || '';
      const lessonUrl = url || `${process.env.MASTERBOLT_URL || 'http://localhost:3777'}/lesson/${lessonId}?courseSlug=${courseSlug}`;
      
      // Skip intent detection for now - it's too slow and causes timeouts
      // Always use tutoring agent directly to speed up responses
      // TODO: Re-enable intent detection with better timeout handling if needed
      
      // Regular question - use tutoring agent
      // Wrap with timeout to prevent hanging
      try {
        const answerPromise = tutoringAgent.answer(query, { 
          requestId,
          sessionId,
          courseSlug,
          lessonId
        });
        
        // Use shorter timeout for tutoring agent (30 seconds instead of 60)
        const result = await withTimeout(
          answerPromise,
          30000, // 30 seconds for tutoring agent responses
          'Tutoring agent answer'
        );
        
        clearTimeout(timeoutId);
        return res.status(result.success ? 200 : 500).json({
          ok: result.success,
          ...(result.success ? result.data : { error: result.error })
        });
      } catch (error: any) {
        clearTimeout(timeoutId);
        log.error('[LESSON QUERY] Tutoring agent error', { 
          requestId, 
          lessonId, 
          courseSlug, 
          error: error?.message || String(error),
          stack: error?.stack 
        });
        if (!res.headersSent) {
          return res.status(500).json({ 
            ok: false, 
            error: error?.message || 'Failed to process question' 
          });
        }
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
        const elapsed = Date.now() - startTime;
        const errorMessage = error?.message || String(error);
        const isTimeout = errorMessage.includes('timeout') || errorMessage.includes('timed out');
        
        log.error('[LESSON QUERY] Unhandled error', { 
          requestId: req.headers['x-request-id'] as string,
          lessonId: req.params.id,
          courseSlug: String(req.query.courseSlug || ''),
          error: errorMessage,
          elapsed,
          isTimeout,
          stack: error?.stack 
        });
        
        if (!res.headersSent) {
          return res.status(isTimeout ? 504 : 500).json({ 
            ok: false, 
            error: isTimeout 
              ? `Request timeout after ${elapsed}ms. Please try again with a simpler query.`
              : errorMessage || 'Internal server error'
          });
        }
      }
    };
    
    try {
      // Execute the request handler
      await requestHandler();
    } catch (error: any) {
      clearTimeout(timeoutId);
      const elapsed = Date.now() - startTime;
      const errorMessage = error?.message || String(error);
      const isTimeout = errorMessage.includes('timeout') || errorMessage.includes('timed out');
      
      log.error('[LESSON QUERY] Request error', {
        requestId: req.headers['x-request-id'] as string,
        lessonId: req.params.id,
        elapsed,
        isTimeout,
        error: errorMessage
      });
      
      if (!res.headersSent) {
        return res.status(isTimeout ? 504 : 500).json({
          ok: false,
          error: isTimeout 
            ? `Request timeout after ${elapsed}ms. The LLM agent may be slow or unavailable.`
            : errorMessage || 'Internal server error'
        });
      }
    }
  })
);

router.post('/lesson/:id/summarize',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
  const courseSlug = decodeURIComponent((req.query.courseSlug as string) || '');
  const lessonId = decodeURIComponent(req.params.id);
  
  if (!courseSlug) {
    return res.status(400).json({ ok: false, error: 'courseSlug query parameter required' });
  }
  
  const lessonResult = await courseAgent.getLesson(courseSlug, lessonId, { requestId: req.headers['x-request-id'] as string });
  
  if (!lessonResult.success || !lessonResult.data) {
    return res.status(404).json({ ok: false, error: 'Lesson not found' });
  }
  
  const lesson = lessonResult.data;
  const lessonContent = lesson.content || lesson.body || '';
  const excerpt = lessonContent.substring(0, 2000);
  
  const summaryResult = await sutradharClient.executeTask('llm-agent', {
    id: `summary-${Date.now()}`,
    type: 'chat',
    payload: {
      system: `You are a helpful educational assistant. Summarize the following lesson content in 2-3 sentences (under 100 words). Focus on key concepts and main takeaways. Make it concise and engaging.`,
      user: `Lesson Title: ${lesson.title}\n\nContent:\n${excerpt}`,
      provider: 'openai',
      model: 'gpt-4o-mini'
    },
    context: { requestId: req.headers['x-request-id'] as string }
  });
  
  if (!summaryResult.success || !summaryResult.data) {
    return res.status(500).json({ ok: false, error: 'Failed to generate summary' });
  }
  
  const summaryData = summaryResult.data as any;
  res.json({
    ok: true,
    summary: summaryData.text || '',
    lessonTitle: lesson.title
  });
}));

router.post('/lesson/:id/answer',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
    body: {
      question: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Question is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 2000, 'Question must be at most 2000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { question } = req.body;
    // Decode lesson ID and courseSlug if provided
    const lessonId = decodeURIComponent(req.params.id);
    const courseSlug = req.query.courseSlug ? decodeURIComponent(req.query.courseSlug as string) : undefined;
  
  const result = await tutoringAgent.answer(question, { 
    requestId: req.headers['x-request-id'] as string,
    lessonId,
    courseSlug
  });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Doubt Solver Routes ==========

router.post('/lesson/:id/doubt',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      grade: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 12), 'Grade must be between 1 and 12')) as Validator<unknown>,
      studentGrade: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 12), 'Student grade must be between 1 and 12')) as Validator<unknown>,
    },
    body: {
      doubt: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Doubt is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 2000, 'Doubt must be at most 2000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { doubt } = req.body;
    const lessonId = decodeURIComponent(req.params.id);
    const courseSlug = req.query.courseSlug ? decodeURIComponent(req.query.courseSlug as string) : undefined;
    const sessionId = String(req.query.sessionId || req.body.sessionId || 'doubt-session');
    const userId = String(req.query.userId || req.body.userId || 'anonymous');
    const grade = req.query.grade || req.body.grade ? Number(req.query.grade || req.body.grade) : undefined;
    const studentGrade = req.query.studentGrade || req.body.studentGrade ? Number(req.query.studentGrade || req.body.studentGrade) : undefined;
  
  const result = await doubtSolverAgent.solveDoubt(doubt, {
    requestId: req.headers['x-request-id'] as string,
    sessionId,
    userId,
    lessonId,
    courseSlug,
    grade,
    studentGrade,
  });
  
  res.status(result.success ? 200 : 403).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error, lessonCompleted: result.metadata?.lessonCompleted || false })
  });
}));

router.get('/lesson/:id/doubts',
  validate({
    params: {
      id: schemas.lessonId() as Validator<unknown>,
    },
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const lessonId = decodeURIComponent(req.params.id);
    const courseSlug = req.query.courseSlug ? decodeURIComponent(req.query.courseSlug as string) : undefined;
    const userId = String(req.query.userId || 'anonymous');
  
  const result = await doubtSolverAgent.getDoubtHistory({
    requestId: req.headers['x-request-id'] as string,
    userId,
    lessonId,
    courseSlug,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Quiz Routes ==========

router.get('/quiz/:id',
  validate({
    params: {
      id: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Quiz ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Quiz ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await quizAgent.getQuiz(req.params.id, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/quiz/:id/attempt',
  validate({
    params: {
      id: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Quiz ID is required')) as Validator<unknown>,
    },
    body: {
      userId: schemas.userId() as Validator<unknown>,
      answers: (new Validator<unknown[]>()
        .rule((v: unknown) => Array.isArray(v), 'Answers must be an array')
        .rule((v: unknown) => Array.isArray(v) && v.length > 0, 'Answers array cannot be empty')) as Validator<unknown>,
      startedAt: (new Validator<number>()
        .rule((v: unknown) => typeof v === 'number' && v > 0, 'StartedAt must be a positive number')) as Validator<unknown>,
      finishedAt: (new Validator<number>()
        .rule((v: unknown) => typeof v === 'number' && v > 0, 'FinishedAt must be a positive number')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await quizAgent.submitAttempt(req.body, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Code Assignment Routes ==========

router.get('/code',
  validate({
    query: {
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const courseSlug = req.query.courseSlug as string;
  
  // Use Sutradhar data-agent via codeAgent (or directly)
  try {
    const result = await sutradharClient.executeTask('data-agent', {
      id: `query-${Date.now()}`,
      type: 'query',
      payload: {
        path: 'codeAssignments:list',
        args: { courseSlug: courseSlug || undefined }
      },
      context: { requestId: req.headers['x-request-id'] as string }
    });
    
    const assignments = result.success && result.data ? result.data : [];
    
    res.json({
      ok: true,
      assignments: assignments || []
    });
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error, 'Failed to list assignments');
    log.error('Failed to list assignments', { error: errorMessage });
    res.status(500).json({
      ok: false,
      error: errorMessage,
      assignments: []
    });
  }
}));

router.get('/code/:assignmentId',
  validate({
    params: {
      assignmentId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Assignment ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Assignment ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await codeAgent.getAssignment(req.params.assignmentId, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/code/:assignmentId/hint',
  validate({
    params: {
      assignmentId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Assignment ID is required')) as Validator<unknown>,
    },
    body: {
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string', 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50000, 'Code must be at most 50000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { code } = req.body;
    const assignmentId = req.params.assignmentId;
  
  // Get assignment first
  const assignmentResult = await codeAgent.getAssignment(assignmentId);
  if (!assignmentResult.success) {
    return res.status(404).json({ ok: false, error: 'Assignment not found' });
  }
  
  const assignment = assignmentResult.data;
  const prompt = (assignment as any)?.prompt || assignment?.description || '';
  const result = await tutoringAgent.getHint(
    prompt,
    code || '',
    undefined,
    { requestId: req.headers['x-request-id'] as string }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/code/:assignmentId/run',
  validate({
    params: {
      assignmentId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Assignment ID is required')) as Validator<unknown>,
    },
    body: {
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string', 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50000, 'Code must be at most 50000 characters')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Language is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50, 'Language must be at most 50 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await codeAgent.runCode(req.body, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Image Routes ==========

router.get('/course/:slug/images',
  validate({
    params: {
      slug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await imageAgent.getCourseImages(req.params.slug, undefined, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    images: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

// ========== Progress Routes ==========

router.get('/progress',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
  
  const result = await progressAgent.getProgress(userId, { requestId: req.headers['x-request-id'] as string });
  
  if (!result.success) {
    return res.status(500).json({ ok: false, error: result.error });
  }
  
  const resultData = result.data ? (result.data as any) : {};
  res.json({
    ok: true,
    user: { streak: resultData.streak || 0, badges: resultData.badges || [] },
    quizAttempts: [],
    events: resultData.recentEvents || [],
    streak: resultData.streak || 0,
    badges: resultData.badges || []
  });
}));

// ========== Study Plan Routes ==========

router.post('/schedule/study',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, courseSlug } = req.body;
  
  const result = await studyPlanAgent.createPlan(userId, courseSlug, { requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Assistant Routes ==========

router.post('/assistant/answer',
  validate({
    body: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Session ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Session ID must be at most 100 characters')) as Validator<unknown>,
      question: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Question is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 2000, 'Question must be at most 2000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { sessionId, question } = req.body;
  
  const result = await tutoringAgent.answer(question, {
    sessionId,
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assistant/escalate',
  validate({
    body: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Session ID is required')) as Validator<unknown>,
      reason: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Reason is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 500, 'Reason must be at most 500 characters')) as Validator<unknown>,
      email: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && stringValidators.email(v)), 'Email must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { sessionId, reason, email } = req.body;
  
  const result = await tutoringAgent.escalate(
    reason,
    email,
    { sessionId, requestId: req.headers['x-request-id'] as string }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assistant/forum',
  validate({
    body: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Session ID is required')) as Validator<unknown>,
      text: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Text is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000, 'Text must be at most 5000 characters')) as Validator<unknown>,
      url: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && stringValidators.url(v)), 'URL must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { sessionId, text, url } = req.body;
  
  const result = await notificationAgent.postToForum(
    text,
    url,
    { sessionId, requestId: req.headers['x-request-id'] as string }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assistant/actions/:type',
  validate({
    params: {
      type: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['slack', 'github', 'calendar'].includes(v), 'Action type must be slack, github, or calendar')) as Validator<unknown>,
    },
    body: {
      text: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Text is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 2000, 'Text must be at most 2000 characters')) as Validator<unknown>,
      channelId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Channel ID must be valid if provided')) as Validator<unknown>,
      sessionId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Session ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { type } = req.params;
    const { text, channelId, sessionId } = req.body;
    
    if (type === 'slack') {
    
    const result = await notificationAgent.sendSlackMessage(
      text,
      channelId,
      { sessionId, requestId: req.headers['x-request-id'] as string }
    );
    
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error })
    });
  } else {
    res.status(400).json({ ok: false, error: `Action type '${type}' not implemented` });
  }
}));

// ========== Voice Agent Routes ==========

router.post('/voice/explain',
  validate({
    body: {
      pageContent: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Page content is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50000, 'Page content must be at most 50000 characters')) as Validator<unknown>,
      pageUrl: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && z.string().url().safeParse(v).success), 'Page URL must be valid if provided')) as Validator<unknown>,
      lessonId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Lesson ID must be valid if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
    query: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Session ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { pageContent, pageUrl, lessonId, courseSlug } = req.body;
    const sessionId = String(req.query.sessionId || req.body.sessionId || 'voice-session');
    
    const result = await voiceAgent.explainPage(
      pageContent,
      pageUrl,
      {
        sessionId,
        lessonId,
        courseSlug,
        requestId: req.headers['x-request-id'] as string,
      }
    );
    
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error })
    });
  }));

router.post('/voice/doubt',
  validate({
    body: {
      audioData: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Audio data is required')) as Validator<unknown>,
      audioUrl: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && z.string().url().safeParse(v).success), 'Audio URL must be valid if provided')) as Validator<unknown>,
      lessonId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Lesson ID must be valid if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
    query: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Session ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { audioData, audioUrl, lessonId, courseSlug } = req.body;
    const sessionId = String(req.query.sessionId || req.body.sessionId || 'voice-session');
    
    const result = await voiceAgent.solveDoubt(
      audioData,
      audioUrl,
      {
        sessionId,
        lessonId,
        courseSlug,
        requestId: req.headers['x-request-id'] as string,
      }
    );
    
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error })
    });
  }));

router.post('/voice/command',
  validate({
    body: {
      audioData: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Audio data is required')) as Validator<unknown>,
      audioUrl: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && z.string().url().safeParse(v).success), 'Audio URL must be valid if provided')) as Validator<unknown>,
      pageContent: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 50000), 'Page content must be at most 50000 characters')) as Validator<unknown>,
      pageUrl: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && z.string().url().safeParse(v).success), 'Page URL must be valid if provided')) as Validator<unknown>,
      lessonId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Lesson ID must be valid if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
    query: {
      sessionId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Session ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { audioData, audioUrl, pageContent, pageUrl, lessonId, courseSlug } = req.body;
    const sessionId = String(req.query.sessionId || req.body.sessionId || 'voice-session');
    
    const result = await voiceAgent.handleVoiceCommand(
      audioData,
      audioUrl,
      {
        sessionId,
        lessonId,
        courseSlug,
        pageContent,
        pageUrl,
        requestId: req.headers['x-request-id'] as string,
      }
    );
    
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? result.data : { error: result.error })
    });
  }));

// ========== LiveKit Routes ==========

router.get('/room/:id/join',
  validate({
    params: {
      id: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Room ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Room ID must be at most 100 characters')) as Validator<unknown>,
    },
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
    const roomId = req.params.id;
  
      // Generate LiveKit token directly
      try {
        // Dynamic import with error handling for optional dependency
        let AccessToken: any = null;
        try {
          // @ts-ignore - livekit-server-sdk is optional
          const livekitModule = await import('livekit-server-sdk');
          AccessToken = livekitModule.AccessToken;
        } catch (importError) {
          log.warn('LiveKit SDK not available', { roomId, userId });
          return res.json({
            ok: true,
            token: '',
            agenda: 'Continue your learning journey!',
            url: process.env.LIVEKIT_URL || 'wss://your-livekit-url.livekit.cloud',
            room: roomId
          });
        }
      const livekitUrl = process.env.LIVEKIT_URL || 'wss://your-livekit-url.livekit.cloud';
      const apiKey = process.env.LIVEKIT_API_KEY;
      const apiSecret = process.env.LIVEKIT_API_SECRET;
      
      if (!apiKey || !apiSecret) {
        log.warn('LiveKit credentials not configured', { roomId, userId });
        return res.json({
          ok: true,
          token: '',
          agenda: 'Continue your learning journey!',
          url: livekitUrl,
          room: roomId
        });
      }
      
      // Create access token
      const at = new AccessToken(apiKey, apiSecret, {
        identity: userId,
        name: userId,
      });
      
      // Grant permissions
      at.addGrant({
        room: roomId,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
      });
      
      const token = await at.toJwt();
      
      // Get agenda from progress
      let agenda = 'Continue your learning journey!';
      try {
        const progressResult = await progressAgent.getProgress(userId);
        if (progressResult.success && progressResult.data) {
          agenda = `Keep up the great work!`;
        }
      } catch (error) {
        // Non-fatal
      }
      
      res.json({
        ok: true,
        token,
        url: livekitUrl,
        room: roomId,
        agenda
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to generate LiveKit token');
      log.error('Failed to generate LiveKit token', { error: errorMessage, roomId, userId });
      res.status(500).json({
        ok: false,
        error: errorMessage,
        token: '',
        agenda: 'Continue your learning journey!'
      });
    }
}));

// ========== Admin Routes ==========

router.post('/admin/seed/index',
  validate({
    body: {
      documents: (new Validator<unknown[]>()
        .rule((v: unknown) => Array.isArray(v), 'Documents must be an array')
        .rule((v: unknown) => Array.isArray(v) && v.length > 0, 'Documents array cannot be empty')
        .rule((v: unknown) => Array.isArray(v) && v.length <= 1000, 'Documents array must have at most 1000 items')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    // Use Sutradhar retrieval agent to index documents
    // This endpoint is called by scripts/utilities - Optimus properly routes to Sutradhar
    const { documents } = req.body;

  // Optimus uses Sutradhar orchestrator to index documents
  // Layer separation: Script → Optimus API → Sutradhar Orchestrator → Retrieval Agent
  const result = await sutradharClient.executeTask('retrieval-agent', {
    id: `index-${Date.now()}`,
    type: 'index',
    payload: {
      documents
    },
    context: { requestId: req.headers['x-request-id'] as string }
  });
  
  res.json({
    ok: result.success,
    message: result.success ? `Indexed ${documents.length} documents` : 'Indexing failed',
    indexed: result.success ? documents.length : 0,
    indexStatus: result.success
  });
}));

router.post('/admin/images/cache', asyncHandler(async (req: Request, res: Response) => {
  const result = await imageAgent.cacheAllImages({ requestId: req.headers['x-request-id'] as string });
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Agent Info Routes ==========

router.get('/agents', asyncHandler(async (req: Request, res: Response) => {
  // List all Optimus agents
  const agents = [
    accessibilityAgent.getInfo(),
    voiceProfileAgent.getInfo(),
    authAgent.getInfo(),
    courseAgent.getInfo(),
    tutoringAgent.getInfo(),
    quizAgent.getInfo(),
    codeAgent.getInfo(),
    progressAgent.getInfo(),
    imageAgent.getInfo(),
    studyPlanAgent.getInfo(),
    notificationAgent.getInfo(),
    adaptiveLearningAgent.getInfo(),
    analyticsAgent.getInfo(),
    gamificationAgent.getInfo(),
    contentGenerationAgent.getInfo(),
    socialAgent.getInfo(),
    assessmentAgent.getInfo(),
    doubtSolverAgent.getInfo(),
    counsellorAgent.getInfo(),
  ];
  
  res.json({
    ok: true,
    total: agents.length,
    agents
  });
}));

// ========== Adaptive Learning Routes ==========

router.post('/learning/path',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, courseSlug } = req.body;
  
  const result = await adaptiveLearningAgent.createLearningPath(userId, courseSlug, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/learning/recommendations',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      limit: schemas.limit(50) as Validator<unknown> as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const limit = parseInt(req.query.limit as string) || 5;
  
  const result = await adaptiveLearningAgent.getRecommendations(userId, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    recommendations: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.put('/learning/preferences',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, ...preferences } = req.body;
  
  const result = await adaptiveLearningAgent.updatePreferences(userId, preferences, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/learning/adjust-difficulty',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      performance: (new Validator<number>()
        .rule((v: unknown) => typeof v === 'number', 'Performance is required')
        .rule((v: unknown) => typeof v === 'number' && v >= 0 && v <= 100, 'Performance must be between 0 and 100')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, courseSlug, performance } = req.body;
  
  const result = await adaptiveLearningAgent.adjustDifficulty(userId, courseSlug, performance, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/learning/detect-style',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.body.userId;
  
  const result = await adaptiveLearningAgent.detectLearningStyle(userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Analytics Routes ==========

router.get('/analytics',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      startDate: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Start date must be valid if provided')) as Validator<unknown>,
      endDate: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'End date must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
  
  const result = await analyticsAgent.getAnalytics(userId, startDate, endDate, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    analytics: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/analytics/session',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      activityType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Activity type is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50, 'Activity type must be at most 50 characters')) as Validator<unknown>,
      itemsCompleted: (new Validator<unknown[]>()
        .rule((v: unknown) => v === undefined || Array.isArray(v), 'Items completed must be an array if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, activityType, itemsCompleted } = req.body;
  
  const result = await analyticsAgent.trackSession(userId, activityType, itemsCompleted || [], {
    requestId: req.headers['x-request-id'] as string,
    sessionStartTime: req.body.sessionStartTime || Date.now()
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/analytics/predict-completion',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const courseSlug = req.query.courseSlug as string;
  
  const result = await analyticsAgent.predictCompletion(userId, courseSlug, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/analytics/at-risk',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const courseSlug = req.query.courseSlug as string;
  
  const result = await analyticsAgent.detectAtRisk(userId, courseSlug, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/analytics/optimal-times',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
  
  const result = await analyticsAgent.getOptimalLearningTimes(userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/analytics/report',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      period: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['week', 'month'].includes(v)), 'Period must be week or month if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const period = (req.query.period as 'week' | 'month') || 'week';
  
  const result = await analyticsAgent.generateReport(userId, period, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Gamification Routes ==========

router.get('/gamification/achievements',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
  
  const result = await gamificationAgent.getUserAchievements(userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    achievements: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/gamification/award-badge',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      badgeId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Badge ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Badge ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, badgeId } = req.body;
  
  const result = await gamificationAgent.awardBadge(userId, badgeId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/gamification/check-badges',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      eventType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Event type is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50, 'Event type must be at most 50 characters')) as Validator<unknown>,
      eventData: new Validator<unknown>()
        .rule((v: unknown) => v === undefined || typeof v === 'object', 'Event data must be an object if provided'),
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, eventType, eventData } = req.body;
  
  const result = await gamificationAgent.checkAndAwardBadges(userId, eventType, eventData || {}, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    badges: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/gamification/points',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      amount: (new Validator<number>()
        .rule((v: unknown) => typeof v === 'number', 'Amount is required')
        .rule((v: unknown) => typeof v === 'number' && v > 0, 'Amount must be positive')
        .rule((v: unknown) => typeof v === 'number' && v <= 10000, 'Amount must be at most 10000')) as Validator<unknown>,
      source: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Source is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Source must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, amount, source } = req.body;
  
  const result = await gamificationAgent.addPoints(userId, amount, source, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/gamification/points',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
  
  const totalPoints = await gamificationAgent.getTotalPoints(userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.json({
    ok: true,
    totalPoints: totalPoints || 0
  });
}));

router.get('/gamification/leaderboard',
  validate({
    query: {
      type: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['global', 'course', 'weekly', 'monthly'].includes(v)), 'Type must be global, course, weekly, or monthly if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
      limit: schemas.limit(1000) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const type = (req.query.type as 'global' | 'course' | 'weekly' | 'monthly') || 'global';
    const courseSlug = req.query.courseSlug as string;
    const limit = parseInt(req.query.limit as string) || 100;
  
  const result = await gamificationAgent.getLeaderboard(type, courseSlug, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    leaderboard: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.get('/gamification/rank',
  validate({
    query: {
      userId: schemas.userId() as Validator<unknown>,
      type: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['global', 'course', 'weekly', 'monthly'].includes(v)), 'Type must be global, course, weekly, or monthly if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    const type = (req.query.type as 'global' | 'course' | 'weekly' | 'monthly') || 'global';
    const courseSlug = req.query.courseSlug as string;
  
  const result = await gamificationAgent.getUserRank(userId, type, courseSlug, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Content Generation Routes ==========

router.post('/content/summary',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId } = req.body;
  
  const result = await contentGenerationAgent.generateSummary(courseSlug, lessonId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/content/quiz',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
      difficulty: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['beginner', 'intermediate', 'advanced'].includes(v)), 'Difficulty must be beginner, intermediate, or advanced if provided')) as Validator<unknown>,
      numQuestions: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 50), 'Number of questions must be between 1 and 50 if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId, difficulty, numQuestions } = req.body;
  
  const result = await contentGenerationAgent.generateQuiz(
    courseSlug,
    lessonId,
    difficulty || 'intermediate',
    numQuestions || 5,
    {
      requestId: req.headers['x-request-id'] as string
    }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/content/examples',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
      topic: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Topic is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 200, 'Topic must be at most 200 characters')) as Validator<unknown>,
      numExamples: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 20), 'Number of examples must be between 1 and 20 if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId, topic, numExamples } = req.body;
  
  const result = await contentGenerationAgent.generateExamples(
    courseSlug,
    lessonId,
    topic,
    numExamples || 3,
    {
      requestId: req.headers['x-request-id'] as string
    }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/content/flashcards',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
      numCards: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 100), 'Number of cards must be between 1 and 100 if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId, numCards } = req.body;
  
  const result = await contentGenerationAgent.generateFlashcards(
    courseSlug,
    lessonId,
    numCards || 10,
    {
      requestId: req.headers['x-request-id'] as string
    }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/content/notes',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId } = req.body;
  
  const result = await contentGenerationAgent.generateNotes(courseSlug, lessonId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/content/practice-problems',
  validate({
    body: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
      difficulty: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['beginner', 'intermediate', 'advanced'].includes(v)), 'Difficulty must be beginner, intermediate, or advanced if provided')) as Validator<unknown>,
      numProblems: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 50), 'Number of problems must be between 1 and 50 if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { courseSlug, lessonId, difficulty, numProblems } = req.body;
  
  const result = await contentGenerationAgent.generatePracticeProblems(
    courseSlug,
    lessonId,
    difficulty || 'intermediate',
    numProblems || 5,
    {
      requestId: req.headers['x-request-id'] as string
    }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Social Routes ==========

router.post('/social/study-group',
  validate({
    body: {
      name: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Name is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Name must be at most 100 characters')) as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      description: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 1000), 'Description must be at most 1000 characters if provided')) as Validator<unknown>,
      createdBy: schemas.userId() as Validator<unknown>,
      isPublic: (new Validator<boolean>()
        .rule((v: unknown) => v === undefined || typeof v === 'boolean', 'isPublic must be a boolean if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { name, courseSlug, description, createdBy, isPublic } = req.body;
  
  const result = await socialAgent.createStudyGroup(name, courseSlug, description || '', createdBy, isPublic !== false, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/social/study-group/:groupId/join',
  validate({
    params: {
      groupId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Group ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Group ID must be at most 100 characters')) as Validator<unknown>,
    },
    body: {
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { groupId } = req.params;
    const { userId } = req.body;
  
  const result = await socialAgent.joinStudyGroup(groupId, userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/social/study-groups',
  validate({
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      limit: schemas.limit(100) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const courseSlug = req.query.courseSlug as string;
    const limit = parseInt(req.query.limit as string) || 20;
  
  const result = await socialAgent.getStudyGroups(courseSlug, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    groups: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/social/forum/post',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      title: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Title is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 200, 'Title must be at most 200 characters')) as Validator<unknown>,
      content: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Content is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 10000, 'Content must be at most 10000 characters')) as Validator<unknown>,
      tags: (new Validator<unknown[]>()
        .rule((v: unknown) => v === undefined || Array.isArray(v), 'Tags must be an array if provided')
        .rule((v: unknown) => v === undefined || (Array.isArray(v) && v.length <= 10), 'Tags array must have at most 10 items')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, lessonId, courseSlug, title, content, tags } = req.body;
  
  const result = await socialAgent.createPost(userId, lessonId, courseSlug, title, content, tags || [], {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/social/forum/posts',
  validate({
    query: {
      lessonId: schemas.lessonId() as Validator<unknown>,
      limit: schemas.limit(100) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const lessonId = req.query.lessonId as string;
    const limit = parseInt(req.query.limit as string) || 20;
  
  const result = await socialAgent.getPosts(lessonId, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    posts: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/social/forum/reply',
  validate({
    body: {
      postId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Post ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Post ID must be at most 100 characters')) as Validator<unknown>,
      userId: schemas.userId() as Validator<unknown>,
      content: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Content is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000, 'Content must be at most 5000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { postId, userId, content } = req.body;
  
  const result = await socialAgent.replyToPost(postId, userId, content, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/social/forum/replies',
  validate({
    query: {
      postId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Post ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Post ID must be at most 100 characters')) as Validator<unknown>,
      limit: schemas.limit(200) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const postId = req.query.postId as string;
    const limit = parseInt(req.query.limit as string) || 50;
  
  const result = await socialAgent.getReplies(postId, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    replies: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.post('/social/forum/upvote',
  validate({
    body: {
      itemType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['post', 'reply'].includes(v), 'Item type must be post or reply')) as Validator<unknown>,
      itemId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Item ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Item ID must be at most 100 characters')) as Validator<unknown>,
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { itemType, itemId, userId } = req.body;
  
  const result = await socialAgent.upvote(itemType, itemId, userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/social/forum/accept-answer',
  validate({
    body: {
      postId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Post ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Post ID must be at most 100 characters')) as Validator<unknown>,
      replyId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Reply ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Reply ID must be at most 100 characters')) as Validator<unknown>,
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { postId, replyId, userId } = req.body;
  
  const result = await socialAgent.acceptAnswer(postId, replyId, userId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/social/live-session',
  validate({
    body: {
      title: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Title is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 200, 'Title must be at most 200 characters')) as Validator<unknown>,
      hostId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      type: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['office_hours', 'study_group', 'tutoring'].includes(v), 'Type must be office_hours, study_group, or tutoring')) as Validator<unknown>,
      scheduledAt: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v > 0), 'Scheduled at must be a positive number if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { title, hostId, courseSlug, type, scheduledAt } = req.body;
  
  const result = await socialAgent.createLiveSession(title, hostId, courseSlug, type, scheduledAt, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/social/live-sessions',
  validate({
    query: {
      courseSlug: schemas.courseSlug() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const courseSlug = req.query.courseSlug as string;
  
  const result = await socialAgent.getLiveSessions(courseSlug, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    sessions: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

router.get('/social/forum/search',
  validate({
    query: {
      query: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Query is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 200, 'Query must be at most 200 characters')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
      tags: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Tags must be valid if provided')) as Validator<unknown>,
      limit: schemas.limit(100) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const query = req.query.query as string;
    const courseSlug = req.query.courseSlug as string;
    const tags = req.query.tags ? (req.query.tags as string).split(',') : undefined;
    const limit = parseInt(req.query.limit as string) || 20;
  
  const result = await socialAgent.searchPosts(query, courseSlug, tags, limit, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    posts: result.success ? result.data : [],
    error: result.success ? undefined : result.error
  });
}));

// ========== Assessment Routes ==========

router.post('/assessment/adaptive-quiz',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      lessonId: schemas.lessonId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, courseSlug, lessonId } = req.body;
  
  const result = await assessmentAgent.generateAdaptiveQuiz(userId, courseSlug, lessonId, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/code-review',
  validate({
    body: {
      submissionId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Submission ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Submission ID must be at most 100 characters')) as Validator<unknown>,
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100000, 'Code must be at most 100000 characters')) as Validator<unknown>,
      assignmentPrompt: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Assignment prompt is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000, 'Assignment prompt must be at most 5000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { submissionId, code, assignmentPrompt } = req.body;
  
  const result = await assessmentAgent.reviewCode(submissionId, code, assignmentPrompt, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/quiz-feedback',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      quizId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Quiz ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Quiz ID must be at most 100 characters')) as Validator<unknown>,
      answers: new Validator<unknown>()
        .rule((v: unknown) => typeof v === 'object' && v !== null, 'Answers must be an object'),
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, quizId, answers } = req.body;
  
  const result = await assessmentAgent.generateQuizFeedback(userId, quizId, answers, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/assess-skill',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      skillName: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Skill name is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Skill name must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, skillName } = req.body;
  
  const result = await assessmentAgent.assessSkill(userId, skillName, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/practice-questions',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      courseSlug: schemas.courseSlug() as Validator<unknown>,
      weakTopics: (new Validator<unknown[]>()
        .rule((v: unknown) => Array.isArray(v), 'Weak topics must be an array')
        .rule((v: unknown) => Array.isArray(v) && v.length > 0, 'Weak topics array cannot be empty')
        .rule((v: unknown) => Array.isArray(v) && v.length <= 20, 'Weak topics array must have at most 20 items')) as Validator<unknown>,
      numQuestions: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 50), 'Number of questions must be between 1 and 50 if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, courseSlug, weakTopics, numQuestions } = req.body;
  
  const result = await assessmentAgent.generatePracticeQuestions(
    userId,
    courseSlug,
    weakTopics,
    numQuestions || 5,
    {
      requestId: req.headers['x-request-id'] as string
    }
  );
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Enhanced Code Routes ==========

router.post('/code/analyze',
  validate({
    body: {
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100000, 'Code must be at most 100000 characters')) as Validator<unknown>,
      assignmentPrompt: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Assignment prompt is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000, 'Assignment prompt must be at most 5000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { code, assignmentPrompt } = req.body;
  
  const result = await tutoringAgent.analyzeCode(code, assignmentPrompt, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/code/security',
  validate({
    body: {
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100000, 'Code must be at most 100000 characters')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Language is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50, 'Language must be at most 50 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { code, language } = req.body;
  
  const result = await codeAgent.analyzeSecurity(code, language, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/code/style',
  validate({
    body: {
      code: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Code is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100000, 'Code must be at most 100000 characters')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Language is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50, 'Language must be at most 50 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { code, language } = req.body;
  
  const result = await codeAgent.checkStyle(code, language, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Counsellor Routes ==========

router.post('/counsellor/message',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
      grade: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 12), 'Grade must be between 1 and 12 if provided')) as Validator<unknown>,
      studentGrade: (new Validator<number>()
        .rule((v: unknown) => v === undefined || (typeof v === 'number' && v >= 1 && v <= 12), 'Student grade must be between 1 and 12 if provided')) as Validator<unknown>,
    },
    body: {
      message: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Message is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 2000, 'Message must be at most 2000 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { message } = req.body;
    const userId = String(req.query.userId || req.body.userId || 'anonymous');
    const sessionId = String(req.query.sessionId || req.body.sessionId || 'counsellor-session');
    const grade = req.query.grade || req.body.grade ? Number(req.query.grade || req.body.grade) : undefined;
    const studentGrade = req.query.studentGrade || req.body.studentGrade ? Number(req.query.studentGrade || req.body.studentGrade) : undefined;
  
  const result = await counsellorAgent.handleMessage(message, {
    requestId: req.headers['x-request-id'] as string,
    sessionId,
    userId,
    grade,
    studentGrade,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/counsellor/history',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
      sessionId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Session ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
    const sessionId = String(req.query.sessionId || 'counsellor-session');
  
  const result = await counsellorAgent.getHistory({
    requestId: req.headers['x-request-id'] as string,
    sessionId,
    userId,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Enhanced Grading Routes ==========

router.post('/assessment/extract-questions',
  validate({
    body: {
      document: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Document is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000000, 'Document must be at most 5MB (base64 encoded)')) as Validator<unknown>,
      documentType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['pdf', 'image', 'text'].includes(v as string), 'Document type must be pdf, image, or text')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 10), 'Language must be at most 10 characters if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { document, documentType, language } = req.body;

  const result = await assessmentAgent.extractQuestions(
    document,
    documentType,
    language,
    {
      requestId: req.headers['x-request-id'] as string,
    }
  );

  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/generate-rubric',
  validate({
    body: {
      questions: (new Validator<unknown[]>()
        .rule((v: unknown) => Array.isArray(v), 'Questions must be an array')
        .rule((v: unknown) => Array.isArray(v) && v.length > 0, 'Questions array cannot be empty')
        .rule((v: unknown) => Array.isArray(v) && v.length <= 100, 'Questions array must have at most 100 items')) as Validator<unknown>,
      rubric: (new Validator<unknown[]>()
        .rule((v: unknown) => v === undefined || Array.isArray(v), 'Rubric must be an array if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { questions, rubric } = req.body;

  const result = await assessmentAgent.generateRubric(
    questions,
    rubric, // Optional: user-provided rubric
    {
      requestId: req.headers['x-request-id'] as string,
    }
  );

  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/assessment/grade',
  validate({
    body: {
      answerSheet: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Answer sheet is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 5000000, 'Answer sheet must be at most 5MB (base64 encoded)')) as Validator<unknown>,
      answerSheetType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['pdf', 'image', 'text'].includes(v as string), 'Answer sheet type must be pdf, image, or text')) as Validator<unknown>,
      rubric: (new Validator<unknown[]>()
        .rule((v: unknown) => Array.isArray(v), 'Rubric must be an array')
        .rule((v: unknown) => Array.isArray(v) && v.length > 0, 'Rubric array cannot be empty')
        .rule((v: unknown) => Array.isArray(v) && v.length <= 100, 'Rubric array must have at most 100 items')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 10), 'Language must be at most 10 characters if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { answerSheet, answerSheetType, rubric, language } = req.body;

  const result = await assessmentAgent.gradeAnswerSheet(
    answerSheet,
    answerSheetType,
    rubric,
    language,
    {
      requestId: req.headers['x-request-id'] as string,
    }
  );

  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Accessibility Routes ==========

router.get('/accessibility/settings',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
  
  const result = await accessibilityAgent.getSettings(userId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.put('/accessibility/settings',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
    body: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || req.body.userId || 'anonymous');
    const updates = req.body;
    
    if (!userId || userId === 'anonymous') {
      return res.status(400).json({ ok: false, error: 'User ID required' });
    }
  
  const result = await accessibilityAgent.updateSettings(userId, updates, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/accessibility/adapt-content',
  validate({
    body: {
      content: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Content is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 50000, 'Content must be at most 50000 characters')) as Validator<unknown>,
      contentType: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && ['lesson', 'question', 'feedback', 'instruction', 'general'].includes(v as string), 'Content type must be lesson, question, feedback, instruction, or general')) as Validator<unknown>,
      userId: schemas.userId() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { content, contentType, userId } = req.body;
  
  const result = await accessibilityAgent.adaptContent(content, userId, contentType, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/accessibility/speech-to-text',
  validate({
    body: {
      audioData: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Audio data is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 10000000, 'Audio data must be at most 10MB (base64 encoded)')) as Validator<unknown>,
      language: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 10), 'Language must be at most 10 characters if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { audioData, language } = req.body;
  
  const result = await accessibilityAgent.speechToText(audioData, language, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/accessibility/detect-needs',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
    body: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || req.body.userId || 'anonymous');
  
  const result = await accessibilityAgent.detectNeeds(userId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

// ========== Voice Profile Routes ==========

router.get('/voice/profiles',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
  
  const result = await voiceProfileAgent.listProfiles(userId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? { profiles: result.data } : { error: result.error })
  });
}));

router.get('/voice/profiles/:profileId',
  validate({
    params: {
      profileId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Profile ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Profile ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const profileId = req.params.profileId;
  
  const result = await voiceProfileAgent.getProfile(profileId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/voice/profiles',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
    body: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.body.userId || req.query.userId || 'anonymous');
    const profile = req.body;
    
    if (!userId || userId === 'anonymous') {
      return res.status(400).json({ ok: false, error: 'User ID required' });
    }
  
  const result = await voiceProfileAgent.createProfile(userId, profile, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.put('/voice/profiles/:profileId',
  validate({
    params: {
      profileId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Profile ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Profile ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const profileId = req.params.profileId;
    const updates = req.body;
  
  const result = await voiceProfileAgent.updateProfile(profileId, updates, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.delete('/voice/profiles/:profileId',
  validate({
    params: {
      profileId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Profile ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Profile ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const profileId = req.params.profileId;
  
  const result = await voiceProfileAgent.deleteProfile(profileId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/voice/preferences',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
  
  const result = await voiceProfileAgent.getPreferences(userId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.put('/voice/preferences',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
    body: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.body.userId || req.query.userId || 'anonymous');
    const updates = req.body;
    
    if (!userId || userId === 'anonymous') {
      return res.status(400).json({ ok: false, error: 'User ID required' });
    }
  
  const result = await voiceProfileAgent.updatePreferences(userId, updates, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/voice/profile-for-subject',
  validate({
    query: {
      userId: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'User ID must be valid if provided')) as Validator<unknown>,
      subject: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Subject must be valid if provided')) as Validator<unknown>,
      courseSlug: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && v.length > 0), 'Course slug must be valid if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.query.userId || 'anonymous');
    const subjectOrCourseSlug = String(req.query.subject || req.query.courseSlug || 'general');
  
  const result = await voiceProfileAgent.getProfileForSubject(userId, subjectOrCourseSlug, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/voice/set-profile-for-subject',
  validate({
    body: {
      userId: schemas.userId() as Validator<unknown>,
      subjectOrCourseSlug: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Subject or course slug is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Subject or course slug must be at most 100 characters')) as Validator<unknown>,
      profileId: (new Validator<string>()
        .rule((v: unknown) => typeof v === 'string' && v.length > 0, 'Profile ID is required')
        .rule((v: unknown) => typeof v === 'string' && v.length <= 100, 'Profile ID must be at most 100 characters')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const { userId, subjectOrCourseSlug, profileId } = req.body;
  
  const result = await voiceProfileAgent.setProfileForSubject(userId, subjectOrCourseSlug, profileId, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.get('/voice/available-voices',
  validate({
    query: {
      provider: (new Validator<string>()
        .rule((v: unknown) => v === undefined || (typeof v === 'string' && ['openai', 'livekit', 'browser', 'azure', 'google'].includes(v)), 'Provider must be openai, livekit, browser, azure, or google if provided')) as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const provider = String(req.query.provider || 'openai');
  
  const result = await voiceProfileAgent.getAvailableVoices(provider as any, {
    requestId: req.headers['x-request-id'] as string,
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

router.post('/code/explain', asyncHandler(async (req: Request, res: Response) => {
  const { code, language } = req.body;
  if (!code || !language) {
    return res.status(400).json({ ok: false, error: 'code and language required' });
  }
  
  const result = await codeAgent.explainCode(code, language, {
    requestId: req.headers['x-request-id'] as string
  });
  
  res.status(result.success ? 200 : 500).json({
    ok: result.success,
    ...(result.success ? result.data : { error: result.error })
  });
}));

export { router as edtechRoutes };

