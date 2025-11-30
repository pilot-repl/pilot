/**
 * Base error interface with discriminant for pattern matching
 */
interface BasePilotError {
  /** Error type discriminant */
  readonly type: string;
  /** Human-readable error message */
  readonly message: string;
  /** Original error if wrapping another error */
  readonly cause?: Error;
}

/**
 * Script not found error
 */
export interface ScriptNotFoundError extends BasePilotError {
  readonly type: 'script-not-found';
  /** The script path or name that was not found */
  readonly scriptPath: string;
  /** Locations that were searched */
  readonly searchedLocations: readonly string[];
}

/**
 * TypeScript/JavaScript compilation error
 */
export interface CompilationError extends BasePilotError {
  readonly type: 'compilation';
  /** Path to the script that failed to compile */
  readonly scriptPath: string;
  /** Line number of the error (if available) */
  readonly line?: number;
  /** Column number of the error (if available) */
  readonly column?: number;
  /** TypeScript/compiler error code */
  readonly code?: string;
}

/**
 * Script execution/runtime error
 */
export interface ExecutionError extends BasePilotError {
  readonly type: 'execution';
  /** Path to the script that failed */
  readonly scriptPath: string;
  /** Stack trace (if available) */
  readonly stack?: string;
}

/**
 * Configuration file error
 */
export interface ConfigError extends BasePilotError {
  readonly type: 'config';
  /** Path to the config file */
  readonly configPath: string;
  /** Specific field that caused the error (if applicable) */
  readonly field?: string;
}

/**
 * Script timeout error
 */
export interface TimeoutError extends BasePilotError {
  readonly type: 'timeout';
  /** Path to the script that timed out */
  readonly scriptPath: string;
  /** Timeout duration in milliseconds */
  readonly timeoutMs: number;
}

/**
 * Script cancelled error (user or programmatic cancellation)
 */
export interface CancelledError extends BasePilotError {
  readonly type: 'cancelled';
  /** Path to the script that was cancelled */
  readonly scriptPath: string;
  /** Reason for cancellation */
  readonly reason: 'user' | 'abort-signal' | 'shutdown';
}

/**
 * Permission/access error
 */
export interface AccessError extends BasePilotError {
  readonly type: 'access';
  /** Path that could not be accessed */
  readonly path: string;
  /** Type of access that failed */
  readonly accessType: 'read' | 'write' | 'execute';
}

/**
 * Discriminated union of all Pilot errors
 * Enables exhaustive pattern matching with ts-pattern or switch statements
 */
export type PilotError =
  | ScriptNotFoundError
  | CompilationError
  | ExecutionError
  | ConfigError
  | TimeoutError
  | CancelledError
  | AccessError;

/**
 * Type guard for ScriptNotFoundError
 */
export const isScriptNotFoundError = (error: PilotError): error is ScriptNotFoundError =>
  error.type === 'script-not-found';

/**
 * Type guard for CompilationError
 */
export const isCompilationError = (error: PilotError): error is CompilationError =>
  error.type === 'compilation';

/**
 * Type guard for ExecutionError
 */
export const isExecutionError = (error: PilotError): error is ExecutionError =>
  error.type === 'execution';

/**
 * Type guard for ConfigError
 */
export const isConfigError = (error: PilotError): error is ConfigError => error.type === 'config';

/**
 * Type guard for TimeoutError
 */
export const isTimeoutError = (error: PilotError): error is TimeoutError =>
  error.type === 'timeout';

/**
 * Type guard for CancelledError
 */
export const isCancelledError = (error: PilotError): error is CancelledError =>
  error.type === 'cancelled';

/**
 * Type guard for AccessError
 */
export const isAccessError = (error: PilotError): error is AccessError => error.type === 'access';

/**
 * Factory functions for creating errors
 */
export const createScriptNotFoundError = (
  scriptPath: string,
  searchedLocations: readonly string[],
): ScriptNotFoundError => ({
  type: 'script-not-found',
  message: `Script "${scriptPath}" not found. Searched in: ${searchedLocations.join(', ')}. Create a new script with Pilot: Create Script command.`,
  scriptPath,
  searchedLocations,
});

export const createCompilationError = (
  scriptPath: string,
  message: string,
  details?: { readonly line?: number; readonly column?: number; readonly code?: string },
): CompilationError => {
  const location =
    details?.line !== undefined
      ? ` at line ${details.line}${details.column !== undefined ? `:${details.column}` : ''}`
      : '';
  const code = details?.code !== undefined ? ` [${details.code}]` : '';
  return {
    type: 'compilation',
    message: `Compilation failed in "${scriptPath}"${location}${code}: ${message}`,
    scriptPath,
    ...details,
  };
};

export const createExecutionError = (
  scriptPath: string,
  message: string,
  cause?: Error,
): ExecutionError => {
  const base = {
    type: 'execution' as const,
    message: `Script "${scriptPath}" failed: ${message}`,
    scriptPath,
  };
  if (cause !== undefined) {
    if (cause.stack !== undefined) {
      return { ...base, stack: cause.stack, cause };
    }
    return { ...base, cause };
  }
  return base;
};

export const createConfigError = (
  configPath: string,
  message: string,
  field?: string,
): ConfigError => {
  const fieldInfo = field !== undefined ? ` (field: "${field}")` : '';
  const base = {
    type: 'config' as const,
    message: `Configuration error in "${configPath}"${fieldInfo}: ${message}`,
    configPath,
  };
  if (field !== undefined) {
    return { ...base, field };
  }
  return base;
};

export const createTimeoutError = (scriptPath: string, timeoutMs: number): TimeoutError => ({
  type: 'timeout',
  message: `Script "${scriptPath}" timed out after ${timeoutMs}ms. Consider breaking up long-running operations or increasing the timeout.`,
  scriptPath,
  timeoutMs,
});

export const createCancelledError = (
  scriptPath: string,
  reason: CancelledError['reason'],
): CancelledError => {
  const reasonText =
    reason === 'user'
      ? 'by user'
      : reason === 'shutdown'
        ? 'due to extension shutdown'
        : 'via abort signal';
  return {
    type: 'cancelled',
    message: `Script "${scriptPath}" was cancelled ${reasonText}.`,
    scriptPath,
    reason,
  };
};

export const createAccessError = (
  path: string,
  accessType: AccessError['accessType'],
  message?: string,
): AccessError => {
  const defaultMessage =
    accessType === 'read'
      ? `Cannot read "${path}". Check that the file exists and you have permission to access it.`
      : accessType === 'write'
        ? `Cannot write to "${path}". Check that you have permission to write to this location.`
        : `Cannot execute "${path}". Check that the file exists and is a valid script.`;
  return {
    type: 'access',
    message: message ?? defaultMessage,
    path,
    accessType,
  };
};
