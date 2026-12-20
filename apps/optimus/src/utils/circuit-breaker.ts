/**
 * Circuit Breaker Pattern Implementation
 * 
 * Prevents cascading failures by:
 * - Opening circuit after failure threshold
 * - Half-open state for testing recovery
 * - Automatic recovery attempts
 * - Configurable thresholds and timeouts
 */

import { log } from '../log';

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerOptions {
  failureThreshold?: number; // Open circuit after N failures
  successThreshold?: number; // Close circuit after N successes (half-open -> closed)
  timeout?: number; // Time to wait before attempting recovery (ms)
  resetTimeout?: number; // Time before attempting to close circuit (ms)
  onStateChange?: (state: CircuitState, error?: unknown) => void;
}

export interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailure?: number;
  lastSuccess?: number;
  totalCalls: number;
  totalFailures: number;
  totalSuccesses: number;
}

/**
 * Circuit Breaker class
 */
export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private successes = 0;
  private lastFailure?: number;
  private lastSuccess?: number;
  private totalCalls = 0;
  private totalFailures = 0;
  private totalSuccesses = 0;
  private resetTimer?: NodeJS.Timeout;

  constructor(
    private name: string,
    private options: CircuitBreakerOptions = {}
  ) {
    const {
      failureThreshold = 5,
      successThreshold = 2,
      timeout = 60000, // 1 minute
      resetTimeout = 30000, // 30 seconds
    } = options;

    this.options = {
      failureThreshold,
      successThreshold,
      timeout,
      resetTimeout,
      ...options,
    };
  }

  /**
   * Execute a function with circuit breaker protection
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalCalls++;

    // Check if circuit should be opened
    if (this.state === 'open') {
      const timeSinceLastFailure = this.lastFailure 
        ? Date.now() - this.lastFailure 
        : Infinity;
      
      if (timeSinceLastFailure < this.options.timeout!) {
        // Circuit is open and timeout hasn't passed
        throw new Error(`Circuit breaker "${this.name}" is OPEN. Too many failures.`);
      }
      
      // Timeout passed, try half-open
      this.setState('half-open');
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error: unknown) {
      this.onFailure(error);
      throw error;
    }
  }

  /**
   * Handle successful execution
   */
  private onSuccess(): void {
    this.lastSuccess = Date.now();
    this.totalSuccesses++;

    if (this.state === 'half-open') {
      this.successes++;
      
      // If we've had enough successes, close the circuit
      if (this.successes >= this.options.successThreshold!) {
        this.setState('closed');
      }
    } else if (this.state === 'closed') {
      // Reset failure count on success
      this.failures = 0;
    }
  }

  /**
   * Handle failed execution
   */
  private onFailure(error: unknown): void {
    this.lastFailure = Date.now();
    this.totalFailures++;
    this.failures++;

    if (this.state === 'half-open') {
      // Failed in half-open, go back to open
      this.setState('open', error);
    } else if (this.state === 'closed') {
      // Check if we've exceeded failure threshold
      if (this.failures >= this.options.failureThreshold!) {
        this.setState('open', error);
      }
    }
  }

  /**
   * Change circuit state
   */
  private setState(newState: CircuitState, error?: unknown): void {
    if (this.state === newState) {
      return;
    }

    const oldState = this.state;
    this.state = newState;

    // Reset counters on state change
    if (newState === 'closed') {
      this.failures = 0;
      this.successes = 0;
      if (this.resetTimer) {
        clearTimeout(this.resetTimer);
        this.resetTimer = undefined;
      }
    } else if (newState === 'half-open') {
      this.successes = 0;
    } else if (newState === 'open') {
      // Schedule attempt to go half-open
      this.resetTimer = setTimeout(() => {
        if (this.state === 'open') {
          this.setState('half-open');
        }
      }, this.options.resetTimeout);
    }

    log.warn('Circuit breaker state changed', {
      name: this.name,
      oldState,
      newState,
      failures: this.failures,
      successes: this.successes,
      error: error instanceof Error ? error.message : undefined,
    });

    // Call state change callback
    if (this.options.onStateChange) {
      this.options.onStateChange(newState, error);
    }
  }

  /**
   * Get current circuit breaker statistics
   */
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailure: this.lastFailure,
      lastSuccess: this.lastSuccess,
      totalCalls: this.totalCalls,
      totalFailures: this.totalFailures,
      totalSuccesses: this.totalSuccesses,
    };
  }

  /**
   * Manually reset circuit breaker
   */
  reset(): void {
    this.setState('closed');
    this.failures = 0;
    this.successes = 0;
    this.lastFailure = undefined;
    this.lastSuccess = undefined;
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
      this.resetTimer = undefined;
    }
  }

  /**
   * Check if circuit is open (will reject requests)
   */
  isOpen(): boolean {
    return this.state === 'open';
  }

  /**
   * Check if circuit is closed (normal operation)
   */
  isClosed(): boolean {
    return this.state === 'closed';
  }

  /**
   * Check if circuit is half-open (testing recovery)
   */
  isHalfOpen(): boolean {
    return this.state === 'half-open';
  }
}

/**
 * Circuit breaker registry for managing multiple breakers
 */
class CircuitBreakerRegistry {
  private breakers = new Map<string, CircuitBreaker>();

  /**
   * Get or create a circuit breaker
   */
  get(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
    if (!this.breakers.has(name)) {
      this.breakers.set(name, new CircuitBreaker(name, options));
    }
    return this.breakers.get(name)!;
  }

  /**
   * Get all circuit breakers
   */
  getAll(): Map<string, CircuitBreaker> {
    return new Map(this.breakers);
  }

  /**
   * Reset a specific circuit breaker
   */
  reset(name: string): void {
    const breaker = this.breakers.get(name);
    if (breaker) {
      breaker.reset();
    }
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }

  /**
   * Get statistics for all circuit breakers
   */
  getStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    for (const [name, breaker] of this.breakers.entries()) {
      stats[name] = breaker.getStats();
    }
    return stats;
  }
}

// Global circuit breaker registry
export const circuitBreakerRegistry = new CircuitBreakerRegistry();

/**
 * Create a circuit breaker wrapper for a function
 */
export function withCircuitBreaker<TArgs extends unknown[], TReturn>(
  name: string,
  fn: (...args: TArgs) => Promise<TReturn>,
  options?: CircuitBreakerOptions
) {
  const breaker = circuitBreakerRegistry.get(name, options);
  
  return async (...args: TArgs): Promise<TReturn> => {
    return breaker.execute(() => fn(...args));
  };
}

