/**
 * Timeout Configuration
 * 
 * Defines timeout values for different operation types to prevent hanging requests.
 * All timeouts are in milliseconds.
 */

export const TIMEOUT_CONFIG = {
  // Database operations
  CONVEX_QUERY: 10000,        // 10 seconds - Read operations
  CONVEX_MUTATION: 15000,      // 15 seconds - Write operations
  MONGODB_QUERY: 10000,        // 10 seconds - Read operations
  MONGODB_WRITE: 15000,        // 15 seconds - Write operations
  MONGODB_TRANSACTION: 30000,  // 30 seconds - Transactions
  
  // External API calls
  LLM_AGENT: 60000,            // 60 seconds - LLM calls can be slow
  RETRIEVAL_AGENT: 20000,      // 20 seconds - Vector search
  ACTION_AGENT: 30000,         // 30 seconds - External actions (GitHub, Slack, etc.)
  EMAIL_AGENT: 15000,          // 15 seconds - Email sending
  VOICE_AGENT: 25000,           // 25 seconds - Voice operations (10s recording + 15s processing/transcription)
  OCR_AGENT: 45000,            // 45 seconds - OCR can be slow for large images
  
  // Sutradhar orchestrator
  SUTRADHAR_EXECUTE: 120000,   // 120 seconds - Agent execution (includes LLM time)
  SUTRADHAR_REGISTER: 10000,    // 10 seconds - Agent registration
  SUTRADHAR_HEALTH: 5000,       // 5 seconds - Health checks
  
  // HTTP requests
  HTTP_REQUEST: 30000,         // 30 seconds - General HTTP requests
  HTTP_DOWNLOAD: 60000,        // 60 seconds - File downloads
  
  // Default fallback
  DEFAULT: 30000,              // 30 seconds - Default timeout
} as const;

/**
 * Create a timeout promise that rejects after the specified duration
 */
export function createTimeoutPromise<T>(
  timeoutMs: number,
  operation: string
): Promise<T> {
  return new Promise<T>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Operation "${operation}" timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
}

/**
 * Wrap a promise with a timeout
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operation: string
): Promise<T> {
  return Promise.race([
    promise,
    createTimeoutPromise<T>(timeoutMs, operation)
  ]);
}

/**
 * Get timeout value for an operation type
 */
export function getTimeout(operation: keyof typeof TIMEOUT_CONFIG): number {
  return TIMEOUT_CONFIG[operation] || TIMEOUT_CONFIG.DEFAULT;
}

