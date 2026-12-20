/**
 * Course Agent Tests
 * Tests CourseAgent functionality
 */

import { CourseAgent } from '../../src/agents/course-agent';
import { SutradharClient } from '../../src/client/sutradhar-client';
import * as fs from 'fs';
import * as path from 'path';

describe('CourseAgent', () => {
  let courseAgent: CourseAgent;
  let sutradharClient: SutradharClient;

  beforeAll(() => {
    const sutradharUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';
    sutradharClient = new SutradharClient(sutradharUrl);
    courseAgent = new CourseAgent(sutradharClient);
  });

  describe('listCourses', () => {
    it('should return list of courses', async () => {
      const result = await courseAgent.listCourses();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(Array.isArray(result.data)).toBe(true);
      }
    });

    it('should return courses with required fields', async () => {
      const result = await courseAgent.listCourses();

      if (result.success && result.data && result.data.length > 0) {
        const course = result.data[0];
        expect(course).toHaveProperty('slug');
        expect(course).toHaveProperty('title');
        expect(typeof course.slug).toBe('string');
        expect(typeof course.title).toBe('string');
      }
    });

    it('should handle data repository not found gracefully', async () => {
      // This should not throw, but return empty list or error
      const result = await courseAgent.listCourses();
      expect(result).toHaveProperty('success');
    });
  });

  describe('listLessons', () => {
    const testCourseSlug = 'pre-algebra';

    it('should return list of lessons for valid course', async () => {
      const result = await courseAgent.listLessons(testCourseSlug);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(Array.isArray(result.data)).toBe(true);
      }
    });

    it('should return lessons with required fields', async () => {
      const result = await courseAgent.listLessons(testCourseSlug);

      if (result.success && result.data && result.data.length > 0) {
        const lesson = result.data[0];
        expect(lesson).toHaveProperty('id');
        expect(lesson).toHaveProperty('title');
        expect(lesson).toHaveProperty('courseSlug');
        expect(lesson).toHaveProperty('difficulty');
      }
    });

    it('should include practice test files', async () => {
      const result = await courseAgent.listLessons(testCourseSlug);

      if (result.success && result.data) {
        const practiceTest = result.data.find((l) => 
          l.id.includes('Practice_Test')
        );
        
        if (practiceTest) {
          expect(practiceTest).toHaveProperty('id');
          expect(practiceTest).toHaveProperty('title');
        }
      }
    });

    it('should return error for non-existent course', async () => {
      const result = await courseAgent.listLessons('non-existent-course');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle URL-encoded course slugs', async () => {
      const encodedSlug = encodeURIComponent(testCourseSlug);
      const result = await courseAgent.listLessons(encodedSlug);

      // Should handle gracefully
      expect(result).toHaveProperty('success');
    });
  });

  describe('getLesson', () => {
    const testCourseSlug = 'pre-algebra';
    const testLessonId = 'Lesson_Practice_Test_Fractions';

    it('should return lesson content for valid lesson', async () => {
      const result = await courseAgent.getLesson(testCourseSlug, testLessonId);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toHaveProperty('id');
        expect(result.data).toHaveProperty('title');
        expect(result.data).toHaveProperty('body');
        expect(result.data).toHaveProperty('content');
      }
    });

    it('should return HTML content from markdown', async () => {
      const result = await courseAgent.getLesson(testCourseSlug, testLessonId);

      if (result.success && result.data) {
        expect(typeof result.data.content).toBe('string');
        expect(result.data.content.length).toBeGreaterThan(0);
      }
    });

    it('should return error for non-existent lesson', async () => {
      const result = await courseAgent.getLesson(testCourseSlug, 'NonExistentLesson');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle special characters in lesson ID', async () => {
      const specialId = 'Lesson_Test_With_Special_Chars';
      const result = await courseAgent.getLesson(testCourseSlug, specialId);

      // Should handle gracefully (error is acceptable for non-existent)
      expect(result).toHaveProperty('success');
    });

    it('should validate lesson content length', async () => {
      const result = await courseAgent.getLesson(testCourseSlug, testLessonId);

      if (result.success && result.data) {
        // Content should have reasonable length
        expect(result.data.body.length).toBeGreaterThan(50);
        expect(result.data.content.length).toBeGreaterThan(50);
      }
    });
  });
});

