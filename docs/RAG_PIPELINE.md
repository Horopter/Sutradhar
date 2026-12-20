# RAG Pipeline & Vector Database Architecture

## Overview

The RAG (Retrieval-Augmented Generation) pipeline provides optimized retrieval strategies for different use cases, powered by a vector database (Hyperspell) for semantic search.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Optimus Agents (EdTech Layer)                          │
│  - TutoringAgent                                         │
│  - ContentGenerationAgent                                │
│  - AssessmentAgent                                        │
│  - RecommendationAgent                                   │
└──────────────────┬──────────────────────────────────────┘
                   │
                   │ Uses RAG Pipeline
                   ▼
┌─────────────────────────────────────────────────────────┐
│  RAG Pipeline Service                                    │
│  - Use-case-specific retrieval strategies               │
│  - Query enhancement                                     │
│  - Result ranking & diversification                      │
└──────────────────┬──────────────────────────────────────┘
                   │
                   │ Calls Retrieval Service
                   ▼
┌─────────────────────────────────────────────────────────┐
│  Retrieval Service                                       │
│  - Caching layer                                         │
│  - Plugin abstraction                                    │
└──────────────────┬──────────────────────────────────────┘
                   │
                   │ Uses Plugin Interface
                   ▼
┌─────────────────────────────────────────────────────────┐
│  Vector Database Plugin                                  │
│  - HyperspellPlugin (production)                         │
│  - RetrievalMockPlugin (development/testing)            │
└──────────────────┬──────────────────────────────────────┘
                   │
                   │ Vector Search
                   ▼
┌─────────────────────────────────────────────────────────┐
│  Hyperspell Vector Database                              │
│  - Semantic embeddings                                   │
│  - Similarity search                                     │
│  - Metadata filtering                                   │
└─────────────────────────────────────────────────────────┘
```

## Use Cases & Strategies

### 1. Tutoring (`useCase: 'tutoring'`)

**Optimized for:** Context-aware, multi-turn conversations

**Features:**
- Uses conversation history to refine queries
- Prioritizes content from current lesson/course
- Returns more results (8 vs 5) for better context
- Boosts snippets with examples and explanations
- Context-aware ranking

**Example:**
```typescript
const result = await retrievalService.search(
  "What is a variable?",
  8,
  {
    useCase: 'tutoring',
    context: {
      courseSlug: 'python-programming',
      lessonId: 'lesson-01',
      conversationHistory: [
        { role: 'user', content: 'I need help with Python' },
        { role: 'assistant', content: 'I can help! What do you want to learn?' }
      ],
      userLevel: 'beginner'
    }
  }
);
```

**When to use:**
- TutoringAgent answering student questions
- Multi-turn conversations
- Context-dependent explanations

### 2. Content Search (`useCase: 'search'`)

**Optimized for:** Fast, relevant results

**Features:**
- High relevance scoring
- Filtered by course/lesson/topics
- Optimized for speed
- Standard result count (5)

**Example:**
```typescript
const result = await retrievalService.search(
  "loops in Python",
  5,
  {
    useCase: 'search',
    context: {
      courseSlug: 'python-programming',
      topics: ['loops', 'control-flow']
    },
    filters: {
      courseSlug: 'python-programming'
    }
  }
);
```

**When to use:**
- General content search
- Lesson discovery
- Quick lookups

### 3. Recommendations (`useCase: 'recommendations'`)

**Optimized for:** Similarity-based, personalized suggestions

**Features:**
- Uses user level and preferences
- Finds similar content
- Diversifies results (avoids redundancy)
- Returns more results (10) for variety

**Example:**
```typescript
const result = await retrievalService.search(
  "object-oriented programming",
  10,
  {
    useCase: 'recommendations',
    context: {
      userId: 'user123',
      courseSlug: 'python-programming',
      userLevel: 'intermediate',
      topics: ['OOP', 'classes'],
      previousResults: [...] // Avoid showing these again
    }
  }
);
```

**When to use:**
- Content recommendations
- "What to learn next"
- Personalized suggestions

### 4. Assessment (`useCase: 'assessment'`)

**Optimized for:** Difficulty-aware, topic-specific practice

**Features:**
- Filters by difficulty level
- Focuses on specific topics
- Boosts practice problems and exercises
- Returns practice-relevant content

**Example:**
```typescript
const result = await retrievalService.search(
  "practice problems",
  6,
  {
    useCase: 'assessment',
    context: {
      courseSlug: 'python-programming',
      userLevel: 'beginner',
      topics: ['variables', 'data-types']
    }
  }
);
```

**When to use:**
- Generating practice problems
- Adaptive quizzes
- Skill assessment

### 5. General (`useCase: 'general'` or undefined)

**Optimized for:** Standard retrieval

**Features:**
- Direct plugin search
- No special optimization
- Standard result count (5)

**When to use:**
- Default fallback
- Simple queries
- When no specific use case applies

## Vector Database: Hyperspell

### Configuration

Set in `.env` or `.secrets.env`:

```bash
# Hyperspell Configuration
HYPERSPELL_API_KEY=your_api_key_here
HYPERSPELL_BASE_URL=https://api.hyperspell.ai  # Optional, defaults to this
MOSS_INDEX_NAME=default  # Index name for content
MOCK_RETRIEVAL=false  # Set to true to use mock (for development)
```

### Indexing Content

Content is indexed via the Optimus admin endpoint:

```bash
POST /admin/seed/index
Content-Type: application/json

{
  "documents": [
    {
      "id": "doc-1",
      "text": "Plain text content for embedding...",
      "source": "python-programming/lesson-01",
      "metadata": {
        "courseSlug": "python-programming",
        "lessonId": "lesson-01",
        "title": "Introduction to Python",
        "difficulty": "beginner",
        "topics": ["basics", "introduction"]
      }
    }
  ]
}
```

### Search with Filters

Hyperspell supports metadata filtering:

```typescript
const result = await retrievalService.search(
  "variables",
  5,
  {
    filters: {
      courseSlug: 'python-programming',
      difficulty: 'beginner',
      topics: ['basics']
    }
  }
);
```

## Integration with Optimus Agents

### TutoringAgent

Automatically uses `useCase: 'tutoring'`:

```typescript
// In TutoringAgent
const retrievalResult = await this.executeViaSutradhar(
  'retrieval-agent',
  'search',
  {
    query: question,
    maxResults: 8,
    useCase: 'tutoring',
    context: {
      userId: context?.userId,
      courseSlug: context?.courseSlug,
      lessonId: context?.lessonId,
      conversationHistory: conversationHistory,
    },
  }
);
```

### ContentGenerationAgent

Uses `useCase: 'search'` for content discovery:

```typescript
const result = await retrievalService.search(
  topic,
  5,
  {
    useCase: 'search',
    context: {
      courseSlug: courseSlug,
      lessonId: lessonId,
    },
  }
);
```

### AssessmentAgent

Uses `useCase: 'assessment'` for practice problems:

```typescript
const result = await retrievalService.search(
  "practice problems",
  6,
  {
    useCase: 'assessment',
    context: {
      courseSlug: courseSlug,
      userLevel: userLevel,
      topics: weakTopics,
    },
  }
);
```

## Performance Optimizations

### Caching

- Search results cached for 10 minutes
- Cache key includes query, maxResults, and filters
- Cache cleared when index is updated

### Batch Indexing

- Documents indexed in batches of 100
- Prevents overwhelming the vector database
- Automatic retry on failures

### Query Enhancement

- RAG pipeline enhances queries based on use case
- Adds context from conversation history
- Includes metadata filters for precision

## Development vs Production

### Development (Mock)

```bash
MOCK_RETRIEVAL=true
# Uses RetrievalMockPlugin - keyword-based search
```

### Production

```bash
MOCK_RETRIEVAL=false
HYPERSPELL_API_KEY=your_key
# Uses HyperspellPlugin - vector semantic search
```

## Monitoring

### Health Checks

```bash
GET /orchestrator/agents/retrieval-agent/health
```

Returns:
```json
{
  "status": "healthy",
  "lastCheck": 1234567890,
  "indexed": true,
  "docCount": 4323,
  "engine": "hyperspell"
}
```

### Status Endpoint

```bash
GET /orchestrator/agents/retrieval-agent/execute
POST {
  "type": "getStatus"
}
```

## Best Practices

1. **Use appropriate use case**: Choose the right `useCase` for your scenario
2. **Provide context**: Include `courseSlug`, `lessonId`, `userLevel` when available
3. **Filter when possible**: Use `filters` to narrow results
4. **Cache appropriately**: Similar queries benefit from caching
5. **Batch indexing**: Index documents in batches, not one at a time

## Troubleshooting

### No results returned

1. Check if content is indexed: `GET /orchestrator/agents/retrieval-agent/execute` with `type: "getStatus"`
2. Verify Hyperspell API key is set
3. Check logs for errors

### Slow searches

1. Check cache hit rate
2. Reduce `maxResults` if not needed
3. Add filters to narrow search space

### Wrong results

1. Verify metadata is correctly indexed
2. Check query enhancement logic
3. Adjust ranking weights in RAG pipeline

