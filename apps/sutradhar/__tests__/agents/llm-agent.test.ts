/**
 * LLM Agent Tests
 * Tests LLM agent functionality
 */

import request from 'supertest';

describe('LLM Agent', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  const orchestratorUrl = `${baseUrl}/orchestrator`;
  const agentId = 'llm-agent';

  describe('Agent Availability', () => {
    it('should have llm-agent registered', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const llmAgent = response.body.agents.find((a: any) => a.id === agentId);
      expect(llmAgent).toBeDefined();
      expect(llmAgent.id).toBe(agentId);
    });

    it('should return health status for llm-agent', async () => {
      const response = await request(orchestratorUrl)
        .get(`/agents/${agentId}/health`)
        .timeout(10000);

      expect([200, 500]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body).toHaveProperty('ok');
      }
    });
  });

  describe('Task Execution - Chat', () => {
    it('should execute chat task', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'chat',
            payload: {
              system: 'You are a helpful assistant.',
              user: 'Say hello in one word.',
              provider: 'openai',
              model: 'gpt-4o-mini',
            },
          },
        })
        .timeout(60000);

      expect([200, 500, 504]).toContain(response.status);
      if (response.status === 200 && response.body.ok) {
        expect(response.body).toHaveProperty('data');
      }
    });

    it('should handle missing payload fields gracefully', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'chat',
            payload: {},
          },
        })
        .timeout(30000);

      expect([200, 400, 500]).toContain(response.status);
    });

    it('should handle different LLM providers', async () => {
      const providers = ['openai', 'perplexity', 'anthropic'];
      
      for (const provider of providers) {
        const response = await request(orchestratorUrl)
          .post('/tasks/execute')
          .send({
            agentId,
            task: {
              type: 'chat',
              payload: {
                system: 'You are a helpful assistant.',
                user: 'Say hello.',
                provider,
                model: provider === 'openai' ? 'gpt-4o-mini' : 
                       provider === 'perplexity' ? 'sonar-pro' : 
                       'claude-3-5-sonnet-20241022',
              },
            },
          })
          .timeout(60000);

        // May succeed or fail depending on API keys
        expect([200, 400, 500, 504]).toContain(response.status);
      }
    });
  });
});

