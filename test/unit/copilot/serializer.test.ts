import { err, ok } from 'neverthrow';
import { describe, expect, it } from 'vitest';
import {
  serializeForAgent,
  serializeResult,
  serializeValue,
} from '../../../src/copilot/serializer';

describe('Copilot Serializer', () => {
  describe('serializeValue', () => {
    describe('primitives', () => {
      it('should serialize null', () => {
        const result = serializeValue(null);
        expect(result.formatted).toBe('null');
        expect(result.type).toBe('null');
        expect(result.isError).toBe(false);
        expect(result.raw).toBe(null);
      });

      it('should serialize undefined', () => {
        const result = serializeValue(undefined);
        expect(result.formatted).toBe('undefined');
        expect(result.type).toBe('undefined');
        expect(result.isError).toBe(false);
        expect(result.raw).toBe(undefined);
      });

      it('should serialize numbers', () => {
        const result = serializeValue(42);
        expect(result.formatted).toBe('42');
        expect(result.type).toBe('number');
        expect(result.isError).toBe(false);
        expect(result.raw).toBe(42);
      });

      it('should serialize strings', () => {
        const result = serializeValue('hello');
        expect(result.formatted).toBe('"hello"');
        expect(result.type).toBe('string');
        expect(result.isError).toBe(false);
        expect(result.raw).toBe('hello');
      });

      it('should serialize booleans', () => {
        const result = serializeValue(true);
        expect(result.formatted).toBe('true');
        expect(result.type).toBe('boolean');
        expect(result.isError).toBe(false);
        expect(result.raw).toBe(true);
      });
    });

    describe('objects and arrays', () => {
      it('should serialize objects', () => {
        const obj = { a: 1, b: 2 };
        const result = serializeValue(obj);
        expect(result.formatted).toContain('a');
        expect(result.formatted).toContain('1');
        expect(result.type).toBe('object');
        expect(result.isError).toBe(false);
        expect(result.raw).toEqual(obj);
      });

      it('should serialize arrays', () => {
        const arr = [1, 2, 3];
        const result = serializeValue(arr);
        expect(result.formatted).toContain('1');
        expect(result.type).toBe('array[3]');
        expect(result.isError).toBe(false);
        expect(result.raw).toEqual(arr);
      });

      it('should handle nested objects', () => {
        const nested = { a: { b: { c: 'deep' } } };
        const result = serializeValue(nested);
        expect(result.formatted).toContain('deep');
        expect(result.raw).toEqual(nested);
      });
    });

    describe('non-serializable values', () => {
      it('should handle functions without raw value', () => {
        const fn = () => {};
        const result = serializeValue(fn);
        expect(result.formatted).toContain('Function');
        expect(result.type).toBe('function');
        expect(result.isError).toBe(false);
        expect(result.raw).toBeUndefined();
      });

      it('should handle symbols without raw value', () => {
        const sym = Symbol('test');
        const result = serializeValue(sym);
        expect(result.formatted).toContain('Symbol');
        expect(result.type).toBe('symbol');
        expect(result.raw).toBeUndefined();
      });

      it('should handle Maps without raw value', () => {
        const map = new Map([['key', 'value']]);
        const result = serializeValue(map);
        expect(result.formatted).toContain('Map');
        expect(result.type).toBe('Map(1)');
        expect(result.raw).toBeUndefined();
      });

      it('should handle circular references', () => {
        const obj: Record<string, unknown> = { a: 1 };
        obj.self = obj;
        const result = serializeValue(obj);
        expect(result.formatted).toContain('Circular');
        expect(result.raw).toBeUndefined();
      });
    });

    describe('errors', () => {
      it('should serialize Error objects', () => {
        const error = new Error('Something went wrong');
        const result = serializeValue(error);
        expect(result.formatted).toContain('Error');
        expect(result.formatted).toContain('Something went wrong');
        expect(result.type).toBe('Error');
        expect(result.isError).toBe(true);
        expect(result.raw).toBeUndefined();
      });

      it('should serialize TypeError', () => {
        const error = new TypeError('Invalid type');
        const result = serializeValue(error);
        expect(result.formatted).toContain('TypeError');
        expect(result.type).toBe('TypeError');
        expect(result.isError).toBe(true);
      });
    });
  });

  describe('serializeResult', () => {
    describe('success cases', () => {
      it('should serialize ok result with primitive', () => {
        const result = serializeResult(ok(42));
        expect(result.success).toBe(true);
        expect(result.value?.formatted).toBe('42');
        expect(result.value?.type).toBe('number');
        expect(result.data).toBe(42);
        expect(result.error).toBeUndefined();
      });

      it('should serialize ok result with object', () => {
        const data = { count: 5, items: ['a', 'b'] };
        const result = serializeResult(ok(data));
        expect(result.success).toBe(true);
        expect(result.value?.type).toBe('object');
        expect(result.data).toEqual(data);
      });

      it('should serialize ok result with non-serializable value', () => {
        const fn = () => 'test';
        const result = serializeResult(ok(fn));
        expect(result.success).toBe(true);
        expect(result.value?.type).toBe('function');
        expect(result.data).toBeUndefined();
      });
    });

    describe('error cases', () => {
      it('should serialize err result with Error', () => {
        const error = new Error('Operation failed');
        const result = serializeResult(err(error));
        expect(result.success).toBe(false);
        expect(result.error).toBe('Operation failed');
        expect(result.stack).toBeDefined();
        expect(result.value).toBeUndefined();
      });

      it('should serialize err result with non-Error value', () => {
        const result = serializeResult(err('string error'));
        expect(result.success).toBe(false);
        expect(result.error).toBe('"string error"');
        expect(result.stack).toBeUndefined();
      });

      it('should clean stack trace in error', () => {
        const error = new Error('Test');
        const result = serializeResult(err(error));
        expect(result.stack).not.toContain('node_modules');
      });
    });
  });

  describe('serializeForAgent', () => {
    it('should pass through success output', () => {
      const output = {
        success: true as const,
        scripts: [{ name: 'test' }],
      };
      const result = serializeForAgent(output);
      expect(result).toEqual(output);
    });

    it('should pass through error output', () => {
      const output = {
        success: false as const,
        error: 'Something went wrong',
      };
      const result = serializeForAgent(output);
      expect(result).toEqual(output);
    });

    it('should preserve all properties', () => {
      const output = {
        success: true as const,
        sessionId: 'abc123',
        isNewSession: true,
        variables: ['a', 'b'],
      };
      const result = serializeForAgent(output);
      expect(result.sessionId).toBe('abc123');
      expect(result.isNewSession).toBe(true);
      expect(result.variables).toEqual(['a', 'b']);
    });
  });

  describe('no truncation verification', () => {
    it('should NOT truncate large strings in serialization', () => {
      const largeString = 'x'.repeat(10000);
      const result = serializeValue(largeString);
      expect(result.formatted.length).toBeGreaterThan(10000);
      expect(result.raw).toBe(largeString);
    });

    it('should NOT truncate large arrays in serialization', () => {
      const largeArray = Array.from({ length: 500 }, (_, i) => i);
      const result = serializeValue(largeArray);
      expect(result.formatted).toContain('499');
      expect(result.raw).toEqual(largeArray);
    });

    it('should NOT truncate deeply nested objects', () => {
      // Create an 8-level deep object (within default depth of 10)
      let obj: Record<string, unknown> = { value: 'deepest' };
      for (let i = 0; i < 8; i++) {
        obj = { nested: obj };
      }
      const result = serializeValue(obj);
      expect(result.formatted).toContain('deepest');
    });
  });

  describe('pure functions', () => {
    it('serializeValue should be pure', () => {
      const obj = { a: 1 };
      const result1 = serializeValue(obj);
      const result2 = serializeValue(obj);
      expect(result1.formatted).toBe(result2.formatted);
      expect(result1.type).toBe(result2.type);
    });

    it('should not mutate input objects', () => {
      const obj = { a: 1, b: 2 };
      const original = JSON.stringify(obj);
      serializeValue(obj);
      expect(JSON.stringify(obj)).toBe(original);
    });
  });
});
