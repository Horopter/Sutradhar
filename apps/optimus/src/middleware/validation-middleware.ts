/**
 * Validation Middleware for Express Routes
 * 
 * Provides request validation using the validation utilities
 */

import { Request, Response, NextFunction } from 'express';
import { validateRequest, validateFields, sanitizeObject, schemas, Validator } from '../utils/validation';
import { log } from '../log';

export interface ValidationSchema {
  body?: Record<string, Validator<unknown>>;
  query?: Record<string, Validator<unknown>>;
  params?: Record<string, Validator<unknown>>;
}

/**
 * Create validation middleware
 */
export function validate(schema: ValidationSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Validate body
      if (schema.body) {
        const bodyResult = validateFields({
          ...Object.fromEntries(
            Object.entries(schema.body).map(([key, validator]) => [
              key,
              { value: (req.body as Record<string, unknown>)[key], validator },
            ])
          ),
        });

        if (!bodyResult.valid) {
          res.status(400).json({
            ok: false,
            error: 'Validation failed',
            errors: bodyResult.errors,
          });
          return;
        }

        // Sanitize body
        req.body = sanitizeObject(req.body);
      }

      // Validate query parameters
      if (schema.query) {
        const queryResult = validateFields({
          ...Object.fromEntries(
            Object.entries(schema.query).map(([key, validator]) => [
              key,
              { value: (req.query as Record<string, unknown>)[key], validator },
            ])
          ),
        });

        if (!queryResult.valid) {
          res.status(400).json({
            ok: false,
            error: 'Query validation failed',
            errors: queryResult.errors,
          });
          return;
        }
      }

      // Validate route parameters
      if (schema.params) {
        const paramsResult = validateFields({
          ...Object.fromEntries(
            Object.entries(schema.params).map(([key, validator]) => [
              key,
              { value: (req.params as Record<string, unknown>)[key], validator },
            ])
          ),
        });

        if (!paramsResult.valid) {
          res.status(400).json({
            ok: false,
            error: 'Parameter validation failed',
            errors: paramsResult.errors,
          });
          return;
        }
      }

      next();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('Validation middleware error', { error: errorMessage });
      res.status(500).json({
        ok: false,
        error: 'Validation error',
      });
    }
  };
}

/**
 * Request size limit middleware
 */
export function requestSizeLimit(maxSize: number = 10 * 1024 * 1024) { // 10MB default
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = req.headers['content-length'];
    if (contentLength && parseInt(contentLength, 10) > maxSize) {
      res.status(413).json({
        ok: false,
        error: `Request body too large. Maximum size: ${maxSize / 1024 / 1024}MB`,
      });
      return;
    }
    next();
  };
}

