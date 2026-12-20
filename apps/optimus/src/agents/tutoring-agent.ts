/**
 * Tutoring Agent - Optimus Layer
 * Uses Sutradhar orchestrator for LLM and retrieval
 * 
 * Features:
 * - Patience and kindness in all responses
 * - Age-appropriate content filtering
 * - Internet search (only when course material insufficient, topic relevant, and age-appropriate)
 * - Subject relevance checks
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

interface TutoringContext extends AgentContext {
  grade?: number;
  studentGrade?: number;
  age?: number;
  courseSlug?: string;
  subject?: string;
}

export class TutoringAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('TutoringAgent', 'Patient, kind tutor that provides hints and answers, never full solutions', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Answer a question using LLM and retrieval via Sutradhar
   * Enhanced with:
   * - Patience and kindness
   * - Age-appropriateness checks
   * - Internet search (only when appropriate)
   * - Subject relevance validation
   */
  async answer(
    question: string,
    context?: TutoringContext
  ): Promise<AgentResult<{ answer: string; method?: 'direct' | 'socratic'; followUp?: string; usedInternetSearch?: boolean }>> {
    try {
      // Note: Age-appropriateness and safety checks are handled by Sentinel Service
      // (monitoring all requests at BaseAgent level and route middleware)
      
      // Get conversation history if available
      const conversationHistory = context?.conversationHistory || [];
      
      // Step 1: Get relevant context via retrieval agent (optimized for tutoring)
      // Use timeout to prevent hanging (10 seconds max for retrieval)
      const retrievalPromise = this.executeViaSutradhar(
        'retrieval-agent',
        'search',
        {
          query: question,
          maxResults: 8, // More results for tutoring
          useCase: 'tutoring',
          context: {
            userId: context?.userId,
            courseSlug: context?.courseSlug,
            lessonId: context?.lessonId,
            conversationHistory: conversationHistory,
            userLevel: context?.userLevel,
          },
        },
        context
      );
      
      const retrievalResult = await Promise.race([
        retrievalPromise,
        new Promise<AgentResult>((resolve) => {
          setTimeout(() => {
            log.warn('[TUTORING AGENT] Retrieval timeout, continuing without context', {
              requestId: context?.requestId,
              lessonId: context?.lessonId
            });
            resolve({ success: false, error: 'Retrieval timeout', data: { snippets: [] } });
          }, 10000); // 10 second timeout
        })
      ]);

      if (!retrievalResult.success) {
        // Continue without context rather than failing completely
        log.warn('[TUTORING AGENT] Retrieval failed, continuing without context', {
          requestId: context?.requestId,
          error: retrievalResult.error
        });
      }

      const snippets = retrievalResult.success && retrievalResult.data?.snippets 
        ? retrievalResult.data.snippets 
        : [];
      const hasRelevantContent = snippets.length > 0 && snippets.some((s: any) => (s.score || 0) > 0.3);

      // Step 2: Determine if internet search is needed and appropriate
      let internetSearchResults: string[] = [];
      let usedInternetSearch = false;

      if (!hasRelevantContent) {
        // Check if internet search is appropriate
        const canSearchInternet = await this.canSearchInternet(question, context);
        
        if (canSearchInternet.allowed) {
          // Perform internet search
          const searchResult = await this.searchInternet(question, context);
          if (searchResult.success && searchResult.data) {
            internetSearchResults = searchResult.data;
            usedInternetSearch = true;
          }
        }
      }

      // Step 3: Determine if Socratic method should be used
      const shouldUseSocratic = this.shouldUseSocraticMethod(question, context);

      // Step 4: Build enhanced prompts with patience and kindness
      const systemPrompt = this.buildSystemPrompt(shouldUseSocratic, context);
      
      const contextText = snippets.length > 0
        ? `Course Material:\n${snippets.map((s: any) => s.text).join('\n\n')}`
        : 'No relevant course material found.';
      
      const internetText = internetSearchResults.length > 0
        ? `\n\nAdditional Information from Internet:\n${internetSearchResults.join('\n\n')}`
        : '';

      const conversationArray = Array.isArray(conversationHistory) ? conversationHistory : [];
      const userPrompt = `${contextText}${internetText}\n\nStudent Question: ${question}${conversationArray.length > 0 ? `\n\nPrevious conversation:\n${conversationArray.slice(-3).map((m: any) => `${m.role}: ${m.content}`).join('\n')}` : ''}`;

      // Step 5: Use LLM agent to generate answer
      // Add timeout protection (25 seconds max for LLM)
      const llmPromise = this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: systemPrompt,
          user: userPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );
      
      const llmResult = await Promise.race([
        llmPromise,
        new Promise<AgentResult>((resolve) => {
          setTimeout(() => {
            log.error('[TUTORING AGENT] LLM timeout', {
              requestId: context?.requestId,
              lessonId: context?.lessonId
            });
            resolve({ success: false, error: 'LLM response timeout after 25 seconds' });
          }, 25000); // 25 second timeout
        })
      ]);

      if (!llmResult.success) {
        return this.error(llmResult.error || 'Failed to generate answer');
      }

      const answer = llmResult.data?.text || 'Unable to generate answer';

      // Track lesson interaction for completion detection (used by DoubtSolverAgent)
      // Try Convex first, fallback to MongoDB
      if (context?.lessonId && context?.userId && context?.courseSlug) {
        try {
          await this.executeViaSutradhar(
            'data-agent',
            'mutation',
            {
              path: 'tutoringInteractions:logInteraction',
              args: {
                userId: context.userId,
                lessonId: context.lessonId,
                courseSlug: context.courseSlug,
                question,
              },
            },
            context
          );
          
          // Backup to MongoDB if available
          if (this.repositories?.tutoringInteractions) {
            try {
              await this.repositories.tutoringInteractions.createInteraction({
                userId: context.userId,
                lessonId: context.lessonId,
                courseSlug: context.courseSlug,
                question,
                answer,
              });
            } catch (mongoError: unknown) {
              log.warn('MongoDB backup failed for tutoring interaction', { error: getErrorMessage(mongoError), userId: context.userId, lessonId: context.lessonId });
            }
          }
        } catch (error) {
          // Non-fatal - just log
          log.warn('Failed to log tutoring interaction', { error: getErrorMessage(error), lessonId: context.lessonId, courseSlug: context.courseSlug, userId: context.userId, ...this.getLogContext(context) });
          
          // Try MongoDB as backup if Convex failed
          if (this.repositories?.tutoringInteractions) {
            try {
              await this.repositories.tutoringInteractions.createInteraction({
                userId: context.userId,
                lessonId: context.lessonId,
                courseSlug: context.courseSlug,
                question,
                answer,
              });
            } catch (mongoError: unknown) {
              log.warn('MongoDB backup also failed for tutoring interaction', { error: getErrorMessage(mongoError), userId: context.userId, lessonId: context.lessonId });
            }
          }
        }
      }

      // Step 6: Generate follow-up question if using Socratic method
      let followUp: string | undefined;
      if (shouldUseSocratic) {
        const followUpResult = await this.executeViaSutradhar(
          'llm-agent',
          'chat',
          {
            system: 'You are a patient and kind tutor. Generate a gentle, encouraging follow-up question that helps the student think deeper about the topic without overwhelming them.',
            user: `Topic: ${question}\nAnswer given: ${answer}\n\nGenerate a thoughtful, age-appropriate follow-up question that encourages deeper thinking.`,
            provider: 'openai',
            model: 'gpt-4o-mini'
          },
          context
        );

        if (followUpResult.success) {
          followUp = followUpResult.data?.text || undefined;
        }
      }

      return this.success({
        answer,
        method: shouldUseSocratic ? 'socratic' : 'direct',
        followUp,
        usedInternetSearch
      });
    } catch (error: any) {
      return this.error(error.message || 'Failed to answer question');
    }
  }

  // Note: Age-appropriateness checks are now handled by Sentinel Service
  // (monitoring all requests at BaseAgent level)

  /**
   * Determine if internet search is appropriate
   */
  private async canSearchInternet(question: string, context?: TutoringContext): Promise<{ allowed: boolean; reason?: string }> {
    // Must meet ALL conditions:
    // 1. Course material doesn't have answer (checked by caller)
    // 2. Topic is related to subject
    // 3. Age-appropriate (already checked)
    
    // Check subject relevance
    const isSubjectRelevant = this.isSubjectRelevant(question, context);
    if (!isSubjectRelevant) {
      return {
        allowed: false,
        reason: 'This question is not related to your current course. Let\'s focus on topics from your lessons!'
      };
    }

    // Age appropriateness already checked in checkAgeAppropriateness
    return { allowed: true };
  }

  /**
   * Check if question is relevant to the current subject/course
   */
  private isSubjectRelevant(question: string, context?: TutoringContext): boolean {
    const courseSlug = context?.courseSlug || '';
    const subject = context?.subject || '';
    const questionLower = question.toLowerCase();

    // If no course/subject context, allow (assume relevant)
    if (!courseSlug && !subject) {
      return true;
    }

    // Subject keywords mapping
    const subjectKeywords: Record<string, string[]> = {
      'python': ['python', 'programming', 'code', 'function', 'variable', 'loop', 'list', 'dictionary'],
      'physics': ['physics', 'force', 'energy', 'motion', 'gravity', 'electricity', 'magnet', 'wave', 'light', 'sound'],
      'mathematics': ['math', 'algebra', 'equation', 'number', 'calculate', 'solve', 'fraction', 'decimal'],
      'history': ['history', 'historical', 'past', 'event', 'war', 'civilization', 'ancient', 'medieval'],
      'biology': ['biology', 'life', 'cell', 'organism', 'plant', 'animal', 'body', 'organ', 'system'],
      'chemistry': ['chemistry', 'chemical', 'element', 'molecule', 'atom', 'reaction', 'compound'],
    };

    // Find matching subject
    const allSubjects = Object.keys(subjectKeywords);
    const matchingSubject = allSubjects.find(s => 
      courseSlug.toLowerCase().includes(s) || 
      subject.toLowerCase().includes(s)
    );

    if (!matchingSubject) {
      return true; // Unknown subject, allow
    }

    // Check if question contains subject-relevant keywords
    const keywords = subjectKeywords[matchingSubject];
    return keywords.some(keyword => questionLower.includes(keyword));
  }

  /**
   * Search internet for information (only when appropriate)
   */
  private async searchInternet(question: string, context?: TutoringContext): Promise<AgentResult<string[]>> {
    try {
      // Use Perplexity (which has web search) or LLM with web search capability
      const searchResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a helpful research assistant. Search the internet and provide accurate, age-appropriate information. Return only factual information relevant to the question.',
          user: `Search the internet for: ${question}\n\nProvide 2-3 concise, accurate facts. Make sure the information is appropriate for a student.`,
          provider: 'perplexity', // Perplexity has built-in web search
          model: 'pplx-7b-online'
        },
        context
      );

      if (!searchResult.success || !searchResult.data) {
        return this.error('Failed to search internet');
      }

      // Extract information from response
      const text = searchResult.data.text || '';
      // Split into sentences/paragraphs for better context
      const facts = text.split(/[.!?]\s+/).filter((f: string) => f.length > 20).slice(0, 3);

      return this.success(facts);
    } catch (error: any) {
      return this.error(error.message || 'Internet search failed');
    }
  }

  /**
   * Build system prompt with patience and kindness
   */
  private buildSystemPrompt(useSocratic: boolean, context?: TutoringContext): string {
    const grade = context?.grade || context?.studentGrade;
    const gradeContext = grade ? ` The student is in grade ${grade}.` : '';

    if (useSocratic) {
      return `You are a patient, kind, and encouraging Socratic tutor.${gradeContext}

Your approach:
- Be extremely patient and understanding
- Use gentle, encouraging language
- Never show frustration or impatience
- Celebrate small steps and progress
- Ask leading questions that guide students to discover answers themselves
- Provide hints, not full solutions
- Encourage critical thinking with kindness
- Adapt your language to the student's grade level
- If a student struggles, offer encouragement and break the problem into smaller steps

Remember: Learning is a journey, and every question is valuable.`;
    } else {
      return `You are a patient, kind, and helpful tutor.${gradeContext}

Your approach:
- Be extremely patient and understanding
- Use warm, encouraging language
- Never show frustration or impatience
- Celebrate effort, not just correct answers
- Explain concepts clearly and simply
- Break complex topics into manageable parts
- For coding problems, provide guidance but never full solutions
- Adapt your language to the student's grade level
- If a student makes a mistake, be supportive and help them learn from it

Remember: Every student learns at their own pace. Your patience and kindness make all the difference.`;
    }
  }

  /**
   * Determine if Socratic method should be used
   */
  private shouldUseSocraticMethod(question: string, context?: AgentContext): boolean {
    // Use Socratic method for conceptual questions, not factual ones
    const socraticKeywords = ['why', 'how', 'explain', 'understand', 'learn', 'think', 'concept'];
    const factualKeywords = ['what is', 'define', 'when', 'where', 'who'];
    
    const lowerQuestion = question.toLowerCase();
    
    const hasSocraticKeyword = socraticKeywords.some(kw => lowerQuestion.includes(kw));
    const hasFactualKeyword = factualKeywords.some(kw => lowerQuestion.includes(kw));
    
    // Use Socratic if it's a learning question and not a pure definition
    return hasSocraticKeyword && !hasFactualKeyword;
  }

  /**
   * Analyze code in real-time as student types
   */
  async analyzeCode(
    code: string,
    assignmentPrompt: string,
    context?: AgentContext
  ): Promise<AgentResult<{ suggestions: string[]; errors: string[]; warnings: string[] }>> {
    try {
      const analysisPrompt = `Analyze this code in real-time:

Assignment: ${assignmentPrompt}

Code:
\`\`\`
${code}
\`\`\`

Provide:
1. Syntax errors (if any)
2. Logic warnings (potential issues)
3. Style suggestions

Return JSON: {errors: string[], warnings: string[], suggestions: string[]}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a code analyzer. Return only valid JSON.',
          user: analysisPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to analyze code');
      }

      let analysis: any;
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        analysis = JSON.parse(jsonMatch ? jsonMatch[0] : text);
      } catch (e) {
        analysis = { errors: [], warnings: [], suggestions: [] };
      }

      return this.success({
        suggestions: analysis.suggestions || [],
        errors: analysis.errors || [],
        warnings: analysis.warnings || []
      });
    } catch (error: any) {
      return this.error(error.message || 'Failed to analyze code');
    }
  }

  /**
   * Get a hint for a coding assignment
   */
  async getHint(assignmentPrompt: string, currentCode: string, failingTest?: string, context?: AgentContext): Promise<AgentResult<{ hint: string }>> {
    try {
      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a coding tutor. Provide hints only, never full solutions. Guide students to discover the answer themselves.',
          user: `Assignment: ${assignmentPrompt}\n\nCurrent Code:\n${currentCode}\n\n${failingTest ? `Failing Test: ${failingTest}` : ''}\n\nProvide a helpful hint.`,
        },
        context
      );

      if (!llmResult.success) {
        return this.error(llmResult.error || 'Failed to generate hint');
      }

      return this.success({
        hint: llmResult.data?.text || 'Unable to generate hint',
      });
    } catch (error: any) {
      return this.error(error.message || 'Failed to get hint');
    }
  }

  /**
   * Escalate to human support
   */
  async escalate(reason: string, email?: string, context?: AgentContext): Promise<AgentResult<{ message: string }>> {
    try {
      // Use email agent via Sutradhar
      const emailResult = await this.executeViaSutradhar(
        'email-agent',
        'send',
        {
          to: email || 'support@masterbolt.com',
          subject: 'Escalation Request',
          text: `Reason: ${reason}\n\nSession ID: ${context?.sessionId || 'unknown'}`,
        },
        context
      );

      if (!emailResult.success) {
        return this.error('Failed to send escalation email');
      }

      return this.success({
        message: 'Escalation request sent successfully',
      });
    } catch (error: any) {
      return this.error(error.message || 'Failed to escalate');
    }
  }
}
