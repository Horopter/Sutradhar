/**
 * Error Codes - Standardized error codes for the application
 */

export enum ErrorCode {
  // Generic errors (1000-1999)
  INTERNAL_ERROR = 'ERR_1000',
  NOT_FOUND = 'ERR_1001',
  VALIDATION_ERROR = 'ERR_1002',
  UNAUTHORIZED = 'ERR_1003',
  FORBIDDEN = 'ERR_1004',
  TIMEOUT = 'ERR_1005',
  RATE_LIMIT_EXCEEDED = 'ERR_1006',
  
  // Database errors (2000-2999)
  DATABASE_ERROR = 'ERR_2000',
  DATABASE_CONNECTION_FAILED = 'ERR_2001',
  DATABASE_QUERY_FAILED = 'ERR_2002',
  DATABASE_WRITE_FAILED = 'ERR_2003',
  
  // Agent errors (3000-3999)
  AGENT_ERROR = 'ERR_3000',
  AGENT_NOT_FOUND = 'ERR_3001',
  AGENT_EXECUTION_FAILED = 'ERR_3002',
  AGENT_TIMEOUT = 'ERR_3003',
  
  // User errors (4000-4999)
  USER_NOT_FOUND = 'ERR_4000',
  USER_AUTHENTICATION_FAILED = 'ERR_4001',
  USER_ALREADY_EXISTS = 'ERR_4002',
  
  // Content errors (5000-5999)
  CONTENT_NOT_FOUND = 'ERR_5000',
  CONTENT_INVALID = 'ERR_5001',
  CONTENT_ACCESS_DENIED = 'ERR_5002',
  
  // External service errors (6000-6999)
  EXTERNAL_SERVICE_ERROR = 'ERR_6000',
  EXTERNAL_SERVICE_TIMEOUT = 'ERR_6001',
  EXTERNAL_SERVICE_UNAVAILABLE = 'ERR_6002',
}

export interface ErrorContext {
  requestId?: string;
  userId?: string;
  agentId?: string;
  resourceId?: string;
  [key: string]: unknown;
}

export interface ErrorResponse {
  code: ErrorCode;
  message: string;
  context?: ErrorContext;
  timestamp: number;
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  code: ErrorCode,
  message: string,
  context?: ErrorContext
): ErrorResponse {
  return {
    code,
    message,
    context,
    timestamp: Date.now(),
  };
}

/**
 * Get user-friendly error message
 */
export function getUserFriendlyMessage(code: ErrorCode, originalMessage?: string): string {
  const messages: Record<ErrorCode, string> = {
    [ErrorCode.INTERNAL_ERROR]: 'An internal error occurred. Please try again later.',
    [ErrorCode.NOT_FOUND]: 'The requested resource was not found.',
    [ErrorCode.VALIDATION_ERROR]: 'The provided data is invalid.',
    [ErrorCode.UNAUTHORIZED]: 'You are not authorized to perform this action.',
    [ErrorCode.FORBIDDEN]: 'Access to this resource is forbidden.',
    [ErrorCode.TIMEOUT]: 'The request timed out. Please try again.',
    [ErrorCode.RATE_LIMIT_EXCEEDED]: 'Too many requests. Please try again later.',
    
    [ErrorCode.DATABASE_ERROR]: 'A database error occurred.',
    [ErrorCode.DATABASE_CONNECTION_FAILED]: 'Failed to connect to the database.',
    [ErrorCode.DATABASE_QUERY_FAILED]: 'Database query failed.',
    [ErrorCode.DATABASE_WRITE_FAILED]: 'Failed to write to the database.',
    
    [ErrorCode.AGENT_ERROR]: 'An agent error occurred.',
    [ErrorCode.AGENT_NOT_FOUND]: 'The requested agent was not found.',
    [ErrorCode.AGENT_EXECUTION_FAILED]: 'Agent execution failed.',
    [ErrorCode.AGENT_TIMEOUT]: 'Agent execution timed out.',
    
    [ErrorCode.USER_NOT_FOUND]: 'User not found.',
    [ErrorCode.USER_AUTHENTICATION_FAILED]: 'Authentication failed.',
    [ErrorCode.USER_ALREADY_EXISTS]: 'User already exists.',
    
    [ErrorCode.CONTENT_NOT_FOUND]: 'Content not found.',
    [ErrorCode.CONTENT_INVALID]: 'Invalid content.',
    [ErrorCode.CONTENT_ACCESS_DENIED]: 'Access to this content is denied.',
    
    [ErrorCode.EXTERNAL_SERVICE_ERROR]: 'An external service error occurred.',
    [ErrorCode.EXTERNAL_SERVICE_TIMEOUT]: 'External service timed out.',
    [ErrorCode.EXTERNAL_SERVICE_UNAVAILABLE]: 'External service is unavailable.',
  };
  
  return originalMessage || messages[code] || 'An error occurred.';
}

