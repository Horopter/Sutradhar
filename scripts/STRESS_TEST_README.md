# Stress Test: Service Restart Resilience

This script tests the resilience of Sutradhar, Optimus, and Masterbolt services by repeatedly shutting them down and restarting them.

## Purpose

- Verify services can restart reliably
- Detect resource leaks (ports, processes, memory)
- Measure startup and shutdown times
- Identify any race conditions or cleanup issues
- Ensure graceful shutdown and startup sequences

## Usage

### Quick Test (3 cycles)
```bash
./scripts/quick-restart-test.sh
```

### Full Stress Test (10 cycles by default)
```bash
./scripts/stress-test-restart.sh
```

### Custom Configuration
```bash
# Run 20 cycles
STRESS_CYCLES=20 ./scripts/stress-test-restart.sh

# Increase timeouts
STARTUP_TIMEOUT=180 SHUTDOWN_TIMEOUT=45 ./scripts/stress-test-restart.sh
```

## What It Tests

1. **Service Startup**
   - Sutradhar (port 3999) - orchestrator
   - Optimus (port 3888) - backend API
   - Masterbolt (port 3777) - frontend

2. **Health Checks**
   - Verifies each service responds to health endpoints
   - Waits for services to be fully ready before proceeding

3. **Graceful Shutdown**
   - Sends SIGTERM first (graceful)
   - Waits for processes to exit
   - Force kills if necessary (SIGKILL)
   - Verifies ports are freed

4. **Resource Cleanup**
   - Checks for port conflicts
   - Verifies processes are terminated
   - Cleans up any stragglers

## Output

The script generates:

1. **Console Output**: Real-time progress with colored status messages
2. **Log File**: `/tmp/stress-test-YYYYMMDD-HHMMSS.log` - Detailed log of all operations
3. **Results File**: `/tmp/stress-test-results.txt` - Summary statistics
4. **Service Logs**:
   - `/tmp/sutradhar-stress.log`
   - `/tmp/optimus-stress.log`
   - `/tmp/masterbolt-stress.log`

## Metrics Tracked

- **Success Rate**: Percentage of successful restart cycles
- **Startup Times**: Average, min, max startup duration
- **Shutdown Times**: Average, min, max shutdown duration
- **Failure Analysis**: Which services failed and when

## Example Output

```
╔══════════════════════════════════════════════════════════╗
║     Stress Test: Service Restart Resilience Test         ║
╚══════════════════════════════════════════════════════════╝

Configuration:
   Cycles: 10
   Startup Timeout: 120s
   Shutdown Timeout: 30s

═══════════════════════════════════════════════════════════
CYCLE 1 of 10
═══════════════════════════════════════════════════════════
Starting all services...
✓ Sutradhar ready (8s)
✓ Optimus ready (12s)
✓ Masterbolt responding
All services started in 45s

Stopping all services...
Services stopped in 5s

═══════════════════════════════════════════════════════════
CYCLE 2 of 10
═══════════════════════════════════════════════════════════
...
```

## Success Criteria

A successful stress test should show:
- ✅ 100% success rate (all cycles complete)
- ✅ Consistent startup times (no significant degradation)
- ✅ Fast shutdown times (< 10s typically)
- ✅ No port conflicts
- ✅ No zombie processes
- ✅ Clean resource cleanup

## Troubleshooting

### Services fail to start
- Check service logs in `/tmp/*-stress.log`
- Verify dependencies are installed
- Check for port conflicts: `lsof -i :3999 :3888 :3777`

### Ports not freeing
- The script will attempt to force kill processes
- Check for zombie processes: `ps aux | grep -E 'sutradhar|optimus|masterbolt'`
- Manually kill: `pkill -9 -f 'sutradhar|optimus|masterbolt'`

### Masterbolt takes too long
- First build can take 60-90 seconds (normal)
- Subsequent builds should be faster
- The script allows up to 90s for Masterbolt

## Integration with CI/CD

You can integrate this into CI/CD pipelines:

```bash
# Fail if success rate < 95%
./scripts/stress-test-restart.sh
SUCCESS_RATE=$(grep "Success Rate" /tmp/stress-test-results.txt | awk '{print $3}' | sed 's/%//')
if (( $(echo "$SUCCESS_RATE < 95" | bc -l) )); then
    echo "Stress test failed: Success rate $SUCCESS_RATE% < 95%"
    exit 1
fi
```

## Notes

- The script uses `set -e` so it will exit on errors
- Interrupt with Ctrl+C to stop gracefully (cleanup will run)
- Services are started in order: Sutradhar → Optimus → Masterbolt
- Services are stopped in reverse order (if possible)
- Each cycle includes a 3-second pause between restarts

