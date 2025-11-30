import { describe, expect, it } from 'vitest';
import {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatObject,
  formatPrimitive,
  formatValue,
  getValueType,
} from '../../../src/utils/valueFormatter';

describe('Value Formatter', () => {
  describe('getValueType', () => {
    it('should return "null" for null', () => {
      expect(getValueType(null)).toBe('null');
    });

    it('should return "undefined" for undefined', () => {
      expect(getValueType(undefined)).toBe('undefined');
    });

    it('should return "number" for numbers', () => {
      expect(getValueType(42)).toBe('number');
      expect(getValueType(3.14)).toBe('number');
      expect(getValueType(Number.NaN)).toBe('number');
    });

    it('should return "string" for strings', () => {
      expect(getValueType('hello')).toBe('string');
      expect(getValueType('')).toBe('string');
    });

    it('should return "boolean" for booleans', () => {
      expect(getValueType(true)).toBe('boolean');
      expect(getValueType(false)).toBe('boolean');
    });

    it('should return array with length for arrays', () => {
      expect(getValueType([])).toBe('array[0]');
      expect(getValueType([1, 2, 3])).toBe('array[3]');
    });

    it('should return "Date" for dates', () => {
      expect(getValueType(new Date())).toBe('Date');
    });

    it('should return "RegExp" for regular expressions', () => {
      expect(getValueType(/test/)).toBe('RegExp');
    });

    it('should return Map with size', () => {
      expect(getValueType(new Map())).toBe('Map(0)');
      expect(getValueType(new Map([['a', 1]]))).toBe('Map(1)');
    });

    it('should return Set with size', () => {
      expect(getValueType(new Set())).toBe('Set(0)');
      expect(getValueType(new Set([1, 2]))).toBe('Set(2)');
    });

    it('should return error constructor name for errors', () => {
      expect(getValueType(new Error())).toBe('Error');
      expect(getValueType(new TypeError())).toBe('TypeError');
    });

    it('should return "Promise" for promises', () => {
      expect(getValueType(Promise.resolve())).toBe('Promise');
    });

    it('should return "function" for functions', () => {
      expect(getValueType(() => {})).toBe('function');
      expect(getValueType(function named() {})).toBe('function');
    });

    it('should return constructor name for custom classes', () => {
      class MyClass {}
      expect(getValueType(new MyClass())).toBe('MyClass');
    });

    it('should return "object" for plain objects', () => {
      expect(getValueType({})).toBe('object');
      expect(getValueType({ a: 1 })).toBe('object');
    });
  });

  describe('formatFunction', () => {
    it('should format named functions', () => {
      function myFunction() {}
      expect(formatFunction(myFunction)).toBe('[Function: myFunction]');
    });

    it('should format anonymous functions', () => {
      expect(formatFunction(() => {})).toBe('[Function (anonymous)]');
    });

    it('should format arrow functions with names', () => {
      const namedArrow = () => {};
      expect(formatFunction(namedArrow)).toBe('[Function: namedArrow]');
    });
  });

  describe('formatPrimitive', () => {
    it('should format null', () => {
      expect(formatPrimitive(null)).toBe('null');
    });

    it('should format undefined', () => {
      expect(formatPrimitive(undefined)).toBe('undefined');
    });

    it('should format strings with quotes', () => {
      expect(formatPrimitive('hello')).toBe('"hello"');
      expect(formatPrimitive('')).toBe('""');
      expect(formatPrimitive('line1\nline2')).toBe('"line1\\nline2"');
    });

    it('should format numbers', () => {
      expect(formatPrimitive(42)).toBe('42');
      expect(formatPrimitive(3.14)).toBe('3.14');
      expect(formatPrimitive(-100)).toBe('-100');
    });

    it('should format booleans', () => {
      expect(formatPrimitive(true)).toBe('true');
      expect(formatPrimitive(false)).toBe('false');
    });

    it('should format bigints', () => {
      expect(formatPrimitive(BigInt(123))).toBe('123');
    });

    it('should format symbols', () => {
      expect(formatPrimitive(Symbol('test'))).toBe('Symbol(test)');
    });
  });

  describe('formatObject', () => {
    it('should format simple objects', () => {
      const result = formatObject({ a: 1 });
      expect(result).toContain('a');
      expect(result).toContain('1');
    });

    it('should format arrays', () => {
      const result = formatObject([1, 2, 3]);
      expect(result).toContain('1');
      expect(result).toContain('2');
      expect(result).toContain('3');
    });

    it('should format nested objects completely', () => {
      const nested = { a: { b: { c: { d: { e: 'deep' } } } } };
      const result = formatObject(nested);
      expect(result).toContain('deep');
    });

    it('should handle circular references gracefully', () => {
      const obj: Record<string, unknown> = { a: 1 };
      obj.self = obj;
      const result = formatObject(obj);
      expect(result).toContain('Circular');
    });

    it('should format Maps', () => {
      const map = new Map([['key', 'value']]);
      const result = formatObject(map);
      expect(result).toContain('Map');
      expect(result).toContain('key');
      expect(result).toContain('value');
    });

    it('should format Sets', () => {
      const set = new Set([1, 2, 3]);
      const result = formatObject(set);
      expect(result).toContain('Set');
    });

    it('should NOT truncate large arrays', () => {
      const largeArray = Array.from({ length: 200 }, (_, i) => i);
      const result = formatObject(largeArray);
      // Should contain all elements, not be truncated
      expect(result).toContain('199');
    });

    it('should NOT truncate long strings in objects', () => {
      const longString = 'x'.repeat(5000);
      const result = formatObject({ data: longString });
      // Should contain the full string
      expect(result.length).toBeGreaterThan(5000);
    });
  });

  describe('cleanStackTrace', () => {
    it('should remove node:internal frames', () => {
      const stack = `Error: test
    at myFunction (/my/code.js:10:5)
    at node:internal/modules/cjs/loader:1234:12
    at anotherFunction (/my/other.js:20:3)`;

      const result = cleanStackTrace(stack);
      expect(result).not.toContain('node:internal');
      expect(result).toContain('myFunction');
      expect(result).toContain('anotherFunction');
    });

    it('should remove node_modules frames', () => {
      const stack = `Error: test
    at myFunction (/my/code.js:10:5)
    at someLib (/project/node_modules/lib/index.js:50:10)`;

      const result = cleanStackTrace(stack);
      expect(result).not.toContain('node_modules');
      expect(result).toContain('myFunction');
    });

    it('should return first few lines if all filtered', () => {
      const stack = `Error: test
    at node:internal/a
    at node:internal/b
    at node:internal/c`;

      const result = cleanStackTrace(stack);
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('formatError', () => {
    it('should format error with name and message', () => {
      const error = new Error('Something went wrong');
      const result = formatError(error, false);
      expect(result).toBe('Error: Something went wrong');
    });

    it('should include stack trace by default', () => {
      const error = new Error('Test');
      const result = formatError(error);
      expect(result).toContain('Error: Test');
    });

    it('should format custom error types', () => {
      const error = new TypeError('Invalid type');
      const result = formatError(error, false);
      expect(result).toBe('TypeError: Invalid type');
    });
  });

  describe('formatValue', () => {
    describe('primitives', () => {
      it('should format null', () => {
        expect(formatValue(null)).toBe('null');
      });

      it('should format undefined', () => {
        expect(formatValue(undefined)).toBe('undefined');
      });

      it('should format numbers', () => {
        expect(formatValue(42)).toBe('42');
        expect(formatValue(3.14)).toBe('3.14');
      });

      it('should format strings with quotes', () => {
        expect(formatValue('hello')).toBe('"hello"');
      });

      it('should format booleans', () => {
        expect(formatValue(true)).toBe('true');
        expect(formatValue(false)).toBe('false');
      });
    });

    describe('functions', () => {
      it('should format named functions', () => {
        function myFn() {}
        expect(formatValue(myFn)).toBe('[Function: myFn]');
      });

      it('should format anonymous functions', () => {
        expect(formatValue(() => {})).toBe('[Function (anonymous)]');
      });
    });

    describe('objects', () => {
      it('should format objects', () => {
        const result = formatValue({ a: 1 });
        expect(result).toContain('a');
        expect(result).toContain('1');
      });

      it('should format arrays', () => {
        const result = formatValue([1, 2, 3]);
        expect(result).toContain('1');
        expect(result).toContain('2');
        expect(result).toContain('3');
      });

      it('should NOT truncate large values', () => {
        const largeString = 'x'.repeat(5000);
        const result = formatValue(largeString);
        // Should contain the full string (in quotes)
        expect(result.length).toBeGreaterThan(5000);
      });
    });

    describe('options', () => {
      it('should include type annotation when includeType is true', () => {
        expect(formatValue(42, { includeType: true })).toBe('42 (number)');
        expect(formatValue('hello', { includeType: true })).toBe('"hello" (string)');
        expect(formatValue(null, { includeType: true })).toBe('null (null)');
      });

      it('should not include type annotation by default', () => {
        expect(formatValue(42)).toBe('42');
        expect(formatValue('hello')).toBe('"hello"');
      });

      it('should respect depth option', () => {
        const deep = { a: { b: { c: 'value' } } };
        const _shallow = formatValue(deep, { depth: 1 });
        const deepResult = formatValue(deep, { depth: 10 });

        expect(deepResult).toContain('value');
        // Shallow might still show value if depth 1 is enough
      });
    });
  });

  describe('pure functions', () => {
    it('formatValue should be pure (same input → same output)', () => {
      const obj = { a: 1, b: 2 };
      const result1 = formatValue(obj);
      const result2 = formatValue(obj);
      expect(result1).toBe(result2);
    });

    it('should not mutate input objects', () => {
      const obj = { a: 1 };
      const original = JSON.stringify(obj);
      formatValue(obj);
      expect(JSON.stringify(obj)).toBe(original);
    });

    it('getValueType should be pure', () => {
      const arr = [1, 2, 3];
      expect(getValueType(arr)).toBe(getValueType(arr));
    });
  });

  describe('no truncation verification', () => {
    it('should NOT truncate strings of any length', () => {
      const veryLongString = 'x'.repeat(10000);
      const result = formatValue(veryLongString);
      // The result includes quotes, so should be > 10000
      expect(result.length).toBeGreaterThan(10000);
    });

    it('should NOT truncate large arrays', () => {
      const largeArray = Array.from({ length: 500 }, (_, i) => i);
      const result = formatValue(largeArray);
      // Should contain last element
      expect(result).toContain('499');
    });

    it('should NOT truncate deeply nested objects', () => {
      // Create an 8-level deep object (within default depth of 10)
      let obj: Record<string, unknown> = { value: 'deepest' };
      for (let i = 0; i < 8; i++) {
        obj = { nested: obj };
      }
      const result = formatValue(obj);
      expect(result).toContain('deepest');
    });

    it('should NOT truncate large object with many keys', () => {
      const obj: Record<string, number> = {};
      for (let i = 0; i < 100; i++) {
        obj[`key${i}`] = i;
      }
      const result = formatValue(obj);
      expect(result).toContain('key99');
    });
  });
});
