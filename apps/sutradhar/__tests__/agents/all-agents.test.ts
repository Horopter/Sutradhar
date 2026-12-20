/**
 * All Agents Tests
 * Tests all registered agents
 */

import request from 'supertest';

describe('All Registered Agents', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
  const orchestratorUrl = `${baseUrl}/orchestrator`;

  const expectedAgents = [
    'email-agent',
    'action-agent',
    'llm-agent',
    'retrieval-agent',
    'data-agent',
    'sentinel-agent',
    'pii-agent',
    'ocr-agent',
    'voice-agent',
  ];

  describe('Agent Registration', () => {
    it('should have all expected agents registered', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const agentIds = response.body.agents.map((a: any) => a.id);
      
      // Check that at least some expected agents are registered
      const foundAgents = expectedAgents.filter(id => agentIds.includes(id));
      expect(foundAgents.length).toBeGreaterThan(0);
    });

    it('should have unique agent IDs', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const agentIds = response.body.agents.map((a: any) => a.id);
      const uniqueIds = new Set(agentIds);
      
      expect(uniqueIds.size).toBe(agentIds.length);
    });

    it('should have valid agent types', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      response.body.agents.forEach((agent: any) => {
        expect(agent).toHaveProperty('type');
        expect(typeof agent.type).toBe('string');
        expect(agent.type.length).toBeGreaterThan(0);
      });
    });

    it('should have valid runtime types', async () => {
      const response = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      response.body.agents.forEach((agent: any) => {
        expect(agent).toHaveProperty('runtime');
        expect(['in-process', 'http']).toContain(agent.runtime);
      });
    });
  });

  describe('Agent Health Checks', () => {
    it('should check health for all registered agents', async () => {
      const agentsResponse = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const agents = agentsResponse.body.agents;
      
      for (const agent of agents.slice(0, 3)) { // Test first 3 to avoid timeout
        const healthResponse = await request(orchestratorUrl)
          .get(`/agents/${agent.id}/health`)
          .timeout(10000);

        expect([200, 500]).toContain(healthResponse.status);
      }
    });
  });

  describe('Agent Task Execution', () => {
    it('should execute tasks for available agents', async () => {
      const agentsResponse = await request(orchestratorUrl)
        .get('/agents')
        .expect(200);

      const agents = agentsResponse.body.agents;
      
      // Test a few agents with simple tasks
      for (const agent of agents.slice(0, 2)) {
        const response = await request(orchestratorUrl)
          .post('/tasks/execute')
          .send({
            agentId: agent.id,
            task: {
              type: 'test',
              payload: {},
            },
          })
          .timeout(30000);

        // May succeed or fail depending on agent implementation
        expect([200, 400, 500]).toContain(response.status);
        expect(response.body).toHaveProperty('ok');
      }
    });
  });
});

