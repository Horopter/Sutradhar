# Test Suite Documentation

**Last Updated:** 2025-11-13  
**Status:** ✅ Comprehensive Test Suite Implemented

---

## Overview

This document describes the comprehensive test suite for the Sutradhar/Optimus project. All tests follow the [Code Testing Protocol](./CODE_TESTING_PROTOCOL.md).

---

## Test Structure

```
apps/optimus/
├── __tests__/
│   ├── setup.ts                    # Test setup and configuration
│   ├── api/                        # API endpoint tests
│   │   ├── health.test.ts         # Health check endpoints
│   │   ├── catalog.test.ts        # Catalog and course endpoints
│   │   └── lesson.test.ts         # Lesson endpoints
│   ├── agents/                     # Agent tests
│   │   └── course-agent.test.ts   # CourseAgent tests
│   ├── integration/                # Integration tests
│   │   └── service-integration.test.ts
│   ├── utils/                      # Utility tests
│   │   └── validation.test.ts     # Validation utilities
│   ├── type-safety.test.ts        # Type safety checks
│   └── run-all-tests.sh           # Comprehensive test runner
├── jest.config.js                  # Jest configuration
└── package.json                    # Test scripts
```

---

## Running Tests

### Quick Start

```bash
cd apps/optimus

# Run all tests
npm test

# Run specific test suite
npm run test:health      # Health check tests
npm run test:catalog     # Catalog API tests
npm run test:lesson      # Lesson API tests
npm run test:agents      # Agent tests
npm run test:integration # Integration tests

# Run with coverage
npm run test:coverage

# Run comprehensive test suite (includes type checking and health checks)
npm run test:all
```

### Individual Test Files

```bash
# Run specific test file
npm test -- __tests__/api/health.test.ts

# Run in watch mode
npm run test:watch
```

---

## Test Categories

### 1. Type Safety Tests

**File:** `__tests__/type-safety.test.ts`

**Purpose:** Ensures TypeScript types are correct and no `any` types are used.

**Tests:**
- TypeScript compilation check
- No `any` types in critical files
- Proper error handling types
- No `@ts-ignore` or `@ts-expect-error` usage

**Run:**
```bash
npm test -- __tests__/type-safety.test.ts
```

---

### 2. Health Check Tests

**File:** `__tests__/api/health.test.ts`

**Purpose:** Tests all health check endpoints.

**Tests:**
- `GET /health` - Main health check
- `GET /health/sutradhar` - Sutradhar connection
- `GET /health/mongodb` - MongoDB connection
- `GET /health/convex` - Convex connection
- `GET /health/repositories` - Repository status

**Run:**
```bash
npm run test:health
```

---

### 3. Catalog API Tests

**File:** `__tests__/api/catalog.test.ts`

**Purpose:** Tests catalog and course endpoints.

**Tests:**
- `GET /catalog` - List all courses
- `GET /course/:slug/lessons` - List lessons for course
- URL encoding handling
- Practice test file inclusion
- Error handling for non-existent courses

**Run:**
```bash
npm run test:catalog
```

---

### 4. Lesson API Tests

**File:** `__tests__/api/lesson.test.ts`

**Purpose:** Tests lesson retrieval and interaction endpoints.

**Tests:**
- `GET /lesson/:id` - Get lesson content
- `POST /lesson/:id/summarize` - Summarize lesson
- `POST /lesson/:id/answer` - Answer lesson question
- `POST /lesson/:id/query` - Query lesson
- URL encoding handling
- Error handling for non-existent lessons

**Run:**
```bash
npm run test:lesson
```

---

### 5. Agent Tests

**File:** `__tests__/agents/course-agent.test.ts`

**Purpose:** Tests CourseAgent functionality.

**Tests:**
- `listCourses()` - List all courses
- `listLessons()` - List lessons for course
- `getLesson()` - Get lesson content
- Practice test file handling
- Error handling
- Type safety

**Run:**
```bash
npm run test:agents
```

---

### 6. Integration Tests

**File:** `__tests__/integration/service-integration.test.ts`

**Purpose:** Tests integration between services.

**Tests:**
- Optimus → Sutradhar integration
- Optimus → Convex integration
- End-to-end lesson flow
- Service health chain

**Run:**
```bash
npm run test:integration
```

---

### 7. Validation Tests

**File:** `__tests__/utils/validation.test.ts`

**Purpose:** Tests validation utilities.

**Tests:**
- String validation
- Number validation
- Rule chaining
- Optional value handling

**Run:**
```bash
npm test -- __tests__/utils/validation.test.ts
```

---

## Test Requirements

### Prerequisites

1. **Services Running:**
   ```bash
   # Sutradhar must be running on port 3999
   # Optimus must be running on port 3888
   ```

2. **Dependencies:**
   ```bash
   npm install
   ```

3. **Environment Variables:**
   - `SUTRADHAR_URL` (default: http://localhost:3999)
   - `OPTIMUS_URL` (default: http://localhost:3888)

### Test Data

- Test course: `pre-algebra`
- Test lesson: `Lesson_Practice_Test_Fractions`
- Test data should exist in `data_repository/`

---

## Test Coverage

### Current Coverage

- ✅ Health check endpoints
- ✅ Catalog API endpoints
- ✅ Lesson API endpoints
- ✅ CourseAgent functionality
- ✅ Service integration
- ✅ Type safety
- ✅ Validation utilities

### Coverage Goals

- Target: 80%+ code coverage
- Critical paths: 100% coverage
- All API endpoints: Covered
- All agents: Covered

---

## Continuous Integration

### Pre-Commit Checks

Before committing code, run:

```bash
# Type check
npm run typecheck

# Run all tests
npm run test:all
```

### CI Pipeline

The CI pipeline runs:
1. Type checking (`tsc --noEmit`)
2. Linting
3. All test suites
4. Coverage report

---

## Writing New Tests

### Test Template

```typescript
/**
 * Test Suite Description
 */

import request from 'supertest';

describe('Feature Name', () => {
  const baseUrl = process.env.OPTIMUS_URL || 'http://localhost:3888';

  describe('Specific Functionality', () => {
    it('should do something', async () => {
      const response = await request(baseUrl)
        .get('/endpoint')
        .expect(200);

      expect(response.body).toHaveProperty('ok', true);
    });
  });
});
```

### Test Guidelines

1. **Follow Testing Protocol** - See [Code Testing Protocol](./CODE_TESTING_PROTOCOL.md)
2. **Use Descriptive Names** - Test names should clearly describe what they test
3. **Test Happy Path** - Test successful scenarios
4. **Test Error Cases** - Test error handling
5. **Test Edge Cases** - Test boundary conditions
6. **Keep Tests Independent** - Tests should not depend on each other
7. **Clean Up** - Clean up test data after tests

---

## Troubleshooting

### Tests Failing

1. **Check Services:** Ensure Sutradhar and Optimus are running
2. **Check Ports:** Verify ports 3999 and 3888 are available
3. **Check Environment:** Verify environment variables are set
4. **Check Test Data:** Ensure test data exists in `data_repository/`

### Common Issues

**Issue:** `ECONNREFUSED` errors
- **Solution:** Start required services

**Issue:** Timeout errors
- **Solution:** Increase timeout in test or check service health

**Issue:** Type errors
- **Solution:** Run `npm run typecheck` and fix errors

---

## Test Metrics

### Success Criteria

- ✅ All tests pass
- ✅ Type checking passes
- ✅ Health checks pass
- ✅ Coverage > 80%

### Reporting

Test results are reported in:
- Console output
- Coverage reports (`coverage/` directory)
- CI/CD pipeline

---

## Maintenance

### Regular Tasks

1. **Update Tests** - Update tests when code changes
2. **Add Tests** - Add tests for new features
3. **Review Coverage** - Ensure coverage targets are met
4. **Fix Flaky Tests** - Fix tests that fail intermittently

### Test Review

- Review tests in code reviews
- Ensure tests follow protocol
- Verify test coverage
- Check test performance

---

**END OF DOCUMENTATION**

