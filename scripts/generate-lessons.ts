#!/usr/bin/env ts-node

/**
 * Simple script to generate lesson content using Perplexity API
 */

import * as fs from 'fs';
import * as path from 'path';

// Load secrets
function loadSecrets(): void {
  const secretsPath = path.join(__dirname, '..', '.secrets.env');
  if (fs.existsSync(secretsPath)) {
    const content = fs.readFileSync(secretsPath, 'utf-8');
    for (const line of content.split('\n')) {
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

async function generateLessonContent(topic: string, subject: string, course: string): Promise<string> {
  const perplexityKey = process.env.PERPLEXITY_API_KEY;
  if (!perplexityKey) {
    throw new Error('PERPLEXITY_API_KEY not found');
  }

  const prompt = `Create a complete, comprehensive lesson about "${topic}" for K-12 ${subject} students studying ${course}. Minimum 2000 words.

Sections to include:
1. # ${topic} (title)
2. ## Introduction (3-4 paragraphs: what it is, why important, what students will learn)
3. ## Core Concepts (detailed explanations, definitions, key terminology)
4. ## Detailed Explanations (in-depth coverage, step-by-step processes)
5. ## Examples and Applications (worked examples for Math, case studies for Science/History)
6. ## Real-World Applications (practical uses)
7. ## Summary (comprehensive recap)
8. ## Practice/Reflection (problems or questions)

${subject === 'Mathematics' ? 'Include formulas, step-by-step solutions, practice problems with answers.' : ''}
${subject === 'Science' ? 'Include scientific principles, methods, terminology, real-world examples.' : ''}
${subject === 'History' ? 'Include specific dates, events, key figures, causes, effects, significance.' : ''}

Be SPECIFIC with facts, dates, names, formulas. NO generic statements. Format in markdown.`;

  const systemPrompt = `You are an expert K-12 ${subject} educator. Create comprehensive, detailed lesson content with specific facts, examples, and explanations. NO templates or placeholders.`;

  const response = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${perplexityKey}`
    },
    body: JSON.stringify({
      model: 'sonar-pro',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 4000
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Perplexity API error: ${response.status} - ${errorText.substring(0, 200)}`);
  }

  const jsonResult: any = await response.json();
  const content: string = jsonResult?.choices?.[0]?.message?.content || '';
  
  if (!content || content.length < 1500) {
    throw new Error(`Generated content too short: ${content.length} chars`);
  }

  return content;
}

function findAllLessons(dataRepoPath: string): LessonInfo[] {
  const lessons: LessonInfo[] = [];
  const subjects = ['Mathematics', 'Science', 'History'];

  for (const subject of subjects) {
    const subjectPath = path.join(dataRepoPath, subject);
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
            
            // Extract topic from lesson ID or content
            let topic = lessonId.replace(/^Lesson_\d+_/, '').replace(/_/g, ' ').trim();
            const titleMatch = content.match(/^#\s+(.+)$/m);
            if (titleMatch) {
              topic = titleMatch[1].trim();
            }
            
            const pathParts = fullPath.split(path.sep);
            const courseDirIndex = pathParts.findIndex(p => 
              ['Pre-algebra', 'Algebra', 'Geometry', 'Calculus', 'Physics', 'Chemistry', 'Biology', 'US-History'].includes(p)
            );
            const course = courseDirIndex !== -1 ? pathParts[courseDirIndex] : subject;

            lessons.push({
              filePath: fullPath,
              lessonId,
              topic: topic || 'General Topic',
              subject: subject as 'Mathematics' | 'Science' | 'History',
              course
            });
          } catch (error) {
            // Skip invalid files
          }
        }
      }
    };

    scanDir(subjectPath);
  }

  return lessons;
}

async function processLesson(lesson: LessonInfo): Promise<boolean> {
  try {
    console.log(`\n📝 Processing: ${lesson.lessonId} (${lesson.topic})...`);
    
    const currentContent = fs.readFileSync(lesson.filePath, 'utf-8');
    
    // Generate new content
    const newContent = await generateLessonContent(lesson.topic, lesson.subject, lesson.course);
    
    if (!newContent || newContent.length < 1500) {
      console.error(`  ❌ Content too short: ${newContent.length} chars`);
      return false;
    }

    // Backup and save
    const backupPath = `${lesson.filePath}.backup.${Date.now()}`;
    fs.writeFileSync(backupPath, currentContent, 'utf-8');
    fs.writeFileSync(lesson.filePath, newContent, 'utf-8');
    
    console.log(`✅ Generated ${newContent.length} chars`);
    return true;
  } catch (error: any) {
    console.error(`❌ Error: ${error.message}`);
    return false;
  }
}

async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const limit = process.argv[2] ? parseInt(process.argv[2], 10) : undefined;
  
  console.log('🔍 Finding all lessons...\n');
  const lessons = findAllLessons(dataRepoPath);
  const lessonsToProcess = limit ? lessons.slice(0, limit) : lessons;
  
  console.log(`Found ${lessons.length} total lessons`);
  console.log(`Processing ${lessonsToProcess.length} lessons\n`);
  console.log('='.repeat(60));

  let processed = 0;
  let failed = 0;

  for (let i = 0; i < lessonsToProcess.length; i++) {
    const lesson = lessonsToProcess[i];
    const success = await processLesson(lesson);
    if (success) {
      processed++;
    } else {
      failed++;
    }
    
    // Delay between lessons to avoid rate limits
    if (i < lessonsToProcess.length - 1) {
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`\n✅ Generated content for ${processed} lessons`);
  if (failed > 0) {
    console.log(`❌ Failed: ${failed} lessons`);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

