# Code Generation Protocol

**Last Updated:** 2025-11-13  
**Status:** ✅ Active Protocol

---

## Overview

This protocol defines the mandatory standards and procedures for all code generation in the Sutradhar project. **All code must follow these protocols before being considered complete.**

---

## 1. Pre-Generation Checklist

### Before Writing Any Code:

- [ ] **Understand the requirement** - Read the user request completely
- [ ] **Check existing codebase** - Search for similar implementations
- [ ] **Identify affected files** - List all files that will be modified
- [ ] **Plan the approach** - Outline the solution before coding
- [ ] **Check dependencies** - Verify required packages/modules exist
- [ ] **Review related code** - Understand how it integrates

---

## 2. Code Generation Standards

### 2.1 TypeScript/JavaScript Standards

**MANDATORY:**
- ✅ Use TypeScript for all new code in `apps/optimus` and `apps/sutradhar`
- ✅ Define explicit types for all function parameters and return values
- ✅ Use `interface` or `type` for all data structures
- ✅ Handle errors explicitly with `try-catch` blocks
- ✅ Use `async/await` for all asynchronous operations
- ✅ Add JSDoc comments for public functions

**FORBIDDEN:**
- ❌ Using `any` type (use `unknown` and type guards instead)
- ❌ Ignoring TypeScript errors
- ❌ Using `@ts-ignore` or `@ts-expect-error` without justification
- ❌ Leaving `TODO` comments without context
- ❌ Hardcoding values that should be configurable

### 2.2 File Structure Standards

**File Organization:**
```
apps/
  optimus/
    src/
      agents/          # Agent implementations
      routes/          # API routes
      utils/           # Utility functions
      middleware/      # Express middleware
      database/        # Database clients
      types/           # TypeScript type definitions
```

**Naming Conventions:**
- Files: `kebab-case.ts` (e.g., `course-agent.ts`)
- Classes: `PascalCase` (e.g., `CourseAgent`)
- Functions: `camelCase` (e.g., `getLesson`)
- Constants: `UPPER_SNAKE_CASE` (e.g., `MAX_RETRIES`)
- Interfaces: `PascalCase` (e.g., `Lesson`)

### 2.3 Error Handling Protocol

**MANDATORY Error Handling Pattern:**
```typescript
async function exampleFunction(): Promise<AgentResult<Data>> {
  try {
    // Validate inputs
    if (!input) {
      return this.error('Input is required');
    }
    
    // Perform operation
    const result = await someOperation();
    
    // Validate result
    if (!result) {
      return this.error('Operation failed');
    }
    
    return this.success(result);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error 
      ? error.message 
      : 'Unknown error';
    log.error('Function failed', { error: errorMessage });
    return this.error(errorMessage);
  }
}
```

**Error Logging Requirements:**
- ✅ Log all errors with context (requestId, userId, etc.)
- ✅ Use structured logging (objects, not strings)
- ✅ Include stack traces for unexpected errors
- ✅ Never log sensitive data (passwords, tokens, PII)

### 2.4 API Route Standards

**MANDATORY Route Structure:**
```typescript
router.get('/endpoint/:param',
  validate({
    params: {
      param: schemas.paramSchema() as Validator<unknown>,
    },
    query: {
      optional: schemas.optionalSchema() as Validator<unknown>,
    },
  }),
  asyncHandler(async (req: Request, res: Response) => {
    // 1. Decode URL parameters
    const param = decodeURIComponent(req.params.param);
    
    // 2. Call agent/service
    const result = await agent.method(param, { 
      requestId: req.headers['x-request-id'] as string 
    });
    
    // 3. Return standardized response
    res.status(result.success ? 200 : 500).json({
      ok: result.success,
      ...(result.success ? { data: result.data } : { error: result.error })
    });
  })
);
```

**Response Format:**
- ✅ Always return `{ ok: boolean, data?: T, error?: string }`
- ✅ Use appropriate HTTP status codes (200, 400, 404, 500)
- ✅ Include `requestId` in logs for traceability

---

## 3. Code Integration Protocol

### 3.1 Before Modifying Existing Code

**MANDATORY Steps:**
1. **Read the entire file** - Understand the full context
2. **Check for related files** - Find all files that import/use this code
3. **Understand dependencies** - Know what this code depends on
4. **Check for tests** - Review existing tests
5. **Plan minimal changes** - Make smallest change that works

### 3.2 Type Safety Protocol

**MANDATORY Type Checks:**
- ✅ Run `tsc --noEmit` before committing
- ✅ Fix ALL TypeScript errors (no exceptions)
- ✅ Use type guards for `unknown` types
- ✅ Validate data from external sources (APIs, files, user input)

**Type Guard Pattern:**
```typescript
function isLesson(obj: unknown): obj is Lesson {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'title' in obj &&
    typeof (obj as any).id === 'string' &&
    typeof (obj as any).title === 'string'
  );
}
```

### 3.3 Import/Export Standards

**MANDATORY:**
- ✅ Use explicit imports (no `import *`)
- ✅ Group imports: external → internal → types
- ✅ Use absolute imports when possible
- ✅ Export only what's needed

**Import Order:**
```typescript
// 1. External dependencies
import express from 'express';
import { z } from 'zod';

// 2. Internal modules
import { BaseAgent } from './base-agent';
import { log } from '../log';

// 3. Types
import type { AgentContext } from './types';
```

---

## 4. Code Review Checklist

### Before Marking Code Complete:

- [ ] **TypeScript compiles** - `tsc --noEmit` passes
- [ ] **No linter errors** - All linting issues resolved
- [ ] **Error handling** - All code paths have error handling
- [ ] **Type safety** - No `any` types, proper type guards
- [ ] **Logging** - Appropriate logging added
- [ ] **Documentation** - JSDoc comments for public APIs
- [ ] **Testing** - Manual testing completed
- [ ] **Integration** - Works with existing codebase

---

## 5. Common Patterns

### 5.1 Agent Pattern
```typescript
export class MyAgent extends BaseAgent {
  async myMethod(input: string, context?: AgentContext): Promise<AgentResult<Output>> {
    try {
      // Validation
      if (!input) {
        return this.error('Input required');
      }
      
      // Business logic
      const result = await this.executeViaSutradhar('agent-id', 'task-type', {
        // payload
      }, context);
      
      if (!result.success) {
        return this.error(result.error || 'Operation failed');
      }
      
      return this.success(result.data);
    } catch (error: unknown) {
      return this.error(getErrorMessage(error));
    }
  }
}
```

### 5.2 Repository Pattern
```typescript
async function repositoryMethod(params: Params): Promise<Result> {
  try {
    // Try Convex first
    const convexResult = await this.convexMutation('table:action', params);
    if (convexResult.success) {
      return convexResult;
    }
    
    // Fallback to MongoDB
    if (this.repositories?.table) {
      return await this.repositories.table.method(params);
    }
    
    throw new Error('No repository available');
  } catch (error: unknown) {
    log.error('Repository operation failed', { error: getErrorMessage(error) });
    throw error;
  }
}
```

---

## 6. Violations and Consequences

**If code violates these protocols:**
1. ❌ Code will be rejected
2. ❌ Must be fixed before integration
3. ❌ No exceptions without explicit approval

**Zero Tolerance For:**
- TypeScript errors in committed code
- Missing error handling
- Hardcoded secrets/API keys
- Breaking existing functionality

---

## 7. Quick Reference

**Before Every Code Change:**
1. Read existing code
2. Understand requirements
3. Plan the solution
4. Write code following standards
5. Test manually
6. Run type checker
7. Fix all errors
8. Verify integration

**Code Quality Gates:**
- ✅ TypeScript: `tsc --noEmit` must pass
- ✅ Linting: No errors or warnings
- ✅ Tests: Manual testing completed
- ✅ Integration: Works with existing code

---

**END OF PROTOCOL**

