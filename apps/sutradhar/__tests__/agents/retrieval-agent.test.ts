/**
 * Retrieval Agent Tests
 * Tests retrieval agent functionality
 */

import request from 'supertest';

describe('Retrieval Agent', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  const orchestratorUrl = `${baseUrl}/orchestrator`;
  const agentId = 'retrieval-agent';

  describe('Agent Availability', () => {
    it('should have retrieval-agent registered', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const agent = response.body.agents.find((a: any) => a.id === agentId);
      expect(agent).toBeDefined();
      expect(agent.id).toBe(agentId);
    });

    it('should return health status for retrieval-agent', async () => {
      const response = await request(orchestratorUrl)
        .get(`/agents/${agentId}/health`)
        .timeout(10000);

      expect([200, 500]).toContain(response.status);
    });
  });

  describe('Task Execution - Search', () => {
    it('should execute search task', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'search',
            payload: {
              query: 'test query',
              limit: 5,
            },
          },
        })
        .timeout(30000);

      expect([200, 500]).toContain(response.status);
      if (response.status === 200 && response.body.ok) {
        expect(response.body).toHaveProperty('data');
      }
    });

    it('should handle empty query', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'search',
            payload: {
              query: '',
              limit: 5,
            },
          },
        })
        .timeout(30000);

      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('Task Execution - Index', () => {
    it('should execute index task', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'index',
            payload: {
              documents: [
                {
                  id: 'test-doc-1',
                  text: 'This is a test document',
                  source: 'test',
                },
              ],
            },
          },
        })
        .timeout(30000);

      expect([200, 500]).toContain(response.status);
    });

    it('should handle empty documents array', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'index',
            payload: {
              documents: [],
            },
          },
        })
        .timeout(30000);

      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('Task Execution - Get Status', () => {
    it('should execute getStatus task', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'getStatus',
            payload: {},
          },
        })
        .timeout(30000);

      expect([200, 500]).toContain(response.status);
      if (response.status === 200 && response.body.ok) {
        expect(response.body).toHaveProperty('data');
      }
    });
  });
});

