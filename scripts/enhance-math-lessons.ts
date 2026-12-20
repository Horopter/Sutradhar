#!/usr/bin/env ts-node

/**
 * Enhance Mathematics Lessons with Worked Examples and Images
 * 
 * Adds worked examples with step-by-step solutions and generates images
 * for visual explanations in math lessons
 */

import * as fs from 'fs';
import * as path from 'path';

interface WorkedExample {
  problem: string;
  solution: string[];
  explanation: string;
  imagePrompt: string;
}

class MathLessonEnhancer {
  private dataRepoPath: string;
  private optimusUrl: string;
  private sutradharUrl: string;

  constructor(dataRepoPath: string) {
    this.dataRepoPath = dataRepoPath;
    this.optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
    this.sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  }

  /**
   * Generate worked examples for a math topic
   */
  async generateWorkedExamples(topic: string, lessonContent: string): Promise<WorkedExample[]> {
    try {
      // Use Sutradhar's LLM endpoint directly
      const response = await fetch(`${this.sutradharUrl}/api/v1/llm/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: 'You are an expert K-12 mathematics educator. Create clear, step-by-step worked examples. Always return valid JSON.',
          user: `Generate 3 worked examples for the topic: "${topic}"

Lesson content:
${lessonContent.substring(0, 2000)}

For each example, provide:
1. A clear problem statement
2. Step-by-step solution (array of steps)
3. Explanation of key concepts
4. A detailed image prompt for visual representation

Return ONLY a JSON array (no markdown, no explanation): [{
  "problem": "string",
  "solution": ["step1", "step2", ...],
  "explanation": "string",
  "imagePrompt": "string"
}]`,
          provider: 'openai',
          model: 'gpt-4o-mini'
        })
      });

      if (response.ok) {
        const result = await response.json() as { text?: string; response?: string };
        const text = result.text || result.response || '';
        if (text) {
          try {
            const jsonMatch = text.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
              return JSON.parse(jsonMatch[0]) as WorkedExample[];
            }
          } catch (e) {
            console.warn('Failed to parse worked examples JSON:', e);
          }
        }
      }
    } catch (error: any) {
      console.warn(`Failed to generate worked examples: ${error.message}`);
    }

    return [];
  }

  /**
   * Generate image for a math example using ImageAgent
   * For now, we'll use a placeholder approach - images can be generated later via the UI
   */
  async generateImage(imagePrompt: string, courseSlug: string, lessonId: string, exampleIndex: number): Promise<string | null> {
    // Note: Image generation endpoint may not exist yet
    // For now, we'll create a placeholder that can be replaced later
    // The image prompt is stored in the lesson content for future generation
    
    // Return null for now - images will be generated on-demand via the ImageAgent
    // when the lesson is viewed, or can be batch-generated later
    return null;
  }

  /**
   * Format worked examples as markdown
   */
  formatWorkedExamples(examples: WorkedExample[], images: (string | null)[]): string {
    let markdown = '\n## Worked Examples\n\n';
    
    examples.forEach((example, index) => {
      markdown += `### Example ${index + 1}\n\n`;
      markdown += `**Problem:** ${example.problem}\n\n`;
      
      // Include image prompt as a note - images will be generated on-demand
      if (example.imagePrompt) {
        markdown += `*Visual aid: ${example.imagePrompt}*\n\n`;
      }
      
      markdown += `**Solution:**\n\n`;
      example.solution.forEach((step, stepIndex) => {
        markdown += `${stepIndex + 1}. ${step}\n\n`;
      });
      
      markdown += `**Explanation:** ${example.explanation}\n\n`;
      markdown += '---\n\n';
    });

    return markdown;
  }

  /**
   * Enhance a single math lesson
   */
  async enhanceLesson(lessonPath: string, courseSlug: string): Promise<void> {
    const lessonContent = fs.readFileSync(lessonPath, 'utf-8');
    const lessonId = path.basename(lessonPath, '.md');
    
    // Extract topic from lesson title
    const titleMatch = lessonContent.match(/^#\s+(.+)/m);
    const topic = titleMatch ? titleMatch[1] : lessonId.replace(/Lesson_\d+_/, '').replace(/_/g, ' ');

    console.log(`\n📐 Enhancing: ${topic}`);

    // Check if already enhanced
    if (lessonContent.includes('## Worked Examples')) {
      console.log(`   ⏭️  Already enhanced, skipping`);
      return;
    }

    // Generate worked examples
    console.log(`   🔢 Generating worked examples...`);
    const examples = await this.generateWorkedExamples(topic, lessonContent);
    
    if (examples.length === 0) {
      console.log(`   ⚠️  No examples generated`);
      return;
    }

    console.log(`   ✓ Generated ${examples.length} examples`);

    // Generate images for each example
    console.log(`   🎨 Generating images...`);
    const images: (string | null)[] = [];
    for (let i = 0; i < examples.length; i++) {
      const imageUrl = await this.generateImage(examples[i].imagePrompt, courseSlug, lessonId, i);
      images.push(imageUrl);
      if (imageUrl) {
        console.log(`   ✓ Image ${i + 1} generated`);
      } else {
        console.log(`   ⚠️  Image ${i + 1} failed`);
      }
      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Format and append worked examples
    const workedExamplesSection = this.formatWorkedExamples(examples, images);
    
    // Append to lesson content (before any existing "## Additional Resources" or at the end)
    let enhancedContent = lessonContent;
    const resourcesIndex = enhancedContent.indexOf('## Additional Resources');
    if (resourcesIndex !== -1) {
      enhancedContent = enhancedContent.slice(0, resourcesIndex) + workedExamplesSection + enhancedContent.slice(resourcesIndex);
    } else {
      enhancedContent += workedExamplesSection;
    }

    // Save enhanced lesson
    fs.writeFileSync(lessonPath, enhancedContent, 'utf-8');
    console.log(`   ✅ Enhanced lesson saved`);
  }

  /**
   * Enhance all math lessons
   */
  async enhanceAllMathLessons(limit?: number): Promise<void> {
    console.log('🚀 Starting Math Lesson Enhancement\n');

    const mathDirs = [
      'Mathematics/Pre-algebra',
      'Mathematics/Algebra',
      'Mathematics/Geometry',
      'Mathematics/Calculus'
    ];

    let totalEnhanced = 0;

    for (const mathDir of mathDirs) {
      const fullPath = path.join(this.dataRepoPath, mathDir);
      if (!fs.existsSync(fullPath)) {
        console.log(`⚠️  Directory not found: ${mathDir}`);
        continue;
      }

      const courseSlug = mathDir.split('/')[1].toLowerCase().replace(/\s+/g, '-');
      const files = fs.readdirSync(fullPath)
        .filter(file => file.endsWith('.md') && file.startsWith('Lesson_'))
        .sort();

      const filesToProcess = limit ? files.slice(0, limit) : files;
      
      console.log(`\n${'='.repeat(60)}`);
      console.log(`Processing: ${mathDir}`);
      console.log(`Lessons: ${filesToProcess.length}`);
      console.log(`${'='.repeat(60)}`);

      for (const file of filesToProcess) {
        const lessonPath = path.join(fullPath, file);
        try {
          await this.enhanceLesson(lessonPath, courseSlug);
          totalEnhanced++;
        } catch (error: any) {
          console.error(`   ❌ Error enhancing ${file}:`, error.message);
        }
      }
    }

    console.log(`\n✅ Enhanced ${totalEnhanced} math lessons`);
  }
}

// Main execution
async function main() {
  const dataRepoPath = path.join(__dirname, '..', 'data_repository');
  
  if (!fs.existsSync(dataRepoPath)) {
    console.error(`Data repository not found: ${dataRepoPath}`);
    process.exit(1);
  }

  const enhancer = new MathLessonEnhancer(dataRepoPath);
  const limit = process.argv[2] ? parseInt(process.argv[2], 10) : undefined;
  
  await enhancer.enhanceAllMathLessons(limit);
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { MathLessonEnhancer };

