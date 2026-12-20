/**
 * Validation Utility Tests
 * Tests validation schemas and middleware
 */

import { Validator } from '../../src/utils/validation';

describe('Validation Utilities', () => {
  describe('Validator', () => {
    it('should validate string values', () => {
      const validator = new Validator<string>()
        .rule((v) => typeof v === 'string', 'Must be string')
        .rule((v) => v.length > 0, 'Must not be empty');

      expect(validator.validate('test')).toBe(true);
      expect(validator.validate('')).toBe(false);
      expect(validator.validate(null as any)).toBe(false);
    });

    it('should validate number values', () => {
      const validator = new Validator<number>()
        .rule((v) => typeof v === 'number', 'Must be number')
        .rule((v) => v > 0, 'Must be positive');

      expect(validator.validate(5)).toBe(true);
      expect(validator.validate(-1)).toBe(false);
      expect(validator.validate('5' as any)).toBe(false);
    });

    it('should chain multiple rules', () => {
      const validator = new Validator<string>()
        .rule((v) => typeof v === 'string', 'Must be string')
        .rule((v) => v.length >= 3, 'Must be at least 3 characters')
        .rule((v) => v.length <= 10, 'Must be at most 10 characters');

      expect(validator.validate('test')).toBe(true);
      expect(validator.validate('ab')).toBe(false);
      expect(validator.validate('toolongstring')).toBe(false);
    });

    it('should handle optional values', () => {
      const validator = new Validator<string | undefined>()
        .rule((v) => v === undefined || typeof v === 'string', 'Must be string or undefined');

      expect(validator.validate('test')).toBe(true);
      expect(validator.validate(undefined)).toBe(true);
      expect(validator.validate(null as any)).toBe(false);
    });
  });
});

