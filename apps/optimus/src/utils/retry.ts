/**
 * Retry utility with exponential backoff and jitter
 * 
 * Implements:
 * - Exponential backoff: delays increase exponentially (2^n * baseDelay)
 * - Jitter: random variation to prevent thundering herd
 * - Max attempts: configurable retry limit
 * - Retryable errors: only retry on specific error types
 */

import { log } from '../log';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number; // milliseconds
  maxDelay?: number; // milliseconds
  jitter?: boolean;
  retryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, error: unknown, delay: number) => void;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  attempts: number;
}

/**
 * Default retryable error checker
 * Retries on network errors, timeouts, and 5xx server errors
 */
function defaultRetryable(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    
    // Network errors
    if (message.includes('network') || 
        message.includes('econnrefused') ||
        message.includes('etimedout') ||
        message.includes('enotfound') ||
        message.includes('eai_again')) {
      return true;
    }
    
    // Timeout errors
    if (message.includes('timeout') || message.includes('timed out')) {
      return true;
    }
  }
  
  // HTTP errors (if error has status property)
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status: number }).status;
    // Retry on 5xx server errors and 429 (rate limit)
    if (status >= 500 || status === 429) {
      return true;
    }
  }
  
  return false;
}

/**
 * Calculate delay with exponential backoff and optional jitter
 */
function calculateDelay(attempt: number, baseDelay: number, maxDelay: number, jitter: boolean): number {
  // Exponential backoff: 2^(attempt-1) * baseDelay
  const exponentialDelay = Math.min(
    baseDelay * Math.pow(2, attempt - 1),
    maxDelay
  );
  
  if (!jitter) {
    return exponentialDelay;
  }
  
  // Add jitter: random value between 0 and 25% of delay
  const jitterAmount = exponentialDelay * 0.25 * Math.random();
  return Math.floor(exponentialDelay + jitterAmount);
}

/**
 * Retry a function with exponential backoff and jitter
 * 
 * @param fn Function to retry
 * @param options Retry configuration
 * @returns Promise with result or error
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<RetryResult<T>> {
  const {
    maxAttempts = 3,
    baseDelay = 1000, // 1 second
    maxDelay = 30000, // 30 seconds
    jitter = true,
    retryable = defaultRetryable,
    onRetry,
  } = options;

  let lastError: unknown;
  let attempts = 0;

  for (attempts = 1; attempts <= maxAttempts; attempts++) {
    try {
      const result = await fn();
      return {
        success: true,
        data: result,
        attempts,
      };
    } catch (error: unknown) {
      lastError = error;
      
      // Don't retry if error is not retryable
      if (!retryable(error)) {
        log.warn('Error not retryable', { 
          error: error instanceof Error ? error.message : String(error),
          attempts 
        });
        break;
      }
      
      // Don't retry on last attempt
      if (attempts >= maxAttempts) {
        break;
      }
      
      // Calculate delay for next attempt
      const delay = calculateDelay(attempts, baseDelay, maxDelay, jitter);
      
      // Call onRetry callback if provided
      if (onRetry) {
        onRetry(attempts, error, delay);
      }
      
      log.warn('Retrying after error', {
        attempt: attempts,
        maxAttempts,
        delay,
        error: error instanceof Error ? error.message : String(error),
      });
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // All attempts failed
  const errorMessage = lastError instanceof Error 
    ? lastError.message 
    : String(lastError);
  
  log.error('All retry attempts failed', {
    attempts,
    maxAttempts,
    error: errorMessage,
  });

  return {
    success: false,
    error: errorMessage,
    attempts,
  };
}

/**
 * Create a retry wrapper for a function
 * Useful for wrapping existing functions
 */
export function withRetry<TArgs extends unknown[], TReturn>(
  fn: (...args: TArgs) => Promise<TReturn>,
  options?: RetryOptions
) {
  return async (...args: TArgs): Promise<TReturn> => {
    const result = await retryWithBackoff(() => fn(...args), options);
    if (!result.success) {
      throw new Error(result.error || 'Retry failed');
    }
    return result.data as TReturn;
  };
}

