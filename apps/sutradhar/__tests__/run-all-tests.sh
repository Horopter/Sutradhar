#!/bin/bash
# Comprehensive Sutradhar Test Runner
# Runs all test suites in the correct order

set -e

echo "🧪 Running Comprehensive Sutradhar Test Suite"
echo "=============================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PASSED=0
FAILED=0

# Function to run test and track results
run_test() {
    local test_name=$1
    local test_command=$2
    
    echo -e "${BLUE}Running: ${test_name}${NC}"
    if eval "$test_command"; then
        echo -e "${GREEN}✅ ${test_name} passed${NC}"
        ((PASSED++))
        return 0
    else
        echo -e "${RED}❌ ${test_name} failed${NC}"
        ((FAILED++))
        return 1
    fi
    echo ""
}

# 1. Type Checking
echo "=========================================="
echo "1. Type Checking"
echo "=========================================="
run_test "TypeScript Compilation" "npx tsc --noEmit"

# 2. Health Checks
echo ""
echo "=========================================="
echo "2. Service Health Checks"
echo "=========================================="
run_test "Sutradhar Health" "curl -s http://localhost:3999/health | jq -e '.ok == true' > /dev/null"

# 3. Unit Tests
echo ""
echo "=========================================="
echo "3. Unit Tests"
echo "=========================================="
run_test "Health API Tests" "npm test -- __tests__/api/health.test.ts"
run_test "Orchestrator API Tests" "npm test -- __tests__/api/orchestrator.test.ts"

# 4. Agent Tests
echo ""
echo "=========================================="
echo "4. Agent Tests"
echo "=========================================="
run_test "LLM Agent Tests" "npm test -- __tests__/agents/llm-agent.test.ts"
run_test "Retrieval Agent Tests" "npm test -- __tests__/agents/retrieval-agent.test.ts"
run_test "All Agents Tests" "npm test -- __tests__/agents/all-agents.test.ts"

# 5. Integration Tests
echo ""
echo "=========================================="
echo "5. Integration Tests"
echo "=========================================="
run_test "Orchestrator Integration Tests" "npm test -- __tests__/integration/orchestrator-integration.test.ts"

# Summary
echo ""
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo -e "${GREEN}Passed: ${PASSED}${NC}"
if [ $FAILED -gt 0 ]; then
    echo -e "${RED}Failed: ${FAILED}${NC}"
    exit 1
else
    echo -e "${GREEN}Failed: ${FAILED}${NC}"
    echo ""
    echo -e "${GREEN}✅ All tests passed!${NC}"
    exit 0
fi

