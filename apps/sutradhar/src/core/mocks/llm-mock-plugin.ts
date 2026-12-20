/**
 * Mock LLM Plugin - Sophisticated mock that simulates realistic LLM responses
 */

import { BaseMockPlugin } from './base-mock-plugin';
import { ILLMPlugin, LLMRequest, LLMResponse } from '../interfaces/llm-plugin.interface';
import { PluginConfig, PluginMetadata, PluginResult } from '../types';
import { log } from '../../log';
import { env } from '../../env';

interface MockLLMCall {
  id: string;
  provider: string;
  model: string;
  system: string;
  user: string;
  response: string;
  timestamp: number;
}

export class LLMMockPlugin extends BaseMockPlugin implements ILLMPlugin {
  readonly metadata: PluginMetadata = {
    name: 'llm-mock',
    version: '1.0.0',
    description: 'Mock LLM provider with realistic response simulation',
    capabilities: ['openai', 'perplexity'],
  };

  readonly config: PluginConfig;
  private callStore: MockLLMCall[] = [];

  // Template responses based on system prompt patterns
  private responseTemplates: Map<string, (user: string) => string> = new Map([
    ['answer', (user: string) => `MOCK ANSWER: Based on the question "${user.slice(0, 100)}", here's a comprehensive response that addresses the key points...`],
    ['summarize', (user: string) => `MOCK SUMMARY: The content provided contains approximately ${Math.floor(user.length / 100)} key points. Summary: ${user.slice(0, 200)}...`],
    ['escalate', (user: string) => `MOCK ESCALATION ANALYSIS: After reviewing the issue "${user.slice(0, 100)}", this appears to be a [P1/P2/P3] priority escalation requiring human attention.`],
  ]);

  constructor(config: PluginConfig) {
    super();
    this.config = config;
  }

  listProviders(): string[] {
    return ['openai', 'perplexity'];
  }

  getDefaultProvider(): string {
    return this.config.defaultProvider || 'openai';
  }

  async chat(request: LLMRequest): Promise<PluginResult<LLMResponse>> {
    // If not in mock mode, call real OpenAI API
    if (!this.config.mock) {
      return await this.callRealAPI(request);
    }

    await this.simulateLatency(200, 800); // Simulate LLM latency

    const provider = request.provider || this.getDefaultProvider();
    const model = request.model || (provider === 'perplexity' ? 'pplx-7b-online' : 'gpt-4o-mini');

    // Generate context-aware mock response
    const responseText = this.generateMockResponse(request.system, request.user);
    
    const callId = this.generateId('llm');
    const citations = provider === 'perplexity' ? [
      'https://example.com/doc1',
      'https://example.com/doc2',
    ] : undefined;

    // Store call for audit
    this.callStore.push({
      id: callId,
      provider,
      model,
      system: request.system,
      user: request.user,
      response: responseText,
      timestamp: Date.now(),
    });

    // Keep last 1000 calls
    if (this.callStore.length > 1000) {
      this.callStore.shift();
    }

    log.info(`MOCK LLM: ${provider}/${model}`, {
      callId,
      userLength: request.user.length,
      systemLength: request.system.length,
    });

    return this.mockSuccess<LLMResponse>({
      text: responseText,
      citations,
      raw: {
        id: callId,
        provider,
        model,
        created: Date.now(),
      },
    }, {
      callId,
      provider,
      model,
      callCount: this.callStore.length,
    });
  }

  private generateMockResponse(system: string, user: string): string {
    // Detect system prompt type
    const systemLower = system.toLowerCase();
    
    if (systemLower.includes('answer') || systemLower.includes('assistant')) {
      const template = this.responseTemplates.get('answer');
      return template ? template(user) : `MOCK: ${user.slice(0, 400)}`;
    }
    
    if (systemLower.includes('summarize') || systemLower.includes('summary')) {
      const template = this.responseTemplates.get('summarize');
      return template ? template(user) : `MOCK SUMMARY: ${user.slice(0, 300)}`;
    }
    
    if (systemLower.includes('escalate') || systemLower.includes('escalation')) {
      const template = this.responseTemplates.get('escalate');
      return template ? template(user) : `MOCK ESCALATION: ${user.slice(0, 300)}`;
    }

    // Generic response
    return `MOCK: ${user.slice(0, 400)}`;
  }

  /**
   * Get mock LLM calls (for testing/debugging)
   */
  getMockCalls(filter?: { provider?: string }): MockLLMCall[] {
    let calls = [...this.callStore];
    
    if (filter?.provider) {
      calls = calls.filter(c => c.provider === filter.provider);
    }
    
    return calls;
  }

  /**
   * Clear mock call store
   */
  clearMockCalls(): void {
    this.callStore = [];
  }

  /**
   * Call real API (Perplexity, Claude, or OpenAI) when not in mock mode
   */
  private async callRealAPI(request: LLMRequest): Promise<PluginResult<LLMResponse>> {
    const provider = request.provider || this.getDefaultProvider();
    const model = request.model || (provider === 'perplexity' ? 'sonar-pro' : provider === 'claude' ? 'claude-3-5-sonnet-20241022' : 'gpt-4o-mini');

    // Try Perplexity first
    if (provider === 'perplexity' || !provider || provider === 'openai') {
      const perplexityKey = env.PERPLEXITY_API_KEY;
      if (perplexityKey && perplexityKey.length > 10) {
        try {
          const response = await fetch('https://api.perplexity.ai/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${perplexityKey}`
            },
            body: JSON.stringify({
              model: model || 'sonar-pro',
              messages: [
                ...(request.system ? [{ role: 'system', content: request.system }] : []),
                { role: 'user', content: request.user }
              ],
              temperature: request.temperature || 0.7,
              max_tokens: request.maxTokens || 4000
            })
          });

          if (response.ok) {
            const result = await response.json() as {
              choices?: Array<{ message?: { content?: string } }>;
              id?: string;
              created?: number;
            };
            const content = result.choices?.[0]?.message?.content || '';

            return {
              ok: true,
              mocked: false,
              data: {
                text: content,
                raw: {
                  id: result.id || '',
                  provider: 'perplexity',
                  model: model,
                  created: result.created || Date.now()
                }
              }
            };
          } else {
            const errorText = await response.text();
            log.error('Perplexity API error', { status: response.status, error: errorText });
            // Fall through to try other providers
          }
        } catch (error: any) {
          log.error('Perplexity API call failed', { error: error.message });
          // Fall through to try other providers
        }
      }
    }

    // Try Claude/Anthropic
    if (provider === 'claude' || provider === 'anthropic' || (!provider && env.ANTHROPIC_API_KEY)) {
      const anthropicKey = env.ANTHROPIC_API_KEY;
      if (anthropicKey && anthropicKey.length > 10) {
        try {
          const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': anthropicKey,
              'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
              model: model || 'claude-3-5-sonnet-20241022',
              max_tokens: request.maxTokens || 4000,
              system: request.system || '',
              messages: [
                { role: 'user', content: request.user }
              ]
            })
          });

          if (response.ok) {
            const result = await response.json() as { content?: Array<{ text?: string }>; id?: string };
            const content = result.content?.[0]?.text || '';

            return {
              ok: true,
              mocked: false,
              data: {
                text: content,
                raw: {
                  id: result.id || '',
                  provider: 'claude',
                  model: model,
                  created: Date.now()
                }
              }
            };
          } else {
            const errorText = await response.text();
            log.error('Claude API error', { status: response.status, error: errorText });
            // Fall through to try OpenAI
          }
        } catch (error: any) {
          log.error('Claude API call failed', { error: error.message });
          // Fall through to try OpenAI
        }
      }
    }

    // Fallback to OpenAI
    if (provider === 'openai' || !provider) {
      const apiKey = env.OPENAI_API_KEY;
      if (!apiKey) {
        log.warn('OpenAI API key not found, falling back to mock');
        // Force mock mode for fallback
        const originalMock = this.config.mock;
        this.config.mock = true;
        const result = await this.chat({ ...request, provider: 'openai' });
        this.config.mock = originalMock;
        return result;
      }

      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: model,
            messages: [
              ...(request.system ? [{ role: 'system', content: request.system }] : []),
              { role: 'user', content: request.user }
            ],
            temperature: request.temperature || 0.7,
            max_tokens: request.maxTokens || 2000
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          log.error('OpenAI API error', { status: response.status, error: errorText });
          return {
            ok: false,
            mocked: false,
            error: `OpenAI API error: ${response.status} - ${errorText.substring(0, 200)}`
          };
        }

        const result = await response.json() as { choices?: Array<{ message?: { content?: string } }>; id?: string; created?: number };
        const content = result.choices?.[0]?.message?.content || '';

        return {
          ok: true,
          mocked: false,
          data: {
            text: content,
            raw: {
              id: result.id || '',
              provider: 'openai',
              model: model,
              created: result.created || Date.now()
            }
          }
        };
      } catch (error: any) {
        log.error('OpenAI API call failed', { error: error.message });
        return {
          ok: false,
          mocked: false,
          error: error.message || 'OpenAI API call failed'
        };
      }
    }

    // For other providers or if OpenAI fails, return error
    return {
      ok: false,
      mocked: false,
      error: `Provider ${provider} not implemented in real mode`
    };
  }
}

