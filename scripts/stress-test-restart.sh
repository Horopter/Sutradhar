#!/bin/bash

# Stress Test: Shutdown and Relaunch Services
# Tests resilience of Sutradhar, Optimus, and Masterbolt services

# Don't use set -e, we want to continue through failures
set +e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

# Configuration
CYCLES=${STRESS_CYCLES:-10}
STARTUP_TIMEOUT=${STARTUP_TIMEOUT:-120}
SHUTDOWN_TIMEOUT=${SHUTDOWN_TIMEOUT:-30}
HEALTH_CHECK_INTERVAL=2

# Ports
SUTRADHAR_PORT=3999
OPTIMUS_PORT=3888
MASTERBOLT_PORT=3777

# Log file
LOG_FILE="/tmp/stress-test-$(date +%Y%m%d-%H%M%S).log"
RESULTS_FILE="/tmp/stress-test-results.txt"

# Statistics
TOTAL_CYCLES=0
SUCCESSFUL_CYCLES=0
FAILED_CYCLES=0
TOTAL_STARTUP_TIME=0
TOTAL_SHUTDOWN_TIME=0
MIN_STARTUP_TIME=999999
MAX_STARTUP_TIME=0
MIN_SHUTDOWN_TIME=999999
MAX_SHUTDOWN_TIME=0

# PIDs storage
PIDS_FILE="/tmp/stress-test-pids.txt"

echo -e "${CYAN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║     Stress Test: Service Restart Resilience Test         ║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Configuration:${NC}"
echo "   Cycles: $CYCLES"
echo "   Startup Timeout: ${STARTUP_TIMEOUT}s"
echo "   Shutdown Timeout: ${SHUTDOWN_TIMEOUT}s"
echo "   Log File: $LOG_FILE"
echo ""

# Function to log with timestamp
log() {
    local message="$1"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    local log_line="[$timestamp] $message"
    echo "$log_line" >> "$LOG_FILE"
    echo "$log_line" >&2
}

# Function to check if port is in use
check_port() {
    lsof -ti:$1 > /dev/null 2>&1
}

# Function to kill processes on a port
kill_port() {
    local port=$1
    if check_port $port; then
        log "Killing processes on port $port"
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
}

# Function to check service health
check_health() {
    local url=$1
    local name=$2
    local response=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null || echo "000")
    if [ "$response" = "200" ] || [ "$response" = "404" ]; then
        return 0
    fi
    return 1
}

# Function to wait for service to be ready
wait_for_service() {
    local url=$1
    local name=$2
    local timeout=$3
    local start_time=$(date +%s)
    
    log "Waiting for $name at $url..."
    for i in $(seq 1 $timeout); do
        if check_health "$url" "$name"; then
            local elapsed=$(($(date +%s) - start_time))
            log "${GREEN}✓ $name ready (${elapsed}s)${NC}"
            return 0
        fi
        sleep 1
    done
    
    log "${RED}✗ $name failed to start within ${timeout}s${NC}"
    return 1
}

# Function to start all services
start_services() {
    local start_time=$(date +%s)
    log "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    log "${BLUE}Starting all services...${NC}"
    
    # Clean up any existing processes
    log "Cleaning up existing processes..."
    kill_port $SUTRADHAR_PORT
    kill_port $OPTIMUS_PORT
    kill_port $MASTERBOLT_PORT
    sleep 2
    
    # Start Sutradhar
    log "Starting Sutradhar (port $SUTRADHAR_PORT)..."
    cd "$PROJECT_ROOT/apps/sutradhar"
    npm run dev > /tmp/sutradhar-stress.log 2>&1 &
    local SUTRADHAR_PID=$!
    echo "$SUTRADHAR_PID" > "$PIDS_FILE"
    log "Sutradhar PID: $SUTRADHAR_PID"
    
    if ! wait_for_service "http://localhost:$SUTRADHAR_PORT/health" "Sutradhar" 60; then
        return 1
    fi
    sleep 2
    
    # Start Optimus
    log "Starting Optimus (port $OPTIMUS_PORT)..."
    cd "$PROJECT_ROOT/apps/optimus"
    npm run dev > /tmp/optimus-stress.log 2>&1 &
    local OPTIMUS_PID=$!
    echo "$OPTIMUS_PID" >> "$PIDS_FILE"
    log "Optimus PID: $OPTIMUS_PID"
    
    if ! wait_for_service "http://localhost:$OPTIMUS_PORT/health" "Optimus" 60; then
        return 1
    fi
    sleep 2
    
    # Start Masterbolt
    log "Starting Masterbolt (port $MASTERBOLT_PORT)..."
    cd "$PROJECT_ROOT/apps/masterbolt"
    pnpm dev > /tmp/masterbolt-stress.log 2>&1 || npm run dev > /tmp/masterbolt-stress.log 2>&1 &
    local MASTERBOLT_PID=$!
    echo "$MASTERBOLT_PID" >> "$PIDS_FILE"
    log "Masterbolt PID: $MASTERBOLT_PID"
    
    # Masterbolt takes longer, check if it's at least responding
    log "Waiting for Masterbolt (may take up to 90s for first build)..."
    local masterbolt_ready=false
    for i in {1..90}; do
        if curl -s "http://localhost:$MASTERBOLT_PORT" > /dev/null 2>&1; then
            masterbolt_ready=true
            break
        fi
        sleep 1
    done
    
    if [ "$masterbolt_ready" = true ]; then
        log "${GREEN}✓ Masterbolt responding${NC}"
    else
        log "${YELLOW}⚠ Masterbolt still compiling (continuing anyway)${NC}"
    fi
    
    local elapsed=$(($(date +%s) - start_time))
    log "${GREEN}All services started in ${elapsed}s${NC}"
    
    # Verify all services are running
    local all_healthy=true
    if ! check_health "http://localhost:$SUTRADHAR_PORT/health" "Sutradhar"; then
        log "${RED}✗ Sutradhar health check failed${NC}"
        all_healthy=false
    fi
    if ! check_health "http://localhost:$OPTIMUS_PORT/health" "Optimus"; then
        log "${RED}✗ Optimus health check failed${NC}"
        all_healthy=false
    fi
    if ! curl -s "http://localhost:$MASTERBOLT_PORT" > /dev/null 2>&1; then
        log "${YELLOW}⚠ Masterbolt not fully ready${NC}"
    fi
    
    # Output elapsed time to stdout (for capture), logs go to stderr
    echo "$elapsed" >&1
    if [ "$all_healthy" = true ]; then
        return 0
    else
        return 1
    fi
}

# Function to stop all services
stop_services() {
    local start_time=$(date +%s)
    log "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    log "${BLUE}Stopping all services...${NC}"
    
    # Read PIDs from file
    local pids=()
    if [ -f "$PIDS_FILE" ]; then
        while IFS= read -r pid; do
            if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
                pids+=("$pid")
            fi
        done < "$PIDS_FILE"
    fi
    
    # Kill by PID first (graceful)
    for pid in "${pids[@]}"; do
        log "Sending SIGTERM to PID $pid"
        kill -TERM "$pid" 2>/dev/null || true
    done
    
    # Wait for graceful shutdown
    sleep 3
    
    # Force kill if still running
    for pid in "${pids[@]}"; do
        if kill -0 "$pid" 2>/dev/null; then
            log "Force killing PID $pid"
            kill -9 "$pid" 2>/dev/null || true
        fi
    done
    
    # Kill by port (safety net)
    kill_port $SUTRADHAR_PORT
    kill_port $OPTIMUS_PORT
    kill_port $MASTERBOLT_PORT
    
    # Also kill by process name (catch any stragglers)
    pkill -f "sutradhar.*dev" 2>/dev/null || true
    pkill -f "optimus.*dev" 2>/dev/null || true
    pkill -f "masterbolt.*dev" 2>/dev/null || true
    pkill -f "nuxt.*dev" 2>/dev/null || true
    
    sleep 2
    
    # Verify ports are free
    local ports_free=true
    if check_port $SUTRADHAR_PORT; then
        log "${RED}✗ Port $SUTRADHAR_PORT still in use${NC}"
        ports_free=false
    fi
    if check_port $OPTIMUS_PORT; then
        log "${RED}✗ Port $OPTIMUS_PORT still in use${NC}"
        ports_free=false
    fi
    if check_port $MASTERBOLT_PORT; then
        log "${YELLOW}⚠ Port $MASTERBOLT_PORT still in use (may be normal)${NC}"
    fi
    
    local elapsed=$(($(date +%s) - start_time))
    log "${GREEN}Services stopped in ${elapsed}s${NC}"
    
    # Output elapsed time to stdout (for capture), logs go to stderr
    echo "$elapsed" >&1
    if [ "$ports_free" = true ]; then
        return 0
    else
        return 1
    fi
}

# Function to verify services are down
verify_services_down() {
    local all_down=true
    
    if check_port $SUTRADHAR_PORT; then
        log "${RED}✗ Sutradhar still running${NC}"
        all_down=false
    fi
    if check_port $OPTIMUS_PORT; then
        log "${RED}✗ Optimus still running${NC}"
        all_down=false
    fi
    # Masterbolt port check is less reliable, skip it
    
    return $([ "$all_down" = true ] && echo 0 || echo 1)
}

# Main stress test loop
main() {
    log "${CYAN}Starting stress test with $CYCLES cycles${NC}"
    echo ""
    
    for cycle in $(seq 1 $CYCLES); do
        TOTAL_CYCLES=$cycle
        log ""
        log "${CYAN}═══════════════════════════════════════════════════════════${NC}"
        log "${CYAN}CYCLE $cycle of $CYCLES${NC}"
        log "${CYAN}═══════════════════════════════════════════════════════════${NC}"
        
        # Stop services (if running from previous cycle)
        if [ $cycle -gt 1 ] || check_port $SUTRADHAR_PORT || check_port $OPTIMUS_PORT; then
            shutdown_time=$(stop_services)
            if [ -n "$shutdown_time" ]; then
                TOTAL_SHUTDOWN_TIME=$((TOTAL_SHUTDOWN_TIME + shutdown_time))
                if [ $shutdown_time -lt $MIN_SHUTDOWN_TIME ]; then
                    MIN_SHUTDOWN_TIME=$shutdown_time
                fi
                if [ $shutdown_time -gt $MAX_SHUTDOWN_TIME ]; then
                    MAX_SHUTDOWN_TIME=$shutdown_time
                fi
            fi
            
            # Verify services are down
            if ! verify_services_down; then
                log "${RED}⚠ Services not fully stopped, waiting...${NC}"
                sleep 5
                kill_port $SUTRADHAR_PORT
                kill_port $OPTIMUS_PORT
                kill_port $MASTERBOLT_PORT
            fi
        fi
        
        sleep 2
        
        # Start services
        startup_time=$(start_services)
        if [ $? -eq 0 ] && [ -n "$startup_time" ]; then
            TOTAL_STARTUP_TIME=$((TOTAL_STARTUP_TIME + startup_time))
            if [ $startup_time -lt $MIN_STARTUP_TIME ]; then
                MIN_STARTUP_TIME=$startup_time
            fi
            if [ $startup_time -gt $MAX_STARTUP_TIME ]; then
                MAX_STARTUP_TIME=$startup_time
            fi
            
            SUCCESSFUL_CYCLES=$((SUCCESSFUL_CYCLES + 1))
            log "${GREEN}✓ Cycle $cycle completed successfully${NC}"
        else
            FAILED_CYCLES=$((FAILED_CYCLES + 1))
            log "${RED}✗ Cycle $cycle failed${NC}"
            
            # Try to clean up
            stop_services > /dev/null 2>&1
        fi
        
        # Brief pause between cycles
        if [ $cycle -lt $CYCLES ]; then
            log "Pausing 3 seconds before next cycle..."
            sleep 3
        fi
    done
    
    # Final cleanup
    log ""
    log "${BLUE}Final cleanup...${NC}"
    stop_services > /dev/null 2>&1
    
    # Print summary
    print_summary
}

# Function to print summary
print_summary() {
    log ""
    log "${CYAN}╔══════════════════════════════════════════════════════════╗${NC}"
    log "${CYAN}║                    TEST SUMMARY                          ║${NC}"
    log "${CYAN}╚══════════════════════════════════════════════════════════╝${NC}"
    log ""
    
    local success_rate=0
    if [ $TOTAL_CYCLES -gt 0 ]; then
        success_rate=$(echo "scale=2; $SUCCESSFUL_CYCLES * 100 / $TOTAL_CYCLES" | bc)
    fi
    
    local avg_startup=0
    if [ $SUCCESSFUL_CYCLES -gt 0 ]; then
        avg_startup=$(echo "scale=2; $TOTAL_STARTUP_TIME / $SUCCESSFUL_CYCLES" | bc)
    fi
    
    local avg_shutdown=0
    if [ $TOTAL_CYCLES -gt 1 ]; then
        avg_shutdown=$(echo "scale=2; $TOTAL_SHUTDOWN_TIME / ($TOTAL_CYCLES - 1)" | bc)
    fi
    
    log "${BLUE}Total Cycles:${NC} $TOTAL_CYCLES"
    log "${GREEN}Successful:${NC} $SUCCESSFUL_CYCLES"
    log "${RED}Failed:${NC} $FAILED_CYCLES"
    log "${BLUE}Success Rate:${NC} ${success_rate}%"
    log ""
    log "${BLUE}Startup Times:${NC}"
    log "   Average: ${avg_startup}s"
    log "   Min: ${MIN_STARTUP_TIME}s"
    log "   Max: ${MAX_STARTUP_TIME}s"
    log ""
    log "${BLUE}Shutdown Times:${NC}"
    log "   Average: ${avg_shutdown}s"
    log "   Min: ${MIN_SHUTDOWN_TIME}s"
    log "   Max: ${MAX_SHUTDOWN_TIME}s"
    log ""
    log "${BLUE}Log Files:${NC}"
    log "   Main: $LOG_FILE"
    log "   Sutradhar: /tmp/sutradhar-stress.log"
    log "   Optimus: /tmp/optimus-stress.log"
    log "   Masterbolt: /tmp/masterbolt-stress.log"
    
    # Save results
    cat > "$RESULTS_FILE" << EOF
Stress Test Results - $(date)
================================
Total Cycles: $TOTAL_CYCLES
Successful: $SUCCESSFUL_CYCLES
Failed: $FAILED_CYCLES
Success Rate: ${success_rate}%

Startup Times:
  Average: ${avg_startup}s
  Min: ${MIN_STARTUP_TIME}s
  Max: ${MAX_STARTUP_TIME}s

Shutdown Times:
  Average: ${avg_shutdown}s
  Min: ${MIN_SHUTDOWN_TIME}s
  Max: ${MAX_SHUTDOWN_TIME}s

Log File: $LOG_FILE
EOF
    
    log ""
    log "${GREEN}Results saved to: $RESULTS_FILE${NC}"
}

# Trap to ensure cleanup on exit
trap 'log "Interrupted, cleaning up..."; stop_services > /dev/null 2>&1; exit 1' INT TERM

# Run the test
main

