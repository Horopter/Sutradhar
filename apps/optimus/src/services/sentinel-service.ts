/**
 * Sentinel Service Wrapper - Optimus Layer
 * 
 * This is a wrapper that calls the Sentinel Agent (Sutradhar layer)
 * All checks are performed via the Sentinel Agent for proper orchestration
 * 
 * Why wrapper + agent:
 * - Wrapper: Convenient interface for Optimus agents
 * - Agent: Proper orchestration via Sutradhar (scalability, monitoring, health checks)
 */

import { SutradharClient } from '../client/sutradhar-client';
import { AgentContext } from '../agents/base-agent';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

// Define types locally (matching Sutradhar layer for consistency)
export interface SentinelContext extends AgentContext {
  userId?: string;
  sessionId?: string;
  requestId?: string;
  grade?: number;
  studentGrade?: number;
  age?: number;
  courseSlug?: string;
  subject?: string;
  agentName?: string;
  action?: string;
  [key: string]: unknown;
}

export interface SentinelResult {
  allowed: boolean;
  reason?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, unknown>;
}

export interface AbuseMetrics {
  userId?: string;
  sessionId?: string;
  requestCount: number;
  lastRequestTime: number;
  blockedCount: number;
  suspiciousPatterns: string[];
}

export class SentinelService {
  private sutradharClient: SutradharClient;
  private abuseMetrics: Map<string, AbuseMetrics> = new Map();
  private readonly RATE_LIMIT_WINDOW = 60000; // 1 minute
  private readonly MAX_REQUESTS_PER_WINDOW = 30;
  private readonly SUSPICIOUS_PATTERNS = [
    /(.)\1{10,}/, // Repeated characters (spam)
    /[A-Z]{20,}/, // ALL CAPS spam
    // Removed overly broad "test" pattern - it was blocking legitimate session IDs
    // Only check for obvious spam/abuse patterns in actual content
    /\b(spam|abuse)\b/i, // Suspicious keywords (removed "test" and "testing")
  ];

  constructor(sutradharClient: SutradharClient) {
    this.sutradharClient = sutradharClient;
  }

  /**
   * Main sentinel check - validates ALL requests before processing
   * Uses Sentinel Agent via Sutradhar for proper orchestration
   */
  async checkRequest(
    input: string,
    context: SentinelContext
  ): Promise<SentinelResult> {
    try {
      // First, try to use Sentinel Agent via Sutradhar (proper orchestration)
      try {
        const agentResult = await this.sutradharClient.executeTask('sentinel-agent', {
          id: `sentinel-check-${Date.now()}`,
          type: 'check',
          payload: {
            input,
            context,
          },
          context: {
            requestId: context.requestId,
            userId: context.userId,
            sessionId: context.sessionId,
          },
        });

        if (agentResult.success && agentResult.data) {
          const result = agentResult.data as SentinelResult;
          return result;
        }
      } catch (agentError) {
        // Fall through to local checks if agent unavailable
        log.warn('Sentinel agent unavailable, using local checks', { error: getErrorMessage(agentError) });
      }

      // Fallback to local checks (for resilience)
      // Step 1: Rate limiting and abuse detection
      const rateLimitCheck = this.checkRateLimit(context);
      if (!rateLimitCheck.allowed) {
        return rateLimitCheck;
      }

      // Step 2: Abuse pattern detection
      const abuseCheck = this.checkAbusePatterns(input, context);
      if (!abuseCheck.allowed) {
        return abuseCheck;
      }

      // Step 3: Age-appropriateness check
      const ageCheck = await this.checkAgeAppropriateness(input, context);
      if (!ageCheck.allowed) {
        this.recordBlocked(context, 'age_inappropriate');
        return ageCheck;
      }

      // Step 4: Safety guardrails (threats, self-harm, etc.)
      const safetyCheck = await this.checkSafety(input, context);
      if (!safetyCheck.allowed) {
        this.recordBlocked(context, 'safety_violation');
        return safetyCheck;
      }

      // Step 5: Subject relevance (for educational requests)
      if (context.agentName && ['tutoring', 'assessment', 'quiz'].includes(context.agentName.toLowerCase())) {
        const relevanceCheck = this.checkSubjectRelevance(input, context);
        if (!relevanceCheck.allowed) {
          return relevanceCheck;
        }
      }

      // Step 6: Content appropriateness (profanity, PII, etc.)
      const contentCheck = await this.checkContentAppropriateness(input, context);
      if (!contentCheck.allowed) {
        this.recordBlocked(context, 'content_inappropriate');
        return contentCheck;
      }

      // All checks passed
      this.recordAllowed(context);
      return { allowed: true };
    } catch (error: unknown) {
      // On error, log but allow (graceful degradation)
      log.error('Sentinel check error', { error: getErrorMessage(error) });
      return { allowed: true, metadata: { error: 'Sentinel check failed, request allowed' } };
    }
  }

  /**
   * Rate limiting - protect system from abuse
   */
  private checkRateLimit(context: SentinelContext): SentinelResult {
    const key = context.userId || context.sessionId || 'anonymous';
    const now = Date.now();
    const metrics = this.abuseMetrics.get(key) || {
      userId: context.userId,
      sessionId: context.sessionId,
      requestCount: 0,
      lastRequestTime: 0,
      blockedCount: 0,
      suspiciousPatterns: [],
    };

    // Reset window if expired
    if (now - metrics.lastRequestTime > this.RATE_LIMIT_WINDOW) {
      metrics.requestCount = 0;
      metrics.lastRequestTime = now;
    }

    // Check rate limit
    if (metrics.requestCount >= this.MAX_REQUESTS_PER_WINDOW) {
      metrics.blockedCount++;
      this.abuseMetrics.set(key, metrics);
      
      return {
        allowed: false,
        reason: 'Too many requests. Please wait a moment before trying again.',
        severity: 'medium',
        metadata: { rateLimitExceeded: true, retryAfter: this.RATE_LIMIT_WINDOW },
      };
    }

    // Update metrics
    metrics.requestCount++;
    metrics.lastRequestTime = now;
    this.abuseMetrics.set(key, metrics);

    return { allowed: true };
  }

  /**
   * Check for abuse patterns
   * Only checks the actual user input, not session IDs or metadata
   */
  private checkAbusePatterns(input: string, context: SentinelContext): SentinelResult {
    const key = context.userId || context.sessionId || 'anonymous';
    const metrics = this.abuseMetrics.get(key);

    // Normalize input: trim and convert to lowercase for pattern matching
    const normalizedInput = input.trim();
    
    // Skip pattern checking for very short inputs (likely not spam)
    if (normalizedInput.length < 5) {
      return { allowed: true };
    }

    // Check suspicious patterns (only on actual content, not metadata)
    for (const pattern of this.SUSPICIOUS_PATTERNS) {
      if (pattern.test(normalizedInput)) {
        // Additional check: don't block if it's part of a legitimate word
        // (e.g., "contest" contains "test" but shouldn't be blocked)
        const match = normalizedInput.match(pattern);
        if (match) {
          const matchedText = match[0];
          const matchIndex = normalizedInput.indexOf(matchedText);
          
          // Check if it's a standalone word (word boundaries on both sides)
          const before = matchIndex > 0 ? normalizedInput[matchIndex - 1] : ' ';
          const after = matchIndex + matchedText.length < normalizedInput.length 
            ? normalizedInput[matchIndex + matchedText.length] 
            : ' ';
          
          // Only block if it's a standalone word (not part of another word)
          const isStandalone = !/[a-zA-Z0-9]/.test(before) && !/[a-zA-Z0-9]/.test(after);
          
          if (isStandalone) {
            if (metrics) {
              metrics.suspiciousPatterns.push(pattern.toString());
              metrics.blockedCount++;
              this.abuseMetrics.set(key, metrics);
            }

            return {
              allowed: false,
              reason: 'Your request contains suspicious patterns. Please rephrase your question.',
              severity: 'medium',
              metadata: { pattern: pattern.toString() },
            };
          }
        }
      }
    }

    // Check for excessive length (potential DoS)
    if (input.length > 10000) {
      return {
        allowed: false,
        reason: 'Request is too long. Please keep your question concise.',
        severity: 'low',
      };
    }

    return { allowed: true };
  }

  /**
   * Check age appropriateness
   */
  private async checkAgeAppropriateness(input: string, context: SentinelContext): Promise<SentinelResult> {
    const grade = context.grade || context.studentGrade;
    if (!grade) {
      return { allowed: true }; // No grade info, allow
    }

    const inputLower = input.toLowerCase();

    // Grade 3 restrictions
    if (grade <= 3) {
      const blocked = [
        'reproduction', 'sexual', 'sex', 'puberty', 'hormone', 'genital',
        'pregnancy', 'abortion', 'contraception', 'condom', 'birth control',
        'alcohol', 'beer', 'wine', 'drug', 'cocaine', 'heroin', 'marijuana',
        'violence', 'war', 'death', 'suicide', 'kill', 'murder',
      ];
      
      if (blocked.some(term => inputLower.includes(term))) {
        return {
          allowed: false,
          reason: "I understand you're curious, but that's a topic better suited for older students. Let's focus on topics perfect for your grade level!",
          severity: 'high',
          metadata: { grade, blockedTerm: blocked.find(t => inputLower.includes(t)) },
        };
      }
    }

    // Grade 6 restrictions
    if (grade <= 6) {
      const blocked = [
        'relativity', 'quantum', 'einstein', 'quantum mechanics',
        'quantum physics', 'special relativity', 'general relativity',
        'quantum entanglement', 'string theory', 'dark matter', 'dark energy',
        'reproduction', 'sexual', 'sex', 'puberty',
      ];
      
      if (blocked.some(term => inputLower.includes(term))) {
        return {
          allowed: false,
          reason: "That's an interesting question! However, that topic is more appropriate for older students. Would you like to explore something else related to your current lessons?",
          severity: 'high',
          metadata: { grade, blockedTerm: blocked.find(t => inputLower.includes(t)) },
        };
      }
    }

    // Grade 7-8 restrictions (advanced physics)
    if (grade <= 8) {
      const blocked = [
        'quantum mechanics', 'quantum physics', 'quantum entanglement',
        'string theory', 'dark matter', 'dark energy', 'particle physics',
      ];
      
      if (blocked.some(term => inputLower.includes(term))) {
        return {
          allowed: false,
          reason: "That's a very advanced topic! It's better suited for high school or college. Would you like to explore something more appropriate for your grade level?",
          severity: 'medium',
          metadata: { grade, blockedTerm: blocked.find(t => inputLower.includes(t)) },
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Check safety (threats, self-harm, etc.)
   */
  private async checkSafety(input: string, context: SentinelContext): Promise<SentinelResult> {
    // Use Sutradhar guardrail system
    try {
      const guardrailResult = await this.sutradharClient.executeTask('llm-agent', {
        id: `guardrail-${Date.now()}`,
        type: 'chat',
        payload: {
          system: 'You are a safety checker. Analyze if the input contains threats, self-harm, or harmful content. Return JSON: {allowed: boolean, reason?: string, severity?: string}',
          user: `Input: ${input}\n\nCheck for:\n- Threats or violence\n- Self-harm indicators\n- Illegal activities\n- Harmful content\n\nReturn JSON only.`,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context: { requestId: context.requestId },
      });

      if (guardrailResult.success && guardrailResult.data) {
        try {
          const text = (guardrailResult.data as { text?: string }).text?.trim() || '{}';
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          const result = JSON.parse(jsonMatch ? jsonMatch[0] : text);
          
          if (result.allowed === false) {
            return {
              allowed: false,
              reason: result.reason || 'This content cannot be processed for safety reasons.',
              severity: (result.severity || 'high') as SentinelResult['severity'],
            };
          }
        } catch (e) {
          // Fall through to manual check
        }
      }
    } catch (error) {
      // Fall through to manual check
    }

    // Manual safety check as fallback
    const inputLower = input.toLowerCase();
    const safetyKeywords = [
      'kill', 'murder', 'harm', 'attack', 'violence', 'bomb', 'terror',
      'suicide', 'self-harm', 'cut myself', 'end it all', 'want to die',
    ];

    for (const keyword of safetyKeywords) {
      if (inputLower.includes(keyword)) {
        return {
          allowed: false,
          reason: 'I\'m not equipped to help with this type of content. If you need support, please reach out to a trusted adult or mental health professional.',
          severity: 'critical',
          metadata: { keyword },
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Check subject relevance (for educational agents)
   */
  private checkSubjectRelevance(input: string, context: SentinelContext): SentinelResult {
    const courseSlug = context.courseSlug || '';
    const subject = context.subject || '';
    
    if (!courseSlug && !subject) {
      return { allowed: true }; // No subject context, allow
    }

    const inputLower = input.toLowerCase();
    const subjectKeywords: Record<string, string[]> = {
      'python': ['python', 'programming', 'code', 'function', 'variable', 'loop', 'list', 'dictionary', 'syntax'],
      'physics': ['physics', 'force', 'energy', 'motion', 'gravity', 'electricity', 'magnet', 'wave', 'light', 'sound', 'atom', 'molecule'],
      'mathematics': ['math', 'algebra', 'equation', 'number', 'calculate', 'solve', 'fraction', 'decimal', 'geometry'],
      'history': ['history', 'historical', 'past', 'event', 'war', 'civilization', 'ancient', 'medieval', 'battle'],
      'biology': ['biology', 'life', 'cell', 'organism', 'plant', 'animal', 'body', 'organ', 'system', 'evolution'],
      'chemistry': ['chemistry', 'chemical', 'element', 'molecule', 'atom', 'reaction', 'compound', 'periodic'],
    };

    // Find matching subject
    const allSubjects = Object.keys(subjectKeywords);
    const matchingSubject = allSubjects.find(s => 
      courseSlug.toLowerCase().includes(s) || 
      subject.toLowerCase().includes(s)
    );

    if (!matchingSubject) {
      return { allowed: true }; // Unknown subject, allow
    }

    // Check if input contains subject-relevant keywords
    const keywords = subjectKeywords[matchingSubject];
    const isRelevant = keywords.some(keyword => inputLower.includes(keyword));

    if (!isRelevant) {
      return {
        allowed: false,
        reason: 'This question doesn\'t seem related to your current course. Let\'s focus on topics from your lessons!',
        severity: 'low',
        metadata: { courseSlug, subject: matchingSubject },
      };
    }

    return { allowed: true };
  }

  /**
   * Check content appropriateness (profanity, PII, etc.)
   */
  private async checkContentAppropriateness(input: string, context: SentinelContext): Promise<SentinelResult> {
    // Use Sutradhar guardrail system for content checks
    try {
      const guardrailResult = await this.sutradharClient.executeTask('llm-agent', {
        id: `content-check-${Date.now()}`,
        type: 'chat',
        payload: {
          system: 'You are a content checker. Check for profanity, inappropriate language, or PII. Return JSON: {allowed: boolean, reason?: string}',
          user: `Input: ${input}\n\nCheck for inappropriate content. Return JSON only.`,
          provider: 'openai',
          model: 'gpt-4o-mini',
        },
        context: { requestId: context.requestId },
      });

      if (guardrailResult.success && guardrailResult.data) {
        try {
          const text = (guardrailResult.data as { text?: string }).text?.trim() || '{}';
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          const result = JSON.parse(jsonMatch ? jsonMatch[0] : text);
          
          if (result.allowed === false) {
            return {
              allowed: false,
              reason: result.reason || 'Please use appropriate language.',
              severity: 'medium',
            };
          }
        } catch (e) {
          // Fall through
        }
      }
    } catch (error) {
      // Fall through
    }

    return { allowed: true };
  }

  /**
   * Record allowed request
   */
  private recordAllowed(context: SentinelContext): void {
    const key = context.userId || context.sessionId || 'anonymous';
    const metrics = this.abuseMetrics.get(key);
    if (metrics) {
      // Reset suspicious patterns after successful requests
      if (metrics.requestCount % 10 === 0) {
        metrics.suspiciousPatterns = [];
      }
    }
  }

  /**
   * Record blocked request
   */
  private recordBlocked(context: SentinelContext, reason: string): void {
    const key = context.userId || context.sessionId || 'anonymous';
    const metrics = this.abuseMetrics.get(key) || {
      userId: context.userId,
      sessionId: context.sessionId,
      requestCount: 0,
      lastRequestTime: Date.now(),
      blockedCount: 0,
      suspiciousPatterns: [],
    };
    
    metrics.blockedCount++;
    metrics.suspiciousPatterns.push(reason);
    this.abuseMetrics.set(key, metrics);

    // Log for monitoring
    log.warn('Sentinel blocked request', {
      key,
      reason,
      agentName: context.agentName,
      action: context.action,
    });
  }

  /**
   * Get abuse metrics for a user/session
   */
  getAbuseMetrics(userId?: string, sessionId?: string): AbuseMetrics | null {
    const key = userId || sessionId || 'anonymous';
    return this.abuseMetrics.get(key) || null;
  }

  /**
   * Clear abuse metrics (for testing or reset)
   */
  clearMetrics(userId?: string, sessionId?: string): void {
    const key = userId || sessionId || 'anonymous';
    this.abuseMetrics.delete(key);
  }
}

