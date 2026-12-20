/**
 * Sutradhar Health Check Tests
 * Tests the main health check endpoint
 */

import request from 'supertest';

describe('Sutradhar Health Check', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';

  describe('GET /health', () => {
    it('should return 200 and health status', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('service', 'sutradhar-orchestrator');
    });

    it('should respond quickly (< 1 second)', async () => {
      const start = Date.now();
      await request(baseUrl)
        .get('/health')
        .expect(200);
      const duration = Date.now() - start;
      
      expect(duration).toBeLessThan(1000);
    });

    it('should return JSON content type', async () => {
      const response = await request(baseUrl)
        .get('/health')
        .expect(200)
        .expect('Content-Type', /json/);

      expect(response.body).toBeDefined();
    });
  });
});

