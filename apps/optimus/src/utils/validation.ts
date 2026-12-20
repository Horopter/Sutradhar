/**
 * Input Validation Utilities
 * 
 * Provides comprehensive validation for API inputs, user data, and configuration
 */

import { log } from '../log';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ValidationRule<T> {
  validate: (value: T) => boolean;
  message: string;
}

/**
 * Validator class for building complex validation rules
 */
export class Validator<T> {
  private rules: ValidationRule<T>[] = [];

  /**
   * Add a validation rule
   */
  rule(validate: (value: T) => boolean, message: string): this {
    this.rules.push({ validate, message });
    return this;
  }

  /**
   * Validate a value against all rules
   */
  validate(value: T): ValidationResult {
    const errors: string[] = [];

    for (const rule of this.rules) {
      if (!rule.validate(value)) {
        errors.push(rule.message);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

/**
 * String validators
 */
export const stringValidators = {
  required: (value: string | null | undefined): boolean => {
    return value !== null && value !== undefined && value.trim().length > 0;
  },
  
  minLength: (min: number) => (value: string): boolean => {
    return value.length >= min;
  },
  
  maxLength: (max: number) => (value: string): boolean => {
    return value.length <= max;
  },
  
  length: (min: number, max: number) => (value: string): boolean => {
    return value.length >= min && value.length <= max;
  },
  
  email: (value: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  },
  
  url: (value: string): boolean => {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  },
  
  uuid: (value: string): boolean => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(value);
  },
  
  alphanumeric: (value: string): boolean => {
    return /^[a-zA-Z0-9]+$/.test(value);
  },
  
  noSpecialChars: (value: string): boolean => {
    return /^[a-zA-Z0-9\s]+$/.test(value);
  },
  
  slug: (value: string): boolean => {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  },
};

/**
 * Number validators
 */
export const numberValidators = {
  required: (value: number | null | undefined): boolean => {
    return value !== null && value !== undefined && !isNaN(value);
  },
  
  min: (min: number) => (value: number): boolean => {
    return value >= min;
  },
  
  max: (max: number) => (value: number): boolean => {
    return value <= max;
  },
  
  range: (min: number, max: number) => (value: number): boolean => {
    return value >= min && value <= max;
  },
  
  integer: (value: number): boolean => {
    return Number.isInteger(value);
  },
  
  positive: (value: number): boolean => {
    return value > 0;
  },
  
  nonNegative: (value: number): boolean => {
    return value >= 0;
  },
};

/**
 * Array validators
 */
export const arrayValidators = {
  required: <T>(value: T[] | null | undefined): boolean => {
    return value !== null && value !== undefined && Array.isArray(value);
  },
  
  minLength: (min: number) => <T>(value: T[]): boolean => {
    return value.length >= min;
  },
  
  maxLength: (max: number) => <T>(value: T[]): boolean => {
    return value.length <= max;
  },
  
  length: (min: number, max: number) => <T>(value: T[]): boolean => {
    return value.length >= min && value.length <= max;
  },
  
  nonEmpty: <T>(value: T[]): boolean => {
    return value.length > 0;
  },
};

/**
 * Object validators
 */
export const objectValidators = {
  required: <T>(value: T | null | undefined): boolean => {
    return value !== null && value !== undefined && typeof value === 'object';
  },
  
  hasKeys: (keys: string[]) => (value: Record<string, unknown>): boolean => {
    return keys.every(key => key in value);
  },
};

/**
 * Common validation schemas
 */
export const schemas = {
  userId: (): Validator<string> => {
    return new Validator<string>()
      .rule(stringValidators.required, 'User ID is required')
      .rule(stringValidators.minLength(1), 'User ID must be at least 1 character')
      .rule(stringValidators.maxLength(100), 'User ID must be at most 100 characters');
  },
  
  email: (): Validator<string> => {
    return new Validator<string>()
      .rule(stringValidators.required, 'Email is required')
      .rule(stringValidators.email, 'Email must be valid')
      .rule(stringValidators.maxLength(255), 'Email must be at most 255 characters');
  },
  
  courseSlug: (): Validator<string> => {
    return new Validator<string>()
      .rule(stringValidators.required, 'Course slug is required')
      .rule(stringValidators.slug, 'Course slug must be a valid slug')
      .rule(stringValidators.minLength(1), 'Course slug must be at least 1 character')
      .rule(stringValidators.maxLength(100), 'Course slug must be at most 100 characters');
  },
  
  lessonId: (): Validator<string> => {
    return new Validator<string>()
      .rule(stringValidators.required, 'Lesson ID is required')
      .rule(stringValidators.minLength(1), 'Lesson ID must be at least 1 character')
      .rule(stringValidators.maxLength(100), 'Lesson ID must be at most 100 characters');
  },
  
  grade: (): Validator<number> => {
    return new Validator<number>()
      .rule(numberValidators.required, 'Grade is required')
      .rule(numberValidators.range(1, 12), 'Grade must be between 1 and 12')
      .rule(numberValidators.integer, 'Grade must be an integer');
  },
  
  age: (): Validator<number> => {
    return new Validator<number>()
      .rule(numberValidators.required, 'Age is required')
      .rule(numberValidators.range(5, 100), 'Age must be between 5 and 100')
      .rule(numberValidators.integer, 'Age must be an integer');
  },
  
  limit: (max: number = 100): Validator<number> => {
    return new Validator<number>()
      .rule((v) => v === undefined || (typeof v === 'number' && !isNaN(v)), 'Limit must be a number if provided')
      .rule((v) => v === undefined || (typeof v === 'number' && v >= 1), 'Limit must be at least 1 if provided')
      .rule((v) => v === undefined || (typeof v === 'number' && v <= max), `Limit must be at most ${max} if provided`)
      .rule((v) => v === undefined || (typeof v === 'number' && Number.isInteger(v)), 'Limit must be an integer if provided');
  },
  
  offset: (): Validator<number> => {
    return new Validator<number>()
      .rule(numberValidators.required, 'Offset is required')
      .rule(numberValidators.nonNegative, 'Offset must be non-negative')
      .rule(numberValidators.integer, 'Offset must be an integer');
  },
};

/**
 * Validate request body against schema
 */
export function validateRequest<T>(
  data: unknown,
  validator: Validator<T>,
  fieldName = 'request'
): { valid: boolean; data?: T; errors: string[] } {
  const result = validator.validate(data as T);
  
  if (!result.valid) {
    log.warn('Validation failed', {
      field: fieldName,
      errors: result.errors,
    });
  }
  
  return {
    valid: result.valid,
    data: result.valid ? (data as T) : undefined,
    errors: result.errors,
  };
}

/**
 * Validate multiple fields
 */
export function validateFields(
  fields: Record<string, { value: unknown; validator: Validator<unknown> }>
): { valid: boolean; errors: Record<string, string[]> } {
  const errors: Record<string, string[]> = {};
  let allValid = true;

  for (const [fieldName, { value, validator }] of Object.entries(fields)) {
    const result = validator.validate(value as never);
    if (!result.valid) {
      errors[fieldName] = result.errors;
      allValid = false;
    }
  }

  return {
    valid: allValid,
    errors,
  };
}

/**
 * Sanitize string input (remove dangerous characters)
 */
export function sanitizeString(input: string, maxLength = 10000): string {
  if (typeof input !== 'string') {
    return '';
  }
  
  // Remove null bytes and control characters (except newlines and tabs)
  let sanitized = input.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
  
  // Truncate to max length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
    log.warn('String truncated during sanitization', { originalLength: input.length, maxLength });
  }
  
  return sanitized;
}

/**
 * Sanitize object (recursively sanitize strings)
 */
export function sanitizeObject<T>(obj: T, maxLength = 10000): T {
  if (typeof obj === 'string') {
    return sanitizeString(obj, maxLength) as T;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, maxLength)) as T;
  }
  
  if (obj !== null && typeof obj === 'object') {
    const sanitized = {} as T;
    for (const [key, value] of Object.entries(obj)) {
      (sanitized as Record<string, unknown>)[key] = sanitizeObject(value, maxLength);
    }
    return sanitized;
  }
  
  return obj;
}

