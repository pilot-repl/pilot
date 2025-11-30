import { describe, expect, it, vi } from 'vitest';
import { delay, parallel, retry, sequence, withTimeout } from '../../../src/utils/async';

describe('Async Utilities', () => {
  describe('delay', () => {
    it('should resolve after specified time', async () => {
      const start = Date.now();
      await delay(50);
      const elapsed = Date.now() - start;

      // Allow some tolerance for timing
      expect(elapsed).toBeGreaterThanOrEqual(45);
      expect(elapsed).toBeLessThan(100);
    });

    it('should resolve immediately for 0ms', async () => {
      const start = Date.now();
      await delay(0);
      const elapsed = Date.now() - start;

      expect(elapsed).toBeLessThan(50);
    });
  });

  describe('withTimeout', () => {
    it('should succeed when promise resolves before timeout', async () => {
      const fastPromise = delay(10).then(() => 'success');
      const result = await withTimeout(fastPromise, 100);

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe('success');
    });

    it('should fail when promise takes longer than timeout', async () => {
      const slowPromise = delay(200).then(() => 'success');
      const result = await withTimeout(slowPromise, 50);

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('timeout');
      expect(error.timeoutMs).toBe(50);
    });

    it('should use custom error message when provided', async () => {
      const slowPromise = delay(100).then(() => 'success');
      const result = await withTimeout(slowPromise, 10, 'Custom timeout message');

      expect(result.isErr()).toBe(true);
      expect(result._unsafeUnwrapErr().message).toBe('Custom timeout message');
    });

    it('should handle promise rejection', async () => {
      const failingPromise = Promise.reject(new Error('Failure'));
      const result = await withTimeout(failingPromise, 100);

      expect(result.isErr()).toBe(true);
    });
  });

  describe('retry', () => {
    it('should succeed on first attempt if function succeeds', async () => {
      const fn = vi.fn().mockResolvedValue('success');
      const result = await retry(fn, { maxAttempts: 3 });

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry and succeed after initial failures', async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');

      const result = await retry(fn, {
        maxAttempts: 5,
        initialDelay: 10,
      });

      expect(result.isOk()).toBe(true);
      expect(result._unsafeUnwrap()).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should fail after exhausting all attempts', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('Always fails'));

      const result = await retry(fn, {
        maxAttempts: 3,
        initialDelay: 10,
      });

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('retry-exhausted');
      expect(error.attempts).toBe(3);
      expect(error.errors).toHaveLength(3);
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should call onRetry callback before each retry', async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');

      const onRetry = vi.fn();

      await retry(fn, {
        maxAttempts: 5,
        initialDelay: 10,
        onRetry,
      });

      expect(onRetry).toHaveBeenCalledTimes(2);
      expect(onRetry).toHaveBeenNthCalledWith(1, 1, expect.any(Error));
      expect(onRetry).toHaveBeenNthCalledWith(2, 2, expect.any(Error));
    });

    it('should stop retrying for non-retryable errors', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('Non-retryable'));

      const result = await retry(fn, {
        maxAttempts: 5,
        initialDelay: 10,
        isRetryable: () => false,
      });

      expect(result.isErr()).toBe(true);
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should respect backoff multiplier', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('Fails'));
      const start = Date.now();

      await retry(fn, {
        maxAttempts: 3,
        initialDelay: 20,
        backoffMultiplier: 2,
      });

      const elapsed = Date.now() - start;
      // Should wait: 20ms + 40ms = 60ms minimum
      expect(elapsed).toBeGreaterThanOrEqual(50);
    });

    it('should respect maxDelay cap', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('Fails'));
      const start = Date.now();

      await retry(fn, {
        maxAttempts: 4,
        initialDelay: 50,
        backoffMultiplier: 10,
        maxDelay: 60, // Cap at 60ms
      });

      const elapsed = Date.now() - start;
      // Delays: 50 + 60 + 60 = 170ms (capped at maxDelay)
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('sequence', () => {
    it('should execute functions in order', async () => {
      const order: number[] = [];
      const fns = [
        async () => {
          order.push(1);
          return 'a';
        },
        async () => {
          order.push(2);
          return 'b';
        },
        async () => {
          order.push(3);
          return 'c';
        },
      ];

      const results = await sequence(fns);

      expect(order).toEqual([1, 2, 3]);
      expect(results).toEqual(['a', 'b', 'c']);
    });

    it('should handle empty array', async () => {
      const results = await sequence([]);
      expect(results).toEqual([]);
    });

    it('should propagate errors', async () => {
      const fns = [async () => 'a', async () => Promise.reject(new Error('fail')), async () => 'c'];

      await expect(sequence(fns)).rejects.toThrow('fail');
    });
  });

  describe('parallel', () => {
    it('should execute functions concurrently', async () => {
      const startTimes: number[] = [];
      const start = Date.now();

      const fns = [
        async () => {
          startTimes.push(Date.now() - start);
          await delay(50);
          return 'a';
        },
        async () => {
          startTimes.push(Date.now() - start);
          await delay(50);
          return 'b';
        },
        async () => {
          startTimes.push(Date.now() - start);
          await delay(50);
          return 'c';
        },
      ];

      const results = await parallel(fns, 3);

      // All should start nearly simultaneously
      expect(startTimes.every((t) => t < 30)).toBe(true);
      expect(results).toEqual(['a', 'b', 'c']);
    });

    it('should respect concurrency limit', async () => {
      let concurrent = 0;
      let maxConcurrent = 0;

      const fns = Array.from({ length: 6 }, (_, i) => async () => {
        concurrent++;
        maxConcurrent = Math.max(maxConcurrent, concurrent);
        await delay(30);
        concurrent--;
        return i;
      });

      const results = await parallel(fns, 2);

      expect(maxConcurrent).toBe(2);
      expect(results).toEqual([0, 1, 2, 3, 4, 5]);
    });

    it('should handle empty array', async () => {
      const results = await parallel([], 5);
      expect(results).toEqual([]);
    });

    it('should preserve order despite different completion times', async () => {
      const fns = [
        async () => {
          await delay(60);
          return 'slow';
        },
        async () => {
          await delay(10);
          return 'fast';
        },
        async () => {
          await delay(30);
          return 'medium';
        },
      ];

      const results = await parallel(fns, 3);

      expect(results).toEqual(['slow', 'fast', 'medium']);
    });
  });
});
