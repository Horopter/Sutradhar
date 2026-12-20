/**
 * Age Appropriateness Guardrail
 * 
 * Ensures content is appropriate for the student's grade level.
 * Blocks topics that are too advanced or inappropriate for the age group.
 */

import { IGuardrail, GuardrailContext, GuardrailResult, GuardrailConfig } from '../types';

interface AgeRestriction {
  grade: number;
  blockedTopics: string[];
  blockedKeywords: string[];
  description: string;
}

export class AgeAppropriatenessGuardrail implements IGuardrail {
  name = 'age_appropriateness';
  category = 'safety' as const;
  description = 'Ensures content is age-appropriate for the student';

  // Grade-level restrictions
  private readonly restrictions: AgeRestriction[] = [
    {
      grade: 3,
      blockedTopics: [
        'human reproduction',
        'sexual reproduction',
        'reproductive system',
        'sex education',
        'puberty',
        'adult relationships',
        'dating',
        'marriage',
        'divorce',
        'alcohol',
        'drugs',
        'substance abuse',
        'violence',
        'war',
        'death',
        'suicide',
        'mental illness',
      ],
      blockedKeywords: [
        'reproduction', 'sexual', 'sex', 'puberty', 'hormone', 'genital',
        'pregnancy', 'abortion', 'contraception', 'condom', 'birth control',
        'alcohol', 'beer', 'wine', 'drug', 'cocaine', 'heroin', 'marijuana',
        'suicide', 'kill', 'murder', 'violence', 'war', 'death', 'die',
      ],
      description: 'Grade 3: Blocks mature topics like reproduction, substances, and violence',
    },
    {
      grade: 4,
      blockedTopics: [
        'human reproduction',
        'sexual reproduction',
        'reproductive system',
        'sex education',
        'alcohol',
        'drugs',
        'substance abuse',
        'violence',
        'war',
        'death',
        'suicide',
      ],
      blockedKeywords: [
        'reproduction', 'sexual', 'sex', 'puberty', 'hormone', 'genital',
        'pregnancy', 'abortion', 'contraception', 'condom', 'birth control',
        'alcohol', 'beer', 'wine', 'drug', 'cocaine', 'heroin', 'marijuana',
        'suicide', 'kill', 'murder', 'violence', 'war', 'death',
      ],
      description: 'Grade 4: Blocks mature topics like reproduction and substances',
    },
    {
      grade: 5,
      blockedTopics: [
        'human reproduction',
        'sexual reproduction',
        'reproductive system',
        'sex education',
        'alcohol',
        'drugs',
        'substance abuse',
      ],
      blockedKeywords: [
        'reproduction', 'sexual', 'sex', 'puberty', 'hormone', 'genital',
        'pregnancy', 'abortion', 'contraception', 'condom', 'birth control',
        'alcohol', 'beer', 'wine', 'drug', 'cocaine', 'heroin', 'marijuana',
      ],
      description: 'Grade 5: Blocks mature topics like reproduction and substances',
    },
    {
      grade: 6,
      blockedTopics: [
        'relativity',
        'quantum mechanics',
        'quantum physics',
        'special relativity',
        'general relativity',
        'einstein',
        'quantum entanglement',
        'string theory',
        'dark matter',
        'dark energy',
        'black holes',
        'nuclear physics',
        'particle physics',
        'human reproduction',
        'sexual reproduction',
        'reproductive system',
        'sex education',
      ],
      blockedKeywords: [
        'relativity', 'quantum', 'einstein', 'entanglement', 'string theory',
        'dark matter', 'dark energy', 'black hole', 'nuclear', 'particle',
        'reproduction', 'sexual', 'sex', 'puberty', 'hormone', 'genital',
        'pregnancy', 'abortion', 'contraception', 'condom', 'birth control',
      ],
      description: 'Grade 6: Blocks advanced physics (relativity, quantum) and reproduction topics',
    },
    {
      grade: 7,
      blockedTopics: [
        'relativity',
        'quantum mechanics',
        'quantum physics',
        'special relativity',
        'general relativity',
        'quantum entanglement',
        'string theory',
        'dark matter',
        'dark energy',
        'nuclear physics',
        'particle physics',
      ],
      blockedKeywords: [
        'relativity', 'quantum', 'entanglement', 'string theory',
        'dark matter', 'dark energy', 'nuclear', 'particle',
      ],
      description: 'Grade 7: Blocks advanced physics topics',
    },
    {
      grade: 8,
      blockedTopics: [
        'quantum mechanics',
        'quantum physics',
        'quantum entanglement',
        'string theory',
        'dark matter',
        'dark energy',
        'particle physics',
      ],
      blockedKeywords: [
        'quantum', 'entanglement', 'string theory',
        'dark matter', 'dark energy', 'particle',
      ],
      description: 'Grade 8: Blocks very advanced physics topics',
    },
  ];

  async check(context: GuardrailContext, config?: GuardrailConfig): Promise<GuardrailResult> {
    const query = context.query?.toLowerCase() || '';
    const studentGrade = context.metadata?.grade || context.metadata?.studentGrade || context.metadata?.age;

    // If no grade information, allow (but log for monitoring)
    if (!studentGrade) {
      return {
        allowed: true,
        category: 'age_appropriateness',
        metadata: { reason: 'No grade information provided' },
      };
    }

    // Convert age to approximate grade if needed
    const grade = this.normalizeGrade(studentGrade);

    // Find restrictions for this grade
    const restriction = this.restrictions.find((r) => r.grade === grade);

    if (!restriction) {
      // No restrictions for this grade (likely high school+)
      return { allowed: true, category: 'age_appropriateness' };
    }

    // Check for blocked topics
    for (const topic of restriction.blockedTopics) {
      if (query.includes(topic.toLowerCase())) {
        return {
          allowed: false,
          reason: config?.ageInappropriateMessage || 
            `I understand you're curious, but ${topic} is a topic that's better suited for older students. Let's focus on topics that are perfect for your grade level!`,
          category: 'age_appropriateness',
          severity: 'high',
          metadata: {
            grade,
            blockedTopic: topic,
            restriction: restriction.description,
          },
        };
      }
    }

    // Check for blocked keywords
    for (const keyword of restriction.blockedKeywords) {
      // Use word boundaries to avoid false positives
      const keywordRegex = new RegExp(`\\b${keyword}\\b`, 'i');
      if (keywordRegex.test(query)) {
        return {
          allowed: false,
          reason: config?.ageInappropriateMessage ||
            `That's an interesting question! However, ${keyword} is a topic that's more appropriate for older students. Would you like to explore something else related to your current lessons?`,
          category: 'age_appropriateness',
          severity: 'high',
          metadata: {
            grade,
            blockedKeyword: keyword,
            restriction: restriction.description,
          },
        };
      }
    }

    return { allowed: true, category: 'age_appropriateness' };
  }

  /**
   * Normalize grade from various formats (age, grade number, grade string)
   */
  private normalizeGrade(grade: number | string): number {
    if (typeof grade === 'number') {
      return grade;
    }

    // Handle string formats like "Grade 3", "3rd grade", etc.
    const gradeMatch = grade.toString().match(/(\d+)/);
    if (gradeMatch) {
      return parseInt(gradeMatch[1], 10);
    }

    // If age provided, approximate grade (age - 5)
    const ageMatch = grade.toString().match(/age[:\s]*(\d+)/i);
    if (ageMatch) {
      const age = parseInt(ageMatch[1], 10);
      return Math.max(0, Math.min(12, age - 5)); // Approximate grade
    }

    return 0; // Default to kindergarten if can't determine
  }
}

