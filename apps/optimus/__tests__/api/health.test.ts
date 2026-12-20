/**
 * Health Check API Tests
 * Tests all health check endpoints
 */

import request from 'supertest';
import express from 'express';

describe('Health Check Endpoints', () => {
  const baseUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';

  describe('GET /health', () => {
    it('should return 200 and health status', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('ok');
      expect(response.body).toHaveProperty('service', 'optimus');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should include sutradhar connection status', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('sutradhar');
      expect(response.body.sutradhar).toHaveProperty('connected');
    });

    it('should include mongodb connection status', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('mongodb');
      expect(response.body.mongodb).toHaveProperty('connected');
    });

    it('should include convex connection status', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('convex');
      expect(response.body.convex).toHaveProperty('connected');
    });

    it('should list all optimus agents', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('optimusAgents');
      expect(response.body.optimusAgents).toHaveProperty('total');
      expect(response.body.optimusAgents).toHaveProperty('agents');
      expect(Array.isArray(response.body.optimusAgents.agents)).toBe(true);
    });
  });

  describe('GET /health/sutradhar', () => {
    it('should return sutradhar health status', async () => {
      const response = await request(baseUrl)
        .get('/health/sutradhar')
        .expect(200);

      expect(response.body).toHaveProperty('connected');
      expect(response.body).toHaveProperty('agentsCount');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should list available agents', async () => {
      const response = await request(baseUrl)
        .get('/health/sutradhar')
        .expect(200);

      expect(response.body).toHaveProperty('agentIds');
      expect(Array.isArray(response.body.agentIds)).toBe(true);
    });
  });

  describe('GET /health/mongodb', () => {
    it('should return mongodb health status', async () => {
      const response = await request(baseUrl)
        .get('/health/mongodb');

      // MongoDB might not be connected, so accept 200 or 500
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body).toHaveProperty('healthy');
        expect(response.body).toHaveProperty('timestamp');
      }
    });
  });

  describe('GET /health/convex', () => {
    it('should return convex health status', async () => {
      const response = await request(baseUrl)
        .get('/health/convex')
        .expect(200);

      expect(response.body).toHaveProperty('healthy');
      expect(response.body).toHaveProperty('configured');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /health/repositories', () => {
    it('should return repositories health status', async () => {
      const response = await request(baseUrl)
        .get('/health/repositories')
        .expect(200);

      expect(response.body).toHaveProperty('repositories');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});

