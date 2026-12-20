/**
 * Image Agent - Optimus Layer
 * Uses Sutradhar orchestrator for image operations
 */

import { BaseAgent, AgentResult, AgentContext } from './base-agent';
import { SutradharClient } from '../client/sutradhar-client';
import { SentinelService } from '../services/sentinel-service';
import { AccessibilityAgent } from './accessibility-agent';
import { type Repositories } from '../database/dal';
import { log } from '../log';
import { getErrorMessage } from '../utils/error-handler';

export interface Image {
  id: string;
  url: string;
  caption: string;
}

export class ImageAgent extends BaseAgent {
  constructor(
    sutradharClient: SutradharClient, 
    sentinel?: SentinelService, 
    accessibilityAgent?: AccessibilityAgent,
    repositories?: Repositories | null
  ) {
    super('ImageAgent', 'Fetches images for courses', sutradharClient, sentinel, accessibilityAgent, repositories);
  }

  async getCourseImages(courseSlug: string, keywords?: string[], context?: AgentContext): Promise<AgentResult<Image[]>> {
    try {
      // Try Convex first, fallback to MongoDB
      let images: Image[] = [];
      
      const convexImages = await this.convexQuery('images:getByCourse', { 
        courseSlug: courseSlug,
        keywords: keywords || []
      }) as Array<{ id: string; url: string; caption?: string }> | null;
      
      if (convexImages) {
        images = convexImages.map((img) => ({
          id: img.id,
          url: img.url,
          caption: img.caption || ''
        }));
        
        // Backup to MongoDB if available (sync data)
        if (this.repositories?.images && images.length > 0) {
          try {
            // Verify images exist in MongoDB
            for (const image of images) {
              const existing = await this.repositories.images.findByCourse(courseSlug);
              const existingArray = Array.isArray(existing) ? existing : [];
              if (!existingArray.find(i => (i._id || i.url) === image.id)) {
                // Image missing in MongoDB, create backup
                await this.repositories.images.upsertImage(courseSlug, image.id, {
                  caption: image.caption,
                  source: 'external' as const,
                });
              }
            }
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup sync failed', { error: getErrorMessage(mongoError), courseSlug });
          }
        }
      } else {
        // Convex failed, try MongoDB as backup
        if (this.repositories?.images) {
          try {
            const mongoImages = await this.repositories.images.findByCourse(courseSlug);
            images = mongoImages.map(img => ({
              id: img._id || img.url,
              url: img.url,
              caption: img.caption || '',
            }));
          } catch (mongoError: unknown) {
            log.warn('MongoDB backup also failed', { error: getErrorMessage(mongoError), courseSlug });
          }
        }
      }
      
      return this.success(images);
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to get course images');
      log.error('Failed to get course images', { error: errorMessage, courseSlug, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }

  async cacheAllImages(context?: AgentContext): Promise<AgentResult<{ cached: number }>> {
    try {
      // Get all courses and their images
      const coursesResult = await this.convexQuery('courses:list', {}, context);
      if (!coursesResult || !Array.isArray(coursesResult)) {
        return this.success({ cached: 0 });
      }

      let cached: number = 0;
      
      // Cache images for each course using Sutradhar cache service
      for (const course of (coursesResult as Array<{ slug: string }>)) {
        const imagesResult = await this.getCourseImages(course.slug, [], context);
        if (imagesResult.success && imagesResult.data) {
          for (const image of imagesResult.data) {
            // Cache image metadata using cache service via data-agent
            // The cache is handled internally by the retrieval/data services
            const cacheKey = `image:${course.slug}:${image.id}`;
            try {
              // Store in Convex for persistence, cache is handled by retrieval service
              await this.convexMutation('images:upsert', {
                id: image.id,
                url: image.url,
                caption: image.caption,
                courseSlug: course.slug,
                cachedAt: Date.now()
              }, context);
              
              // Backup to MongoDB if available
              if (this.repositories?.images) {
                try {
                  await this.repositories.images.upsertImage(course.slug, image.id, {
                    caption: image.caption,
                    source: 'external' as const,
                  });
                } catch (mongoError: unknown) {
                  log.warn('MongoDB backup failed for image cache', { error: getErrorMessage(mongoError), courseSlug: course.slug, imageId: image.id });
                }
              }
              
              cached++;
            } catch (cacheError: unknown) {
              // Non-fatal - continue caching other images
              log.warn('Failed to cache image', { error: getErrorMessage(cacheError), imageId: image.id, courseSlug: course.slug, ...this.getLogContext(context) });
            }
          }
        }
      }

      return this.success({ cached });
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Failed to cache images');
      log.error('Failed to cache images', { error: errorMessage, cached: 0, ...this.getLogContext(context) });
      return this.error(errorMessage);
    }
  }
}
