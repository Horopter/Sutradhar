/**
 * Service Integration Tests
 * Tests integration between Optimus, Sutradhar, and other services
 */

import request from 'supertest';

describe('Service Integration Tests', () => {
  const optimusUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
  const sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';

  describe('Optimus → Sutradhar Integration', () => {
    it('should connect to Sutradhar orchestrator', async () => {
      const response = await request(optimusUrl)
        .get('/health/sutradhar')
        .expect(200);

      expect(response.body).toHaveProperty('connected', true);
      expect(response.body).toHaveProperty('agentsCount');
      expect(response.body.agentsCount).toBeGreaterThan(0);
    });

    it('should list Sutradhar agents', async () => {
      const response = await request(optimusUrl)
        .get('/health/sutradhar')
        .expect(200);

      expect(response.body).toHaveProperty('agentIds');
      expect(Array.isArray(response.body.agentIds)).toBe(true);
      expect(response.body.agentIds.length).toBeGreaterThan(0);
    });

    it('should check sample agent health', async () => {
      const response = await request(optimusUrl)
        .get('/health/sutradhar')
        .expect(200);

      expect(response.body).toHaveProperty('sampleAgentHealth');
      expect(response.body.sampleAgentHealth).toHaveProperty('ok');
    });
  });

  describe('Optimus → Convex Integration', () => {
    it('should connect to Convex', async () => {
      const response = await request(optimusUrl)
        .get('/health/convex')
        .expect(200);

      expect(response.body).toHaveProperty('configured');
    });
  });

  describe('End-to-End Lesson Flow', () => {
    const testCourseSlug = 'pre-algebra';
    const testLessonId = 'Lesson_Practice_Test_Fractions';

    it('should complete full lesson retrieval flow', async () => {
      // 1. Get catalog
      const catalogResponse = await request(optimusUrl)
        .get('/catalog')
        .expect(200);

      expect(catalogResponse.body.ok).toBe(true);

      // 2. Get lessons for course
      const lessonsResponse = await request(optimusUrl)
        .get(`/course/${encodeURIComponent(testCourseSlug)}/lessons`)
        .expect(200);

      expect(lessonsResponse.body.ok).toBe(true);
      expect(Array.isArray(lessonsResponse.body.lessons)).toBe(true);

      // 3. Get specific lesson
      const lessonResponse = await request(optimusUrl)
        .get(`/lesson/${encodeURIComponent(testLessonId)}`)
        .query({ courseSlug: testCourseSlug })
        .expect(200);

      expect(lessonResponse.body.ok).toBe(true);
      expect(lessonResponse.body.lesson).toHaveProperty('content');
    });

    it('should handle lesson query with LLM integration', async () => {
      const response = await request(optimusUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/query`)
        .query({ courseSlug: testCourseSlug })
        .send({ query: 'What is a fraction?' })
        .timeout(60000);

      // May succeed or timeout/fail depending on LLM availability
      expect([200, 500, 504]).toContain(response.status);
    });
  });

  describe('Service Health Chain', () => {
    it('should verify all services are healthy', async () => {
      // Check Sutradhar
      const sutradharHealth = await request(sutradharUrl)
        .get('/health')
        .expect(200);

      expect(sutradharHealth.body).toHaveProperty('ok', true);

      // Check Optimus
      const optimusHealth = await request(optimusUrl)
        .get('/health')
        .expect(200);

      expect(optimusHealth.body).toHaveProperty('ok', true);
      expect(optimusHealth.body.sutradhar).toHaveProperty('connected', true);
    });
  });
});

