/**
 * Value formatter module for formatting JavaScript values
 *
 * Provides pure functions for formatting values, errors, and results
 * with complete data - no truncation.
 *
 * @packageDocumentation
 */

import { inspect } from 'node:util';

/**
 * Default inspection depth for objects (high to capture nested structures)
 */
const DEFAULT_INSPECT_DEPTH = 10;

/**
 * Get the human-readable type name for a value
 *
 * @param value - Value to get type name for
 * @returns Human-readable type name
 *
 * @example
 * ```typescript
 * getValueType(null); // 'null'
 * getValueType([1, 2, 3]); // 'array[3]'
 * getValueType(new Map([['a', 1]])); // 'Map(1)'
 * getValueType(new Error('oops')); // 'Error'
 * ```
 */
export const getValueType = (value: unknown): string => {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'undefined';
  }
  if (Array.isArray(value)) {
    return `array[${value.length}]`;
  }
  if (value instanceof Date) {
    return 'Date';
  }
  if (value instanceof RegExp) {
    return 'RegExp';
  }
  if (value instanceof Map) {
    return `Map(${value.size})`;
  }
  if (value instanceof Set) {
    return `Set(${value.size})`;
  }
  if (value instanceof Error) {
    return value.constructor.name;
  }
  if (value instanceof Promise) {
    return 'Promise';
  }
  if (typeof value === 'function') {
    return 'function';
  }
  if (typeof value === 'object') {
    const constructorName = value.constructor?.name;
    if (constructorName && constructorName !== 'Object') {
      return constructorName;
    }
    return 'object';
  }
  return typeof value;
};

/**
 * Format a function for display
 *
 * @param fn - Function to format
 * @returns Formatted function string like `[Function: name]`
 *
 * @example
 * ```typescript
 * formatFunction(function myFn() {}); // '[Function: myFn]'
 * formatFunction(() => {}); // '[Function (anonymous)]'
 * ```
 */
// biome-ignore lint/complexity/noBannedTypes: Function type needed for generic function handling
export const formatFunction = (fn: Function): string => {
  const name = fn.name;
  if (name) {
    return `[Function: ${name}]`;
  }
  return '[Function (anonymous)]';
};

/**
 * Format a primitive value for display
 *
 * @param value - Primitive value to format
 * @returns Formatted string representation
 *
 * @example
 * ```typescript
 * formatPrimitive(null); // 'null'
 * formatPrimitive(42); // '42'
 * formatPrimitive('hello'); // '"hello"'
 * formatPrimitive(Symbol('test')); // 'Symbol(test)'
 * ```
 */
export const formatPrimitive = (value: unknown): string => {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'undefined';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  if (typeof value === 'symbol') {
    return value.toString();
  }
  // Not a primitive
  return String(value);
};

/**
 * Check if a value is a primitive type
 *
 * @param value - Value to check
 * @returns True if value is a primitive
 */
const isPrimitive = (value: unknown): boolean => {
  if (value === null || value === undefined) {
    return true;
  }
  const type = typeof value;
  return (
    type === 'string' ||
    type === 'number' ||
    type === 'boolean' ||
    type === 'bigint' ||
    type === 'symbol'
  );
};

/**
 * Format an object or array for display using Node.js inspect
 *
 * @param value - Object or array to format
 * @param depth - Inspection depth (default: 10)
 * @returns Formatted string representation with complete data
 *
 * @example
 * ```typescript
 * formatObject({ a: 1, b: [2, 3] }); // "{ a: 1, b: [ 2, 3 ] }"
 * formatObject(new Map([['key', 'value']])); // "Map(1) { 'key' => 'value' }"
 * ```
 */
export const formatObject = (value: unknown, depth: number = DEFAULT_INSPECT_DEPTH): string => {
  return inspect(value, {
    depth,
    colors: false,
    maxArrayLength: Number.POSITIVE_INFINITY,
    maxStringLength: Number.POSITIVE_INFINITY,
    breakLength: 80,
    compact: false,
    sorted: false,
    getters: false,
    showHidden: false,
    showProxy: false,
  });
};

/**
 * Clean a stack trace by removing internal frames
 *
 * Removes frames from:
 * - node:internal modules
 * - node_modules
 * - Anonymous eval contexts
 * - Internal async handlers
 *
 * @param stack - Raw stack trace string
 * @returns Cleaned stack trace with only relevant frames
 *
 * @example
 * ```typescript
 * cleanStackTrace(error.stack);
 * // Returns stack with internal frames removed
 * ```
 */
export const cleanStackTrace = (stack: string): string => {
  const lines = stack.split('\n');
  const result: string[] = [];

  for (const line of lines) {
    // Skip internal Node.js and extension frames
    if (
      line.includes('node:internal') ||
      line.includes('node_modules') ||
      line.includes('<anonymous>') ||
      line.includes('processTicksAndRejections')
    ) {
      continue;
    }

    result.push(line);
  }

  // If we filtered everything, return first few lines of original
  if (result.length === 0) {
    return lines.slice(0, 5).join('\n');
  }

  return result.join('\n');
};

/**
 * Format an error for display with optional stack trace
 *
 * @param error - Error object to format
 * @param includeStack - Whether to include the stack trace (default: true)
 * @returns Formatted error string with complete information
 *
 * @example
 * ```typescript
 * formatError(new Error('Something went wrong'));
 * // 'Error: Something went wrong\n    at ...'
 *
 * formatError(new TypeError('Invalid type'), false);
 * // 'TypeError: Invalid type'
 * ```
 */
export const formatError = (error: Error, includeStack: boolean = true): string => {
  let message = `${error.name}: ${error.message}`;

  if (includeStack && error.stack) {
    const cleanedStack = cleanStackTrace(error.stack);
    message = cleanedStack;
  }

  return message;
};

/**
 * Format any JavaScript value for display
 *
 * This is the main entry point for value formatting. It handles all types
 * and returns complete data without any truncation.
 *
 * @param value - Value to format
 * @param options - Formatting options
 * @returns Formatted string representation with complete data
 *
 * @example
 * ```typescript
 * formatValue(42); // '42'
 * formatValue('hello'); // '"hello"'
 * formatValue({ a: 1 }); // '{ a: 1 }'
 * formatValue(function foo() {}); // '[Function: foo]'
 * formatValue([1, 2, 3], { includeType: true }); // '[ 1, 2, 3 ] (array[3])'
 * ```
 */
export const formatValue = (
  value: unknown,
  options: {
    /** Inspection depth for objects (default: 10) */
    readonly depth?: number;
    /** Whether to include type annotation (default: false) */
    readonly includeType?: boolean;
  } = {},
): string => {
  const { depth = DEFAULT_INSPECT_DEPTH, includeType = false } = options;

  let formatted: string;

  // Handle primitives specially for cleaner output
  if (isPrimitive(value)) {
    formatted = formatPrimitive(value);
  } else if (typeof value === 'function') {
    formatted = formatFunction(value);
  } else {
    // Objects, arrays, etc. - use inspect with full depth
    formatted = formatObject(value, depth);
  }

  // Add type annotation if requested
  if (includeType) {
    const typeName = getValueType(value);
    return `${formatted} (${typeName})`;
  }

  return formatted;
};
