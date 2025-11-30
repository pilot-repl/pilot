import { describe, expect, it } from 'vitest';
import {
  formatError,
  formatOutput,
  formatResult,
  formatValue,
} from '../../../src/repl/outputRenderer';
import type { EvalResult, EvalSuccess, EvalError as ReplEvalError } from '../../../src/types/repl';

describe('Output Renderer', () => {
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
        expect(formatValue(-100)).toBe('-100');
        expect(formatValue(0)).toBe('0');
      });

      it('should format booleans', () => {
        expect(formatValue(true)).toBe('true');
        expect(formatValue(false)).toBe('false');
      });

      it('should format strings with quotes', () => {
        expect(formatValue('hello')).toBe('"hello"');
        expect(formatValue('')).toBe('""');
      });

      it('should format bigints', () => {
        expect(formatValue(BigInt(9007199254740991))).toBe('9007199254740991');
      });

      it('should format symbols', () => {
        const result = formatValue(Symbol('test'));
        expect(result).toContain('Symbol');
        expect(result).toContain('test');
      });
    });

    describe('functions', () => {
      it('should format named functions', () => {
        function myFunction() {
          return 1;
        }
        expect(formatValue(myFunction)).toBe('[Function: myFunction]');
      });

      it('should format anonymous functions', () => {
        expect(formatValue(() => {})).toBe('[Function (anonymous)]');
      });

      it('should format arrow functions with names', () => {
        const namedArrow = () => {};
        expect(formatValue(namedArrow)).toBe('[Function: namedArrow]');
      });
    });

    describe('objects', () => {
      it('should format simple objects', () => {
        const result = formatValue({ a: 1, b: 2 });
        expect(result).toContain('a');
        expect(result).toContain('1');
        expect(result).toContain('b');
        expect(result).toContain('2');
      });

      it('should format arrays', () => {
        const result = formatValue([1, 2, 3]);
        expect(result).toContain('1');
        expect(result).toContain('2');
        expect(result).toContain('3');
      });

      it('should format nested objects with high depth', () => {
        const nested = {
          level1: {
            level2: {
              level3: {
                level4: 'deep',
              },
            },
          },
        };
        const result = formatValue(nested);
        expect(result).toContain('level1');
        expect(result).toContain('level2');
        expect(result).toContain('deep');
      });

      it('should format Dates', () => {
        const date = new Date('2024-01-15T12:00:00Z');
        const result = formatValue(date);
        expect(result).toContain('2024');
      });

      it('should format RegExp', () => {
        const result = formatValue(/test/gi);
        expect(result).toContain('test');
      });

      it('should format Maps', () => {
        const map = new Map([['key', 'value']]);
        const result = formatValue(map);
        expect(result).toContain('Map');
      });

      it('should format Sets', () => {
        const set = new Set([1, 2, 3]);
        const result = formatValue(set);
        expect(result).toContain('Set');
      });

      it('should handle circular references', () => {
        const obj: Record<string, unknown> = { a: 1 };
        obj.self = obj;
        const result = formatValue(obj);
        expect(result).toContain('Circular');
      });
    });

    describe('options', () => {
      it('should include type annotation when includeType is true', () => {
        expect(formatValue(42, { includeType: true })).toBe('42 (number)');
        expect(formatValue('hello', { includeType: true })).toBe('"hello" (string)');
        expect(formatValue(null, { includeType: true })).toBe('null (null)');
        expect(formatValue([1, 2], { includeType: true })).toContain('(array[2])');
      });

      it('should not include type annotation by default', () => {
        expect(formatValue(42)).toBe('42');
        expect(formatValue('hello')).toBe('"hello"');
      });
    });

    describe('no truncation', () => {
      it('should NOT truncate long strings', () => {
        const longString = 'x'.repeat(5000);
        const result = formatValue(longString);
        expect(result.length).toBeGreaterThan(5000);
      });

      it('should NOT truncate large arrays', () => {
        const largeArray = Array.from({ length: 200 }, (_, i) => i);
        const result = formatValue(largeArray);
        expect(result).toContain('199');
      });

      it('should NOT truncate deeply nested objects', () => {
        const deep = { a: { b: { c: { d: { e: { f: 'value' } } } } } };
        const result = formatValue(deep);
        expect(result).toContain('value');
      });
    });
  });

  describe('formatError', () => {
    it('should format Error objects', () => {
      const error = new Error('Something went wrong');
      const result = formatError(error);

      expect(result).toContain('Error');
      expect(result).toContain('Something went wrong');
    });

    it('should include stack trace by default', () => {
      const error = new Error('Test error');
      const result = formatError(error);

      expect(result).toContain('Error');
      expect(result).toContain('Test error');
    });

    it('should exclude stack trace when includeStack is false', () => {
      const error = new Error('Test error');
      const result = formatError(error, { includeStack: false });

      expect(result).toBe('Error: Test error');
    });

    it('should format ReplEvalError with line info', () => {
      const evalError: ReplEvalError = {
        type: 'error',
        message: 'Unexpected token',
        line: 5,
        column: 10,
        durationMs: 1,
      };
      const result = formatError(evalError);

      expect(result).toContain('Unexpected token');
      expect(result).toContain('line 5');
      expect(result).toContain('column 10');
    });

    it('should format ReplEvalError without location', () => {
      const evalError: ReplEvalError = {
        type: 'error',
        message: 'Runtime error',
        durationMs: 1,
      };
      const result = formatError(evalError);

      expect(result).toContain('Error');
      expect(result).toContain('Runtime error');
    });

    it('should format ReplEvalError with line only', () => {
      const evalError: ReplEvalError = {
        type: 'error',
        message: 'Syntax error',
        line: 3,
        durationMs: 1,
      };
      const result = formatError(evalError);

      expect(result).toContain('line 3');
      expect(result).not.toContain('column');
    });

    it('should handle custom error types', () => {
      class CustomError extends Error {
        constructor(message: string) {
          super(message);
          this.name = 'CustomError';
        }
      }

      const error = new CustomError('Custom message');
      const result = formatError(error, { includeStack: false });

      expect(result).toBe('CustomError: Custom message');
    });
  });

  describe('formatResult', () => {
    describe('success results', () => {
      it('should format success with value and type', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: 42,
          valueType: 'number',
          displayValue: '42',
          durationMs: 1.5,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('←');
        expect(formatted).toContain('42');
        expect(formatted).toContain('number');
      });

      it('should include duration by default', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: 'hello',
          valueType: 'string',
          displayValue: '"hello"',
          durationMs: 5,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('[5ms]');
      });

      it('should exclude duration when includeDuration is false', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: true,
          valueType: 'boolean',
          displayValue: 'true',
          durationMs: 10,
        };

        const formatted = formatResult(result, { includeDuration: false });

        expect(formatted).not.toContain('ms');
      });

      it('should format duration in seconds for long operations', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: null,
          valueType: 'null',
          displayValue: 'null',
          durationMs: 1500,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('1.50s');
      });

      it('should format sub-millisecond duration', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: undefined,
          valueType: 'undefined',
          displayValue: 'undefined',
          durationMs: 0.5,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('<1ms');
      });

      it('should use custom success prefix', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: 1,
          valueType: 'number',
          displayValue: '1',
          durationMs: 1,
        };

        const formatted = formatResult(result, { successPrefix: '>> ' });

        expect(formatted.startsWith('>> ')).toBe(true);
      });

      it('should exclude type when includeType is false', () => {
        const result: EvalSuccess = {
          type: 'success',
          value: 42,
          valueType: 'number',
          displayValue: '42',
          durationMs: 1,
        };

        const formatted = formatResult(result, { includeType: false });

        expect(formatted).not.toContain('(number)');
      });
    });

    describe('error results', () => {
      it('should format error with message', () => {
        const result: ReplEvalError = {
          type: 'error',
          message: 'ReferenceError: x is not defined',
          durationMs: 0.5,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('✖');
        expect(formatted).toContain('x is not defined');
      });

      it('should include duration for errors', () => {
        const result: ReplEvalError = {
          type: 'error',
          message: 'Test error',
          durationMs: 2,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('[2ms]');
      });

      it('should use custom error prefix', () => {
        const result: ReplEvalError = {
          type: 'error',
          message: 'Oops',
          durationMs: 1,
        };

        const formatted = formatResult(result, { errorPrefix: 'ERROR: ' });

        expect(formatted.startsWith('ERROR: ')).toBe(true);
      });

      it('should include location info', () => {
        const result: ReplEvalError = {
          type: 'error',
          message: 'Syntax error',
          line: 10,
          column: 5,
          durationMs: 1,
        };

        const formatted = formatResult(result);

        expect(formatted).toContain('line 10');
        expect(formatted).toContain('column 5');
      });
    });
  });

  describe('formatOutput', () => {
    it('should format value with arrow prefix and type', () => {
      expect(formatOutput(42)).toBe('← 42 (number)');
      expect(formatOutput('hello')).toBe('← "hello" (string)');
      expect(formatOutput(null)).toBe('← null (null)');
      expect(formatOutput(undefined)).toBe('← undefined (undefined)');
    });

    it('should format objects with type', () => {
      const result = formatOutput({ a: 1 });
      expect(result.startsWith('← ')).toBe(true);
      expect(result).toContain('(object)');
    });

    it('should format arrays with length', () => {
      const result = formatOutput([1, 2, 3]);
      expect(result.startsWith('← ')).toBe(true);
      expect(result).toContain('(array[3])');
    });

    it('should format functions', () => {
      function myFn() {}
      const result = formatOutput(myFn);
      expect(result).toContain('[Function: myFn]');
      expect(result).toContain('(function)');
    });
  });

  describe('pure functions', () => {
    it('formatValue should be pure (same input → same output)', () => {
      const obj = { a: 1, b: 2 };
      const result1 = formatValue(obj);
      const result2 = formatValue(obj);

      expect(result1).toBe(result2);
    });

    it('formatError should be pure', () => {
      const error = new Error('Test');
      const result1 = formatError(error, { includeStack: false });
      const result2 = formatError(error, { includeStack: false });

      expect(result1).toBe(result2);
    });

    it('formatResult should be pure', () => {
      const result: EvalResult = {
        type: 'success',
        value: 42,
        valueType: 'number',
        displayValue: '42',
        durationMs: 1,
      };

      const formatted1 = formatResult(result);
      const formatted2 = formatResult(result);

      expect(formatted1).toBe(formatted2);
    });

    it('should not mutate input objects', () => {
      const obj = { a: 1 };
      const original = JSON.stringify(obj);
      formatValue(obj);
      expect(JSON.stringify(obj)).toBe(original);
    });
  });

  describe('edge cases', () => {
    it('should handle empty objects', () => {
      expect(formatValue({})).toContain('{}');
    });

    it('should handle empty arrays', () => {
      expect(formatValue([])).toContain('[]');
    });

    it('should handle NaN', () => {
      expect(formatValue(Number.NaN)).toBe('NaN');
    });

    it('should handle Infinity', () => {
      expect(formatValue(Number.POSITIVE_INFINITY)).toBe('Infinity');
      expect(formatValue(Number.NEGATIVE_INFINITY)).toBe('-Infinity');
    });
  });
});
