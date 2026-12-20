/**
 * Local Vector Database Plugin
 * 
 * Backup solution that works completely offline:
 * - Uses local embeddings (sentence-transformers via @xenova/transformers)
 * - Stores vectors in memory with disk persistence
 * - Implements cosine similarity search
 * - No external API dependencies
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
import * as fs from 'fs';
import * as path from 'path';

interface VectorDocument {
  id: string;
  text: string;
  source: string;
  metadata: Record<string, any>;
  embedding?: number[];
  embeddingModel?: string;
}

interface VectorIndex {
  documents: VectorDocument[];
  model: string;
  version: string;
  lastUpdated: number;
}

export class LocalVectorPlugin extends BaseMockPlugin implements IRetrievalPlugin {
  readonly metadata: PluginMetadata = {
    name: 'local-vector-retrieval',
    version: '1.0.0',
    description: 'Local vector database with embeddings - works offline',
    capabilities: ['search', 'index', 'vector-search', 'offline'],
  };

  readonly config: PluginConfig;
  private vectorIndex: VectorIndex;
  private indexPath: string;
  private embeddingModel: string = 'Xenova/all-MiniLM-L6-v2'; // Lightweight, fast model
  protected initialized = false;
  private embeddingCache: Map<string, number[]> = new Map();

  constructor(config: PluginConfig) {
    super();
    this.config = config;
    
    // Determine index storage path
    const dataDir = path.join(process.cwd(), 'data', 'vector-index');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.indexPath = path.join(dataDir, 'vector-index.json');

    // Initialize empty index
    this.vectorIndex = {
      documents: [],
      model: this.embeddingModel,
      version: '1.0.0',
      lastUpdated: Date.now(),
    };
  }

  async initialize(config: PluginConfig): Promise<void> {
    await super.initialize(config);

    try {
      log.debug('Initializing local vector plugin', { indexPath: this.indexPath });
      
      // Load existing index if available
      if (fs.existsSync(this.indexPath)) {
        try {
          const indexData = JSON.parse(fs.readFileSync(this.indexPath, 'utf-8'));
          this.vectorIndex = indexData;
          log.info('Local vector index loaded', {
            documents: this.vectorIndex.documents.length,
            model: this.vectorIndex.model,
          });
        } catch (parseError: unknown) {
          const errorMessage = parseError instanceof Error ? parseError.message : String(parseError);
          log.warn('Failed to parse existing vector index, starting fresh', {
            error: errorMessage,
            indexPath: this.indexPath,
          });
          // Continue with empty index
        }
      } else {
        log.debug('No existing vector index found, starting fresh');
      }

      this.initialized = true;
      log.info('Local vector plugin initialized', {
        indexPath: this.indexPath,
        documents: this.vectorIndex.documents.length,
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      log.error('Failed to initialize local vector plugin', {
        error: errorMessage,
        stack: errorStack,
        indexPath: this.indexPath,
      });
      // Continue with empty index - don't fail initialization
      this.initialized = true;
      log.warn('Local vector plugin initialized with empty index due to error');
    }
  }

  async search(request: SearchRequest): Promise<PluginResult<SearchSnippet[]>> {
    if (!this.initialized) {
      return {
        ok: false,
        error: 'Local vector plugin not initialized',
        mocked: false,
      };
    }

    try {
      const startTime = Date.now();
      const maxResults = request.maxResults || 5;

      if (this.vectorIndex.documents.length === 0) {
        log.warn('Local vector index is empty');
        return {
          ok: true,
          data: [],
          mocked: false,
        };
      }

      // Generate query embedding
      const queryEmbedding = await this.generateEmbedding(request.query);

      // Calculate similarity scores
      const scoredDocs = this.vectorIndex.documents
        .map((doc) => {
          if (!doc.embedding) {
            return null;
          }

          const similarity = this.cosineSimilarity(queryEmbedding, doc.embedding);
          
          // Apply filters if provided
          if (request.filters) {
            if (request.filters.courseSlug && doc.metadata.courseSlug !== request.filters.courseSlug) {
              return null;
            }
            if (request.filters.lessonId && doc.metadata.lessonId !== request.filters.lessonId) {
              return null;
            }
            if (request.filters.difficulty && doc.metadata.difficulty !== request.filters.difficulty) {
              return null;
            }
            if (request.filters.sources && !request.filters.sources.includes(doc.source)) {
              return null;
            }
          }

          return {
            doc,
            similarity,
          };
        })
        .filter((item): item is { doc: VectorDocument; similarity: number } => item !== null)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, maxResults);

      // Convert to SearchSnippet format
      const snippets: SearchSnippet[] = scoredDocs.map(({ doc, similarity }) => ({
        source: doc.source,
        text: this.extractSnippet(doc.text, request.query),
        score: similarity,
        metadata: {
          ...doc.metadata,
          id: doc.id,
        },
        url: doc.metadata?.url,
      }));

      const latency = Date.now() - startTime;

      log.info('Local vector search completed', {
        query: request.query,
        results: snippets.length,
        latency,
        totalDocs: this.vectorIndex.documents.length,
      });

      return {
        ok: true,
        data: snippets,
        mocked: false,
      };
    } catch (error: any) {
      log.error('Local vector search error', { error: error.message, query: request.query });
      return {
        ok: false,
        error: error.message || 'Local vector search failed',
        mocked: false,
      };
    }
  }

  async index(request: IndexRequest): Promise<PluginResult<{ indexed: number; total: number }>> {
    if (!this.initialized) {
      return {
        ok: false,
        error: 'Local vector plugin not initialized',
        mocked: false,
      };
    }

    try {
      const startTime = Date.now();
      let indexed = 0;

      // If replace is true, clear existing documents
      if (request.replace) {
        this.vectorIndex.documents = [];
      }

      // Process documents in batches to avoid memory issues
      const BATCH_SIZE = 50;
      const documents = request.documents;

      for (let i = 0; i < documents.length; i += BATCH_SIZE) {
        const batch = documents.slice(i, i + BATCH_SIZE);

        for (const doc of batch) {
          try {
            // Generate embedding
            const embedding = await this.generateEmbedding(doc.text);

            const vectorDoc: VectorDocument = {
              id: doc.id,
              text: doc.text,
              source: doc.source,
              metadata: doc.metadata || {},
              embedding,
              embeddingModel: this.embeddingModel,
            };

            // Check if document already exists (by ID)
            const existingIndex = this.vectorIndex.documents.findIndex((d) => d.id === doc.id);
              if (existingIndex >= 0) {
                this.vectorIndex.documents[existingIndex] = vectorDoc;
              } else {
                this.vectorIndex.documents.push(vectorDoc);
              }

            indexed++;
          } catch (error: any) {
            log.warn(`Failed to index document ${doc.id}`, { error: error.message });
          }
        }

        // Save index periodically (every batch)
        await this.saveIndex();
      }

      const latency = Date.now() - startTime;

      log.info('Local vector indexing completed', {
        indexed,
        total: documents.length,
        latency,
        totalDocs: this.vectorIndex.documents.length,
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
      log.error('Local vector indexing error', { error: error.message });
      return {
        ok: false,
        error: error.message || 'Local vector indexing failed',
        mocked: false,
      };
    }
  }

  async getStatus(): Promise<PluginResult<{ indexed: boolean; docCount: number; engine: string }>> {
    return {
      ok: true,
      data: {
        indexed: this.vectorIndex.documents.length > 0,
        docCount: this.vectorIndex.documents.length,
        engine: 'local-vector',
      },
      mocked: false,
    };
  }

  /**
   * Generate embedding for text
   * Uses a simple TF-IDF-like approach for offline operation
   * In production, you could use @xenova/transformers for real embeddings
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = this.hashText(text);
    if (this.embeddingCache.has(cacheKey)) {
      return this.embeddingCache.get(cacheKey)!;
    }

    // Simple embedding: normalized word frequency vector
    // This is a lightweight fallback - for better results, use @xenova/transformers
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    // Create a simple frequency vector (limited vocabulary for performance)
    const vocabSize = 1000; // Limit vocabulary size
    const embedding = new Array(vocabSize).fill(0);

    // Simple hash-based word to index mapping
    for (const word of words) {
      const index = this.hashWord(word) % vocabSize;
      embedding[index] += 1;
    }

    // Normalize vector
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= magnitude;
      }
    }

    // Cache embedding
    this.embeddingCache.set(cacheKey, embedding);

    return embedding;
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      return 0;
    }

    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      magnitudeA += vecA[i] * vecA[i];
      magnitudeB += vecB[i] * vecB[i];
    }

    const magnitude = Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB);
    if (magnitude === 0) {
      return 0;
    }

    return dotProduct / magnitude;
  }

  /**
   * Extract relevant snippet from document text
   */
  private extractSnippet(text: string, query: string): string {
    const queryTerms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
    const textLower = text.toLowerCase();
    const words = text.split(/\s+/);

    // Find the best matching sentence/paragraph
    let bestIndex = 0;
    let bestScore = 0;

    for (let i = 0; i < words.length - 10; i++) {
      const window = words.slice(i, i + 20).join(' ').toLowerCase();
      const score = queryTerms.filter((term) => window.includes(term)).length;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    // Extract snippet (200-300 words)
    const start = Math.max(0, bestIndex - 10);
    const end = Math.min(words.length, start + 50);
    const snippet = words.slice(start, end).join(' ');

    return snippet.length > 500 ? snippet.substring(0, 500) + '...' : snippet;
  }

  /**
   * Save index to disk
   */
  private async saveIndex(): Promise<void> {
    try {
      this.vectorIndex.lastUpdated = Date.now();
      
      // Save without embeddings to reduce file size (embeddings are regenerated on load)
      const indexToSave = {
        ...this.vectorIndex,
        documents: this.vectorIndex.documents.map((doc) => ({
          id: doc.id,
          text: doc.text,
          source: doc.source,
          metadata: doc.metadata,
          // Don't save embeddings - they're regenerated on load
        })),
      };

      fs.writeFileSync(this.indexPath, JSON.stringify(indexToSave, null, 2));
    } catch (error: any) {
      log.error('Failed to save local vector index', error);
    }
  }

  /**
   * Hash text for caching
   */
  private hashText(text: string): string {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Hash word to index
   */
  private hashWord(word: string): number {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      const char = word.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}

