#!/usr/bin/env ts-node

/**
 * Fix a specific lesson with real content
 */

import * as fs from 'fs';
import * as path from 'path';

const lessonFile = process.argv[2];
if (!lessonFile) {
  console.error('Usage: npx ts-node scripts/fix-specific-lesson.ts <lesson-file-path>');
  process.exit(1);
}

const sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';

async function fixLesson(filePath: string) {
  const lessonId = path.basename(filePath, '.md');
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Extract topic
  const titleMatch = content.match(/^#\s+(.+)/m);
  const topic = titleMatch ? titleMatch[1].trim() : lessonId.replace(/^Lesson_\d+_/, '').replace(/_/g, ' ');
  
  console.log(`Fixing: ${topic}`);
  console.log(`File: ${filePath}`);
  console.log(`Current length: ${content.length} chars`);
  
  // Determine subject
  const isHistory = filePath.includes('History');
  const subject = isHistory ? 'History' : 'General';
  
  try {
    // Try RAG first
    console.log('Retrieving content via RAG...');
    const ragResponse = await fetch(`${sutradharUrl}/api/v1/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: `Provide comprehensive, detailed educational content about ${topic} for K-12 ${subject} students. Include specific historical facts, dates, events, key figures, causes, effects, and significance. Be detailed and substantive.`,
        context: `${subject} education`
      })
    });

    let retrievedContent = '';
    if (ragResponse.ok) {
      const ragResult = await ragResponse.json() as { finalText?: string; answer?: string; text?: string; response?: string };
      retrievedContent = ragResult.finalText || ragResult.answer || ragResult.text || ragResult.response || '';
      console.log(`Retrieved ${retrievedContent.length} chars from RAG`);
    }

    // Generate comprehensive content
    console.log('Generating comprehensive lesson content...');
    const llmResponse = await fetch(`${sutradharUrl}/api/v1/llm/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system: `You are an expert K-12 ${subject} educator. Create comprehensive, detailed lesson content with REAL facts, dates, names, events, and explanations. NO templates or placeholders.`,
        user: `Create a complete, detailed lesson about "${topic}" for K-12 ${subject} students.

${retrievedContent ? `Retrieved content:\n${retrievedContent.substring(0, 3000)}\n\n` : ''}

Generate REAL educational content (1500-2000 words minimum) with:
- Introduction with historical context
- Specific dates, events, and people
- Detailed explanations
- Causes and effects
- Significance and impact
- Examples and case studies
- Summary

For History: Include specific dates (e.g., 1954, 1963), events (e.g., Brown v. Board, March on Washington), people (e.g., Martin Luther King Jr., Rosa Parks), and detailed historical context.

Format in markdown. Be specific and detailed.`,
        provider: 'openai',
        model: 'gpt-4o-mini'
      })
    });

    if (llmResponse.ok) {
      const llmResult = await llmResponse.json() as { text?: string; response?: string };
      const newContent = llmResult.text || llmResult.response || '';
      
      if (newContent && newContent.length > 1000) {
        // Backup
        const backupPath = `${filePath}.backup.${Date.now()}`;
        fs.writeFileSync(backupPath, content, 'utf-8');
        console.log(`Backup saved: ${path.basename(backupPath)}`);
        
        // Write new content
        fs.writeFileSync(filePath, newContent, 'utf-8');
        console.log(`✅ Fixed! New content: ${newContent.length} chars`);
        console.log(`First 300 chars:\n${newContent.substring(0, 300)}...`);
        return true;
      } else {
        console.error(`Generated content too short: ${newContent?.length || 0} chars`);
      }
    } else {
      const errorText = await llmResponse.text();
      console.error(`LLM error: ${llmResponse.status} - ${errorText.substring(0, 200)}`);
    }
  } catch (error: any) {
    console.error(`Error: ${error.message}`);
  }
  
  return false;
}

fixLesson(lessonFile).then(success => {
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

