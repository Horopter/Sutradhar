# Architecture - Layer Separation

This document explains the proper layer separation for the Sutradhar ecosystem.

## Three-Layer Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Masterbolt (Frontend)                                  │
│  - EdTech Platform UI                                    │
│  - Calls Optimus API only                               │
└──────────────────┬──────────────────────────────────────┘
                   │ HTTP API
                   ▼
┌─────────────────────────────────────────────────────────┐
│  Optimus (Backend Agents Layer)                         │
│  - EdTech-specific agents (Course, Tutoring, Quiz, etc.) │
│  - Uses SutradharClient to orchestrate                  │
│  - Exposes EdTech API endpoints                          │
└──────────────────┬──────────────────────────────────────┘
                   │ HTTP (SutradharClient)
                   ▼
┌─────────────────────────────────────────────────────────┐
│  Sutradhar (Orchestrator)                                │
│  - Pure orchestration (agent-agnostic)                  │
│  - Generic agents (LLM, Retrieval, Data, Actions, Email) │
│  - No domain knowledge                                   │
└─────────────────────────────────────────────────────────┘
```

## Layer Responsibilities

### 1. Sutradhar (Orchestrator Layer)
**Purpose**: Pure agent orchestration, completely agent-agnostic

**Responsibilities**:
- Agent registry and discovery
- Agent runtime management
- Load balancing and routing
- Health monitoring
- Generic agents: LLM, Retrieval, Data, Actions, Email

**MUST NOT**:
- ❌ Know about EdTech domain
- ❌ Have EdTech-specific logic
- ❌ Be called directly by scripts/utilities

### 2. Optimus (EdTech Meta/Mega Agent)
**Purpose**: EdTech-specific agents that compose Sutradhar agents

**Responsibilities**:
- EdTech domain logic (courses, lessons, quizzes, etc.)
- Uses SutradharClient to call Sutradhar orchestrator
- Provides EdTech agents that can be used by platform instances
- Composes multiple Sutradhar agents for complex tasks

**MUST**:
- ✅ Use SutradharClient to call Sutradhar
- ✅ Provide EdTech agents (CourseAgent, TutoringAgent, etc.)
- ✅ Handle EdTech-specific business logic
- ✅ Be reusable by platform instances (like Masterbolt)

**MUST NOT**:
- ❌ Know about frontend implementation
- ❌ Be tied to a specific platform instance

### 3. Masterbolt (EdTech Platform Instance)
**Purpose**: An instance of Optimus - complete EdTech platform

**Responsibilities**:
- Uses Optimus agents in backend (directly, not via API)
- Has its own frontend (Nuxt/Vue)
- Complete EdTech platform implementation

**MUST**:
- ✅ Use Optimus agents directly in backend
- ✅ Have its own frontend
- ✅ Be a complete platform instance

**MUST NOT**:
- ❌ Call Sutradhar directly (use Optimus agents which use Sutradhar)
- ❌ Be just a frontend (it's a full platform instance)

## Scripts and Utilities

Scripts (like `parse-openstax-cartridges.ts` and `enhance-parsed-content.ts`) are utilities that:

**MUST**:
- ✅ Call Optimus API endpoints
- ✅ Follow the layer separation

**MUST NOT**:
- ❌ Call Sutradhar directly
- ❌ Bypass Optimus layer

## Example: Content Indexing Flow

**Correct Flow**:
```
Script → Optimus API (/admin/seed/index)
       → Optimus uses SutradharClient
       → Sutradhar Orchestrator
       → Retrieval Agent
```

**Incorrect Flow**:
```
Script → Sutradhar directly ❌
```

## Example: Content Enhancement Flow

**Correct Flow**:
```
Script → Optimus API (/content/flashcards)
       → ContentGenerationAgent (Optimus)
       → Uses SutradharClient.executeViaSutradhar()
       → Sutradhar Orchestrator
       → LLM Agent (Sutradhar)
```

## Key Principles

1. **Sutradhar is agent-agnostic**: It doesn't know about EdTech
2. **Optimus is EdTech-specific**: It knows about courses, lessons, quizzes
3. **Masterbolt is UI-only**: It calls Optimus API
4. **Scripts call Optimus**: They don't bypass layers

## Violations to Avoid

❌ **Script calling Sutradhar directly**
```typescript
// WRONG
fetch('http://localhost:3999/orchestrator/execute', ...)
```

✅ **Script calling Optimus**
```typescript
// CORRECT
fetch('http://localhost:4001/content/flashcards', ...)
```

❌ **Optimus agent calling Sutradhar without SutradharClient**
```typescript
// WRONG
fetch('http://localhost:3999/orchestrator/execute', ...)
```

✅ **Optimus agent using SutradharClient**
```typescript
// CORRECT
await this.sutradharClient.executeTask('llm-agent', task)
```

## Summary

- **Sutradhar**: Orchestration only, no domain knowledge
- **Optimus**: EdTech domain, uses Sutradhar for orchestration
- **Masterbolt**: UI only, calls Optimus API
- **Scripts**: Call Optimus API, maintain layer separation

