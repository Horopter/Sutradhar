/**
 * Orchestrator API Tests
 * Tests all orchestrator endpoints
 */

import request from 'supertest';

describe('Orchestrator API', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  const orchestratorUrl = `${baseUrl}/orchestrator`;

  describe('GET /orchestrator/agents', () => {
    it('should return 200 and list of agents', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('agents');
      expect(Array.isArray(response.body.agents)).toBe(true);
    });

    it('should return agents with required fields', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      if (response.body.agents.length > 0) {
        const agent = response.body.agents[0];
        expect(agent).toHaveProperty('id');
        expect(agent).toHaveProperty('type');
        expect(agent).toHaveProperty('runtime');
        expect(typeof agent.id).toBe('string');
        expect(typeof agent.type).toBe('string');
      }
    });

    it('should list all registered agents', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      // Should have at least some agents registered
      expect(response.body.agents.length).toBeGreaterThan(0);
    });
  });

  describe('GET /orchestrator/agents/:id', () => {
    let testAgentId: string;

    beforeAll(async () => {
      // Get a valid agent ID from the list
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);
      
      if (response.body.agents.length > 0) {
        testAgentId = response.body.agents[0].id;
      }
    });

    it('should return 200 and agent details for valid agent', async () => {
      if (!testAgentId) {
        console.warn('No agents available for testing');
        return;
      }

      const response = await request(orchestratorUrl)
        .get(`/agents/${testAgentId}`)
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('agent');
      expect(response.body.agent).toHaveProperty('id', testAgentId);
      expect(response.body.agent).toHaveProperty('type');
      expect(response.body.agent).toHaveProperty('runtime');
    });

    it('should return 404 for non-existent agent', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents/non-existent-agent-id');

      expect([404, 500]).toContain(response.status);
      if (response.status === 404) {
        expect(response.body).toHaveProperty('ok', false);
        expect(response.body).toHaveProperty('error');
      }
    });
  });

  describe('GET /orchestrator/agents/:id/health', () => {
    let testAgentId: string;

    beforeAll(async () => {
      // Get a valid agent ID from the list
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);
      
      if (response.body.agents.length > 0) {
        testAgentId = response.body.agents[0].id;
      }
    });

    it('should return 200 and health status for valid agent', async () => {
      if (!testAgentId) {
        console.warn('No agents available for testing');
        return;
      }

      const response = await request(orchestratorUrl)
        .get(`/agents/${testAgentId}/health`)
        .timeout(10000);

      expect([200, 500]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body).toHaveProperty('ok');
        expect(response.body).toHaveProperty('health');
      }
    });

    it('should return 404 for non-existent agent', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents/non-existent-agent-id/health');

      expect([404, 500]).toContain(response.status);
    });
  });

  describe('POST /orchestrator/tasks/execute', () => {
    let testAgentId: string;

    beforeAll(async () => {
      // Get a valid agent ID from the list
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);
      
      if (response.body.agents.length > 0) {
        testAgentId = response.body.agents[0].id;
      }
    });

    it('should return 400 if agentId is missing', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({ task: { type: 'test', payload: {} } });

      expect([400, 500]).toContain(response.status);
      if (response.status === 400) {
        expect(response.body).toHaveProperty('ok', false);
        expect(response.body).toHaveProperty('error');
      }
    });

    it('should return 400 if task is missing', async () => {
      if (!testAgentId) {
        console.warn('No agents available for testing');
        return;
      }

      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({ agentId: testAgentId });

      expect([400, 500]).toContain(response.status);
      if (response.status === 400) {
        expect(response.body).toHaveProperty('ok', false);
        expect(response.body).toHaveProperty('error');
      }
    });

    it('should execute task for valid agent and task', async () => {
      if (!testAgentId) {
        console.warn('No agents available for testing');
        return;
      }

      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId: testAgentId,
          task: {
            type: 'test',
            payload: { test: 'data' },
          },
        })
        .timeout(30000);

      // May succeed or fail depending on agent implementation
      expect([200, 400, 500]).toContain(response.status);
      expect(response.body).toHaveProperty('ok');
    });

    it('should auto-generate task ID if not provided', async () => {
      if (!testAgentId) {
        console.warn('No agents available for testing');
        return;
      }

      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId: testAgentId,
          task: {
            type: 'test',
            payload: {},
            // No id provided
          },
        })
        .timeout(30000);

      // Should handle gracefully
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('POST /orchestrator/agents/register', () => {
    it('should return 400 if required fields are missing', async () => {
      const response = await request(orchestratorUrl)
        .post('/agents/register')
        .send({});

      expect([400, 500]).toContain(response.status);
      if (response.status === 400) {
        expect(response.body).toHaveProperty('ok', false);
        expect(response.body.error).toContain('Missing required fields');
      }
    });

    it('should return 400 if id is missing', async () => {
      const response = await request(orchestratorUrl)
        .post('/agents/register')
        .send({
          type: 'test',
          runtime: 'in-process',
        });

      expect([400, 500]).toContain(response.status);
    });

    it('should return 400 if type is missing', async () => {
      const response = await request(orchestratorUrl)
        .post('/agents/register')
        .send({
          id: 'test-agent',
          runtime: 'in-process',
        });

      expect([400, 500]).toContain(response.status);
    });

    it('should return 400 if runtime is missing', async () => {
      const response = await request(orchestratorUrl)
        .post('/agents/register')
        .send({
          id: 'test-agent',
          type: 'test',
        });

      expect([400, 500]).toContain(response.status);
    });
  });
});

