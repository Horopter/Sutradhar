/**
 * Resilient Client - Combines retry logic and circuit breakers
 * 
 * Provides a unified interface for making resilient external calls
 */

import { retryWithBackoff, RetryOptions } from './retry';
import { withCircuitBreaker, CircuitBreakerOptions } from './circuit-breaker';
import { log } from '../log';

export interface ResilientCallOptions {
  retry?: RetryOptions;
  circuitBreaker?: {
    name: string;
    options?: CircuitBreakerOptions;
  };
}

/**
 * Make a resilient call with both retry and circuit breaker
 */
export async function resilientCall<T>(
  fn: () => Promise<T>,
  options: ResilientCallOptions = {}
): Promise<T> {
  const { retry, circuitBreaker } = options;

  // Wrap function with circuit breaker if specified
  let protectedFn = fn;
  if (circuitBreaker) {
    protectedFn = withCircuitBreaker(
      circuitBreaker.name,
      fn,
      circuitBreaker.options
    );
  }

  // Apply retry logic if specified
  if (retry) {
    const result = await retryWithBackoff(protectedFn, retry);
    if (!result.success) {
      throw new Error(result.error || 'Resilient call failed');
    }
    return result.data as T;
  }

  // Just use circuit breaker or original function
  return protectedFn();
}

/**
 * Create a resilient client wrapper
 */
export function createResilientClient<T extends Record<string, (...args: unknown[]) => Promise<unknown>>>(
  client: T,
  defaultOptions?: ResilientCallOptions
): T {
  const resilientClient = {} as T;

  for (const [key, fn] of Object.entries(client)) {
    if (typeof fn === 'function') {
      resilientClient[key as keyof T] = (async (...args: unknown[]) => {
        return resilientCall(
          () => fn(...args) as Promise<unknown>,
          defaultOptions
        );
      }) as T[keyof T];
    }
  }

  return resilientClient;
}

