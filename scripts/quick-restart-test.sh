#!/bin/bash

# Quick restart test - runs just 3 cycles to verify everything works

export STRESS_CYCLES=3
exec "$(dirname "$0")/stress-test-restart.sh"

