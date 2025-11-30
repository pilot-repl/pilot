/**
 * Utility modules for the Pilot extension
 *
 * @packageDocumentation
 */

// Async utilities
export {
  debounceAsync,
  delay,
  parallel,
  type RetryError,
  type RetryOptions,
  retry,
  sequence,
  type TimeoutError,
  withTimeout,
} from './async';

// Type guards
export {
  hasProperties,
  hasProperty,
  isArray,
  isArrayOf,
  isBoolean,
  isDefined,
  isError,
  isFunction,
  isInteger,
  isNonEmptyString,
  isNonNegativeNumber,
  isNumber,
  isObject,
  isPositiveNumber,
  isPromise,
  isString,
  isValidDate,
} from './guards';
// Logger utilities
export {
  createLogger,
  createLoggerWithContext,
  createScopedLogger,
  type Logger,
  type LoggerOptions,
  type LogLevel,
  type OutputChannel,
} from './logger';
// Path utilities
export {
  CONFIG_FILE,
  expandHome,
  getDir,
  getExtension,
  getFilename,
  getGlobalConfigPath,
  getGlobalLibDir,
  getGlobalPilotDir,
  getGlobalScriptsDir,
  getHomeDir,
  getScriptName,
  getWorkspaceConfigPath,
  getWorkspaceLibDir,
  getWorkspacePilotDir,
  getWorkspaceScriptsDir,
  isJavaScriptFile,
  isScriptFile,
  isTypeScriptFile,
  joinPath,
  LIB_DIR,
  normalizePath,
  PILOT_DIR,
  resolvePath,
  SCRIPTS_DIR,
} from './paths';
// Result utilities (neverthrow wrapper)
export {
  combineResults,
  combineResultsAsync,
  type Err,
  err,
  errAsync,
  fromPromise,
  fromSafePromise,
  fromThrowable,
  type Ok,
  ok,
  okAsync,
  Result,
  ResultAsync,
  safeTry,
  tryCatch,
  tryCatchAsync,
  type UnwrapErr,
  type UnwrapOk,
} from './result';
// Value formatter utilities
export {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatObject,
  formatPrimitive,
  formatValue,
  getValueType,
} from './valueFormatter';
