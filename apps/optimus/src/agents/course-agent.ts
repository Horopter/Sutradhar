/**
 * Course Agent - Optimus Layer
 * Uses Sutradhar orchestrator via SutradharClient
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import path from 'path';
import fs from 'fs';
import { marked } from 'marked';

export interface Course {
  slug: string;
  title: string;
  description?: string;
  coverImg?: string;
}

export interface Lesson {
  id: string;
  title: string;
  description?: string;
  content?: string;
  body?: string;
  courseSlug: string;
  difficulty: string;
}

export class CourseAgent extends BaseAgent {
  private dataRepoPath: string | null;

  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('CourseAgent', 'Manages courses and lessons from data_repository', sutradharClient, sentinel, accessibilityAgent, repositories);
    this.dataRepoPath = this._findDataRepository();
    if (!this.dataRepoPath) {
      log.warn('data_repository directory not found - catalog will return empty list');
    }
  }

  /**
   * Find data_repository directory
   */
  private _findDataRepository(): string | null {
    // Check environment variable first
    if (process.env.DATA_REPOSITORY_PATH) {
      const envPath = process.env.DATA_REPOSITORY_PATH;
      if (fs.existsSync(envPath)) {
        log.info('Using DATA_REPOSITORY_PATH from environment', { path: envPath });
        return envPath;
      }
      log.warn('DATA_REPOSITORY_PATH from environment does not exist', { path: envPath });
    }

    const possiblePaths = [
      path.join(process.cwd(), 'data_repository'),
      path.join(process.cwd(), '..', 'data_repository'),
      path.join(process.cwd(), '..', '..', 'data_repository'),
      path.join(__dirname, '..', '..', '..', '..', 'data_repository'),
    ];

    for (const repoPath of possiblePaths) {
      if (fs.existsSync(repoPath)) {
        log.info('Found data_repository', { path: repoPath });
        return repoPath;
      }
    }

    log.error('data_repository directory not found in any of the expected locations', { 
      checkedPaths: possiblePaths,
      cwd: process.cwd(),
      __dirname: __dirname 
    });
    return null; // Don't throw, return null instead
  }

  /**
   * Map course slug to directory name (supports nested subject/course structure)
   */
  private _findCourseDirectory(courseSlug: string): string | null {
    if (!this.dataRepoPath) {
      return null;
    }

    const dirMap: Record<string, { subject: string; course: string }> = {
      'cplusplus': { subject: 'Programming', course: 'CPlusPlus' },
      'java': { subject: 'Programming', course: 'Java' },
      'web-development': { subject: 'Programming', course: 'Web development' },
      'android': { subject: 'Programming', course: 'Android app development' },
      'android-app-development': { subject: 'Programming', course: 'Android app development' },
      'machine-learning': { subject: 'Machine Learning', course: 'Machine Learning' },
      'us-history': { subject: 'History', course: 'US-History' },
      'world-history': { subject: 'History', course: 'World-History' },
      'pre-algebra': { subject: 'Mathematics', course: 'Pre-algebra' },
      'algebra': { subject: 'Mathematics', course: 'Algebra' },
      'geometry': { subject: 'Mathematics', course: 'Geometry' },
      'calculus': { subject: 'Mathematics', course: 'Calculus' },
      'physics': { subject: 'Science', course: 'Physics' },
      'biology': { subject: 'Science', course: 'Biology' },
      'chemistry': { subject: 'Science', course: 'Chemistry' },
      'earth-science': { subject: 'Science', course: 'Earth-Science' },
    };

    // Try direct mapping first
    const mapped = dirMap[courseSlug];
    if (mapped) {
      const fullPath = path.join(this.dataRepoPath, mapped.subject, mapped.course);
      if (fs.existsSync(fullPath)) {
        return path.join(mapped.subject, mapped.course);
      }
    }
    
    // If not found, search through all subject directories
    const subjectDirs = fs.readdirSync(this.dataRepoPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name)
      .filter(name => !name.startsWith('.') && name !== 'node_modules');
    
    // Normalize slug for matching
    const normalizedSlug = courseSlug.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ');
    
    for (const subjectDir of subjectDirs) {
      const subjectPath = path.join(this.dataRepoPath, subjectDir);
      
      try {
        // Check subdirectories (nested structure)
        const courseDirs = fs.readdirSync(subjectPath, { withFileTypes: true })
          .filter(dirent => dirent.isDirectory())
          .map(dirent => dirent.name)
          .filter(name => !name.startsWith('.'));
        
        for (const courseDir of courseDirs) {
          const normalizedCourse = courseDir.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ');
          if (normalizedCourse.includes(normalizedSlug) || normalizedSlug.includes(normalizedCourse)) {
            const fullPath = path.join(subjectPath, courseDir);
            if (fs.existsSync(fullPath)) {
              return path.join(subjectDir, courseDir);
            }
          }
        }
        
        // Also check if the subject directory itself matches (flat structure)
        const normalizedSubject = subjectDir.toLowerCase();
        if (normalizedSubject.includes(normalizedSlug) || normalizedSlug.includes(normalizedSubject)) {
          // Check if it has lessons directly
          const hasLessons = fs.readdirSync(subjectPath)
            .some(file => file.endsWith('.md') && file.startsWith('Lesson_'));
          if (hasLessons) {
            return subjectDir;
          }
        }
      } catch (error: any) {
        // Skip directories that can't be read
        continue;
      }
    }

    return null;
  }

  /**
   * List all courses
   */
  async listCourses(context?: AgentContext): Promise<AgentResult<Course[]>> {
    const requestId = context?.requestId || 'no-request-id';
    const startTime = Date.now();
    
    try {
      log.info('[COURSE-AGENT] listCourses STEP 1: Starting', { requestId, startTime });
      
      // If data repository path is not found, return empty list (god mode for guests)
      log.info('[COURSE-AGENT] listCourses STEP 2: Checking dataRepoPath', { requestId, dataRepoPath: this.dataRepoPath });
      if (!this.dataRepoPath) {
        log.warn('[COURSE-AGENT] listCourses STEP 2 FAILED: data_repository path not found', { requestId });
        return this.success([]);
      }
      log.info('[COURSE-AGENT] listCourses STEP 2 PASSED: dataRepoPath exists', { requestId, path: this.dataRepoPath });

      const courses: Course[] = [];
      
      // Get top-level directories (subjects)
      log.info('[COURSE-AGENT] listCourses STEP 3: Reading directory', { requestId, path: this.dataRepoPath });
      let subjectDirs: string[];
      try {
        subjectDirs = fs.readdirSync(this.dataRepoPath, { withFileTypes: true })
          .filter(dirent => dirent.isDirectory())
          .map(dirent => dirent.name)
          .filter(name => !name.startsWith('.') && name !== 'node_modules');
        log.info('[COURSE-AGENT] listCourses STEP 3 PASSED: Found subject directories', { requestId, count: subjectDirs.length, dirs: subjectDirs });
      } catch (readError: any) {
        log.error('[COURSE-AGENT] listCourses STEP 3 FAILED: Cannot read directory', { 
          requestId, 
          path: this.dataRepoPath, 
          error: getErrorMessage(readError),
          stack: readError?.stack
        });
        throw readError;
      }

      // For each subject directory, check for subdirectories (courses)
      log.info('[COURSE-AGENT] listCourses STEP 4: Processing subject directories', { requestId, subjectCount: subjectDirs.length });
      for (let i = 0; i < subjectDirs.length; i++) {
        const subjectDir = subjectDirs[i];
        const subjectPath = path.join(this.dataRepoPath, subjectDir);
        
        log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': Processing subject', { requestId, subjectDir, subjectPath });
        try {
          const courseDirs = fs.readdirSync(subjectPath, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory())
            .map(dirent => dirent.name)
            .filter(name => !name.startsWith('.') && name !== 'node_modules');
          
          log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': Found course dirs', { requestId, subjectDir, courseDirCount: courseDirs.length, courseDirs });
          
          // If there are subdirectories, treat them as courses
          if (courseDirs.length > 0) {
            for (let j = 0; j < courseDirs.length; j++) {
              const courseDir = courseDirs[j];
              const coursePath = path.join(subjectPath, courseDir);
              log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + '.' + (j + 1) + ': Checking course', { requestId, subjectDir, courseDir, coursePath });
              
              // Check if this directory has lesson files
              try {
                const files = fs.readdirSync(coursePath);
                const hasLessons = files.some(file => file.endsWith('.md') && file.startsWith('Lesson_'));
                log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + '.' + (j + 1) + ': Lesson check', { requestId, courseDir, hasLessons, fileCount: files.length });
                
                if (hasLessons) {
                  const slug = courseDir.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                  const title = courseDir.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                  courses.push({
                    slug,
                    title,
                    description: `Learn ${title} in ${subjectDir}`,
                  });
                  log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + '.' + (j + 1) + ': Course added', { requestId, slug, title, totalCourses: courses.length });
                }
              } catch (fileError: any) {
                log.warn('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + '.' + (j + 1) + ': Cannot read course dir', { requestId, courseDir, error: getErrorMessage(fileError) });
              }
            }
          } else {
            // No subdirectories, treat the subject directory itself as a course
            log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': No subdirs, checking subject as course', { requestId, subjectDir });
            try {
              const files = fs.readdirSync(subjectPath);
              const hasLessons = files.some(file => file.endsWith('.md') && file.startsWith('Lesson_'));
              log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': Subject lesson check', { requestId, subjectDir, hasLessons, fileCount: files.length });
              
              if (hasLessons) {
                const slug = subjectDir.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                const title = subjectDir.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                courses.push({
                  slug,
                  title,
                  description: `Learn ${title}`,
                });
                log.info('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': Subject course added', { requestId, slug, title, totalCourses: courses.length });
              }
            } catch (fileError: any) {
              log.warn('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ': Cannot read subject dir', { requestId, subjectDir, error: getErrorMessage(fileError) });
            }
          }
        } catch (error: any) {
          // Skip directories that can't be read
          log.warn('[COURSE-AGENT] listCourses STEP 4.' + (i + 1) + ' FAILED: Failed to read subject directory', { requestId, subjectDir, error: getErrorMessage(error) });
        }
      }

      log.info('[COURSE-AGENT] listCourses STEP 5: Returning success', { requestId, coursesCount: courses.length, elapsed: Date.now() - startTime });
      return this.success(courses);
    } catch (error: any) {
      const errorMessage = getErrorMessage(error);
      log.error('[COURSE-AGENT] listCourses CATCH BLOCK: Error caught', { 
        requestId, 
        error: errorMessage,
        errorName: error?.name,
        stack: error?.stack,
        elapsed: Date.now() - startTime
      });
      return this.error(errorMessage || 'Failed to list courses');
    }
  }

  /**
   * List lessons for a course
   */
  async listLessons(courseSlug: string, context?: AgentContext): Promise<AgentResult<Lesson[]>> {
    try {
      if (!this.dataRepoPath) {
        return this.success([]); // Return empty list if data repo not found
      }

      const courseDir = this._findCourseDirectory(courseSlug);
      if (!courseDir) {
        return this.error(`Course not found: ${courseSlug}`);
      }

      const coursePath = path.join(this.dataRepoPath, courseDir);
      const files = fs.readdirSync(coursePath)
        .filter(file => file.endsWith('.md') && (file.startsWith('Lesson_') || file.includes('Practice_Test')))
        .sort();

      const lessons: Lesson[] = files.map(file => {
        const id = file.replace('.md', '');
        let title = id.replace(/_/g, ' ').replace(/Lesson\s+\d+\s+/, '');
        
        // Handle practice test files specially
        if (id.includes('Practice_Test')) {
          title = id.replace(/Lesson_/, '').replace(/_/g, ' ');
        }
        
        return {
          id,
          title,
          courseSlug,
          difficulty: 'beginner',
        };
      });

      // Sync lessons list to Convex for other agents
      // Try Convex first, fallback to MongoDB
      try {
        for (const lesson of lessons) {
          await this.convexMutation('lessons:upsert', {
            courseSlug,
            lessonId: lesson.id,
            title: lesson.title,
            body: '', // Will be populated when lesson is accessed
            assets: [],
            difficulty: lesson.difficulty
          }, context);
          
          // Backup to MongoDB if available
          if (this.repositories?.lessons) {
            try {
              await this.repositories.lessons.upsertLesson(courseSlug, lesson.id, {
                title: lesson.title,
                body: '',
                assets: [],
                difficulty: lesson.difficulty as 'beginner' | 'intermediate' | 'advanced',
              });
            } catch (mongoError: unknown) {
              log.warn('MongoDB backup failed for lesson sync', { error: getErrorMessage(mongoError), courseSlug, lessonId: lesson.id });
            }
          }
        }
      } catch (syncError: any) {
        // Log but don't fail - Convex sync is optional
        log.warn('Failed to sync lessons list to Convex', { error: getErrorMessage(syncError), courseSlug, ...this.getLogContext(context) });
        
        // Try MongoDB as backup if Convex failed
        if (this.repositories?.lessons) {
          try {
            for (const lesson of lessons) {
              await this.repositories.lessons.upsertLesson(courseSlug, lesson.id, {
                title: lesson.title,
                body: '',
                assets: [],
                difficulty: lesson.difficulty as 'beginner' | 'intermediate' | 'advanced',
              });
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed for lessons sync', { error: getErrorMessage(mongoError), courseSlug });
          }
        }
      }

      return this.success(lessons);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to list lessons');
      log.error('Failed to list lessons', { error: errorMessage, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get a specific lesson
   */
  async getLesson(courseSlug: string, lessonId: string, context?: AgentContext): Promise<AgentResult<Lesson>> {
    try {
      if (!this.dataRepoPath) {
        return this.error('Data repository not found');
      }

      const courseDir = this._findCourseDirectory(courseSlug);
      if (!courseDir) {
        return this.error(`Course not found: ${courseSlug}`);
      }

      const lessonPath = path.join(this.dataRepoPath, courseDir, `${lessonId}.md`);
      
      if (!fs.existsSync(lessonPath)) {
        return this.error(`Lesson not found: ${lessonId}`);
      }

      let markdownContent: string;
      try {
        markdownContent = fs.readFileSync(lessonPath, 'utf-8');
      } catch (readError: unknown) {
        log.error('Failed to read lesson file', { error: getErrorMessage(readError), lessonPath, ...this.getLogContext(context) });
        return this.error(`Failed to read lesson file: ${getErrorMessage(readError)}`);
      }

      // Validate content is not empty or broken
      if (!markdownContent || markdownContent.trim().length < 50) {
        log.warn('Lesson content is too short or empty', { lessonId, courseSlug, contentLength: markdownContent?.length || 0, ...this.getLogContext(context) });
        // Don't fail, but log a warning - return what we have
      }

      // Check for broken content indicators
      const brokenIndicators = ['You must enable JavaScript', '404 Not Found', 'Error loading', 'Access Denied'];
      const contentLower = markdownContent.toLowerCase();
      for (const indicator of brokenIndicators) {
        if (contentLower.includes(indicator.toLowerCase())) {
          log.warn('Lesson contains broken content indicators', { lessonId, courseSlug, indicator, ...this.getLogContext(context) });
          // Continue anyway - let the user see there's an issue
        }
      }

      let htmlContent: string;
      try {
        htmlContent = await marked(markdownContent);
      } catch (markdownError: unknown) {
        log.error('Failed to parse markdown', { error: getErrorMessage(markdownError), lessonId, ...this.getLogContext(context) });
        // Fallback to plain text wrapped in <p> tags
        htmlContent = `<p>${markdownContent.replace(/\n/g, '</p><p>')}</p>`;
      }

      // Extract title from first line or filename
      let title = lessonId.replace(/_/g, ' ').replace(/Lesson\s+\d+\s+/, '');
      
      // Handle practice test files specially
      if (lessonId.includes('Practice_Test')) {
        title = lessonId.replace(/Lesson_/, '').replace(/_/g, ' ');
      }
      
      const lesson: Lesson = {
        id: lessonId,
        title,
        body: markdownContent,
        content: htmlContent,
        courseSlug,
        difficulty: 'beginner',
      };

      // Sync lesson to Convex so other agents can access it
      // Try Convex first, fallback to MongoDB
      try {
        await this.convexMutation('lessons:upsert', {
          courseSlug,
          lessonId,
          title,
          body: markdownContent,
          assets: [],
          difficulty: 'beginner'
        }, context);
        
        // Backup to MongoDB if available
        if (this.repositories?.lessons) {
          try {
            await this.repositories.lessons.upsertLesson(courseSlug, lessonId, {
              title,
              body: markdownContent,
              assets: [],
              difficulty: 'beginner',
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for lesson sync', { error: getErrorMessage(mongoError), courseSlug, lessonId });
          }
        }
      } catch (syncError: any) {
        // Log but don't fail - Convex sync is optional
        log.warn('Failed to sync lesson to Convex', { error: getErrorMessage(syncError), courseSlug, lessonId, ...this.getLogContext(context) });
        
        // Try MongoDB as backup if Convex failed
        if (this.repositories?.lessons) {
          try {
            await this.repositories.lessons.upsertLesson(courseSlug, lessonId, {
              title,
              body: markdownContent,
              assets: [],
              difficulty: 'beginner',
            });
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed for lesson sync', { error: getErrorMessage(mongoError), courseSlug, lessonId });
          }
        }
      }

      // Index lesson content via retrieval agent for search
      try {
        await this.executeViaSutradhar(
          'retrieval-agent',
          'index',
          {
            documents: [
              {
                id: `lesson:${courseSlug}:${lessonId}`,
                text: markdownContent,
                source: `course:${courseSlug}`,
                metadata: {
                  courseSlug,
                  lessonId,
                  title,
                  difficulty: 'beginner',
                  type: 'lesson'
                }
              }
            ]
          },
          context
        );
      } catch (indexError: any) {
        // Non-fatal - log but don't fail lesson retrieval
        log.warn('Failed to index lesson', { error: getErrorMessage(indexError), courseSlug, lessonId, ...this.getLogContext(context) });
      }

      return this.success(lesson);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get lesson');
      log.error('Failed to get lesson', { error: errorMessage, courseSlug, lessonId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
