# Sutradhar Test Suite Documentation

**Last Updated:** 2025-11-13  
**Status:** ✅ Comprehensive Test Suite Implemented

---

## Overview

This document describes the comprehensive test suite for the Sutradhar Orchestrator. All tests follow the [Code Testing Protocol](./CODE_TESTING_PROTOCOL.md).

---

## Test Structure

```
apps/sutradhar/
├── __tests__/
│   ├── setup.ts                          # Test setup and configuration
│   ├── api/                              # API endpoint tests
│   │   ├── health.test.ts               # Health check endpoint
│   │   └── orchestrator.test.ts         # Orchestrator API endpoints
│   ├── agents/                           # Agent tests
│   │   ├── llm-agent.test.ts            # LLM agent tests
│   │   ├── retrieval-agent.test.ts      # Retrieval agent tests
│   │   └── all-agents.test.ts           # All agents tests
│   ├── integration/                     # Integration tests
│   │   └── orchestrator-integration.test.ts
│   └── run-all-tests.sh                 # Comprehensive test runner
├── jest.config.js                        # Jest configuration
└── package.json                          # Test scripts
```

---

## Running Tests

### Quick Start

```bash
cd apps/sutradhar

# Run all tests
npm test

# Run specific test suite
npm run test:health        # Health check tests
npm run test:orchestrator  # Orchestrator API tests
npm run test:llm          # LLM agent tests
npm run test:retrieval    # Retrieval agent tests
npm run test:agents       # All agent tests
npm run test:integration  # Integration tests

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

### 1. Health Check Tests

**File:** `__tests__/api/health.test.ts`

**Purpose:** Tests the main health check endpoint.

**Tests:**
- `GET /health` - Returns health status
- Response time validation
- Content type validation

**Run:**
```bash
npm run test:health
```

---

### 2. Orchestrator API Tests

**File:** `__tests__/api/orchestrator.test.ts`

**Purpose:** Tests all orchestrator endpoints.

**Tests:**
- `GET /orchestrator/agents` - List all agents
- `GET /orchestrator/agents/:id` - Get agent by ID
- `GET /orchestrator/agents/:id/health` - Check agent health
- `POST /orchestrator/tasks/execute` - Execute task
- `POST /orchestrator/agents/register` - Register agent
- Error handling for invalid requests

**Run:**
```bash
npm run test:orchestrator
```

---

### 3. LLM Agent Tests

**File:** `__tests__/agents/llm-agent.test.ts`

**Purpose:** Tests LLM agent functionality.

**Tests:**
- Agent availability
- Agent health check
- Chat task execution
- Different LLM providers (OpenAI, Perplexity, Anthropic)
- Error handling

**Run:**
```bash
npm run test:llm
```

---

### 4. Retrieval Agent Tests

**File:** `__tests__/agents/retrieval-agent.test.ts`

**Purpose:** Tests retrieval agent functionality.

**Tests:**
- Agent availability
- Search task execution
- Index task execution
- Get status task execution
- Error handling

**Run:**
```bash
npm run test:retrieval
```

---

### 5. All Agents Tests

**File:** `__tests__/agents/all-agents.test.ts`

**Purpose:** Tests all registered agents.

**Tests:**
- Agent registration verification
- Unique agent IDs
- Valid agent types
- Valid runtime types
- Health checks for all agents
- Task execution for available agents

**Run:**
```bash
npm run test:agents
```

---

### 6. Integration Tests

**File:** `__tests__/integration/orchestrator-integration.test.ts`

**Purpose:** Tests end-to-end orchestrator functionality.

**Tests:**
- End-to-end agent workflow
- Service health chain
- Error handling
- Malformed request handling

**Run:**
```bash
npm run test:integration
```

---

## Test Requirements

### Prerequisites

1. **Service Running:**
   ```bash
   # Sutradhar must be running on port 3999
   cd apps/sutradhar && npm run dev
   ```

2. **Dependencies:**
   ```bash
   npm install
   ```

3. **Environment Variables:**
   - `SUTRADHAR_URL` (default: http://localhost:3999)
   - `MOCK_LLM` (default: false)
   - API keys for LLM providers (optional for some tests)

### Test Data

- Tests use real agent instances
- Some tests may require API keys for full functionality
- Mock mode can be enabled for testing without API keys

---

## Test Coverage

### Current Coverage

- ✅ Health check endpoint
- ✅ Orchestrator API endpoints
- ✅ Agent registration and listing
- ✅ Agent health checks
- ✅ Task execution
- ✅ LLM agent functionality
- ✅ Retrieval agent functionality
- ✅ All agents verification
- ✅ Integration workflows
- ✅ Error handling

### Coverage Goals

- Target: 80%+ code coverage
- Critical paths: 100% coverage
- All API endpoints: Covered
- All agents: Covered

---

## Writing New Tests

### Test Template

```typescript
/**
 * Test Suite Description
 */

import request from 'supertest';

describe('Feature Name', () => {
  const baseUrl = process.env.SUTRADHAR_URL || 'http://localhost:3999';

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
7. **Handle Timeouts** - Use appropriate timeouts for LLM/external calls

---

## Troubleshooting

### Tests Failing

1. **Check Service:** Ensure Sutradhar is running on port 3999
2. **Check Port:** Verify port 3999 is available
3. **Check Environment:** Verify environment variables are set
4. **Check API Keys:** Some tests may require API keys

### Common Issues

**Issue:** `ECONNREFUSED` errors
- **Solution:** Start Sutradhar service

**Issue:** Timeout errors
- **Solution:** Increase timeout in test or check service health

**Issue:** Type errors
- **Solution:** Run `npm run typecheck` and fix errors

**Issue:** Agent not found
- **Solution:** Ensure agents are registered on startup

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
2. **Add Tests** - Add tests for new agents/features
3. **Review Coverage** - Ensure coverage targets are met
4. **Fix Flaky Tests** - Fix tests that fail intermittently

### Test Review

- Review tests in code reviews
- Ensure tests follow protocol
- Verify test coverage
- Check test performance

---

**END OF DOCUMENTATION**

