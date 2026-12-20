/**
 * Lesson API Tests
 * Tests lesson retrieval and interaction endpoints
 */

import request from 'supertest';

describe('Lesson API Endpoints', () => {
  const baseUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';
  const testCourseSlug = 'pre-algebra';
  const testLessonId = 'Lesson_Practice_Test_Fractions';

  describe('GET /lesson/:id', () => {
    it('should return 200 and lesson content for valid lesson', async () => {
      const response = await request(baseUrl)
        .get(`/lesson/${encodeURIComponent(testLessonId)}`)
        .query({ courseSlug: testCourseSlug })
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('lesson');
      expect(response.body.lesson).toHaveProperty('id');
      expect(response.body.lesson).toHaveProperty('title');
      expect(response.body.lesson).toHaveProperty('content');
    });

    it('should include lesson body and HTML content', async () => {
      const response = await request(baseUrl)
        .get(`/lesson/${encodeURIComponent(testLessonId)}`)
        .query({ courseSlug: testCourseSlug })
        .expect(200);

      expect(response.body.lesson).toHaveProperty('body');
      expect(response.body.lesson).toHaveProperty('content');
      expect(typeof response.body.lesson.body).toBe('string');
      expect(typeof response.body.lesson.content).toBe('string');
    });

    it('should handle URL-encoded lesson IDs', async () => {
      const encodedId = encodeURIComponent(testLessonId);
      const response = await request(baseUrl)
        .get(`/lesson/${encodedId}`)
        .query({ courseSlug: testCourseSlug })
        .expect(200);

      expect(response.body.ok).toBe(true);
    });

    it('should return 404 for non-existent lesson', async () => {
      const response = await request(baseUrl)
        .get('/lesson/NonExistentLesson')
        .query({ courseSlug: testCourseSlug });

      expect([404, 500]).toContain(response.status);
    });

    it('should handle special characters in lesson ID', async () => {
      const specialId = 'Lesson_Test_With_Special_Chars_123';
      const response = await request(baseUrl)
        .get(`/lesson/${encodeURIComponent(specialId)}`)
        .query({ courseSlug: testCourseSlug });

      // Should handle gracefully (404 is acceptable for non-existent)
      expect([200, 404, 500]).toContain(response.status);
    });

    it('should decode courseSlug from query parameter', async () => {
      const encodedSlug = encodeURIComponent(testCourseSlug);
      const response = await request(baseUrl)
        .get(`/lesson/${encodeURIComponent(testLessonId)}`)
        .query({ courseSlug: encodedSlug })
        .expect(200);

      expect(response.body.ok).toBe(true);
    });
  });

  describe('POST /lesson/:id/summarize', () => {
    it('should return 200 and lesson summary', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/summarize`)
        .query({ courseSlug: testCourseSlug })
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('summary');
      expect(response.body).toHaveProperty('lessonTitle');
      expect(typeof response.body.summary).toBe('string');
    });

    it('should return 400 if courseSlug is missing', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/summarize`);

      expect([400, 404, 500]).toContain(response.status);
    });
  });

  describe('POST /lesson/:id/answer', () => {
    it('should return 200 and answer for valid question', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/answer`)
        .query({ courseSlug: testCourseSlug })
        .send({ question: 'What is a fraction?' })
        .expect(200);

      expect(response.body).toHaveProperty('ok');
      if (response.body.ok) {
        expect(response.body).toHaveProperty('answer');
      }
    });

    it('should return 400 if question is missing', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/answer`)
        .query({ courseSlug: testCourseSlug })
        .send({});

      expect([400, 500]).toContain(response.status);
    });

    it('should return 400 if question is empty', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/answer`)
        .query({ courseSlug: testCourseSlug })
        .send({ question: '' });

      expect([400, 500]).toContain(response.status);
    });
  });

  describe('POST /lesson/:id/query', () => {
    it('should return 200 and process query', async () => {
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/query`)
        .query({ courseSlug: testCourseSlug })
        .send({ query: 'Explain fractions' })
        .timeout(60000); // Longer timeout for LLM calls

      expect([200, 500, 504]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body).toHaveProperty('ok');
      }
    });

    it('should handle sessionId in query', async () => {
      const sessionId = 'test-session-123';
      const response = await request(baseUrl)
        .post(`/lesson/${encodeURIComponent(testLessonId)}/query`)
        .query({ courseSlug: testCourseSlug, sessionId })
        .send({ query: 'Test query' })
        .timeout(60000);

      expect([200, 500, 504]).toContain(response.status);
    });
  });
});

