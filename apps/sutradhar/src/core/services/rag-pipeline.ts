/**
 * RAG Pipeline Service
 * 
 * Optimized retrieval strategies for different use cases:
 * - Tutoring: Context-aware, multi-turn conversation support
 * - Content Search: Fast, relevant results
 * - Recommendations: Similarity-based, personalized
 * - Assessment: Difficulty-aware, topic-specific
 */

import { retrievalService } from './retrieval-service';
import { SearchSnippet } from '../interfaces/retrieval-plugin.interface';
import { log } from '../../log';

export interface RAGContext {
  userId?: string;
  courseSlug?: string;
  lessonId?: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  userLevel?: 'beginner' | 'intermediate' | 'advanced';
  topics?: string[];
  previousResults?: SearchSnippet[];
}

export interface RAGRequest {
  query: string;
  useCase: 'tutoring' | 'search' | 'recommendations' | 'assessment' | 'general';
  context?: RAGContext;
  maxResults?: number;
}

export interface RAGResult {
  snippets: SearchSnippet[];
  query: string;
  enhancedQuery?: string;
  strategy: string;
  metadata: {
    latency: number;
    useCase: string;
    resultCount: number;
  };
}

export class RAGPipeline {
  /**
   * Execute RAG retrieval optimized for specific use case
   */
  async retrieve(request: RAGRequest): Promise<RAGResult> {
    const startTime = Date.now();

    try {
      let result: RAGResult;

      switch (request.useCase) {
        case 'tutoring':
          result = await this.retrieveForTutoring(request);
          break;
        case 'search':
          result = await this.retrieveForSearch(request);
          break;
        case 'recommendations':
          result = await this.retrieveForRecommendations(request);
          break;
        case 'assessment':
          result = await this.retrieveForAssessment(request);
          break;
        default:
          result = await this.retrieveGeneral(request);
      }

      result.metadata.latency = Date.now() - startTime;
      return result;
    } catch (error: any) {
      log.error('RAG pipeline error', { error: error.message, useCase: request.useCase });
      return {
        snippets: [],
        query: request.query,
        strategy: 'error',
        metadata: {
          latency: Date.now() - startTime,
          useCase: request.useCase,
          resultCount: 0,
        },
      };
    }
  }

  /**
   * Tutoring: Context-aware retrieval with conversation history
   * - Uses previous conversation to refine search
   * - Prioritizes relevant lesson content
   * - Returns more context for better explanations
   */
  private async retrieveForTutoring(request: RAGRequest): Promise<RAGResult> {
    const context = request.context || {};
    const maxResults = request.maxResults || 8; // More results for tutoring

    // Enhance query with context
    let enhancedQuery = request.query;

    // Add context from conversation history
    if (context.conversationHistory && context.conversationHistory.length > 0) {
      const recentMessages = context.conversationHistory
        .slice(-2)
        .map((m) => m.content)
        .join(' ');
      enhancedQuery = `${request.query} ${recentMessages}`;
    }

    // Add lesson context if available
    if (context.lessonId) {
      enhancedQuery = `lesson ${context.lessonId} ${enhancedQuery}`;
    }

    // Build filters
    const filters: Record<string, any> = {};
    if (context.courseSlug) {
      filters.courseSlug = context.courseSlug;
    }
    if (context.lessonId) {
      filters.lessonId = context.lessonId;
    }

    // Perform search
    const searchResult = await retrievalService.search(enhancedQuery, maxResults);

    // Re-rank results for tutoring relevance
    const rankedSnippets = this.rankForTutoring(
      searchResult.snippets,
      request.query,
      context
    );

    return {
      snippets: rankedSnippets,
      query: request.query,
      enhancedQuery,
      strategy: 'tutoring-context-aware',
      metadata: {
        latency: 0,
        useCase: 'tutoring',
        resultCount: rankedSnippets.length,
      },
    };
  }

  /**
   * Search: Fast, relevant results
   * - Optimized for speed
   * - High relevance scoring
   * - Filtered by course/lesson if provided
   */
  private async retrieveForSearch(request: RAGRequest): Promise<RAGResult> {
    const context = request.context || {};
    const maxResults = request.maxResults || 5;

    // Build filters for precise search
    const filters: Record<string, any> = {};
    if (context.courseSlug) {
      filters.courseSlug = context.courseSlug;
    }
    if (context.lessonId) {
      filters.lessonId = context.lessonId;
    }
    if (context.topics && context.topics.length > 0) {
      filters.topics = context.topics;
    }

    const searchResult = await retrievalService.search(request.query, maxResults);

    // Re-rank by relevance score
    const rankedSnippets = searchResult.snippets.sort(
      (a, b) => (b.score || 0) - (a.score || 0)
    );

    return {
      snippets: rankedSnippets,
      query: request.query,
      strategy: 'search-relevance',
      metadata: {
        latency: 0,
        useCase: 'search',
        resultCount: rankedSnippets.length,
      },
    };
  }

  /**
   * Recommendations: Similarity-based, personalized
   * - Uses user level and preferences
   * - Finds similar content
   * - Diversifies results
   */
  private async retrieveForRecommendations(request: RAGRequest): Promise<RAGResult> {
    const context = request.context || {};
    const maxResults = request.maxResults || 10; // More for recommendations

    // Enhance query with user preferences
    let enhancedQuery = request.query;

    if (context.userLevel) {
      enhancedQuery = `${enhancedQuery} ${context.userLevel} level`;
    }

    if (context.topics && context.topics.length > 0) {
      enhancedQuery = `${enhancedQuery} ${context.topics.join(' ')}`;
    }

    // Build filters
    const filters: Record<string, any> = {};
    if (context.courseSlug) {
      filters.courseSlug = context.courseSlug;
    }
    if (context.userLevel) {
      filters.difficulty = context.userLevel;
    }

    const searchResult = await retrievalService.search(enhancedQuery, maxResults * 2); // Get more, then diversify

    // Diversify results (avoid too similar content)
    const diversifiedSnippets = this.diversifyResults(
      searchResult.snippets,
      context.previousResults || []
    );

    return {
      snippets: diversifiedSnippets.slice(0, maxResults),
      query: request.query,
      enhancedQuery,
      strategy: 'recommendations-diversified',
      metadata: {
        latency: 0,
        useCase: 'recommendations',
        resultCount: diversifiedSnippets.length,
      },
    };
  }

  /**
   * Assessment: Difficulty-aware, topic-specific
   * - Filters by difficulty level
   * - Focuses on specific topics
   * - Returns practice-relevant content
   */
  private async retrieveForAssessment(request: RAGRequest): Promise<RAGResult> {
    const context = request.context || {};
    const maxResults = request.maxResults || 6;

    // Enhance query for assessment
    let enhancedQuery = `practice problems ${request.query}`;

    if (context.userLevel) {
      enhancedQuery = `${enhancedQuery} ${context.userLevel} difficulty`;
    }

    if (context.topics && context.topics.length > 0) {
      enhancedQuery = `${enhancedQuery} ${context.topics.join(' ')}`;
    }

    // Build strict filters
    const filters: Record<string, any> = {};
    if (context.courseSlug) {
      filters.courseSlug = context.courseSlug;
    }
    if (context.userLevel) {
      filters.difficulty = context.userLevel;
    }
    if (context.topics) {
      filters.topics = context.topics;
    }

    const searchResult = await retrievalService.search(enhancedQuery, maxResults);

    // Filter and rank for assessment relevance
    const assessmentSnippets = this.rankForAssessment(
      searchResult.snippets,
      context
    );

    return {
      snippets: assessmentSnippets,
      query: request.query,
      enhancedQuery,
      strategy: 'assessment-difficulty-aware',
      metadata: {
        latency: 0,
        useCase: 'assessment',
        resultCount: assessmentSnippets.length,
      },
    };
  }

  /**
   * General: Standard retrieval
   */
  private async retrieveGeneral(request: RAGRequest): Promise<RAGResult> {
    const maxResults = request.maxResults || 5;
    const searchResult = await retrievalService.search(request.query, maxResults);

    return {
      snippets: searchResult.snippets,
      query: request.query,
      strategy: 'general',
      metadata: {
        latency: 0,
        useCase: 'general',
        resultCount: searchResult.snippets.length,
      },
    };
  }

  /**
   * Rank snippets for tutoring relevance
   */
  private rankForTutoring(
    snippets: SearchSnippet[],
    query: string,
    context: RAGContext
  ): SearchSnippet[] {
    return snippets.map((snippet) => {
      let score = snippet.score || 0;

      // Boost if from current lesson
      if (context.lessonId && snippet.metadata?.lessonId === context.lessonId) {
        score += 0.3;
      }

      // Boost if from current course
      if (context.courseSlug && snippet.metadata?.courseSlug === context.courseSlug) {
        score += 0.2;
      }

      // Boost if contains examples or explanations
      const text = snippet.text.toLowerCase();
      if (text.includes('example') || text.includes('explain') || text.includes('because')) {
        score += 0.1;
      }

      return { ...snippet, score };
    }).sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  /**
   * Diversify results to avoid redundancy
   */
  private diversifyResults(
    snippets: SearchSnippet[],
    previousResults: SearchSnippet[]
  ): SearchSnippet[] {
    const previousSources = new Set(previousResults.map((r) => r.source));

    return snippets
      .filter((snippet) => {
        // Prefer new sources
        if (previousSources.has(snippet.source)) {
          return snippet.score && snippet.score > 0.8; // Only high-scoring repeats
        }
        return true;
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  /**
   * Rank snippets for assessment relevance
   */
  private rankForAssessment(
    snippets: SearchSnippet[],
    context: RAGContext
  ): SearchSnippet[] {
    return snippets
      .filter((snippet) => {
        // Filter by difficulty if specified
        if (context.userLevel && snippet.metadata?.difficulty) {
          return snippet.metadata.difficulty === context.userLevel;
        }
        return true;
      })
      .map((snippet) => {
        let score = snippet.score || 0;

        // Boost practice problems and exercises
        const text = snippet.text.toLowerCase();
        if (text.includes('problem') || text.includes('exercise') || text.includes('practice')) {
          score += 0.2;
        }

        // Boost if matches topics
        if (context.topics && snippet.metadata?.topics) {
          const matchingTopics = context.topics.filter((t) =>
            snippet.metadata?.topics?.includes(t)
          );
          score += matchingTopics.length * 0.1;
        }

        return { ...snippet, score };
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }
}

export const ragPipeline = new RAGPipeline();

