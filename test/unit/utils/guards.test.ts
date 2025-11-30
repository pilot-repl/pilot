import { describe, expect, it } from 'vitest';
import {
  hasProperties,
  hasProperty,
  isArray,
  isArrayOf,
  isBoolean,
  isDefined,
  isError,
  isFunction,
  isInteger,
  isNonEmptyString,
  isNonNegativeNumber,
  isNumber,
  isObject,
  isPositiveNumber,
  isPromise,
  isString,
  isValidDate,
} from '../../../src/utils/guards';

describe('Type Guards', () => {
  describe('isDefined', () => {
    it('should return true for defined values', () => {
      expect(isDefined(0)).toBe(true);
      expect(isDefined('')).toBe(true);
      expect(isDefined(false)).toBe(true);
      expect(isDefined([])).toBe(true);
      expect(isDefined({})).toBe(true);
    });

    it('should return false for null and undefined', () => {
      expect(isDefined(null)).toBe(false);
      expect(isDefined(undefined)).toBe(false);
    });

    it('should work as array filter', () => {
      const items = [1, null, 2, undefined, 3];
      const result = items.filter(isDefined);
      expect(result).toEqual([1, 2, 3]);
    });
  });

  describe('isString', () => {
    it('should return true for strings', () => {
      expect(isString('')).toBe(true);
      expect(isString('hello')).toBe(true);
      expect(isString(String('test'))).toBe(true);
    });

    it('should return false for non-strings', () => {
      expect(isString(123)).toBe(false);
      expect(isString(null)).toBe(false);
      expect(isString(undefined)).toBe(false);
      expect(isString({})).toBe(false);
      expect(isString([])).toBe(false);
    });
  });

  describe('isNumber', () => {
    it('should return true for numbers', () => {
      expect(isNumber(0)).toBe(true);
      expect(isNumber(42)).toBe(true);
      expect(isNumber(-1.5)).toBe(true);
      expect(isNumber(Infinity)).toBe(true);
    });

    it('should return false for NaN', () => {
      expect(isNumber(Number.NaN)).toBe(false);
    });

    it('should return false for non-numbers', () => {
      expect(isNumber('123')).toBe(false);
      expect(isNumber(null)).toBe(false);
      expect(isNumber(undefined)).toBe(false);
    });
  });

  describe('isBoolean', () => {
    it('should return true for booleans', () => {
      expect(isBoolean(true)).toBe(true);
      expect(isBoolean(false)).toBe(true);
    });

    it('should return false for non-booleans', () => {
      expect(isBoolean(0)).toBe(false);
      expect(isBoolean(1)).toBe(false);
      expect(isBoolean('true')).toBe(false);
      expect(isBoolean(null)).toBe(false);
    });
  });

  describe('isFunction', () => {
    it('should return true for functions', () => {
      expect(isFunction(() => {})).toBe(true);
      expect(isFunction(function test() {})).toBe(true);
      expect(isFunction(async () => {})).toBe(true);
      expect(isFunction(Array.isArray)).toBe(true);
    });

    it('should return false for non-functions', () => {
      expect(isFunction({})).toBe(false);
      expect(isFunction(null)).toBe(false);
      expect(isFunction('function')).toBe(false);
    });
  });

  describe('isObject', () => {
    it('should return true for plain objects', () => {
      expect(isObject({})).toBe(true);
      expect(isObject({ key: 'value' })).toBe(true);
      expect(isObject(Object.create(null))).toBe(true);
    });

    it('should return false for arrays', () => {
      expect(isObject([])).toBe(false);
      expect(isObject([1, 2, 3])).toBe(false);
    });

    it('should return false for null', () => {
      expect(isObject(null)).toBe(false);
    });

    it('should return false for primitives', () => {
      expect(isObject('string')).toBe(false);
      expect(isObject(123)).toBe(false);
      expect(isObject(undefined)).toBe(false);
    });
  });

  describe('isArray', () => {
    it('should return true for arrays', () => {
      expect(isArray([])).toBe(true);
      expect(isArray([1, 2, 3])).toBe(true);
      expect(isArray(new Array(3))).toBe(true);
    });

    it('should return false for non-arrays', () => {
      expect(isArray({})).toBe(false);
      expect(isArray('array')).toBe(false);
      expect(isArray(null)).toBe(false);
    });
  });

  describe('isArrayOf', () => {
    it('should return true for arrays of correct type', () => {
      expect(isArrayOf([1, 2, 3], isNumber)).toBe(true);
      expect(isArrayOf(['a', 'b'], isString)).toBe(true);
      expect(isArrayOf([], isNumber)).toBe(true);
    });

    it('should return false for mixed arrays', () => {
      expect(isArrayOf([1, '2', 3], isNumber)).toBe(false);
      expect(isArrayOf(['a', 1], isString)).toBe(false);
    });

    it('should return false for non-arrays', () => {
      expect(isArrayOf({}, isNumber)).toBe(false);
      expect(isArrayOf(null, isString)).toBe(false);
    });
  });

  describe('hasProperty', () => {
    it('should return true when property exists', () => {
      const obj = { name: 'test', value: 42 };
      expect(hasProperty(obj, 'name')).toBe(true);
      expect(hasProperty(obj, 'value')).toBe(true);
    });

    it('should return false when property does not exist', () => {
      const obj = { name: 'test' };
      expect(hasProperty(obj, 'missing')).toBe(false);
    });

    it('should return false for non-objects', () => {
      expect(hasProperty(null, 'key')).toBe(false);
      expect(hasProperty('string', 'length')).toBe(false);
      expect(hasProperty(123, 'toString')).toBe(false);
    });

    it('should work with unknown data', () => {
      const data: unknown = { name: 'test' };
      if (hasProperty(data, 'name')) {
        // TypeScript should know 'name' exists
        expect(data.name).toBe('test');
      }
    });
  });

  describe('hasProperties', () => {
    it('should return true when all properties exist', () => {
      const obj = { a: 1, b: 2, c: 3 };
      expect(hasProperties(obj, ['a', 'b'])).toBe(true);
      expect(hasProperties(obj, ['a', 'b', 'c'])).toBe(true);
    });

    it('should return false when any property is missing', () => {
      const obj = { a: 1, b: 2 };
      expect(hasProperties(obj, ['a', 'b', 'c'])).toBe(false);
    });

    it('should return true for empty keys array', () => {
      expect(hasProperties({ a: 1 }, [])).toBe(true);
    });
  });

  describe('isNonEmptyString', () => {
    it('should return true for non-empty strings', () => {
      expect(isNonEmptyString('hello')).toBe(true);
      expect(isNonEmptyString(' ')).toBe(true);
    });

    it('should return false for empty strings', () => {
      expect(isNonEmptyString('')).toBe(false);
    });

    it('should return false for non-strings', () => {
      expect(isNonEmptyString(null)).toBe(false);
      expect(isNonEmptyString(123)).toBe(false);
    });
  });

  describe('isPositiveNumber', () => {
    it('should return true for positive numbers', () => {
      expect(isPositiveNumber(1)).toBe(true);
      expect(isPositiveNumber(0.5)).toBe(true);
      expect(isPositiveNumber(Infinity)).toBe(true);
    });

    it('should return false for zero and negative numbers', () => {
      expect(isPositiveNumber(0)).toBe(false);
      expect(isPositiveNumber(-1)).toBe(false);
    });
  });

  describe('isNonNegativeNumber', () => {
    it('should return true for zero and positive numbers', () => {
      expect(isNonNegativeNumber(0)).toBe(true);
      expect(isNonNegativeNumber(1)).toBe(true);
    });

    it('should return false for negative numbers', () => {
      expect(isNonNegativeNumber(-1)).toBe(false);
      expect(isNonNegativeNumber(-0.5)).toBe(false);
    });
  });

  describe('isInteger', () => {
    it('should return true for integers', () => {
      expect(isInteger(0)).toBe(true);
      expect(isInteger(42)).toBe(true);
      expect(isInteger(-10)).toBe(true);
    });

    it('should return false for floats', () => {
      expect(isInteger(1.5)).toBe(false);
      expect(isInteger(0.1)).toBe(false);
    });

    it('should return false for non-numbers', () => {
      expect(isInteger('42')).toBe(false);
      expect(isInteger(null)).toBe(false);
    });
  });

  describe('isValidDate', () => {
    it('should return true for valid dates', () => {
      expect(isValidDate(new Date())).toBe(true);
      expect(isValidDate(new Date('2024-01-01'))).toBe(true);
    });

    it('should return false for invalid dates', () => {
      expect(isValidDate(new Date('invalid'))).toBe(false);
    });

    it('should return false for non-dates', () => {
      expect(isValidDate('2024-01-01')).toBe(false);
      expect(isValidDate(Date.now())).toBe(false);
    });
  });

  describe('isPromise', () => {
    it('should return true for promises', () => {
      expect(isPromise(Promise.resolve())).toBe(true);
      expect(isPromise(new Promise(() => {}))).toBe(true);
      // Promise-like objects with 'then' method are also detected
      expect(isPromise(Promise.resolve().then(() => {}))).toBe(true);
    });

    it('should return false for non-promises', () => {
      expect(isPromise({})).toBe(false);
      expect(isPromise(null)).toBe(false);
      expect(isPromise(() => {})).toBe(false);
    });
  });

  describe('isError', () => {
    it('should return true for errors', () => {
      expect(isError(new Error('test'))).toBe(true);
      expect(isError(new TypeError('type error'))).toBe(true);
      expect(isError(new SyntaxError('syntax'))).toBe(true);
    });

    it('should return false for non-errors', () => {
      expect(isError({ message: 'not an error' })).toBe(false);
      expect(isError('error string')).toBe(false);
      expect(isError(null)).toBe(false);
    });
  });
});
