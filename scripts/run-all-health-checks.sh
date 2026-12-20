#!/bin/bash

# Run All Health Checks
# Tests all health check endpoints after services are started

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🏥 Running All Health Checks${NC}"
echo "========================================================"
echo ""

# Function to check health endpoint
check_health() {
    local url=$1
    local name=$2
    local max_attempts=10
    
    echo -e "${BLUE}Checking: ${name}${NC}"
    echo "  URL: $url"
    
    for i in $(seq 1 $max_attempts); do
        response=$(curl -s -w "\n%{http_code}" "$url" 2>/dev/null || echo -e "\n000")
        http_code=$(echo "$response" | tail -n1)
        body=$(echo "$response" | sed '$d')
        
        if [ "$http_code" = "200" ] || [ "$http_code" = "503" ]; then
            echo -e "  Status: ${GREEN}HTTP $http_code${NC}"
            echo "  Response:"
            echo "$body" | jq '.' 2>/dev/null || echo "$body" | head -20
            echo ""
            return 0
        fi
        
        if [ $i -lt $max_attempts ]; then
            echo "  Attempt $i/$max_attempts failed (HTTP $http_code), retrying..."
            sleep 2
        fi
    done
    
    echo -e "  Status: ${RED}Failed after $max_attempts attempts${NC}"
    echo ""
    return 1
}

# Wait for services to be ready
echo -e "${YELLOW}Waiting for services to start...${NC}"
for i in {1..30}; do
    if curl -s http://localhost:3999/health > /dev/null 2>&1 && \
       curl -s http://localhost:3888/health > /dev/null 2>&1; then
        echo -e "${GREEN}Services are ready!${NC}"
        echo ""
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}Services are taking longer than expected${NC}"
        echo "  Sutradhar: http://localhost:3999/health"
        echo "  Optimus: http://localhost:3888/health"
        echo ""
    fi
    sleep 2
done

# Run all health checks
echo "========================================================"
echo -e "${BLUE}1. Main Health Check${NC}"
echo "========================================================"
check_health "http://localhost:3888/health" "Optimus Main Health"

echo "========================================================"
echo -e "${BLUE}2. MongoDB Health Check${NC}"
echo "========================================================"
check_health "http://localhost:3888/health/mongodb" "MongoDB Health"

echo "========================================================"
echo -e "${BLUE}3. Convex Health Check${NC}"
echo "========================================================"
check_health "http://localhost:3888/health/convex" "Convex Health"

echo "========================================================"
echo -e "${BLUE}4. Sutradhar Health Check${NC}"
echo "========================================================"
check_health "http://localhost:3888/health/sutradhar" "Sutradhar Health"

echo "========================================================"
echo -e "${BLUE}5. Repositories Health Check${NC}"
echo "========================================================"
check_health "http://localhost:3888/health/repositories" "Repositories Health"

echo "========================================================"
echo -e "${BLUE}6. Optimus Agents List${NC}"
echo "========================================================"
check_health "http://localhost:3888/agents" "Optimus Agents"

echo "========================================================"
echo -e "${BLUE}7. Sutradhar Orchestrator Health${NC}"
echo "========================================================"
check_health "http://localhost:3999/health" "Sutradhar Orchestrator"

echo ""
echo "========================================================"
echo -e "${GREEN}✅ Health Checks Complete!${NC}"
echo "========================================================"
echo ""
echo -e "${BLUE}📍 Service URLs:${NC}"
echo "  Frontend:  http://localhost:3777"
echo "  Optimus:   http://localhost:3888"
echo "  Sutradhar: http://localhost:3999"
echo "  Convex:    http://localhost:3210"
echo ""

