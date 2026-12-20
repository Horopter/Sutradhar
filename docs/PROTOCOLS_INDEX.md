# Development Protocols Index

**Last Updated:** 2025-11-13

---

## Overview

This project follows strict development protocols to ensure code quality, reliability, and maintainability. **All code must follow these protocols.**

---

## Protocol Documents

### 1. [Code Generation Protocol](./CODE_GENERATION_PROTOCOL.md)
**Purpose:** Defines standards for writing code  
**When to Use:** Before writing any code  
**Key Points:**
- TypeScript standards
- Error handling requirements
- Code structure guidelines
- Type safety requirements

### 2. [Code Testing Protocol](./CODE_TESTING_PROTOCOL.md)
**Purpose:** Defines testing procedures  
**When to Use:** After writing code, before marking complete  
**Key Points:**
- Type checking requirements
- Manual testing procedures
- Integration testing
- Health check procedures

### 3. [Development Workflow](./DEVELOPMENT_WORKFLOW.md)
**Purpose:** Defines the complete development process  
**When to Use:** For every development task  
**Key Points:**
- Task initiation
- Development phases
- Quality gates
- Completion criteria

---

## Quick Start

**For Every Code Change:**

1. **Read:** [Code Generation Protocol](./CODE_GENERATION_PROTOCOL.md)
2. **Write:** Code following the protocol
3. **Test:** Follow [Code Testing Protocol](./CODE_TESTING_PROTOCOL.md)
4. **Verify:** Check [Development Workflow](./DEVELOPMENT_WORKFLOW.md)

---

## Mandatory Commands

**Before Every Commit:**
```bash
# Type check
cd apps/optimus && npx tsc --noEmit
cd apps/sutradhar && npx tsc --noEmit

# Health check
curl http://localhost:3888/health | jq '.ok'
```

---

## Zero Tolerance Rules

- ❌ TypeScript errors in committed code
- ❌ Missing error handling
- ❌ Untested code
- ❌ Breaking existing functionality

---

**All protocols are mandatory. No exceptions.**
