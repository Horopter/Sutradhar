/**
 * Code Agent - Optimus Layer
 * Uses Sutradhar orchestrator for data operations
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { CodeAssignment } from '../types/common';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';
import { ErrorCode } from '../utils/error-codes';

export interface CodeRunRequest {
  assignmentId: string;
  code: string;
  language: string;
}

export interface TestCase {
  name: string;
  passed: boolean;
  error?: string;
  expected?: unknown;
  actual?: unknown;
}

export interface CodeRunResult {
  passed: number;
  total: number;
  cases: TestCase[];
}

export class CodeAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('CodeAgent', 'Handles coding assignments and code execution', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  /**
   * Get coding assignment
   */
  async getAssignment(assignmentId: string, context?: AgentContext): Promise<AgentResult<CodeAssignment>> {
    try {
      // Try Convex first, fallback to MongoDB
      let assignment: CodeAssignment | null = null;
      
      const convexAssignment = await this.convexQuery('codeAssignments:get', { assignmentId: assignmentId }, context) as CodeAssignment | null;
      if (convexAssignment) {
        assignment = convexAssignment;
        
        // Backup to MongoDB if available
        if (this.repositories?.codeAssignments) {
          try {
            const existing = await this.repositories.codeAssignments.findByAssignmentId(assignmentId);
            if (!existing) {
              // Assignment doesn't exist in MongoDB, create backup
              await this.repositories.codeAssignments.upsertAssignment(
                convexAssignment.courseSlug,
                convexAssignment.id,
                {
                  title: convexAssignment.title,
                  prompt: convexAssignment.description || '',
                  language: convexAssignment.language,
                  starterCode: convexAssignment.starterCode,
                  tests: convexAssignment.tests,
                }
              );
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup failed for assignment query', { error: getErrorMessage(mongoError), assignmentId });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.codeAssignments) {
          try {
            const mongoAssignment = await this.repositories.codeAssignments.findByAssignmentId(assignmentId);
            if (mongoAssignment) {
              assignment = {
                id: mongoAssignment.assignmentId || mongoAssignment._id || assignmentId,
                courseSlug: mongoAssignment.courseSlug,
                title: mongoAssignment.title,
                description: mongoAssignment.prompt || '',
                language: mongoAssignment.language,
                starterCode: mongoAssignment.starterCode,
                tests: mongoAssignment.tests,
                difficulty: 'intermediate' as const,
              };
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), assignmentId });
          }
        }
      }
      
      if (!assignment) {
        return this.error('Assignment not found');
      }
      
      return this.success(assignment);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get assignment');
      log.error('Failed to get assignment', { error: errorMessage, assignmentId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Run code against tests
   */
  async runCode(request: CodeRunRequest, context?: AgentContext): Promise<AgentResult<CodeRunResult>> {
    try {
      // Get assignment first
      const assignmentResult = await this.getAssignment(request.assignmentId, context);
      if (!assignmentResult.success || !assignmentResult.data) {
        return this.error('Assignment not found');
      }
      
      const assignment = assignmentResult.data as CodeAssignment;
      const tests = assignment.tests || [];
      const results: CodeRunResult['cases'] = [];
      let passed = 0;
      
      // Language-specific execution
      if (request.language === 'javascript' || request.language === 'node' || request.language === 'js') {
        // Strip dangerous patterns
        if (request.code.includes('require(') || 
            request.code.includes('import(') || 
            request.code.includes('eval(') || 
            request.code.includes('process.')) {
          return this.error('Code contains disallowed patterns (require, import, eval, process)', ErrorCode.VALIDATION_ERROR, context);
        }
        
        // Run tests (simplified - use proper sandbox in production)
        for (const test of tests) {
          try {
            const testFn = new Function('code', `return (${test.code})(code)`);
            const testPassed = testFn(request.code);
            results.push({
              name: test.name,
              passed: testPassed,
              expected: test.expected,
              actual: test.actual
            });
            if (testPassed) passed++;
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Test execution failed');
            log.warn('Test execution failed', { error: errorMessage, testName: test.name, language: request.language, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'python' || request.language === 'py') {
        // Python execution via LLM (safe evaluation)
        for (const test of tests) {
          try {
            const pythonCode = `${request.code}\n\n# Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Python code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Python code and test:\n\`\`\`python\n${pythonCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Python code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Python evaluation failed');
            log.warn('Python evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'java') {
        // Java execution via LLM (safe evaluation)
        for (const test of tests) {
          try {
            const javaCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Java code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Java code and test:\n\`\`\`java\n${javaCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Java code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Java evaluation failed');
            log.warn('Java evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'cpp' || request.language === 'c++' || request.language === 'cplusplus') {
        // C++ execution via LLM (safe evaluation)
        for (const test of tests) {
          try {
            const cppCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a C++ code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this C++ code and test:\n\`\`\`cpp\n${cppCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate C++ code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'C++ evaluation failed');
            log.warn('C++ evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'go' || request.language === 'golang') {
        // Go execution via LLM
        for (const test of tests) {
          try {
            const goCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Go code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Go code and test:\n\`\`\`go\n${goCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Go code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Go evaluation failed');
            log.warn('Go evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'rust') {
        // Rust execution via LLM
        for (const test of tests) {
          try {
            const rustCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Rust code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Rust code and test:\n\`\`\`rust\n${rustCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Rust code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Rust evaluation failed');
            log.warn('Rust evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'ruby') {
        // Ruby execution via LLM
        for (const test of tests) {
          try {
            const rubyCode = `${request.code}\n\n# Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Ruby code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Ruby code and test:\n\`\`\`ruby\n${rubyCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Ruby code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Ruby evaluation failed');
            log.warn('Ruby evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'php') {
        // PHP execution via LLM
        for (const test of tests) {
          try {
            const phpCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a PHP code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this PHP code and test:\n\`\`\`php\n${phpCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate PHP code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'PHP evaluation failed');
            log.warn('PHP evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else if (request.language === 'swift') {
        // Swift execution via LLM
        for (const test of tests) {
          try {
            const swiftCode = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: 'You are a Swift code evaluator. Execute the code and return only true/false for the test result.',
                user: `Evaluate this Swift code and test:\n\`\`\`swift\n${swiftCode}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: 'Failed to evaluate Swift code'
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, 'Swift evaluation failed');
            log.warn('Swift evaluation failed', { error: errorMessage, testName: test.name, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      } else {
        // Generic LLM-based evaluation for other languages
        for (const test of tests) {
          try {
            const codeWithTest = `${request.code}\n\n// Test\n${test.code}`;
            const llmResult = await this.executeViaSutradhar(
              'llm-agent',
              'chat',
              {
                system: `You are a ${request.language} code evaluator. Execute the code and return only true/false for the test result.`,
                user: `Evaluate this ${request.language} code and test:\n\`\`\`${request.language}\n${codeWithTest}\n\`\`\`\n\nReturn JSON: {"passed": boolean, "output": string}`,
                provider: 'openai',
                model: 'gpt-4o-mini'
              },
              context
            );
            
            if (llmResult.success && llmResult.data) {
              const text = llmResult.data.text || '{}';
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { passed: false };
              results.push({
                name: test.name,
                passed: result.passed || false,
                expected: test.expected,
                actual: result.output
              });
              if (result.passed) passed++;
            } else {
              results.push({
                name: test.name,
                passed: false,
                error: `Failed to evaluate ${request.language} code`
              });
            }
          } catch (error: unknown) {
            const errorMessage = getErrorMessage(error, `${request.language} evaluation failed`);
            log.warn('Code evaluation failed', { error: errorMessage, testName: test.name, language: request.language, ...this.getLogContext(context) });
            results.push({
              name: test.name,
              passed: false,
              error: errorMessage
            });
          }
        }
      }
      
      return this.success({
        passed,
        total: tests.length,
        cases: results
      });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to run code');
      log.error('Failed to run code', { error: errorMessage, assignmentId: request.assignmentId, language: request.language, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Save code submission
   */
  async saveSubmission(userId: string, assignmentId: string, code: string, results: CodeRunResult, context?: AgentContext): Promise<AgentResult<{ saved: boolean }>> {
    try {
      // Try Convex first, fallback to MongoDB
      await this.convexMutation('codeSubmissions:create', {
        userId,
        assignmentId,
        code,
        results,
        createdAt: Date.now()
      }, context);
      
      // Backup to MongoDB if available
      if (this.repositories?.codeSubmissions) {
        try {
          await this.repositories.codeSubmissions.createSubmission({
            userId,
            assignmentId,
            code,
            results: {
              passed: results.passed,
              total: results.total,
              cases: results.cases || [],
            },
          });
        } catch (mongoError: unknown) {
          log.warn('MongoDB backup failed for code submission', { error: getErrorMessage(mongoError), userId, assignmentId });
        }
      }
      
      return this.success({ saved: true });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to save submission');
      log.error('Failed to save submission', { error: errorMessage, userId, assignmentId, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Analyze code for security vulnerabilities
   */
  async analyzeSecurity(
    code: string,
    language: string,
    context?: AgentContext
  ): Promise<AgentResult<{ vulnerabilities: Array<{ type: string; severity: string; description: string; line?: number }> }>> {
    try {
      const securityPrompt = `Analyze this ${language} code for security vulnerabilities:

\`\`\`${language}
${code}
\`\`\`

Return JSON array: [{type: string, severity: "low"|"medium"|"high"|"critical", description: string, line?: number}]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a security expert. Return only valid JSON array.',
          user: securityPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to analyze security');
      }

      let vulnerabilities: Array<{ type: string; severity: string; description: string; line?: number }> = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text) as Array<{ type: string; severity: string; message?: string; description?: string; line?: number }>;
        vulnerabilities = parsed.map(v => ({
          type: v.type,
          severity: v.severity,
          description: v.description || v.message || 'Security issue detected',
          line: v.line,
        }));
      } catch (error: unknown) {
        log.warn('Failed to parse security vulnerabilities, using empty array', { error: getErrorMessage(error), language, ...this.getLogContext(context) });
        vulnerabilities = [];
      }

      return this.success({ vulnerabilities });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to analyze security');
      log.error('Failed to analyze security', { error: errorMessage, language, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Check code style and best practices
   */
  async checkStyle(
    code: string,
    language: string,
    context?: AgentContext
  ): Promise<AgentResult<{ styleIssues: Array<{ type: string; message: string; suggestion: string }> }>> {
    try {
      const stylePrompt = `Check code style and best practices for this ${language} code:

\`\`\`${language}
${code}
\`\`\`

Return JSON array: [{type: "naming"|"formatting"|"structure"|"performance", message: string, suggestion: string}]`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are a code style expert. Return only valid JSON array.',
          user: stylePrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to check style');
      }

      let styleIssues: Array<{ type: string; message: string; line?: number; suggestion: string }> = [];
      try {
        const text = llmResult.data.text?.trim() || '[]';
        const jsonMatch = text.match(/\[[\s\S]*\]/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text) as Array<{ type: string; message: string; line?: number; suggestion?: string }>;
        styleIssues = parsed.map(issue => ({
          type: issue.type,
          message: issue.message,
          line: issue.line,
          suggestion: issue.suggestion || 'Consider improving code style',
        }));
      } catch (error: unknown) {
        log.warn('Failed to parse style issues, using empty array', { error: getErrorMessage(error), language, ...this.getLogContext(context) });
        styleIssues = [];
      }

      return this.success({ styleIssues });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to check style');
      log.error('Failed to check style', { error: errorMessage, language, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  /**
   * Get code explanation
   */
  async explainCode(
    code: string,
    language: string,
    context?: AgentContext
  ): Promise<AgentResult<{ explanation: string; lineByLine?: Array<{ line: number; explanation: string }> }>> {
    try {
      const explainPrompt = `Explain this ${language} code in detail:

\`\`\`${language}
${code}
\`\`\`

Provide:
1. Overall explanation
2. Line-by-line breakdown (for code under 50 lines)

Return JSON: {explanation: string, lineByLine?: [{line: number, explanation: string}]}`;

      const llmResult = await this.executeViaSutradhar(
        'llm-agent',
        'chat',
        {
          system: 'You are an expert code explainer. Return only valid JSON.',
          user: explainPrompt,
          provider: 'openai',
          model: 'gpt-4o-mini'
        },
        context
      );

      if (!llmResult.success || !llmResult.data) {
        return this.error('Failed to explain code');
      }

      let explanation: { explanation: string; lineByLine?: Array<{ line: number; explanation: string }> };
      try {
        const text = llmResult.data.text?.trim() || '{}';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text) as { explanation?: string; text?: string; lineByLine?: Array<{ line: number; explanation: string }> };
        explanation = {
          explanation: parsed.explanation || parsed.text || 'Unable to generate explanation',
          lineByLine: parsed.lineByLine,
        };
      } catch (error: unknown) {
        log.warn('Failed to parse code explanation, using default', { error: getErrorMessage(error), language, ...this.getLogContext(context) });
        explanation = { explanation: 'Unable to generate explanation' };
      }

      return this.success(explanation);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to explain code');
      log.error('Failed to explain code', { error: errorMessage, language, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
