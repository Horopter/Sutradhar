/**
 * PII Agent - Sutradhar Layer
 * 
 * Handles anonymization of Personally Identifiable Information (PII)
 * Used by CounsellorAgent and other agents that handle sensitive data
 */

import { IAgent, AgentTask, AgentResult, HealthStatus } from '../orchestrator/types';
import { llmService } from '../core/services/llm-service';

export interface PIIAnonymizationResult {
  anonymizedText: string;
  detectedPII: Array<{
    type: 'name' | 'email' | 'phone' | 'address' | 'school' | 'location' | 'other';
    original: string;
    replacement: string;
  }>;
}

class PIIAgent implements IAgent {
  id = 'pii-agent';
  type = 'pii';
  version = '1.0.0';

  constructor() {
    // Service is singleton, no need to inject
  }

  capabilities(): string[] {
    return ['anonymize', 'containsPII'];
  }

  async execute(task: AgentTask): Promise<AgentResult> {
    const startTime = Date.now();

    try {
      switch (task.type) {
        case 'anonymize':
          const text = (task.payload as any).text || '';
          const result = await this.anonymizeText(text);
          return {
            success: result.success,
            data: result.data,
            error: result.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        case 'containsPII':
          const checkText = (task.payload as any).text || '';
          const checkResult = await this.checkForPII(checkText);
          return {
            success: checkResult.success,
            data: checkResult.data,
            error: checkResult.error,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
              version: this.version,
            },
          };

        default:
          return {
            success: false,
            error: `Unknown task type: ${task.type}`,
            metadata: {
              latency: Date.now() - startTime,
              agentId: this.id,
            },
          };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'PII agent execution failed',
        metadata: {
          latency: Date.now() - startTime,
          agentId: this.id,
        },
      };
    }
  }

  /**
   * Anonymize PII in text
   */
  private async anonymizeText(text: string): Promise<{ success: boolean; data?: PIIAnonymizationResult; error?: string }> {
    try {
      if (!text || text.trim().length === 0) {
        return {
          success: true,
          data: {
            anonymizedText: text,
            detectedPII: [],
          },
        };
      }

      // Use LLM to detect and anonymize PII
      const prompt = `You are a privacy protection system. Your job is to detect and anonymize Personally Identifiable Information (PII) in the following text.

PII includes:
- Names (first, last, full names)
- Email addresses
- Phone numbers
- Physical addresses
- School names
- Specific locations (cities, neighborhoods)
- Social media handles
- Any other information that could identify a person

Instructions:
1. Identify all PII in the text
2. Replace names with [NAME], [FIRST_NAME], [LAST_NAME], or [FULL_NAME]
3. Replace emails with [EMAIL]
4. Replace phone numbers with [PHONE]
5. Replace addresses with [ADDRESS]
6. Replace school names with [SCHOOL]
7. Replace specific locations with [LOCATION]
8. Replace other PII with [PII]
9. Keep the rest of the text intact, including emotional content, context, and meaning

Return ONLY a JSON object in this exact format:
{
  "anonymizedText": "the anonymized text",
  "detectedPII": [
    {
      "type": "name|email|phone|address|school|location|other",
      "original": "the original PII",
      "replacement": "the replacement token"
    }
  ]
}

Text to anonymize:
${text}`;

      const llmResult = await llmService.chat({
        system: 'You are a privacy protection system. Return only valid JSON.',
        user: prompt,
        provider: 'openai',
        model: 'gpt-4o-mini',
      });

      if (!llmResult.ok || !llmResult.data) {
        // Fallback: simple regex-based anonymization
        return {
          success: true,
          data: this.fallbackAnonymize(text),
        };
      }

      // Parse the JSON response
      try {
        const responseText = llmResult.data.text || '{}';
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        const anonymizationResult = JSON.parse(jsonMatch ? jsonMatch[0] : responseText) as PIIAnonymizationResult;
        return {
          success: true,
          data: anonymizationResult,
        };
      } catch (parseError) {
        // Fallback: simple regex-based anonymization
        return {
          success: true,
          data: this.fallbackAnonymize(text),
        };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to anonymize PII',
      };
    }
  }

  /**
   * Check if text contains PII (without anonymizing)
   */
  private async checkForPII(text: string): Promise<{ success: boolean; data?: { hasPII: boolean; types: string[] }; error?: string }> {
    try {
      const anonymizeResult = await this.anonymizeText(text);
      
      if (!anonymizeResult.success || !anonymizeResult.data) {
        return { success: false, error: 'Failed to check for PII' };
      }

      const hasPII = anonymizeResult.data.detectedPII.length > 0;
      const types = [...new Set(anonymizeResult.data.detectedPII.map((p) => p.type))];

      return {
        success: true,
        data: { hasPII, types },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to check for PII',
      };
    }
  }

  /**
   * Fallback anonymization using regex patterns
   */
  private fallbackAnonymize(text: string): PIIAnonymizationResult {
    const detectedPII: PIIAnonymizationResult['detectedPII'] = [];
    let anonymizedText = text;

    // Email pattern
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    const emails = text.match(emailRegex) || [];
    emails.forEach((email) => {
      if (!detectedPII.find((p) => p.original === email)) {
        detectedPII.push({ type: 'email', original: email, replacement: '[EMAIL]' });
        anonymizedText = anonymizedText.replace(email, '[EMAIL]');
      }
    });

    // Phone pattern (US format)
    const phoneRegex = /\b(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g;
    const phones = text.match(phoneRegex) || [];
    phones.forEach((phone) => {
      if (!detectedPII.find((p) => p.original === phone)) {
        detectedPII.push({ type: 'phone', original: phone, replacement: '[PHONE]' });
        anonymizedText = anonymizedText.replace(phone, '[PHONE]');
      }
    });

    return {
      anonymizedText,
      detectedPII,
    };
  }

  async health(): Promise<HealthStatus> {
    return {
      status: 'healthy',
      lastCheck: Date.now(),
    };
  }
}

export { PIIAgent };

