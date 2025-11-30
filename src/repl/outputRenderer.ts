/**
 * Output renderer module for formatting REPL evaluation results
 *
 * Provides pure functions for formatting values, errors, and results
 * for console display. Uses the shared valueFormatter for core formatting.
 *
 * @packageDocumentation
 */

import type { EvalResult, EvalSuccess, EvalError as ReplEvalError } from '../types/repl';
import {
  cleanStackTrace,
  formatFunction,
  formatValue,
  getValueType,
} from '../utils/valueFormatter';

// Re-export core functions for backward compatibility
export { formatValue, getValueType, formatFunction, cleanStackTrace };

/**
 * Format an error for display with stack trace
 *
 * This version handles both Error objects and ReplEvalError types,
 * adding location information when available.
 *
 * @param error - Error to format (can be Error object or EvalError)
 * @param options - Formatting options
 * @returns Formatted error string
 *
 * @example
 * ```typescript
 * formatError(new Error('Something went wrong'));
 * // 'Error: Something went wrong\n    at ...'
 *
 * formatError({ type: 'error', message: 'Parse error', line: 5 });
 * // 'Error: Parse error (line 5)'
 * ```
 */
export const formatError = (
  error: Error | ReplEvalError,
  options: {
    /** Whether to include stack trace */
    readonly includeStack?: boolean;
  } = {},
): string => {
  const { includeStack = true } = options;

  // Handle ReplEvalError type
  if ('type' in error && error.type === 'error') {
    const evalError = error as ReplEvalError;
    let message = `Error: ${evalError.message}`;

    // Add location info if available
    if (evalError.line !== undefined) {
      message += ` (line ${evalError.line}`;
      if (evalError.column !== undefined) {
        message += `, column ${evalError.column}`;
      }
      message += ')';
    }

    // Add stack if available and requested
    if (includeStack && evalError.stack) {
      const cleanedStack = cleanStackTrace(evalError.stack);
      const stackLines = cleanedStack.split('\n');
      const firstLine = stackLines[0];
      if (stackLines.length > 0 && firstLine && !firstLine.startsWith('Error:')) {
        message += `\n${stackLines.join('\n')}`;
      } else {
        message = stackLines.join('\n');
      }
    }

    return message;
  }

  // Handle regular Error object
  const err = error as Error;
  let message = `${err.name}: ${err.message}`;

  if (includeStack && err.stack) {
    const cleanedStack = cleanStackTrace(err.stack);
    message = cleanedStack;
  }

  return message;
};

/**
 * Format duration in milliseconds for display
 *
 * @param durationMs - Duration in milliseconds
 * @returns Formatted duration string
 */
const formatDuration = (durationMs: number): string => {
  if (durationMs < 1) {
    return '<1ms';
  }
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`;
  }
  return `${(durationMs / 1000).toFixed(2)}s`;
};

/**
 * Format an evaluation result for display
 *
 * @param result - Evaluation result (success or error)
 * @param options - Formatting options
 * @returns Formatted result string with type annotation
 *
 * @example
 * ```typescript
 * formatResult({
 *   type: 'success',
 *   value: 42,
 *   valueType: 'number',
 *   displayValue: '42',
 *   durationMs: 1.5
 * });
 * // '← 42 (number) [2ms]'
 *
 * formatResult({
 *   type: 'error',
 *   message: 'ReferenceError: x is not defined',
 *   durationMs: 0.5
 * });
 * // '✖ Error: ReferenceError: x is not defined [<1ms]'
 * ```
 */
export const formatResult = (
  result: EvalResult,
  options: {
    /** Whether to include duration */
    readonly includeDuration?: boolean;
    /** Whether to include type annotation */
    readonly includeType?: boolean;
    /** Prefix for success results */
    readonly successPrefix?: string;
    /** Prefix for error results */
    readonly errorPrefix?: string;
  } = {},
): string => {
  const {
    includeDuration = true,
    includeType = true,
    successPrefix = '← ',
    errorPrefix = '✖ ',
  } = options;

  if (result.type === 'success') {
    const success = result as EvalSuccess;

    // Format the value with type if requested
    const formatted = formatValue(success.value, {
      includeType,
    });

    // Build result string
    let output = successPrefix + formatted;

    // Add duration if requested
    if (includeDuration) {
      output += ` [${formatDuration(success.durationMs)}]`;
    }

    return output;
  }

  // Error result
  const evalError = result as ReplEvalError;
  const errorMessage = formatError(evalError, { includeStack: true });

  let output = errorPrefix + errorMessage;

  // Add duration if requested
  if (includeDuration) {
    output += ` [${formatDuration(evalError.durationMs)}]`;
  }

  return output;
};

/**
 * Format a value with arrow prefix (for REPL output)
 *
 * @param value - Value to format
 * @returns Formatted string with arrow prefix and type
 */
export const formatOutput = (value: unknown): string => {
  const formatted = formatValue(value, { includeType: true });
  return `← ${formatted}`;
};
