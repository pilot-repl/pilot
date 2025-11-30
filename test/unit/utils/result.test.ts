import { describe, expect, it } from 'vitest';
import { err, ok, tryCatch, tryCatchAsync } from '../../../src/utils/result';

describe('Result Utilities', () => {
  describe('ok', () => {
    it('should create a success Result', () => {
      const result = ok(42);

      expect(result.isOk()).toBe(true);
      expect(result.isErr()).toBe(false);
      expect(result._unsafeUnwrap()).toBe(42);
    });

    it('should work with complex types', () => {
      const data = { name: 'test', value: 123 };
      const result = ok(data);

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toEqual(data);
    });
  });

  describe('err', () => {
    it('should create a failure Result', () => {
      const error = new Error('Something went wrong');
      const result = err(error);

      expect(result.isOk()).toBe(false);
      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBe(error);
    });

    it('should work with custom error types', () => {
      interface CustomError {
        readonly code: string;
        readonly message: string;
      }

      const customError: CustomError = { code: 'E001', message: 'Custom error' };
      const result = err(customError);

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toEqual(customError);
    });
  });

  describe('tryCatch', () => {
    it('should return ok for successful function', () => {
      const result = tryCatch(() => JSON.parse('{"name": "test"}'));

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toEqual({ name: 'test' });
    });

    it('should return err for throwing function', () => {
      const result = tryCatch(() => JSON.parse('invalid json'));

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBeInstanceOf(SyntaxError);
    });

    it('should use mapError when provided', () => {
      interface ParseError {
        readonly type: 'parse-error';
        readonly message: string;
      }

      const result = tryCatch<unknown, ParseError>(
        () => JSON.parse('invalid'),
        (e) => ({
          type: 'parse-error',
          message: e instanceof Error ? e.message : 'Unknown error',
        }),
      );

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('parse-error');
      expect(error.message).toContain('JSON');
    });

    it('should handle non-Error throws', () => {
      const result = tryCatch(() => {
        throw 'string error';
      });

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBe('string error');
    });
  });

  describe('tryCatchAsync', () => {
    it('should return ok for successful async function', async () => {
      const result = await tryCatchAsync(async () => {
        return Promise.resolve(42);
      });

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe(42);
    });

    it('should return err for rejecting async function', async () => {
      const error = new Error('Async error');
      const result = await tryCatchAsync(async () => {
        return Promise.reject(error);
      });

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBe(error);
    });

    it('should use mapError when provided', async () => {
      interface NetworkError {
        readonly type: 'network-error';
        readonly status: number;
      }

      const result = await tryCatchAsync<string, NetworkError>(
        async () => Promise.reject(new Error('Network failed')),
        () => ({ type: 'network-error', status: 500 }),
      );

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('network-error');
      expect(error.status).toBe(500);
    });
  });

  describe('Result chaining', () => {
    it('should support map for transforming success values', () => {
      const result = ok(5)
        .map((n) => n * 2)
        .map((n) => n.toString());

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe('10');
    });

    it('should support mapErr for transforming errors', () => {
      const result = err('error').mapErr((e) => `Mapped: ${e}`);

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBe('Mapped: error');
    });

    it('should support andThen for chaining Results', () => {
      const divide = (a: number, b: number) => (b === 0 ? err('Division by zero') : ok(a / b));

      const result = ok(10).andThen((n) => divide(n, 2));

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe(5);
    });

    it('should short-circuit on error with andThen', () => {
      const divide = (a: number, b: number) => (b === 0 ? err('Division by zero') : ok(a / b));

      const result = ok(10)
        .andThen((n) => divide(n, 0))
        .andThen((n) => divide(n, 2)); // This should not be called

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr()).toBe('Division by zero');
    });

    it('should support match for exhaustive handling', () => {
      const successResult = ok(42);
      const errorResult = err('error');

      const successMessage = successResult.match(
        (value) => `Success: ${value}`,
        (error) => `Error: ${error}`,
      );

      const errorMessage = errorResult.match(
        (value) => `Success: ${value}`,
        (error) => `Error: ${error}`,
      );

      expect(successMessage).toBe('Success: 42');
      expect(errorMessage).toBe('Error: error');
    });
  });
});
