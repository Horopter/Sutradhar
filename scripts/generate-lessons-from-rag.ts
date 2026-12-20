#!/usr/bin/env ts-node

/**
 * Generate Lessons from RAG Pipeline
 * 
 * Uses RAG pipeline to retrieve educational content and generate lessons
 * for History, Math, and Science subjects
 */

import * as fs from 'fs';
import * as path from 'path';

interface LessonTopic {
  subject: 'history' | 'mathematics' | 'science';
  courseSlug: string;
  topic: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

const LESSON_TOPICS: LessonTopic[] = [
  // History Topics
  { subject: 'history', courseSlug: 'us-history', topic: 'American Revolution', description: 'The causes, events, and consequences of the American Revolutionary War', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'us-history', topic: 'Civil War', description: 'The American Civil War: causes, major battles, and reconstruction', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'us-history', topic: 'World War I', description: 'The Great War: causes, key events, and global impact', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'us-history', topic: 'World War II', description: 'World War II: major events, battles, and consequences', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'us-history', topic: 'Civil Rights Movement', description: 'The struggle for civil rights in America', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'world-history', topic: 'Ancient Civilizations', description: 'Early civilizations: Mesopotamia, Egypt, Greece, and Rome', difficulty: 'beginner' },
  { subject: 'history', courseSlug: 'world-history', topic: 'Renaissance', description: 'The Renaissance: art, science, and cultural rebirth in Europe', difficulty: 'intermediate' },
  { subject: 'history', courseSlug: 'world-history', topic: 'Industrial Revolution', description: 'The Industrial Revolution and its global impact', difficulty: 'intermediate' },
  
  // Mathematics Topics
  { subject: 'mathematics', courseSlug: 'algebra', topic: 'Linear Equations', description: 'Solving linear equations and systems of equations', difficulty: 'beginner' },
  { subject: 'mathematics', courseSlug: 'algebra', topic: 'Quadratic Equations', description: 'Understanding and solving quadratic equations', difficulty: 'intermediate' },
  { subject: 'mathematics', courseSlug: 'algebra', topic: 'Polynomials', description: 'Working with polynomials: operations and factoring', difficulty: 'intermediate' },
  { subject: 'mathematics', courseSlug: 'geometry', topic: 'Triangles and Angles', description: 'Properties of triangles, angles, and geometric relationships', difficulty: 'beginner' },
  { subject: 'mathematics', courseSlug: 'geometry', topic: 'Circles and Area', description: 'Understanding circles, circumference, and area calculations', difficulty: 'beginner' },
  { subject: 'mathematics', courseSlug: 'geometry', topic: 'Pythagorean Theorem', description: 'The Pythagorean theorem and its applications', difficulty: 'intermediate' },
  { subject: 'mathematics', courseSlug: 'calculus', topic: 'Introduction to Limits', description: 'Understanding limits and continuity in calculus', difficulty: 'advanced' },
  { subject: 'mathematics', courseSlug: 'calculus', topic: 'Derivatives', description: 'Introduction to derivatives and differentiation', difficulty: 'advanced' },
  
  // Science Topics
  { subject: 'science', courseSlug: 'biology', topic: 'Cell Structure', description: 'Understanding cell organelles and their functions', difficulty: 'beginner' },
  { subject: 'science', courseSlug: 'biology', topic: 'Photosynthesis', description: 'How plants convert light energy into chemical energy', difficulty: 'intermediate' },
  { subject: 'science', courseSlug: 'biology', topic: 'Genetics and DNA', description: 'Introduction to genetics, DNA structure, and inheritance', difficulty: 'intermediate' },
  { subject: 'science', courseSlug: 'chemistry', topic: 'Atomic Structure', description: 'Understanding atoms, electrons, and the periodic table', difficulty: 'beginner' },
  { subject: 'science', courseSlug: 'chemistry', topic: 'Chemical Bonds', description: 'Ionic and covalent bonds, molecular structure', difficulty: 'intermediate' },
  { subject: 'science', courseSlug: 'chemistry', topic: 'Chemical Reactions', description: 'Types of chemical reactions and balancing equations', difficulty: 'intermediate' },
  { subject: 'science', courseSlug: 'earth-science', topic: 'Plate Tectonics', description: 'Earth\'s lithosphere, plate movement, and geological features', difficulty: 'intermediate' },
  { subject: 'science', courseSlug: 'earth-science', topic: 'Weather and Climate', description: 'Understanding weather patterns and climate systems', difficulty: 'beginner' },
];

class LessonGenerator {
  private dataRepoPath: string;
  private optimusUrl: string;
  private sutradharUrl: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
    this.sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  }

  /**
   * Use RAG to retrieve relevant content for a topic
   */
  async retrieveContent(topic: string, subject: string): Promise<string> {
    try {
      // Use Sutradhar's RAG API to retrieve content
      // Try the answer endpoint first, fallback to direct LLM
      let response = await fetch(`${this.sutradharUrl}/api/v1/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: `Provide comprehensive educational content about ${topic} for K-12 ${subject} students. Include key concepts, examples, and explanations.`,
          sessionId: 'lesson-generation',
          persona: 'educational-content-creator'
        })
      });

      if (!response.ok) {
        throw new Error(`RAG API error: ${response.statusText}`);
      }

      const result = await response.json() as { finalText?: string; answer?: string };
      return result.finalText || result.answer || '';
    } catch (error: any) {
      // Fallback: try direct LLM call via Sutradhar
      try {
        const llmResponse = await fetch(`${this.sutradharUrl}/api/v1/llm/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: `Provide comprehensive educational content about ${topic} for K-12 ${subject} students. Include key concepts, examples, and explanations.`,
            system: 'You are an expert educational content creator.',
            provider: 'openai',
            model: 'gpt-4o-mini'
          })
        });
        
        if (llmResponse.ok) {
          const llmResult = await llmResponse.json() as { text?: string; response?: string };
          return llmResult.text || llmResult.response || this.generateFallbackContent(topic, subject);
        }
      } catch (llmError: any) {
        console.warn(`⚠ Failed to retrieve content via RAG/LLM: ${error.message}`);
      }
      // Final fallback: return a basic structure
      return this.generateFallbackContent(topic, subject);
    }
  }

  /**
   * Generate fallback content structure if RAG fails
   */
  generateFallbackContent(topic: string, subject: string): string {
    return `# ${topic}

## Overview
This lesson covers ${topic} in the context of ${subject} education.

## Key Concepts
- Introduction to ${topic}
- Important principles and theories
- Real-world applications

## Examples
Practical examples will be provided to help you understand the concepts.

## Summary
This lesson provides a foundation for understanding ${topic} in ${subject}.
`;
  }

  /**
   * Generate a lesson using ContentGenerationAgent via Optimus
   */
  async generateLessonContent(topic: LessonTopic, retrievedContent: string): Promise<string> {
    try {
      // Use Optimus LLM endpoint to generate structured lesson content
      const response = await fetch(`${this.optimusUrl}/llm/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: `You are an expert K-12 ${topic.subject} educator. Create comprehensive, age-appropriate lesson content.`,
          user: `Create a complete lesson about "${topic.topic}" for ${topic.difficulty} level ${topic.subject} students.

Context from RAG retrieval:
${retrievedContent.substring(0, 2000)}

Generate a well-structured lesson with:
1. Clear introduction
2. Key concepts explained simply
3. Examples and illustrations
4. Real-world applications
5. Summary

Format in markdown.`,
          provider: 'openai',
          model: 'gpt-4o-mini'
        })
      });

      if (response.ok) {
        const result = await response.json() as { ok?: boolean; text?: string };
        if (result.ok && result.text) {
          // Combine the structured content with our lesson template
          return this.formatAsLesson(topic, result.text);
        }
      }
    } catch (error: any) {
      console.warn(`⚠ Failed to enhance content via Optimus: ${error.message}`);
    }

    // Fallback: format the retrieved content as a lesson
    return this.formatAsLesson(topic, retrievedContent);
  }

  /**
   * Format content as a proper lesson markdown
   */
  formatAsLesson(topic: LessonTopic, content: string): string {
    const lessonNumber = Date.now().toString().slice(-4); // Simple unique number
    const sanitizedTitle = topic.topic.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
    const filename = `Lesson_${lessonNumber}_${sanitizedTitle}`;

    return `# ${topic.topic}

## Description
${topic.description}

## Difficulty Level
${topic.difficulty.charAt(0).toUpperCase() + topic.difficulty.slice(1)}

## Content

${content}

## Learning Objectives
By the end of this lesson, you will be able to:
- Understand the key concepts of ${topic.topic}
- Apply the principles learned to solve problems
- Recognize real-world applications

## Practice Questions
1. What are the main concepts covered in this lesson?
2. How can you apply these concepts in real-world scenarios?
3. What questions do you still have about ${topic.topic}?

## Additional Resources
- Review related lessons in the course
- Practice with interactive exercises
- Ask questions in the forum
`;
  }

  /**
   * Save lesson to file system
   */
  async saveLesson(topic: LessonTopic, content: string): Promise<string> {
    const subjectDir = topic.subject === 'mathematics' ? 'Mathematics' : 
                      topic.subject === 'science' ? 'Science' : 'History';
    
    const courseDir = topic.courseSlug.split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join('-');
    
    const outputDir = path.join(this.dataRepoPath, subjectDir, courseDir);
    fs.mkdirSync(outputDir, { recursive: true });

    const lessonNumber = Date.now().toString().slice(-4);
    const sanitizedTitle = topic.topic.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
    const filename = `Lesson_${lessonNumber}_${sanitizedTitle}.md`;
    const filePath = path.join(outputDir, filename);

    fs.writeFileSync(filePath, content, 'utf-8');
    return filePath;
  }

  /**
   * Generate lessons for a subject
   */
  async generateLessonsForSubject(subject: 'history' | 'mathematics' | 'science', limit?: number): Promise<void> {
    const topics = LESSON_TOPICS.filter(t => t.subject === subject);
    const topicsToProcess = limit ? topics.slice(0, limit) : topics;

    console.log(`\n${'='.repeat(60)}`);
    console.log(`Generating lessons for ${subject.toUpperCase()}`);
    console.log(`Topics to process: ${topicsToProcess.length}`);
    console.log(`${'='.repeat(60)}\n`);

    for (const topic of topicsToProcess) {
      try {
        console.log(`\n📚 Generating lesson: ${topic.topic}`);
        console.log(`   Course: ${topic.courseSlug}`);
        console.log(`   Difficulty: ${topic.difficulty}`);

        // Step 1: Retrieve content using RAG
        console.log(`   🔍 Retrieving content via RAG...`);
        const retrievedContent = await this.retrieveContent(topic.topic, topic.subject);
        console.log(`   ✓ Retrieved ${retrievedContent.length} characters`);

        // Step 2: Generate lesson content
        console.log(`   ✨ Generating lesson content...`);
        const lessonContent = await this.generateLessonContent(topic, retrievedContent);
        console.log(`   ✓ Generated lesson content`);

        // Step 3: Save lesson
        console.log(`   💾 Saving lesson...`);
        const filePath = await this.saveLesson(topic, lessonContent);
        console.log(`   ✓ Saved to: ${filePath}`);

        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (error: any) {
        console.error(`   ❌ Error generating lesson for ${topic.topic}:`, error.message);
      }
    }

    console.log(`\n✅ Completed generating lessons for ${subject.toUpperCase()}`);
  }

  /**
   * Generate all lessons
   */
  async generateAllLessons(limitPerSubject?: number): Promise<void> {
    console.log('🚀 Starting Lesson Generation from RAG Pipeline\n');
    console.log(`Optimus URL: ${this.optimusUrl}`);
    console.log(`Sutradhar URL: ${this.sutradharUrl}\n`);

    // Check if services are available
    try {
      const optimusHealth = await fetch(`${this.optimusUrl}/health`);
      if (!optimusHealth.ok) {
        console.warn('⚠ Optimus may not be running. Some features may not work.');
      }
    } catch (error) {
      console.warn('⚠ Cannot connect to Optimus. Will use fallback methods.');
    }

    try {
      const sutradharHealth = await fetch(`${this.sutradharUrl}/health`);
      if (!sutradharHealth.ok) {
        console.warn('⚠ Sutradhar may not be running. RAG retrieval may not work.');
      }
    } catch (error) {
      console.warn('⚠ Cannot connect to Sutradhar. Will use fallback methods.');
    }

    // Generate lessons for each subject
    await this.generateLessonsForSubject('history', limitPerSubject);
    await this.generateLessonsForSubject('mathematics', limitPerSubject);
    await this.generateLessonsForSubject('science', limitPerSubject);

    console.log('\n🎉 All lessons generated successfully!');
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const generator = new LessonGenerator(dataRepoPath);
  
  const subject = process.argv[2] as 'history' | 'mathematics' | 'science' | undefined;
  const limit = process.argv[3] ? parseInt(process.argv[3], 10) : undefined;

  if (subject) {
    await generator.generateLessonsForSubject(subject, limit);
  } else {
    await generator.generateAllLessons(limit);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { LessonGenerator };

