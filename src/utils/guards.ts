/**
 * Type guards for runtime type checking with TypeScript narrowing
 *
 * @packageDocumentation
 */

/**
 * Checks if a value is defined (not null or undefined)
 *
 * @param value - The value to check
 * @returns True if value is not null and not undefined
 *
 * @example
 * ```ts
 * const items = [1, null, 2, undefined, 3];
 * const defined = items.filter(isDefined); // [1, 2, 3]
 * ```
 */
export const isDefined = <T>(value: T | null | undefined): value is T => {
  return value !== null && value !== undefined;
};

/**
 * Checks if a value is a string
 *
 * @param value - The value to check
 * @returns True if value is a string
 */
export const isString = (value: unknown): value is string => {
  return typeof value === 'string';
};

/**
 * Checks if a value is a number (excluding NaN)
 *
 * @param value - The value to check
 * @returns True if value is a finite number
 */
export const isNumber = (value: unknown): value is number => {
  return typeof value === 'number' && !Number.isNaN(value);
};

/**
 * Checks if a value is a boolean
 *
 * @param value - The value to check
 * @returns True if value is a boolean
 */
export const isBoolean = (value: unknown): value is boolean => {
  return typeof value === 'boolean';
};

/**
 * Checks if a value is a function
 *
 * @param value - The value to check
 * @returns True if value is a function
 */
export const isFunction = (value: unknown): value is (...args: unknown[]) => unknown => {
  return typeof value === 'function';
};

/**
 * Checks if a value is a non-null object (excludes arrays)
 *
 * @param value - The value to check
 * @returns True if value is a plain object
 */
export const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/**
 * Checks if a value is an array
 *
 * @param value - The value to check
 * @returns True if value is an array
 */
export const isArray = (value: unknown): value is unknown[] => {
  return Array.isArray(value);
};

/**
 * Checks if a value is an array of a specific type
 *
 * @param value - The value to check
 * @param guard - Type guard for array elements
 * @returns True if value is an array where all elements pass the guard
 */
export const isArrayOf = <T>(value: unknown, guard: (item: unknown) => item is T): value is T[] => {
  return Array.isArray(value) && value.every(guard);
};

/**
 * Checks if an object has a specific property
 *
 * @param obj - The object to check
 * @param key - The property key to look for
 * @returns True if the object has the property
 *
 * @example
 * ```ts
 * const data: unknown = { name: 'test' };
 * if (isObject(data) && hasProperty(data, 'name')) {
 *   console.log(data.name); // TypeScript knows 'name' exists
 * }
 * ```
 */
export const hasProperty = <K extends string>(obj: unknown, key: K): obj is Record<K, unknown> => {
  return isObject(obj) && key in obj;
};

/**
 * Checks if an object has multiple properties
 *
 * @param obj - The object to check
 * @param keys - The property keys to look for
 * @returns True if the object has all properties
 */
export const hasProperties = <K extends string>(
  obj: unknown,
  keys: readonly K[],
): obj is Record<K, unknown> => {
  return isObject(obj) && keys.every((key) => key in obj);
};

/**
 * Checks if a value is a non-empty string
 *
 * @param value - The value to check
 * @returns True if value is a string with length > 0
 */
export const isNonEmptyString = (value: unknown): value is string => {
  return isString(value) && value.length > 0;
};

/**
 * Checks if a value is a positive number
 *
 * @param value - The value to check
 * @returns True if value is a number > 0
 */
export const isPositiveNumber = (value: unknown): value is number => {
  return isNumber(value) && value > 0;
};

/**
 * Checks if a value is a non-negative number
 *
 * @param value - The value to check
 * @returns True if value is a number >= 0
 */
export const isNonNegativeNumber = (value: unknown): value is number => {
  return isNumber(value) && value >= 0;
};

/**
 * Checks if a value is an integer
 *
 * @param value - The value to check
 * @returns True if value is an integer
 */
export const isInteger = (value: unknown): value is number => {
  return isNumber(value) && Number.isInteger(value);
};

/**
 * Checks if a value is a valid Date object
 *
 * @param value - The value to check
 * @returns True if value is a valid Date
 */
export const isValidDate = (value: unknown): value is Date => {
  return value instanceof Date && !Number.isNaN(value.getTime());
};

/**
 * Checks if a value is a Promise
 *
 * @param value - The value to check
 * @returns True if value is a Promise-like object
 */
export const isPromise = (value: unknown): value is Promise<unknown> => {
  if (value instanceof Promise) {
    return true;
  }
  if (isObject(value)) {
    // biome-ignore lint/complexity/useLiteralKeys: TypeScript requires bracket notation for index signatures
    const maybeThen = value['then'];
    return isFunction(maybeThen);
  }
  return false;
};

/**
 * Checks if a value is an Error
 *
 * @param value - The value to check
 * @returns True if value is an Error instance
 */
export const isError = (value: unknown): value is Error => {
  return value instanceof Error;
};
