/**
 * Async utilities for common asynchronous operations
 *
 * @packageDocumentation
 */

import { err, ok, type Result } from './result';

/**
 * Returns a promise that resolves after the specified delay
 *
 * @param ms - Delay in milliseconds
 * @returns Promise that resolves after the delay
 *
 * @example
 * ```ts
 * await delay(1000); // Wait 1 second
 * console.log('Done!');
 * ```
 */
export const delay = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Timeout error returned when an operation exceeds the time limit
 */
export interface TimeoutError {
  readonly type: 'timeout';
  readonly message: string;
  readonly timeoutMs: number;
}

/**
 * Wraps a promise with a timeout, returning a Result
 *
 * @param promise - The promise to wrap
 * @param ms - Timeout in milliseconds
 * @param errorMessage - Optional custom error message
 * @returns Result with the value or timeout error
 *
 * @example
 * ```ts
 * const result = await withTimeout(fetchData(), 5000);
 * if (result.isErr()) {
 *   console.log('Request timed out');
 * }
 * ```
 */
export const withTimeout = <T>(
  promise: Promise<T>,
  ms: number,
  errorMessage?: string,
): Promise<Result<T, TimeoutError>> => {
  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      resolve(
        err({
          type: 'timeout',
          message: errorMessage ?? `Operation timed out after ${ms}ms`,
          timeoutMs: ms,
        }),
      );
    }, ms);

    promise
      .then((value) => {
        clearTimeout(timeoutId);
        resolve(ok(value));
      })
      .catch((error) => {
        clearTimeout(timeoutId);
        // Re-throw non-timeout errors wrapped in Result
        resolve(err(error));
      });
  });
};

/**
 * Options for retry behavior
 */
export interface RetryOptions {
  /** Maximum number of attempts (default: 3) */
  readonly maxAttempts?: number;
  /** Initial delay between retries in ms (default: 100) */
  readonly initialDelay?: number;
  /** Multiplier for exponential backoff (default: 2) */
  readonly backoffMultiplier?: number;
  /** Maximum delay between retries in ms (default: 5000) */
  readonly maxDelay?: number;
  /** Optional function to determine if error is retryable */
  readonly isRetryable?: (error: unknown) => boolean;
  /** Optional callback called before each retry */
  readonly onRetry?: (attempt: number, error: unknown) => void;
}

/**
 * Default retry options
 */
const DEFAULT_RETRY_OPTIONS: Required<Omit<RetryOptions, 'onRetry' | 'isRetryable'>> = {
  maxAttempts: 3,
  initialDelay: 100,
  backoffMultiplier: 2,
  maxDelay: 5000,
};

/**
 * Retry error containing all attempts
 */
export interface RetryError {
  readonly type: 'retry-exhausted';
  readonly message: string;
  readonly attempts: number;
  readonly lastError: unknown;
  readonly errors: readonly unknown[];
}

/**
 * Retries an async function with configurable attempts and exponential backoff
 *
 * @param fn - The async function to retry
 * @param options - Retry configuration options
 * @returns Result with the value or retry error
 *
 * @example
 * ```ts
 * const result = await retry(
 *   () => fetchDataFromApi(),
 *   { maxAttempts: 5, initialDelay: 200 }
 * );
 * ```
 */
export const retry = async <T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<Result<T, RetryError>> => {
  const { maxAttempts, initialDelay, backoffMultiplier, maxDelay } = {
    ...DEFAULT_RETRY_OPTIONS,
    ...options,
  };

  const errors: unknown[] = [];
  let currentDelay = initialDelay;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await fn();
      return ok(result);
    } catch (error) {
      errors.push(error);

      // Check if error is retryable
      if (options.isRetryable && !options.isRetryable(error)) {
        return err({
          type: 'retry-exhausted',
          message: `Non-retryable error on attempt ${attempt}`,
          attempts: attempt,
          lastError: error,
          errors,
        });
      }

      // If this was the last attempt, return error
      if (attempt === maxAttempts) {
        return err({
          type: 'retry-exhausted',
          message: `Failed after ${maxAttempts} attempts`,
          attempts: maxAttempts,
          lastError: error,
          errors,
        });
      }

      // Call onRetry callback if provided
      options.onRetry?.(attempt, error);

      // Wait before next attempt
      await delay(currentDelay);

      // Calculate next delay with exponential backoff
      currentDelay = Math.min(currentDelay * backoffMultiplier, maxDelay);
    }
  }

  // This should never be reached, but TypeScript needs it
  return err({
    type: 'retry-exhausted',
    message: 'Unexpected retry exit',
    attempts: maxAttempts,
    lastError: new Error('Unexpected'),
    errors,
  });
};

/**
 * Executes promises in sequence, returning results in order
 *
 * @param fns - Array of functions that return promises
 * @returns Array of results in the same order
 *
 * @example
 * ```ts
 * const results = await sequence([
 *   () => fetchUser(1),
 *   () => fetchUser(2),
 *   () => fetchUser(3),
 * ]);
 * ```
 */
export const sequence = async <T>(fns: readonly (() => Promise<T>)[]): Promise<readonly T[]> => {
  const results: T[] = [];
  for (const fn of fns) {
    results.push(await fn());
  }
  return results;
};

/**
 * Executes promises in parallel with a concurrency limit
 *
 * @param fns - Array of functions that return promises
 * @param concurrency - Maximum number of concurrent executions
 * @returns Array of results in the same order
 *
 * @example
 * ```ts
 * const results = await parallel(
 *   urls.map(url => () => fetch(url)),
 *   5 // Max 5 concurrent requests
 * );
 * ```
 */
export const parallel = async <T>(
  fns: readonly (() => Promise<T>)[],
  concurrency: number,
): Promise<readonly T[]> => {
  const results: T[] = new Array(fns.length);
  let index = 0;

  const worker = async (): Promise<void> => {
    while (index < fns.length) {
      const currentIndex = index++;
      const fn = fns[currentIndex];
      if (fn) {
        results[currentIndex] = await fn();
      }
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, fns.length) }, () => worker());
  await Promise.all(workers);

  return results;
};

/**
 * Creates a debounced version of an async function
 *
 * @param fn - The async function to debounce
 * @param ms - Debounce delay in milliseconds
 * @returns Debounced function
 */
export const debounceAsync = <T extends (...args: Parameters<T>) => Promise<ReturnType<T>>>(
  fn: T,
  ms: number,
): ((...args: Parameters<T>) => Promise<ReturnType<T>>) => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let pendingPromise: Promise<ReturnType<T>> | undefined;
  let resolvePromise: ((value: ReturnType<T>) => void) | undefined;
  let rejectPromise: ((error: unknown) => void) | undefined;

  return (...args: Parameters<T>): Promise<ReturnType<T>> => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    if (!pendingPromise) {
      pendingPromise = new Promise((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
      });
    }

    timeoutId = setTimeout(() => {
      fn(...args)
        .then((result) => {
          resolvePromise?.(result);
          pendingPromise = undefined;
          resolvePromise = undefined;
          rejectPromise = undefined;
        })
        .catch((error) => {
          rejectPromise?.(error);
          pendingPromise = undefined;
          resolvePromise = undefined;
          rejectPromise = undefined;
        });
    }, ms);

    return pendingPromise;
  };
};
