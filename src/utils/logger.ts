/**
 * Structured logger factory for VS Code output channel
 *
 * Provides scoped, leveled logging with timestamp support.
 *
 * @packageDocumentation
 */

/**
 * Available log levels in order of severity
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Numeric values for log levels (used for filtering)
 */
const LOG_LEVEL_VALUES: Readonly<Record<LogLevel, number>> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Logger interface with methods for each log level
 */
export interface Logger {
  /** Log a debug message */
  readonly debug: (message: string, ...args: readonly unknown[]) => void;
  /** Log an info message */
  readonly info: (message: string, ...args: readonly unknown[]) => void;
  /** Log a warning message */
  readonly warn: (message: string, ...args: readonly unknown[]) => void;
  /** Log an error message */
  readonly error: (message: string, ...args: readonly unknown[]) => void;
}

/**
 * Options for creating a logger
 */
export interface LoggerOptions {
  /** Minimum log level to output (default: 'debug') */
  readonly minLevel?: LogLevel;
  /** Custom timestamp formatter (default: ISO string) */
  readonly formatTimestamp?: () => string;
}

/**
 * Output channel interface (subset of vscode.OutputChannel)
 */
export interface OutputChannel {
  readonly appendLine: (value: string) => void;
}

/**
 * Default timestamp formatter using ISO string
 */
const defaultFormatTimestamp = (): string => new Date().toISOString();

/**
 * Format a log entry with timestamp, level, and optional scope
 */
const formatLogEntry = (
  timestamp: string,
  level: LogLevel,
  scope: string | undefined,
  message: string,
  args: readonly unknown[],
): string => {
  const levelTag = `[${level.toUpperCase()}]`;
  const scopeTag = scope ? `[${scope}]` : '';
  const baseMessage = `${timestamp} ${levelTag}${scopeTag} ${message}`;

  if (args.length === 0) {
    return baseMessage;
  }

  const formattedArgs = args
    .map((arg) => {
      if (typeof arg === 'string') {
        return arg;
      }
      if (arg === undefined) {
        return 'undefined';
      }
      if (arg === null) {
        return 'null';
      }
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');

  return `${baseMessage} ${formattedArgs}`;
};

/**
 * Check if a log level should be output based on minimum level
 */
const shouldLog = (level: LogLevel, minLevel: LogLevel): boolean => {
  return LOG_LEVEL_VALUES[level] >= LOG_LEVEL_VALUES[minLevel];
};

/**
 * Create a log method for a specific level
 */
const createLogMethod = (
  outputChannel: OutputChannel,
  level: LogLevel,
  minLevel: LogLevel,
  formatTimestamp: () => string,
  scope: string | undefined,
): ((message: string, ...args: readonly unknown[]) => void) => {
  return (message: string, ...args: readonly unknown[]): void => {
    if (!shouldLog(level, minLevel)) {
      return;
    }

    const timestamp = formatTimestamp();
    const logEntry = formatLogEntry(timestamp, level, scope, message, args);
    outputChannel.appendLine(logEntry);
  };
};

/**
 * Create a logger that outputs to a VS Code output channel
 *
 * @param outputChannel - The output channel to write logs to
 * @param options - Logger configuration options
 * @returns An immutable logger object
 *
 * @example
 * ```typescript
 * const outputChannel = vscode.window.createOutputChannel('My Extension');
 * const logger = createLogger(outputChannel, { minLevel: 'info' });
 *
 * logger.info('Application started');
 * logger.debug('This will not be logged due to minLevel');
 * logger.error('Something went wrong', { code: 'E001' });
 * ```
 */
export const createLogger = (outputChannel: OutputChannel, options: LoggerOptions = {}): Logger => {
  const minLevel = options.minLevel ?? 'debug';
  const formatTimestamp = options.formatTimestamp ?? defaultFormatTimestamp;

  return Object.freeze({
    debug: createLogMethod(outputChannel, 'debug', minLevel, formatTimestamp, undefined),
    info: createLogMethod(outputChannel, 'info', minLevel, formatTimestamp, undefined),
    warn: createLogMethod(outputChannel, 'warn', minLevel, formatTimestamp, undefined),
    error: createLogMethod(outputChannel, 'error', minLevel, formatTimestamp, undefined),
  });
};

/**
 * Internal interface for scoped logger creation
 */
interface ScopedLoggerContext {
  readonly outputChannel: OutputChannel;
  readonly minLevel: LogLevel;
  readonly formatTimestamp: () => string;
  readonly scope: string;
}

/**
 * Create a scoped logger from context
 */
const createScopedLoggerFromContext = (context: ScopedLoggerContext): Logger => {
  return Object.freeze({
    debug: createLogMethod(
      context.outputChannel,
      'debug',
      context.minLevel,
      context.formatTimestamp,
      context.scope,
    ),
    info: createLogMethod(
      context.outputChannel,
      'info',
      context.minLevel,
      context.formatTimestamp,
      context.scope,
    ),
    warn: createLogMethod(
      context.outputChannel,
      'warn',
      context.minLevel,
      context.formatTimestamp,
      context.scope,
    ),
    error: createLogMethod(
      context.outputChannel,
      'error',
      context.minLevel,
      context.formatTimestamp,
      context.scope,
    ),
  });
};

/**
 * Symbol to store logger context for scoped logger creation
 */
const LOGGER_CONTEXT = Symbol('loggerContext');

/**
 * Extended logger type that includes context for scoping
 */
interface LoggerWithContext extends Logger {
  readonly [LOGGER_CONTEXT]?: {
    readonly outputChannel: OutputChannel;
    readonly minLevel: LogLevel;
    readonly formatTimestamp: () => string;
    readonly scope?: string;
  };
}

/**
 * Create a logger with context for scoped logger creation
 */
export const createLoggerWithContext = (
  outputChannel: OutputChannel,
  options: LoggerOptions = {},
): LoggerWithContext => {
  const minLevel = options.minLevel ?? 'debug';
  const formatTimestamp = options.formatTimestamp ?? defaultFormatTimestamp;

  const logger = createLogger(outputChannel, options) as LoggerWithContext;

  return Object.freeze({
    ...logger,
    [LOGGER_CONTEXT]: {
      outputChannel,
      minLevel,
      formatTimestamp,
    },
  });
};

/**
 * Create a child logger with a scope prefix
 *
 * The scoped logger prepends the scope name to all log messages,
 * making it easier to identify the source of logs in complex applications.
 *
 * @param parentLogger - The parent logger (must be created with createLoggerWithContext)
 * @param scope - The scope name to prepend to messages
 * @returns A new immutable scoped logger
 *
 * @example
 * ```typescript
 * const logger = createLoggerWithContext(outputChannel);
 * const dbLogger = createScopedLogger(logger, 'Database');
 *
 * dbLogger.info('Connected'); // Output: "2024-01-01T00:00:00.000Z [INFO][Database] Connected"
 * ```
 */
export const createScopedLogger = (
  parentLogger: LoggerWithContext,
  scope: string,
): LoggerWithContext => {
  const context = parentLogger[LOGGER_CONTEXT];

  if (!context) {
    // Fallback: if no context, just return a wrapper that adds scope to messages
    // This handles the case where a plain Logger is passed
    return Object.freeze({
      debug: (message: string, ...args: readonly unknown[]) =>
        parentLogger.debug(`[${scope}] ${message}`, ...args),
      info: (message: string, ...args: readonly unknown[]) =>
        parentLogger.info(`[${scope}] ${message}`, ...args),
      warn: (message: string, ...args: readonly unknown[]) =>
        parentLogger.warn(`[${scope}] ${message}`, ...args),
      error: (message: string, ...args: readonly unknown[]) =>
        parentLogger.error(`[${scope}] ${message}`, ...args),
    });
  }

  const newScope = context.scope ? `${context.scope}:${scope}` : scope;

  const scopedLogger = createScopedLoggerFromContext({
    outputChannel: context.outputChannel,
    minLevel: context.minLevel,
    formatTimestamp: context.formatTimestamp,
    scope: newScope,
  });

  return Object.freeze({
    ...scopedLogger,
    [LOGGER_CONTEXT]: {
      outputChannel: context.outputChannel,
      minLevel: context.minLevel,
      formatTimestamp: context.formatTimestamp,
      scope: newScope,
    },
  });
};
