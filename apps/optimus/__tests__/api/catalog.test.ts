/**
 * Catalog API Tests
 * Tests catalog and course endpoints
 */

import request from 'supertest';

describe('Catalog API Endpoints', () => {
  const baseUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';

  describe('GET /catalog', () => {
    it('should return 200 and list of courses', async () => {
      const response = await request(baseUrl)
        .get('/catalog')
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('courses');
      expect(Array.isArray(response.body.courses)).toBe(true);
    });

    it('should return courses with required fields', async () => {
      const response = await request(baseUrl)
        .get('/catalog')
        .expect(200);

      if (response.body.courses.length > 0) {
        const course = response.body.courses[0];
        expect(course).toHaveProperty('slug');
        expect(course).toHaveProperty('title');
      }
    });

    it('should handle URL-encoded course slugs', async () => {
      const response = await request(baseUrl)
        .get('/catalog')
        .expect(200);

      expect(response.body.ok).toBe(true);
    });
  });

  describe('GET /course/:slug/lessons', () => {
    const testSlug = 'pre-algebra';

    it('should return 200 and list of lessons for valid course', async () => {
      const response = await request(baseUrl)
        .get(`/course/${encodeURIComponent(testSlug)}/lessons`)
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
      expect(response.body).toHaveProperty('lessons');
      expect(Array.isArray(response.body.lessons)).toBe(true);
    });

    it('should return lessons with required fields', async () => {
      const response = await request(baseUrl)
        .get(`/course/${encodeURIComponent(testSlug)}/lessons`)
        .expect(200);

      if (response.body.lessons.length > 0) {
        const lesson = response.body.lessons[0];
        expect(lesson).toHaveProperty('id');
        expect(lesson).toHaveProperty('title');
        expect(lesson).toHaveProperty('courseSlug');
      }
    });

    it('should handle practice test files', async () => {
      const response = await request(baseUrl)
        .get(`/course/${encodeURIComponent(testSlug)}/lessons`)
        .expect(200);

      const practiceTest = response.body.lessons.find((l: any) => 
        l.id.includes('Practice_Test')
      );
      
      if (practiceTest) {
        expect(practiceTest).toHaveProperty('id');
        expect(practiceTest).toHaveProperty('title');
      }
    });

    it('should return 404 for non-existent course', async () => {
      const response = await request(baseUrl)
        .get('/course/non-existent-course/lessons');

      expect([404, 500]).toContain(response.status);
    });

    it('should handle URL-encoded course slugs', async () => {
      const encodedSlug = encodeURIComponent('pre-algebra');
      const response = await request(baseUrl)
        .get(`/course/${encodedSlug}/lessons`)
        .expect(200);

      expect(response.body.ok).toBe(true);
    });
  });
});

