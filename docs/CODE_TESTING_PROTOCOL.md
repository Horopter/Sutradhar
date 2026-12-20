# Code Testing Protocol

**Last Updated:** 2025-11-13  
**Status:** ✅ Active Protocol

---

## Overview

This protocol defines the mandatory testing procedures for all code changes. **No code is considered complete until it passes all required tests.**

---

## 1. Testing Hierarchy

### Testing Levels (In Order):

1. **Type Checking** - TypeScript compilation
2. **Linting** - Code quality checks
3. **Unit Testing** - Individual function/component tests
4. **Integration Testing** - Component interaction tests
5. **Manual Testing** - End-to-end user scenarios
6. **Health Checks** - Service availability tests

---

## 2. Pre-Testing Checklist

### Before Testing Any Code:

- [ ] **Code compiles** - TypeScript has no errors
- [ ] **Dependencies installed** - All packages available
- [ ] **Services running** - Required services are up
- [ ] **Environment configured** - `.env` and `.secrets.env` set up
- [ ] **Test data ready** - Sample data available if needed

---

## 3. Type Checking Protocol

### 3.1 TypeScript Compilation Test

**MANDATORY Command:**
```bash
cd apps/optimus && npx tsc --noEmit
cd apps/sutradhar && npx tsc --noEmit
```

**Requirements:**
- ✅ **ZERO TypeScript errors allowed**
- ✅ All type errors must be fixed before proceeding
- ✅ No `@ts-ignore` or `@ts-expect-error` without documentation

**Common Error Fixes:**
- `TS2345` (Type not assignable) → Add type assertion or fix type
- `TS2339` (Property does not exist) → Add type guard or fix interface
- `TS2304` (Cannot find name) → Add import
- `TS18047` (Possibly null) → Add null check

### 3.2 Automated Type Checking

**Before Every Commit:**
```bash
# Check Optimus
cd apps/optimus && npx tsc --noEmit

# Check Sutradhar
cd apps/sutradhar && npx tsc --noEmit

# If errors found, FIX THEM before proceeding
```

---

## 4. Linting Protocol

### 4.1 Linter Checks

**MANDATORY Command:**
```bash
# Check for linting errors
npx eslint apps/optimus/src apps/sutradhar/src --ext .ts
```

**Requirements:**
- ✅ Fix all linting errors
- ✅ Fix all linting warnings (or document why not)
- ✅ Follow project linting rules

### 4.2 Using read_lints Tool

**When to Use:**
- After making code changes
- Before marking code complete
- When debugging issues

**Command:**
```typescript
read_lints({ paths: ['apps/optimus/src/agents/my-agent.ts'] })
```

---

## 5. Manual Testing Protocol

### 5.1 Service Health Checks

**MANDATORY Before Testing:**
```bash
# Check all services are running
curl http://localhost:3999/health  # Sutradhar
curl http://localhost:3888/health  # Optimus
curl http://localhost:3777         # Masterbolt
```

**Expected Results:**
- ✅ All services return HTTP 200
- ✅ Health endpoints show `"ok": true`
- ✅ All critical components connected

### 5.2 API Endpoint Testing

**For Every New/Modified Endpoint:**

1. **Test with curl:**
```bash
# GET endpoint
curl -v "http://localhost:3888/endpoint?param=value"

# POST endpoint
curl -v -X POST "http://localhost:3888/endpoint" \
  -H "Content-Type: application/json" \
  -d '{"key": "value"}'
```

2. **Verify Response:**
   - ✅ HTTP status code correct (200, 400, 404, 500)
   - ✅ Response format matches expected structure
   - ✅ Error messages are clear and helpful
   - ✅ Response time is acceptable (< 1s for simple, < 5s for complex)

3. **Test Error Cases:**
   - ✅ Missing required parameters
   - ✅ Invalid parameter types
   - ✅ Non-existent resources
   - ✅ Service unavailable scenarios

### 5.3 Frontend Integration Testing

**For Frontend Changes:**

1. **Start Frontend:**
```bash
cd apps/masterbolt && npm run dev
```

2. **Test User Flows:**
   - ✅ Navigate to affected pages
   - ✅ Test all interactive elements
   - ✅ Verify data loads correctly
   - ✅ Test error states
   - ✅ Check browser console for errors

3. **Test API Integration:**
   - ✅ Open browser DevTools → Network tab
   - ✅ Verify API calls succeed
   - ✅ Check response times
   - ✅ Verify error handling

### 5.4 End-to-End Testing

**Critical User Flows to Test:**

1. **Lesson Access Flow:**
   - Navigate to course → Select lesson → View content
   - Verify lesson loads correctly
   - Test practice test access

2. **API Integration Flow:**
   - Frontend → Optimus → Sutradhar
   - Verify data flows correctly
   - Test error propagation

3. **Service Communication:**
   - Optimus → Sutradhar agents
   - Verify agent responses
   - Test timeout scenarios

---

## 6. Integration Testing Protocol

### 6.1 Service Integration Tests

**Test Service Communication:**
```bash
# Test Optimus → Sutradhar
curl "http://localhost:3888/health/sutradhar"

# Test Optimus → MongoDB (if applicable)
curl "http://localhost:3888/health/mongodb"

# Test Optimus → Convex
curl "http://localhost:3888/health/convex"
```

**Expected Results:**
- ✅ All connections show `"connected": true`
- ✅ Latency is acceptable (< 100ms)
- ✅ Error messages are clear if connection fails

### 6.2 Agent Testing

**Test Agent Functionality:**
```bash
# List available agents
curl "http://localhost:3999/orchestrator/agents"

# Test specific agent
curl -X POST "http://localhost:3999/orchestrator/tasks/execute" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "llm-agent",
    "task": {
      "type": "chat",
      "payload": {...}
    }
  }'
```

---

## 7. Testing Checklist for Code Changes

### For Every Code Change:

**Type Safety:**
- [ ] TypeScript compiles without errors
- [ ] No `any` types introduced
- [ ] All type guards in place

**Functionality:**
- [ ] Manual testing completed
- [ ] All endpoints tested
- [ ] Error cases tested
- [ ] Edge cases considered

**Integration:**
- [ ] Works with existing code
- [ ] Doesn't break existing functionality
- [ ] Service health checks pass
- [ ] API responses correct

**Code Quality:**
- [ ] Linting passes
- [ ] Error handling in place
- [ ] Logging added
- [ ] Documentation updated

---

## 8. Automated Testing Scripts

### 8.1 Quick Health Check

```bash
#!/bin/bash
# Quick health check script

echo "Checking services..."
curl -s http://localhost:3999/health | jq '.ok' && echo "✅ Sutradhar"
curl -s http://localhost:3888/health | jq '.ok' && echo "✅ Optimus"
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:3777 | grep 200 && echo "✅ Masterbolt"
```

### 8.2 Type Checking Script

```bash
#!/bin/bash
# Type checking script

echo "Checking TypeScript..."
cd apps/optimus && npx tsc --noEmit && echo "✅ Optimus types OK"
cd ../sutradhar && npx tsc --noEmit && echo "✅ Sutradhar types OK"
```

### 8.3 Full Test Suite

```bash
#!/bin/bash
# Full test suite

echo "1. Type Checking..."
# Run type checks

echo "2. Linting..."
# Run linter

echo "3. Health Checks..."
# Run health checks

echo "4. API Tests..."
# Run API tests

echo "✅ All tests passed"
```

---

## 9. Testing Workflow

### Standard Testing Workflow:

1. **Write Code** → Follow code generation protocol
2. **Type Check** → `tsc --noEmit` must pass
3. **Lint Check** → Fix all linting issues
4. **Manual Test** → Test the specific feature
5. **Integration Test** → Test with other components
6. **Health Check** → Verify services are healthy
7. **Document** → Update documentation if needed

### Before Marking Complete:

- [ ] All tests pass
- [ ] No TypeScript errors
- [ ] No linting errors
- [ ] Manual testing done
- [ ] Integration verified
- [ ] Health checks pass

---

## 10. Common Testing Scenarios

### 10.1 New API Endpoint

**Test Checklist:**
- [ ] Endpoint responds with correct status code
- [ ] Request validation works
- [ ] Response format is correct
- [ ] Error handling works
- [ ] Integration with agents/services works
- [ ] Frontend can call endpoint successfully

### 10.2 Modified Agent

**Test Checklist:**
- [ ] Agent methods work correctly
- [ ] Error handling is proper
- [ ] Integration with Sutradhar works
- [ ] Type safety maintained
- [ ] Logging is appropriate

### 10.3 Frontend Change

**Test Checklist:**
- [ ] Page loads without errors
- [ ] UI elements work correctly
- [ ] API calls succeed
- [ ] Error states display properly
- [ ] No console errors
- [ ] Responsive design works

---

## 11. Testing Violations

**If tests fail:**
1. ❌ Code is NOT complete
2. ❌ Must fix issues before proceeding
3. ❌ Cannot skip tests without approval

**Zero Tolerance For:**
- TypeScript errors in committed code
- Broken functionality
- Missing error handling
- Untested critical paths

---

## 12. Quick Reference

**Before Every Change:**
1. Type check → `tsc --noEmit`
2. Lint check → `eslint`
3. Manual test → Test the feature
4. Integration test → Test with services
5. Health check → Verify services

**Testing Commands:**
```bash
# Type check
cd apps/optimus && npx tsc --noEmit

# Health check
curl http://localhost:3888/health | jq

# Test endpoint
curl -v "http://localhost:3888/endpoint"
```

---

**END OF PROTOCOL**

