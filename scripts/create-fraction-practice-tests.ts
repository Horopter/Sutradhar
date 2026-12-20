#!/usr/bin/env ts-node

/**
 * Create practice tests for fractions chapter
 */

import * as fs from 'fs';
import * as path from 'path';

// Load secrets for API access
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

interface PracticeTest {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

async function generatePracticeTests(): Promise<PracticeTest[]> {
  const perplexityKey = process.env.PERPLEXITY_API_KEY;
  if (!perplexityKey) {
    throw new Error('PERPLEXITY_API_KEY not found');
  }

  const prompt = `Create 20 practice test questions for a K-12 fractions chapter. Include:
- Adding fractions
- Subtracting fractions  
- Multiplying fractions
- Dividing fractions
- Simplifying fractions
- Converting between mixed numbers and improper fractions
- Comparing fractions
- Word problems with fractions

For each question, provide:
1. The question text
2. Four multiple choice options (A, B, C, D)
3. The correct answer (0-3 for A-D)
4. A brief explanation
5. Difficulty level (easy, medium, or hard)

Return as JSON array with this structure:
[
  {
    "question": "What is 1/2 + 1/4?",
    "options": ["3/4", "2/6", "1/3", "2/4"],
    "correctAnswer": 0,
    "explanation": "To add fractions, find a common denominator. 1/2 = 2/4, so 2/4 + 1/4 = 3/4.",
    "difficulty": "easy"
  },
  ...
]

Return ONLY valid JSON, no markdown or extra text.`;

  const systemPrompt = `You are an expert K-12 math educator. Create high-quality practice test questions with clear explanations.`;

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
  
  if (!content) {
    throw new Error('No content received from API');
  }

  // Extract JSON from response (might have markdown code blocks)
  let jsonText = content.trim();
  if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  }
  
  try {
    const tests = JSON.parse(jsonText) as PracticeTest[];
    return tests;
  } catch (error) {
    console.error('Failed to parse JSON:', jsonText.substring(0, 500));
    throw new Error(`Failed to parse JSON: ${error}`);
  }
}

function savePracticeTests(tests: PracticeTest[], outputPath: string): void {
  const testContent = `# Fractions Practice Test

This practice test contains ${tests.length} questions covering various fraction operations.

## Instructions
- Answer each question to the best of your ability
- Review the explanations after completing the test
- Questions are marked by difficulty: Easy, Medium, Hard

---

${tests.map((test, index) => `
### Question ${index + 1} (${test.difficulty.toUpperCase()})

${test.question}

**A)** ${test.options[0]}  
**B)** ${test.options[1]}  
**C)** ${test.options[2]}  
**D)** ${test.options[3]}

<details>
<summary>Show Answer</summary>

**Correct Answer: ${String.fromCharCode(65 + test.correctAnswer)}**

**Explanation:** ${test.explanation}
</details>

---`).join('\n')}

## Answer Key

${tests.map((test, index) => 
  `${index + 1}. ${String.fromCharCode(65 + test.correctAnswer)}`
).join('\n')}
`;

  fs.writeFileSync(outputPath, testContent, 'utf-8');
  console.log(`✅ Saved ${tests.length} practice test questions to ${outputPath}`);
}

async function main() {
  try {
    console.log('📝 Generating practice tests for fractions...\n');
    
    const tests = await generatePracticeTests();
    
    const outputPath = path.join(__dirname, '..', 'data_repository', 'Mathematics', 'Pre-algebra', 'Fractions_Practice_Test.md');
    
    // Ensure directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    savePracticeTests(tests, outputPath);
    
    console.log(`\n✅ Successfully created practice test with ${tests.length} questions!`);
    console.log(`📄 Location: ${outputPath}`);
    
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

