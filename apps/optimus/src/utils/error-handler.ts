/**
 * Centralized Error Handling Utilities
 * Provides consistent error handling patterns across Optimus
 */

import { log } from '../log';
import { OptimusError } from '../types/common';

/**
 * Safely extract error message from unknown error
 */
export function getErrorMessage(error: unknown, defaultMessage = 'An error occurred'): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return defaultMessage;
}

/**
 * Safely extract error code from unknown error
 */
export function getErrorCode(error: unknown): string | undefined {
  if (error instanceof OptimusError) {
    return error.code;
  }
  if (error && typeof error === 'object' && 'code' in error) {
    return String(error.code);
  }
  return undefined;
}

/**
 * Create a standardized error result
 */
export function createErrorResult(
  error: unknown,
  defaultMessage = 'Operation failed',
  code?: string,
  metadata?: Record<string, unknown>
) {
  const message = getErrorMessage(error, defaultMessage);
  const errorCode = code || getErrorCode(error);
  
  log.error(message, {
    error: message,
    code: errorCode,
    ...metadata,
  });
  
  return {
    success: false as const,
    error: message,
    code: errorCode,
    metadata,
  };
}

/**
 * Wrap async function with error handling
 */
export async function withErrorHandling<T>(
  fn: () => Promise<T>,
  errorMessage = 'Operation failed',
  context?: Record<string, unknown>
): Promise<T> {
  try {
    return await fn();
  } catch (error: unknown) {
    const message = getErrorMessage(error, errorMessage);
    log.error(message, {
      error: message,
      ...context,
    });
    throw new OptimusError(message, getErrorCode(error), 500, context);
  }
}

/**
 * Retry with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  initialDelay = 1000,
  context?: Record<string, unknown>
): Promise<T> {
  let lastError: unknown;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      
      if (attempt === maxRetries) {
        break;
      }
      
      const delay = initialDelay * Math.pow(2, attempt);
      log.warn(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`, {
        attempt: attempt + 1,
        delay,
        error: getErrorMessage(error),
        ...context,
      });
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

/**
 * Timeout wrapper for async operations
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new OptimusError(timeoutMessage, 'TIMEOUT', 408));
      }, timeoutMs);
    }),
  ]);
}

