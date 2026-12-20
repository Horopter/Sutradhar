/**
 * Hyperspell Vector Database Plugin
 * Real implementation using Hyperspell for vector search and RAG
 */

import { BaseMockPlugin } from '../mocks/base-mock-plugin';
import {
  IRetrievalPlugin,
  SearchRequest,
  SearchSnippet,
  IndexRequest,
  IndexDocument,
} from '../interfaces/retrieval-plugin.interface';
import { PluginConfig, PluginMetadata, PluginResult } from '../types';
import { log } from '../../log';
import { env } from '../../env';
import Hyperspell from 'hyperspell';

export class HyperspellPlugin extends BaseMockPlugin implements IRetrievalPlugin {
  readonly metadata: PluginMetadata = {
    name: 'hyperspell-retrieval',
    version: '1.0.0',
    description: 'Hyperspell vector database for semantic search and RAG',
    capabilities: ['search', 'index', 'vector-search', 'semantic-search'],
  };

  readonly config: PluginConfig;
  private client: Hyperspell | null = null;
  protected initialized = false;
  private defaultIndex = 'default';

  constructor(config: PluginConfig) {
    super();
    this.config = config;
  }

  async initialize(config: PluginConfig): Promise<void> {
    await super.initialize(config);

    if (!env.HYPERSPELL_API_KEY) {
      throw new Error('HYPERSPELL_API_KEY is required for Hyperspell plugin');
    }

    try {
      this.client = new Hyperspell({
        apiKey: env.HYPERSPELL_API_KEY,
        baseURL: env.HYPERSPELL_BASE_URL, // Note: SDK uses baseURL (capital L)
      } as any); // Type assertion for SDK compatibility

      // Use MOSS index name if available, otherwise default
      this.defaultIndex = env.MOSS_INDEX_NAME || 'default';

      this.initialized = true;
      log.info('Hyperspell plugin initialized', {
        baseUrl: env.HYPERSPELL_BASE_URL,
        index: this.defaultIndex,
      });
    } catch (error: any) {
      log.error('Failed to initialize Hyperspell', error);
      throw error;
    }
  }

  async search(request: SearchRequest): Promise<PluginResult<SearchSnippet[]>> {
    if (!this.initialized || !this.client) {
      return {
        ok: false,
        error: 'Hyperspell plugin not initialized',
        mocked: false,
      };
    }

    try {
      // Check if client is actually working
      const client = this.client as any; // Type assertion for SDK compatibility
      if (!client || typeof client.search !== 'function') {
        throw new Error('Hyperspell client not properly initialized');
      }
      const startTime = Date.now();
      const index = request.filters?.index || this.defaultIndex;
      const maxResults = request.maxResults || 5;

      // Perform vector search via Hyperspell
      const searchResult = await client.search({
        index,
        query: request.query,
        limit: maxResults,
        filters: this.buildFilters(request.filters),
      });

      const snippets: SearchSnippet[] = searchResult.results.map((result: any) => ({
        source: result.metadata?.source || result.id || 'unknown',
        text: result.text || result.content || '',
        score: result.score || result.similarity || 0,
        metadata: {
          ...result.metadata,
          id: result.id,
          index,
        },
        url: result.metadata?.url,
      }));

      const latency = Date.now() - startTime;

      log.info('Hyperspell search completed', {
        query: request.query,
        results: snippets.length,
        latency,
        index,
      });

      return {
        ok: true,
        data: snippets,
        mocked: false,
      };
    } catch (error: any) {
      log.error('Hyperspell search error', { error: error.message, query: request.query });
      return {
        ok: false,
        error: error.message || 'Hyperspell search failed',
        mocked: false,
      };
    }
  }

  async index(request: IndexRequest): Promise<PluginResult<{ indexed: number; total: number }>> {
    if (!this.initialized || !this.client) {
      return {
        ok: false,
        error: 'Hyperspell plugin not initialized',
        mocked: false,
      };
    }

    try {
      const startTime = Date.now();
      const index = request.collection || this.defaultIndex;
      let indexed = 0;

      // Index documents in batches (Hyperspell may have batch limits)
      const BATCH_SIZE = 100;
      const documents = request.documents;

      for (let i = 0; i < documents.length; i += BATCH_SIZE) {
        const batch = documents.slice(i, i + BATCH_SIZE);

        const documentsToIndex = batch.map((doc) => ({
          id: doc.id,
          text: doc.text,
          metadata: {
            ...doc.metadata,
            source: doc.source,
          },
        }));

        const client = this.client as any; // Type assertion for SDK compatibility
        await client.index({
          index,
          documents: documentsToIndex,
          replace: request.replace && i === 0, // Only replace on first batch
        });

        indexed += batch.length;
      }

      const latency = Date.now() - startTime;

      log.info('Hyperspell indexing completed', {
        indexed,
        total: documents.length,
        latency,
        index,
      });

      return {
        ok: true,
        data: {
          indexed,
          total: documents.length,
        },
        mocked: false,
      };
    } catch (error: any) {
      log.error('Hyperspell indexing error', { error: error.message });
      return {
        ok: false,
        error: error.message || 'Hyperspell indexing failed',
        mocked: false,
      };
    }
  }

  async getStatus(): Promise<PluginResult<{ indexed: boolean; docCount: number; engine: string }>> {
    if (!this.initialized || !this.client) {
      return {
        ok: true,
        data: {
          indexed: false,
          docCount: 0,
          engine: 'hyperspell',
        },
        mocked: false,
      };
    }

    try {
      // Hyperspell may not have a direct status endpoint
      // We'll return that it's initialized and ready
      return {
        ok: true,
        data: {
          indexed: true,
          docCount: -1, // Hyperspell doesn't provide exact count
          engine: 'hyperspell',
        },
        mocked: false,
      };
    } catch (error: any) {
      return {
        ok: true,
        data: {
          indexed: false,
          docCount: 0,
          engine: 'hyperspell',
        },
        mocked: false,
      };
    }
  }

  /**
   * Build filters for Hyperspell search
   */
  private buildFilters(filters?: Record<string, any>): Record<string, any> | undefined {
    if (!filters) return undefined;

    // Extract relevant filters for Hyperspell
    const hyperspellFilters: Record<string, any> = {};

    if (filters.courseSlug) {
      hyperspellFilters.courseSlug = filters.courseSlug;
    }

    if (filters.lessonId) {
      hyperspellFilters.lessonId = filters.lessonId;
    }

    if (filters.subject) {
      hyperspellFilters.subject = filters.subject;
    }

    if (filters.difficulty) {
      hyperspellFilters.difficulty = filters.difficulty;
    }

    return Object.keys(hyperspellFilters).length > 0 ? hyperspellFilters : undefined;
  }
}

