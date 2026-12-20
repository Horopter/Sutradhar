#!/usr/bin/env ts-node

/**
 * Generate Proper Lesson Content from Scratch
 * Uses RAG pipeline and LLM to create comprehensive, educational content
 */

import * as fs from 'fs';
import * as path from 'path';

// Load environment variables from .secrets.env
function loadSecrets(): void {
  const secretsPath = path.join(__dirname, '..', '.secrets.env');
  if (fs.existsSync(secretsPath)) {
    const content = fs.readFileSync(secretsPath, 'utf-8');
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [key, ...valueParts] = trimmed.split('=');
        const value = valueParts.join('=').trim();
        if (key && value) {
          process.env[key.trim()] = value;
        }
      }
    }
  }
}

loadSecrets();

interface LessonInfo {
  filePath: string;
  lessonId: string;
  topic: string;
  subject: 'Mathematics' | 'Science' | 'History';
  course: string;
}

class ProperContentGenerator {
  private dataRepoPath: string;
  private sutradharUrl: string;
  private optimusUrl: string;
  private processed = 0;
  private failed = 0;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
  }

  /**
   * Extract topic from lesson
   */
  extractTopic(lessonId: string, currentContent: string): string {
    // Try to get from H1 title
    const titleMatch = currentContent.match(/^#\s+(.+)/m);
    if (titleMatch) {
      return titleMatch[1].trim();
    }

    // Extract from filename
    let topic = lessonId
      .replace(/^Lesson_\d+_/, '')
      .replace(/_/g, ' ')
      .trim();

    // Clean up
    topic = topic.replace(/^(Chapter|Section|Lesson)\s+\d+[.:]?\s*/i, '');
    
    return topic || 'General Topic';
  }

  /**
   * Retrieve content using RAG
   */
  async retrieveRAGContent(topic: string, subject: string): Promise<string> {
    try {
      console.log(`  🔍 Retrieving RAG content for: ${topic}`);
      
      const response = await fetch(`${this.sutradharUrl}/api/v1/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: `Provide comprehensive, detailed educational content about ${topic} for K-12 ${subject} students. Include specific facts, examples, historical context, key concepts, and detailed explanations.`,
          context: `${subject} education`,
          sessionId: 'lesson-generation'
        })
      });

      if (response.ok) {
        const result = await response.json() as { finalText?: string; answer?: string; text?: string; response?: string };
        const content = result.finalText || result.answer || result.text || result.response || '';
        if (content && content.length > 500) {
          console.log(`  ✅ Retrieved ${content.length} chars from RAG`);
          return content;
        }
      }
    } catch (error: any) {
      console.warn(`  ⚠️  RAG retrieval failed: ${error.message}`);
    }
    return '';
  }

  /**
   * Generate comprehensive lesson content using LLM (with direct OpenAI fallback)
   */
  async generateLessonContent(topic: string, subject: string, course: string, ragContent: string): Promise<string> {
    try {
      console.log(`  🤖 Generating comprehensive lesson content...`);

      // Build subject-specific prompt
      let subjectPrompt = '';
      if (subject === 'Mathematics') {
        subjectPrompt = `For Mathematics lessons, include:
- Clear definitions and mathematical notation
- Step-by-step worked examples with solutions
- Formulas and when to use them
- Common mistakes and how to avoid them
- Real-world applications
- Practice problems with solutions`;
      } else if (subject === 'Science') {
        subjectPrompt = `For Science lessons, include:
- Scientific concepts and principles
- Experimental methods and observations
- Real-world examples and applications
- Scientific terminology and definitions
- Cause-and-effect relationships
- Connections to other scientific concepts`;
      } else if (subject === 'History') {
        subjectPrompt = `For History lessons, include:
- Specific dates, events, and chronological context
- Key historical figures and their roles
- Causes and effects of historical events
- Primary source evidence and perspectives
- Historical significance and legacy
- Connections to contemporary issues`;
      }

      // Try Sutradhar LLM endpoint first
      try {
        const llmResponse = await fetch(`${this.sutradharUrl}/api/v1/llm/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system: `You are an expert K-12 ${subject} educator with deep knowledge of curriculum standards and pedagogical best practices. Create comprehensive, detailed, engaging lesson content that is age-appropriate and educationally valuable. Use specific facts, examples, and detailed explanations. DO NOT use generic templates, placeholders, or vague statements.`,
            user: `Create a complete, comprehensive lesson about "${topic}" for K-12 ${subject} students studying ${course}.

${ragContent ? `Here is relevant content retrieved from educational resources:\n\n${ragContent.substring(0, 4000)}\n\n` : ''}

Generate a well-structured, detailed lesson (minimum 2000 words) with the following sections:

1. **Title**: # ${topic}

2. **Introduction** (3-4 paragraphs):
   - What is ${topic}?
   - Why is it important to learn?
   - What will students learn in this lesson?
   - Historical/educational context

3. **Core Concepts** (detailed explanations):
   - Fundamental principles and definitions
   - Key terminology with clear explanations
   - Important relationships and connections
   ${subjectPrompt}

4. **Detailed Explanations**:
   - In-depth coverage of the topic
   - Step-by-step processes where applicable
   - Multiple examples and illustrations
   - Common misconceptions addressed

5. **Examples and Applications**:
   - Worked examples (for Math) or case studies (for Science/History)
   - Real-world applications
   - Practical uses and connections
   - Multiple examples to illustrate concepts

6. **Historical Context/Background** (especially for History):
   - What led to this topic/event?
   - Contemporary conditions and factors
   - Timeline of relevant events

7. **Key Figures/Important Details**:
   - Specific people, dates, events, formulas, or concepts
   - Their roles and significance
   - Detailed information about each

8. **Impact and Significance**:
   - Why this topic matters
   - Effects and consequences
   - Legacy and ongoing influence
   - Connections to today

9. **Summary**:
   - Comprehensive recap of main points
   - Key takeaways
   - What students should remember

10. **Practice/Reflection**:
    - Practice problems (for Math) or reflection questions (for Science/History)
    - Additional exercises to reinforce learning

IMPORTANT REQUIREMENTS:
- Be SPECIFIC: Include actual dates, names, formulas, facts, and details
- Be COMPREHENSIVE: Cover the topic thoroughly (2000+ words minimum)
- Be EDUCATIONAL: Provide real learning value, not templates
- Use PROPER MARKDOWN: Headers, lists, code blocks for formulas, emphasis
- NO PLACEHOLDERS: Every section must have real content
- NO GENERIC STATEMENTS: Avoid "will be provided", "in the context of", etc.

Format in clean markdown.`,
            provider: 'openai',
            model: 'gpt-4o-mini'
          })
        });

        if (llmResponse.ok) {
          const llmResult = await llmResponse.json() as { text?: string; response?: string };
          const content = llmResult.text || llmResult.response || '';
          
          if (content && content.length > 1500) {
            console.log(`  ✅ Generated ${content.length} chars of content`);
            return content;
          }
        }
      } catch (sutradharError: any) {
        console.warn(`  ⚠️  Sutradhar LLM failed: ${sutradharError.message}`);
      }

      // Fallback: Try direct OpenAI API if available
      const openaiKey = process.env.OPENAI_API_KEY;
      if (openaiKey && openaiKey.length > 10) {
        try {
          console.log(`  🔄 Trying direct OpenAI API...`);
          const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${openaiKey}`
            },
            body: JSON.stringify({
              model: 'gpt-4o-mini',
              messages: [
                {
                  role: 'system',
                  content: `You are an expert K-12 ${subject} educator. Create comprehensive, detailed lesson content with specific facts, examples, and explanations. NO templates or placeholders.`
                },
                {
                  role: 'user',
                  content: `Create a complete, comprehensive lesson about "${topic}" for K-12 ${subject} students studying ${course}. Minimum 2000 words. 

Include these sections:
1. Introduction (3-4 paragraphs explaining what ${topic} is and why it's important)
2. Core Concepts (detailed explanations with definitions and key terminology)
3. Detailed Explanations (in-depth coverage with step-by-step processes where applicable)
4. Examples and Applications (worked examples for Math, case studies for Science/History)
5. Real-World Applications (practical uses and connections)
6. Summary (comprehensive recap of main points)
7. Practice/Reflection (practice problems for Math, reflection questions for Science/History)

${subject === 'Mathematics' ? 'Include formulas, step-by-step solutions, and practice problems with answers.' : ''}
${subject === 'Science' ? 'Include scientific principles, experimental methods, and real-world examples.' : ''}
${subject === 'History' ? 'Include specific dates, events, key figures, causes, effects, and historical significance.' : ''}

Be SPECIFIC with facts, dates, names, formulas, and details. Format in clean markdown.`
                }
              ],
              temperature: 0.7,
              max_tokens: 4000
            })
          });

          if (openaiResponse.ok) {
            const openaiResult = await openaiResponse.json() as { choices?: Array<{ message?: { content?: string } }> };
            const content = openaiResult.choices?.[0]?.message?.content || '';
            if (content && content.length > 1500) {
              console.log(`  ✅ Generated ${content.length} chars via OpenAI`);
              return content;
            } else {
              console.warn(`  ⚠️  OpenAI response too short: ${content.length} chars`);
            }
          } else {
            const errorText = await openaiResponse.text();
            console.warn(`  ⚠️  OpenAI API returned ${openaiResponse.status}: ${errorText.substring(0, 200)}`);
          }
        } catch (openaiError: any) {
          console.warn(`  ⚠️  Direct OpenAI failed: ${openaiError.message}`);
        }
      } else {
        console.warn(`  ⚠️  OpenAI API key not available`);
      }
    } catch (error: any) {
      console.warn(`  ⚠️  Content generation failed: ${error.message}`);
    }

    return '';
  }

  /**
   * Generate proper content for a lesson
   */
  async generateProperContent(lesson: LessonInfo): Promise<string> {
    // Step 1: Try RAG retrieval
    const ragContent = await this.retrieveRAGContent(lesson.topic, lesson.subject);
    
    // Step 2: Generate comprehensive content
    const content = await this.generateLessonContent(lesson.topic, lesson.subject, lesson.course, ragContent);
    
    if (content && content.length > 1500) {
      return content;
    }

    // If generation failed, return empty to indicate failure
    return '';
  }

  /**
   * Process a single lesson
   */
  async processLesson(lesson: LessonInfo): Promise<boolean> {
    try {
      console.log(`\n📝 Processing: ${lesson.lessonId}`);
      console.log(`   Topic: ${lesson.topic}`);
      console.log(`   Subject: ${lesson.subject}, Course: ${lesson.course}`);

      const currentContent = fs.readFileSync(lesson.filePath, 'utf-8');
      
      // Generate new content
      const newContent = await this.generateProperContent(lesson);
      
      if (!newContent || newContent.length < 1500) {
        console.log(`   ⚠️  Failed to generate sufficient content`);
        this.failed++;
        return false;
      }

      // Backup original
      const backupPath = `${lesson.filePath}.backup.${Date.now()}`;
      fs.writeFileSync(backupPath, currentContent, 'utf-8');
      console.log(`   💾 Backup: ${path.basename(backupPath)}`);

      // Write new content
      fs.writeFileSync(lesson.filePath, newContent, 'utf-8');
      console.log(`   ✅ Generated ${newContent.length} chars of proper content`);
      
      this.processed++;
      return true;
    } catch (error: any) {
      console.error(`   ❌ Error: ${error.message}`);
      this.failed++;
      return false;
    }
  }

  /**
   * Find all lessons
   */
  findAllLessons(): LessonInfo[] {
    const lessons: LessonInfo[] = [];
    const subjects = ['Mathematics', 'Science', 'History'];

    for (const subject of subjects) {
      const subjectPath = path.join(this.dataRepoPath, subject);
      if (!fs.existsSync(subjectPath)) continue;

      const scanDir = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);

          if (entry.isDirectory()) {
            scanDir(fullPath);
          } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name.startsWith('Lesson_')) {
            try {
              const content = fs.readFileSync(fullPath, 'utf-8');
              const lessonId = path.basename(fullPath, '.md');
              const topic = this.extractTopic(lessonId, content);
              
              // Determine course
              const pathParts = fullPath.split(path.sep);
              const courseDirIndex = pathParts.findIndex(p => 
                ['Pre-algebra', 'Algebra', 'Geometry', 'Calculus', 'Physics', 'Chemistry', 'Biology', 'US-History'].includes(p)
              );
              const course = courseDirIndex !== -1 
                ? pathParts[courseDirIndex]
                : subject;

              lessons.push({
                filePath: fullPath,
                lessonId,
                topic,
                subject: subject as 'Mathematics' | 'Science' | 'History',
                course
              });
            } catch (error: any) {
              console.warn(`Failed to process ${fullPath}: ${error.message}`);
            }
          }
        }
      };

      scanDir(subjectPath);
    }

    return lessons;
  }

  /**
   * Process all lessons
   */
  async processAllLessons(limit?: number, delayMs: number = 3000): Promise<void> {
    console.log('🔍 Finding all Math, Science, and History lessons...\n');
    
    const lessons = this.findAllLessons();
    const lessonsToProcess = limit ? lessons.slice(0, limit) : lessons;
    
    console.log(`Found ${lessons.length} total lessons`);
    console.log(`Processing ${lessonsToProcess.length} lessons\n`);
    console.log('='.repeat(60));

    for (let i = 0; i < lessonsToProcess.length; i++) {
      const lesson = lessonsToProcess[i];
      await this.processLesson(lesson);
      
      // Delay to avoid rate limiting (except for last one)
      if (i < lessonsToProcess.length - 1) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log(`\n✅ Successfully generated content for ${this.processed} lessons`);
    if (this.failed > 0) {
      console.log(`❌ Failed to generate content for ${this.failed} lessons`);
    }
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const generator = new ProperContentGenerator(dataRepoPath);
  const limit = process.argv[2] ? parseInt(process.argv[2], 10) : undefined;
  const delay = process.argv[3] ? parseInt(process.argv[3], 10) : 3000;
  
  await generator.processAllLessons(limit, delay);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { ProperContentGenerator };

