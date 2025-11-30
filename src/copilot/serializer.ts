/**
 * Copilot Serializer Module
 *
 * Provides serialization functions for Copilot tool outputs.
 * Uses the shared valueFormatter for consistent formatting
 * with complete data - no truncation.
 *
 * @packageDocumentation
 */

import type { Result } from 'neverthrow';
import {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatObject,
  formatPrimitive,
  formatValue,
  getValueType,
} from '../utils/valueFormatter';

/**
 * Serialized value representation for Copilot
 */
export interface SerializedValue {
  /** The formatted string representation */
  readonly formatted: string;
  /** The value type */
  readonly type: string;
  /** Whether the value is an error */
  readonly isError: boolean;
  /** Raw value for JSON-serializable types, undefined otherwise */
  readonly raw?: unknown;
}

/**
 * Serialized result wrapper
 */
export interface SerializedResult<T> {
  /** Whether the operation succeeded */
  readonly success: boolean;
  /** The serialized value (if success) */
  readonly value?: SerializedValue;
  /** Error message (if failure) */
  readonly error?: string;
  /** Error stack trace (if failure) */
  readonly stack?: string;
  /** The raw data (if success and serializable) */
  readonly data?: T;
}

/**
 * Check if a value can be safely JSON serialized
 *
 * @param value - Value to check
 * @returns True if the value can be JSON serialized
 */
const isJsonSerializable = (value: unknown): boolean => {
  if (value === null || value === undefined) {
    return true;
  }
  const type = typeof value;
  if (type === 'string' || type === 'number' || type === 'boolean') {
    return true;
  }
  if (type === 'function' || type === 'symbol' || type === 'bigint') {
    return false;
  }
  if (value instanceof Date || value instanceof RegExp) {
    return false;
  }
  if (value instanceof Map || value instanceof Set) {
    return false;
  }
  if (value instanceof Error) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.every(isJsonSerializable);
  }
  if (type === 'object') {
    try {
      // Check for circular references and non-serializable values
      JSON.stringify(value);
      return true;
    } catch {
      return false;
    }
  }
  return false;
};

/**
 * Serialize a value for Copilot consumption
 *
 * Provides complete value representation with type information
 * and formatted string. No truncation is applied.
 *
 * @param value - Value to serialize
 * @returns Serialized value with complete data
 *
 * @example
 * ```typescript
 * serializeValue(42);
 * // { formatted: '42', type: 'number', isError: false, raw: 42 }
 *
 * serializeValue(new Error('oops'));
 * // { formatted: 'Error: oops\n...', type: 'Error', isError: true }
 * ```
 */
export const serializeValue = (value: unknown): SerializedValue => {
  const type = getValueType(value);
  const isError = value instanceof Error;

  let formatted: string;
  if (isError) {
    formatted = formatError(value as Error, true);
  } else {
    formatted = formatValue(value);
  }

  const result: SerializedValue = {
    formatted,
    type,
    isError,
  };

  // Include raw value if JSON-serializable
  if (isJsonSerializable(value)) {
    return { ...result, raw: value };
  }

  return result;
};

/**
 * Serialize a Result type (from neverthrow) for Copilot
 *
 * @param result - The Result to serialize
 * @returns Serialized result with success/error information
 *
 * @example
 * ```typescript
 * serializeResult(ok({ count: 5 }));
 * // { success: true, value: {...}, data: { count: 5 } }
 *
 * serializeResult(err(new Error('failed')));
 * // { success: false, error: 'failed', stack: '...' }
 * ```
 */
export const serializeResult = <T, E>(result: Result<T, E>): SerializedResult<T> => {
  if (result.isOk()) {
    const value = result.value;
    const serialized = serializeValue(value);

    const output: SerializedResult<T> = {
      success: true,
      value: serialized,
    };

    // Include raw data if serializable
    if (isJsonSerializable(value)) {
      return { ...output, data: value as T };
    }

    return output;
  }

  // Error case
  const error = result.error;
  if (error instanceof Error) {
    return {
      success: false,
      error: error.message,
      stack: cleanStackTrace(error.stack ?? ''),
    };
  }

  // Non-Error error value
  return {
    success: false,
    error: formatValue(error),
  };
};

/**
 * Prepare a tool output for the Copilot agent
 *
 * This is the main entry point for serializing tool outputs.
 * It handles success/error states and provides complete data.
 *
 * @param output - The tool output object
 * @returns Serialized output ready for agent consumption
 *
 * @example
 * ```typescript
 * serializeForAgent({
 *   success: true,
 *   scripts: [{ name: 'test', path: '/path/to/test.ts' }]
 * });
 * // Returns complete serialized output
 * ```
 */
export const serializeForAgent = <T extends { success: boolean }>(output: T): T => {
  // The output is already in the correct format for the agent
  // This function can be extended to add additional processing if needed
  return output;
};

// Re-export core formatting functions for convenience
export {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatObject,
  formatPrimitive,
  formatValue,
  getValueType,
};
