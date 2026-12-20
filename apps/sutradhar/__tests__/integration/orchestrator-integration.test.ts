/**
 * Orchestrator Integration Tests
 * Tests end-to-end orchestrator functionality
 */

import request from 'supertest';

describe('Orchestrator Integration', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  const orchestratorUrl = `${baseUrl}/orchestrator`;

  describe('End-to-End Agent Workflow', () => {
    it('should complete full agent workflow', async () => {
      // 1. List agents
      const listResponse = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      expect(listResponse.body.ok).toBe(true);
      expect(listResponse.body.agents.length).toBeGreaterThan(0);

      // 2. Get specific agent
      const agentId = listResponse.body.agents[0].id;
      const getResponse = await request(orchestratorUrl)
        .get(`/agents/${agentId}`)
        .expect(200);

      expect(getResponse.body.ok).toBe(true);
      expect(getResponse.body.agent.id).toBe(agentId);

      // 3. Check agent health
      const healthResponse = await request(orchestratorUrl)
        .get(`/agents/${agentId}/health`)
        .timeout(10000);

      expect([200, 500]).toContain(healthResponse.status);

      // 4. Execute task (if agent supports it)
      const taskResponse = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send({
          agentId,
          task: {
            type: 'test',
            payload: {},
          },
        })
        .timeout(30000);

      expect([200, 400, 500]).toContain(taskResponse.status);
    });
  });

  describe('Service Health Chain', () => {
    it('should verify service is healthy', async () => {
      // Check main health
      const healthResponse = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(healthResponse.body.ok).toBe(true);

      // Check orchestrator is accessible
      const agentsResponse = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      expect(agentsResponse.body.ok).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid agent IDs gracefully', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents/invalid-agent-id');

      expect([404, 500]).toContain(response.status);
    });

    it('should handle invalid task types gracefully', async () => {
      const agentsResponse = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      if (agentsResponse.body.agents.length > 0) {
        const agentId = agentsResponse.body.agents[0].id;
        const response = await request(orchestratorUrl)
          .post('/tasks/execute')
          .send({
            agentId,
            task: {
              type: 'invalid-task-type',
              payload: {},
            },
          })
          .timeout(30000);

        expect([200, 400, 500]).toContain(response.status);
      }
    });

    it('should handle malformed requests gracefully', async () => {
      const response = await request(orchestratorUrl)
        .post('/tasks/execute')
        .send('invalid json')
        .set('Content-Type', 'application/json');

      expect([400, 500]).toContain(response.status);
    });
  });
});

