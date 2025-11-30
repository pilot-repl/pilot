/**
 * Result utilities for functional error handling
 *
 * Re-exports neverthrow types and adds convenience helpers
 *
 * @packageDocumentation
 */

export type { Err, Ok } from 'neverthrow';
// Re-export core neverthrow types and functions
export {
  err,
  errAsync,
  fromPromise,
  fromSafePromise,
  fromThrowable,
  ok,
  okAsync,
  Result,
  ResultAsync,
  safeTry,
} from 'neverthrow';

/**
 * Wraps a synchronous function that may throw and returns a Result
 *
 * @param fn - The function to wrap
 * @param mapError - Optional function to map caught errors
 * @returns Result with the return value or error
 *
 * @example
 * ```ts
 * const result = tryCatch(
 *   () => JSON.parse(jsonString),
 *   (e) => new ParseError(e.message)
 * );
 * ```
 */
export const tryCatch = <T, E>(fn: () => T, mapError?: (error: unknown) => E): Result<T, E> => {
  const { ok, err } = require('neverthrow') as typeof import('neverthrow');
  try {
    return ok(fn());
  } catch (error) {
    if (mapError) {
      return err(mapError(error));
    }
    return err(error as E);
  }
};

/**
 * Wraps an async function that may throw and returns a ResultAsync
 *
 * @param fn - The async function to wrap
 * @param mapError - Optional function to map caught errors
 * @returns ResultAsync with the return value or error
 *
 * @example
 * ```ts
 * const result = await tryCatchAsync(
 *   async () => await fetchData(),
 *   (e) => new NetworkError(e.message)
 * );
 * ```
 */
export const tryCatchAsync = <T, E>(
  fn: () => Promise<T>,
  mapError?: (error: unknown) => E,
): ResultAsync<T, E> => {
  const { ResultAsync } = require('neverthrow') as typeof import('neverthrow');
  return ResultAsync.fromPromise(fn(), (error) => (mapError ? mapError(error) : (error as E)));
};

// Import Result type for the helper functions
import type { Result, ResultAsync } from 'neverthrow';

/**
 * Combines multiple Results into a single Result containing an array
 * Short-circuits on first error
 *
 * @param results - Array of Results to combine
 * @returns Result containing array of success values or first error
 */
export const combineResults = <T, E>(results: readonly Result<T, E>[]): Result<readonly T[], E> => {
  const { Result } = require('neverthrow') as typeof import('neverthrow');
  return Result.combine(results as Result<T, E>[]);
};

/**
 * Combines multiple ResultAsyncs into a single ResultAsync containing an array
 * Short-circuits on first error
 *
 * @param results - Array of ResultAsyncs to combine
 * @returns ResultAsync containing array of success values or first error
 */
export const combineResultsAsync = <T, E>(
  results: readonly ResultAsync<T, E>[],
): ResultAsync<readonly T[], E> => {
  const { ResultAsync } = require('neverthrow') as typeof import('neverthrow');
  return ResultAsync.combine(results as ResultAsync<T, E>[]);
};

/**
 * Type helper to extract the Ok type from a Result
 */
export type UnwrapOk<R> = R extends Result<infer T, unknown> ? T : never;

/**
 * Type helper to extract the Err type from a Result
 */
export type UnwrapErr<R> = R extends Result<unknown, infer E> ? E : never;
