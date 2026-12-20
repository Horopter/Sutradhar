#!/usr/bin/env ts-node

/**
 * Content Enhancement Script
 * 
 * Uses Optimus agents to enhance parsed OpenStax content:
 * - Generate summaries for each lesson
 * - Create flashcards
 * - Generate practice problems
 * - Create quizzes
 * - Generate study notes
 * - Index content for retrieval
 */

import * as fs from 'fs';
import * as path from 'path';
import { DocumentStorage, StoredDocument } from './document-storage';

interface EnhancementConfig {
  courseSlug: string;
  courseName: string;
  lessonsDir: string;
  outputDir: string;
}

interface EnhancementOptions {
  generateSummaries?: boolean;
  generateFlashcards?: boolean;
  generatePracticeProblems?: boolean;
  generateQuizzes?: boolean;
  generateNotes?: boolean;
  indexContent?: boolean;
  maxLessons?: number; // Limit for testing
}

class ContentEnhancer {
  private optimusUrl: string;
  private dataRepoPath: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:4001';
  }

  /**
   * Find all lesson markdown files
   */
  private findLessons(lessonsDir: string): string[] {
    const fullPath = path.join(this.dataRepoPath, lessonsDir);
    if (!fs.existsSync(fullPath)) {
      return [];
    }

    return fs.readdirSync(fullPath)
      .filter(file => file.endsWith('.md') && file.startsWith('Lesson_'))
      .map(file => path.join(fullPath, file))
      .sort();
  }

  /**
   * Extract lesson info from file path
   */
  private extractLessonInfo(filePath: string): { lessonId: string; title: string } {
    const filename = path.basename(filePath, '.md');
    const title = filename
      .replace(/^Lesson_\d+_/, '')
      .replace(/_/g, ' ');
    
    return {
      lessonId: filename,
      title
    };
  }

  /**
   * Generate summary for a lesson
   */
  async generateSummary(courseSlug: string, lessonId: string, lessonContent: string): Promise<string | null> {
    try {
      const response = await fetch(`${this.optimusUrl}/lesson/${encodeURIComponent(lessonId)}/summarize?courseSlug=${encodeURIComponent(courseSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      return result.summary || null;
    } catch (error: any) {
      console.warn(`  ⚠ Failed to generate summary: ${error.message}`);
      return null;
    }
  }

  /**
   * Generate flashcards for a lesson
   */
  async generateFlashcards(courseSlug: string, lessonId: string, numCards: number = 10): Promise<any[] | null> {
    try {
      const response = await fetch(`${this.optimusUrl}/content/flashcards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseSlug,
          lessonId,
          numCards
        })
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      return result.flashcards || null;
    } catch (error: any) {
      console.warn(`  ⚠ Failed to generate flashcards: ${error.message}`);
      return null;
    }
  }

  /**
   * Generate practice problems
   */
  async generatePracticeProblems(courseSlug: string, lessonId: string, numProblems: number = 5): Promise<any[] | null> {
    try {
      const response = await fetch(`${this.optimusUrl}/content/practice-problems`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseSlug,
          lessonId,
          numProblems,
          difficulty: 'intermediate'
        })
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      return result.problems || null;
    } catch (error: any) {
      console.warn(`  ⚠ Failed to generate practice problems: ${error.message}`);
      return null;
    }
  }

  /**
   * Generate quiz for a lesson
   */
  async generateQuiz(courseSlug: string, lessonId: string, userId: string = 'system', numQuestions: number = 5): Promise<any | null> {
    try {
      // Use adaptive quiz endpoint (requires userId, but we can use 'system')
      const response = await fetch(`${this.optimusUrl}/assessment/adaptive-quiz`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          courseSlug,
          lessonId
        })
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      return result.quiz || result || null;
    } catch (error: any) {
      console.warn(`  ⚠ Failed to generate quiz: ${error.message}`);
      return null;
    }
  }

  /**
   * Generate study notes
   */
  async generateNotes(courseSlug: string, lessonId: string): Promise<string | null> {
    try {
      const response = await fetch(`${this.optimusUrl}/content/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseSlug,
          lessonId
        })
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      return result.notes || null;
    } catch (error: any) {
      console.warn(`  ⚠ Failed to generate notes: ${error.message}`);
      return null;
    }
  }

  /**
   * Index content for retrieval
   */
  async indexContent(jsonFiles: string[], courseSlug: string): Promise<void> {
    console.log(`\n📚 Indexing content for retrieval...`);
    
    const allChunks: Array<{
      id: string;
      text: string;
      source: string;
      metadata: Record<string, any>;
    }> = [];

    for (const jsonFile of jsonFiles) {
      try {
        const storedDoc = DocumentStorage.loadDocument(jsonFile);
        const chunks = DocumentStorage.toFAISSFormat(storedDoc);
        allChunks.push(...chunks);
      } catch (error: any) {
        console.warn(`  ⚠ Failed to load ${jsonFile}: ${error.message}`);
      }
    }

    console.log(`  ✓ Prepared ${allChunks.length} chunks from ${jsonFiles.length} documents`);

    // Index via Optimus API
    // Proper layer separation:
    // Script → Optimus API → Sutradhar Orchestrator (via Optimus) → Retrieval Agent
    // Optimus is the EdTech layer that uses Sutradhar for orchestration
    try {
      const response = await fetch(`${this.optimusUrl}/admin/seed/index`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: allChunks
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log(`  ✓ Indexed ${result.indexed || allChunks.length} chunks via Optimus → Sutradhar`);
      } else {
        const errorText = await response.text();
        console.warn(`  ⚠ Optimus indexing failed: ${response.statusText}`);
        console.log(`  (Content is ready. Optimus will index via Sutradhar when accessed.)`);
      }
    } catch (error: any) {
      console.warn(`  ⚠ Failed to connect to Optimus: ${error.message}`);
      console.log(`  (Content is ready. Ensure Optimus and Sutradhar are running.)`);
    }
  }

  /**
   * Enhance a single lesson
   */
  async enhanceLesson(
    config: EnhancementConfig,
    lessonPath: string,
    options: EnhancementOptions
  ): Promise<void> {
    const { lessonId, title } = this.extractLessonInfo(lessonPath);
    const lessonContent = fs.readFileSync(lessonPath, 'utf-8');
    
    console.log(`\n  📖 ${title}`);

    const enhancements: Record<string, any> = {};

    // Generate summary
    if (options.generateSummaries) {
      console.log(`    Generating summary...`);
      const summary = await this.generateSummary(config.courseSlug, lessonId, lessonContent);
      if (summary) {
        enhancements.summary = summary;
        console.log(`    ✓ Summary generated`);
      }
    }

    // Generate flashcards
    if (options.generateFlashcards) {
      console.log(`    Generating flashcards...`);
      const flashcards = await this.generateFlashcards(config.courseSlug, lessonId, 10);
      if (flashcards) {
        enhancements.flashcards = flashcards;
        console.log(`    ✓ Generated ${flashcards.length} flashcards`);
      }
    }

    // Generate practice problems
    if (options.generatePracticeProblems) {
      console.log(`    Generating practice problems...`);
      const problems = await this.generatePracticeProblems(config.courseSlug, lessonId, 5);
      if (problems) {
        enhancements.practiceProblems = problems;
        console.log(`    ✓ Generated ${problems.length} practice problems`);
      }
    }

    // Generate quiz
    if (options.generateQuizzes) {
      console.log(`    Generating quiz...`);
      const quiz = await this.generateQuiz(config.courseSlug, lessonId, 'system', 5);
      if (quiz) {
        enhancements.quiz = quiz;
        console.log(`    ✓ Quiz generated`);
      }
    }

    // Generate notes
    if (options.generateNotes) {
      console.log(`    Generating study notes...`);
      const notes = await this.generateNotes(config.courseSlug, lessonId);
      if (notes) {
        enhancements.notes = notes;
        console.log(`    ✓ Study notes generated`);
      }
    }

    // Save enhancements
    if (Object.keys(enhancements).length > 0) {
      const enhancementsDir = path.join(this.dataRepoPath, config.outputDir, '.enhancements');
      fs.mkdirSync(enhancementsDir, { recursive: true });
      
      const enhancementsPath = path.join(enhancementsDir, `${lessonId}.json`);
      fs.writeFileSync(enhancementsPath, JSON.stringify({
        lessonId,
        title,
        courseSlug: config.courseSlug,
        generatedAt: new Date().toISOString(),
        ...enhancements
      }, null, 2), 'utf-8');
    }
  }

  /**
   * Enhance all lessons in a course
   */
  async enhanceCourse(config: EnhancementConfig, options: EnhancementOptions = {}): Promise<void> {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Enhancing: ${config.courseName}`);
    console.log(`Course Slug: ${config.courseSlug}`);
    console.log(`${'='.repeat(60)}\n`);

    // Find all lessons
    const lessonFiles = this.findLessons(config.lessonsDir);
    
    if (lessonFiles.length === 0) {
      console.warn(`⚠ No lessons found in ${config.lessonsDir}`);
      return;
    }

    const lessonsToProcess = options.maxLessons 
      ? lessonFiles.slice(0, options.maxLessons)
      : lessonFiles;

    console.log(`Found ${lessonFiles.length} lessons (processing ${lessonsToProcess.length})`);

    // Enhance each lesson
    for (const lessonPath of lessonsToProcess) {
      await this.enhanceLesson(config, lessonPath, options);
      
      // Rate limiting: wait 1 second between lessons
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Index content if requested
    if (options.indexContent) {
      const jsonDir = path.join(this.dataRepoPath, config.lessonsDir, '.faiss');
      if (fs.existsSync(jsonDir)) {
        const jsonFiles = fs.readdirSync(jsonDir)
          .filter(file => file.endsWith('.json'))
          .map(file => path.join(jsonDir, file));
        
        await this.indexContent(jsonFiles, config.courseSlug);
      }
    }

    console.log(`\n✅ Enhanced ${lessonsToProcess.length} lessons`);
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const enhancer = new ContentEnhancer(dataRepoPath);

  // Check if Optimus is running
  try {
    const response = await fetch(`${enhancer['optimusUrl']}/health`);
    if (!response.ok) {
      console.warn('⚠ Optimus backend health check failed. Continuing anyway...');
    } else {
      console.log('✓ Optimus backend is running');
    }
  } catch (error) {
    console.warn('⚠ Cannot connect to Optimus backend. Make sure it\'s running: cd apps/optimus && npm run dev');
    console.warn('  Continuing anyway - some features may not work...\n');
  }

  // Get course from command line
  const courseSlug = process.argv[2];
  
  const courses: Record<string, EnhancementConfig> = {
    'python-programming': {
      courseSlug: 'python-programming',
      courseName: 'Python Programming',
      lessonsDir: 'Programming/Python',
      outputDir: 'Programming/Python'
    },
    'us-history': {
      courseSlug: 'us-history',
      courseName: 'US History',
      lessonsDir: 'History/US-History',
      outputDir: 'History/US-History'
    },
    'physics': {
      courseSlug: 'physics',
      courseName: 'Physics',
      lessonsDir: 'Science/Physics',
      outputDir: 'Science/Physics'
    },
    'pre-algebra': {
      courseSlug: 'pre-algebra',
      courseName: 'Pre-algebra',
      lessonsDir: 'Mathematics/Pre-algebra',
      outputDir: 'Mathematics/Pre-algebra'
    }
  };

  if (!courseSlug || !courses[courseSlug]) {
    console.error(`Usage: ts-node enhance-parsed-content.ts <course-slug>`);
    console.log('\nAvailable courses:');
    Object.keys(courses).forEach(slug => {
      console.log(`  - ${slug} (${courses[slug].courseName})`);
    });
    process.exit(1);
  }

  const config = courses[courseSlug];

  // Enhancement options
  const options: EnhancementOptions = {
    generateSummaries: true,
    generateFlashcards: true,
    generatePracticeProblems: true,
    generateQuizzes: true,
    generateNotes: true,
    indexContent: true,
    maxLessons: process.argv[3] ? parseInt(process.argv[3]) : undefined // Optional limit for testing
  };

  await enhancer.enhanceCourse(config, options);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { ContentEnhancer };

