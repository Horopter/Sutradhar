# Development Workflow Protocol

**Last Updated:** 2025-11-13  
**Status:** ✅ Active Protocol

---

## Overview

This document defines the mandatory workflow for all development tasks. **Follow this workflow for every code change.**

---

## 1. Task Initiation Protocol

### Before Starting Any Task:

1. **Understand the Requirement**
   - Read the user request completely
   - Identify what needs to be done
   - Clarify any ambiguities

2. **Analyze the Codebase**
   - Search for existing similar code
   - Understand the architecture
   - Identify affected components

3. **Plan the Solution**
   - Outline the approach
   - List files to modify/create
   - Identify dependencies

4. **Check Prerequisites**
   - Services are running
   - Dependencies are available
   - Environment is configured

---

## 2. Development Workflow

### Phase 1: Code Generation

**Follow Code Generation Protocol:**
1. Read existing code
2. Write code following standards
3. Use proper types
4. Add error handling
5. Add logging

**Checklist:**
- [ ] Code follows TypeScript standards
- [ ] All types are explicit
- [ ] Error handling is in place
- [ ] Logging is appropriate

### Phase 2: Type Checking

**MANDATORY:**
```bash
cd apps/optimus && npx tsc --noEmit
cd apps/sutradhar && npx tsc --noEmit
```

**If errors found:**
- ❌ STOP - Do not proceed
- ✅ Fix ALL errors
- ✅ Re-run type check
- ✅ Verify zero errors

### Phase 3: Linting

**MANDATORY:**
```bash
npx eslint apps/optimus/src apps/sutradhar/src --ext .ts
```

**If errors found:**
- ❌ Fix all errors
- ✅ Re-run linter
- ✅ Verify clean

### Phase 4: Manual Testing

**MANDATORY Steps:**

1. **Service Health Check:**
```bash
curl http://localhost:3999/health  # Sutradhar
curl http://localhost:3888/health  # Optimus
curl http://localhost:3777         # Masterbolt
```

2. **Test the Feature:**
   - Test happy path
   - Test error cases
   - Test edge cases
   - Test integration

3. **Verify Endpoints:**
```bash
# Test new/modified endpoints
curl -v "http://localhost:3888/endpoint"
```

### Phase 5: Integration Testing

**MANDATORY:**
- [ ] Works with existing code
- [ ] Doesn't break existing functionality
- [ ] Service communication works
- [ ] Frontend integration works (if applicable)

### Phase 6: Documentation

**If Needed:**
- [ ] Update code comments
- [ ] Update API documentation
- [ ] Update README if needed

---

## 3. Quality Gates

### Code Cannot Be Considered Complete Until:

1. ✅ **TypeScript compiles** - Zero errors
2. ✅ **Linting passes** - No errors
3. ✅ **Manual testing done** - Feature works
4. ✅ **Integration verified** - Works with system
5. ✅ **Health checks pass** - Services healthy
6. ✅ **Error handling in place** - All paths covered

### Zero Tolerance:

- ❌ TypeScript errors
- ❌ Missing error handling
- ❌ Broken functionality
- ❌ Untested code paths

---

## 4. Common Workflows

### 4.1 Adding New API Endpoint

**Workflow:**
1. Plan the endpoint (method, path, params)
2. Add route in `apps/optimus/src/routes/edtech.ts`
3. Add validation schema
4. Implement handler
5. Type check → Fix errors
6. Lint check → Fix issues
7. Test endpoint with curl
8. Test from frontend
9. Verify error handling

### 4.2 Modifying Existing Agent

**Workflow:**
1. Read entire agent file
2. Understand current implementation
3. Plan minimal changes
4. Make changes
5. Type check → Fix errors
6. Lint check → Fix issues
7. Test agent methods
8. Test integration
9. Verify no regressions

### 4.3 Fixing TypeScript Errors

**Workflow:**
1. Run `tsc --noEmit` to see all errors
2. Fix errors one by one
3. Use type guards for `unknown`
4. Add proper type assertions
5. Re-run type check
6. Verify zero errors
7. Test functionality still works

---

## 5. Error Resolution Protocol

### When Errors Occur:

1. **Identify the Error**
   - Read error message carefully
   - Understand the root cause
   - Check related code

2. **Fix the Error**
   - Use appropriate fix (type guard, assertion, etc.)
   - Don't use workarounds
   - Fix the root cause

3. **Verify the Fix**
   - Re-run type check
   - Test functionality
   - Verify no regressions

### Common Error Patterns:

**TS2345 (Type not assignable):**
- Add type assertion: `as Type`
- Use type guard: `isType(obj)`
- Fix the type definition

**TS2339 (Property does not exist):**
- Add property to interface
- Use type guard
- Check for optional property

**TS2304 (Cannot find name):**
- Add import statement
- Check import path
- Verify module exists

---

## 6. Testing Workflow

### Standard Testing Sequence:

1. **Type Check** (MANDATORY)
   ```bash
   npx tsc --noEmit
   ```

2. **Lint Check** (MANDATORY)
   ```bash
   npx eslint src --ext .ts
   ```

3. **Health Check** (MANDATORY)
   ```bash
   curl http://localhost:3888/health
   ```

4. **Feature Test** (MANDATORY)
   - Test the specific feature
   - Test error cases
   - Test edge cases

5. **Integration Test** (MANDATORY)
   - Test with other components
   - Test service communication
   - Test frontend (if applicable)

---

## 7. Completion Criteria

### Code is Complete When:

- [ ] ✅ TypeScript compiles with zero errors
- [ ] ✅ Linting passes
- [ ] ✅ Manual testing completed
- [ ] ✅ Integration verified
- [ ] ✅ Health checks pass
- [ ] ✅ Error handling in place
- [ ] ✅ Logging appropriate
- [ ] ✅ Documentation updated (if needed)

### Code is NOT Complete If:

- ❌ TypeScript errors exist
- ❌ Linting errors exist
- ❌ Manual testing not done
- ❌ Integration not verified
- ❌ Health checks fail
- ❌ Error handling missing

---

## 8. Quick Reference

**Before Every Change:**
1. Understand requirement
2. Plan the solution
3. Write code
4. Type check
5. Lint check
6. Manual test
7. Integration test
8. Verify completion

**Quality Gates:**
- TypeScript: Zero errors
- Linting: Zero errors
- Testing: All tests pass
- Integration: Works with system

**Commands:**
```bash
# Type check
npx tsc --noEmit

# Health check
curl http://localhost:3888/health

# Test endpoint
curl -v "http://localhost:3888/endpoint"
```

---

**END OF PROTOCOL**

