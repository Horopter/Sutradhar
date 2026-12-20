/**
 * Retrieval Service - Business logic layer for search/retrieval operations
 * 
 * Features automatic fallback:
 * 1. Try primary plugin (Hyperspell)
 * 2. Fallback to local vector DB if primary fails
 * 3. Fallback to mock if all else fails
 */

import { pluginRegistry } from '../plugin-registry';
import { IRetrievalPlugin, SearchRequest, SearchSnippet, IndexRequest } from '../interfaces/retrieval-plugin.interface';
import { log } from '../../log';
import { cache } from '../cache';
import { ragPipeline, RAGRequest } from './rag-pipeline';
import { LocalVectorPlugin } from '../plugins/local-vector-plugin';

export class RetrievalService {
  private async getPlugin(): Promise<IRetrievalPlugin> {
    return await pluginRegistry.get<IRetrievalPlugin>('retrieval');
  }

  /**
   * Get fallback plugin (Hyperspell if available, otherwise local vector DB)
   */
  private getFallbackPlugin(): IRetrievalPlugin {
    // Try Hyperspell as fallback if API key is available
    const { env } = require('../env');
    if (env.HYPERSPELL_API_KEY) {
      try {
        const { HyperspellPlugin } = require('../plugins/hyperspell-plugin');
        return new HyperspellPlugin({ enabled: true, mock: false });
      } catch (error) {
        // Fall through to local vector DB
      }
    }
    
    // Default fallback: local vector DB
    return new LocalVectorPlugin({ enabled: true, mock: false });
  }

  /**
   * Standard search - uses RAG pipeline for optimized retrieval
   * Automatically falls back to local vector DB if primary fails
   */
  async search(
    query: string,
    maxResults = 5,
    options?: {
      useCase?: RAGRequest['useCase'];
      context?: RAGRequest['context'];
      filters?: Record<string, any>;
    }
  ): Promise<{ snippets: SearchSnippet[]; mocked?: boolean }> {
    try {
      // Use RAG pipeline for optimized retrieval if use case is specified
      if (options?.useCase && options.useCase !== 'general') {
        const ragRequest: RAGRequest = {
          query,
          useCase: options.useCase,
          context: options.context,
          maxResults,
        };

        try {
          const ragResult = await ragPipeline.retrieve(ragRequest);
          return {
            snippets: ragResult.snippets,
            mocked: false,
          };
        } catch (ragError: any) {
          log.warn('RAG pipeline failed, falling back to direct search', { error: ragError.message });
          // Fall through to direct search
        }
      }

      // Try primary plugin (Local Vector DB by default)
      try {
        const plugin = await this.getPlugin();
        const cacheKey = `retrieval:search:${this.hashQuery(query)}:${maxResults}:${JSON.stringify(options?.filters || {})}`;
        const cached = await cache.get<SearchSnippet[]>(cacheKey);
        
        if (cached) {
          log.info('Retrieval cache hit', { query });
          return { snippets: cached };
        }

        const request: SearchRequest = {
          query,
          maxResults,
          filters: options?.filters,
        };

        const result = await plugin.search(request);

        if (result.ok && result.data && result.data.length > 0) {
          await cache.set(cacheKey, result.data, 600);
          
          log.info('Retrieval search completed', {
            query,
            results: result.data.length,
            mocked: result.mocked,
          });

          return {
            snippets: result.data,
            mocked: result.mocked,
          };
        }

        // If primary plugin returns empty, try fallback (Hyperspell if available)
        if (!result.ok || !result.data || result.data.length === 0) {
          log.debug('Primary retrieval returned no results, trying fallback', { query });
          throw new Error('Primary retrieval plugin returned no results');
        }
      } catch (primaryError: any) {
        log.debug('Primary retrieval plugin failed, trying fallback', {
          error: primaryError.message,
          query,
        });

        // Try fallback (Hyperspell if available, otherwise local vector DB)
        try {
          const fallbackPlugin = this.getFallbackPlugin();
          await fallbackPlugin.initialize({ enabled: true });

          const request: SearchRequest = {
            query,
            maxResults,
            filters: options?.filters,
          };

          const fallbackResult = await fallbackPlugin.search(request);

          if (fallbackResult.ok && fallbackResult.data && fallbackResult.data.length > 0) {
            log.info('Fallback retrieval succeeded', {
              query,
              results: fallbackResult.data.length,
            });

            return {
              snippets: fallbackResult.data,
              mocked: false,
            };
          }
        } catch (fallbackError: any) {
          log.warn('Fallback retrieval also failed', {
            error: fallbackError.message,
            query,
          });
        }
      }

      return { snippets: [] };
    } catch (error) {
      log.error('Retrieval service error', error);
      return { snippets: [] };
    }
  }

  async indexDocuments(documents: Array<{ id: string; text: string; source: string; metadata?: Record<string, any> }>): Promise<{ indexed: number; total: number }> {
    let primaryIndexed = 0;
    let fallbackIndexed = 0;

    // Index to primary plugin (Local Vector DB by default)
    try {
      const plugin = await this.getPlugin();
      const request: IndexRequest = {
        documents,
        replace: false,
      };

      const result = await plugin.index(request);

      if (result.ok && result.data) {
        primaryIndexed = result.data.indexed;
        log.info('Documents indexed (primary)', {
          indexed: result.data.indexed,
          total: result.data.total,
        });

        // Clear search cache since index changed
        await cache.clear('retrieval');
      }
    } catch (primaryError: any) {
      log.warn('Primary indexing failed, trying fallback', { error: primaryError.message });
    }

    // Optionally also index to fallback (Hyperspell if available) for redundancy
    // This is optional since Local Vector DB is the primary
    try {
      const fallbackPlugin = this.getFallbackPlugin();
      // Only index to fallback if it's different from primary (i.e., Hyperspell)
      if (fallbackPlugin.constructor.name !== 'LocalVectorPlugin') {
        await fallbackPlugin.initialize({ enabled: true });

        const request: IndexRequest = {
          documents,
          replace: false,
        };

        const fallbackResult = await fallbackPlugin.index(request);

        if (fallbackResult.ok && fallbackResult.data) {
          fallbackIndexed = fallbackResult.data.indexed;
          log.info('Documents indexed (fallback)', {
            indexed: fallbackResult.data.indexed,
            total: fallbackResult.data.total,
          });
        }
      }
    } catch (fallbackError: any) {
      // Fallback indexing is optional, so we don't log as error
      log.debug('Fallback indexing skipped or failed', { error: fallbackError.message });
    }

    // Return the best result (prefer primary)
    const indexed = primaryIndexed > 0 ? primaryIndexed : fallbackIndexed;

    return {
      indexed,
      total: documents.length,
    };
  }

  async getStatus(): Promise<{ indexed: boolean; docCount: number; engine: string }> {
    try {
      const plugin = await this.getPlugin();
      const result = await plugin.getStatus();

      if (result.ok && result.data) {
        return result.data;
      }

      // Try fallback
      try {
        const fallbackPlugin = this.getFallbackPlugin();
        await fallbackPlugin.initialize({ enabled: true });
        const fallbackResult = await fallbackPlugin.getStatus();
        
        if (fallbackResult.ok && fallbackResult.data) {
          return {
            ...fallbackResult.data,
            engine: `fallback-${fallbackResult.data.engine}`,
          };
        }
      } catch (fallbackError) {
        // Ignore fallback errors
      }

      return { indexed: false, docCount: 0, engine: 'unknown' };
    } catch (error) {
      return { indexed: false, docCount: 0, engine: 'error' };
    }
  }

  private hashQuery(query: string): string {
    // Simple hash for caching
    let hash = 0;
    for (let i = 0; i < query.length; i++) {
      const char = query.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }
}

export const retrievalService = new RetrievalService();
