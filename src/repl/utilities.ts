/**
 * REPL utilities module - the `$` object available in the REPL
 *
 * Provides helper functions for interactive use in the Pilot Console.
 *
 * @packageDocumentation
 */

import { inspect } from 'node:util';
import type { Logger } from '../utils/logger';
import type { CommandHistory } from './history';
import type { ReplSessionState } from './session';

/**
 * Readonly session information exposed via `$.session`
 */
export interface SessionInfo {
  /** Unique session identifier */
  readonly id: string;
  /** When the session started (Unix timestamp) */
  readonly startedAt: number;
  /** Number of evaluations performed */
  readonly evaluationCount: number;
  /** Names of all stored variables */
  readonly variables: readonly string[];
}

/**
 * Options for creating REPL utilities
 */
export interface CreateReplUtilitiesOptions {
  /** The REPL session */
  readonly session: ReplSessionState;
  /** Command history manager */
  readonly history: CommandHistory;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * The `$` utilities object available in the REPL
 */
export interface ReplUtilities {
  /**
   * Pretty-print an object to the console
   * @param obj - Object to inspect
   * @param depth - Maximum inspection depth (default: 2)
   * @returns The formatted string (also logged to console)
   */
  readonly inspect: (obj: unknown, depth?: number) => string;

  /**
   * Clear the console output
   * @remarks Logs a clear command marker
   */
  readonly clear: () => void;

  /**
   * Get the command history
   * @returns Readonly array of previous commands (most recent first)
   */
  readonly history: () => readonly string[];

  /**
   * Get readonly session information
   */
  readonly session: SessionInfo;
}

/**
 * Default inspection depth
 */
const DEFAULT_INSPECT_DEPTH = 2;

/**
 * Create the REPL utilities object (`$`)
 *
 * The utilities object provides helper functions for interactive use:
 * - `$.inspect(obj)` - Pretty-print objects
 * - `$.clear()` - Clear console
 * - `$.history()` - Get command history
 * - `$.session` - Get session info
 *
 * @param options - Utilities creation options
 * @returns The `$` utilities object
 *
 * @example
 * ```typescript
 * const $ = createReplUtilities({
 *   session,
 *   history,
 *   logger,
 * });
 *
 * // In REPL:
 * $.inspect({ nested: { deep: { value: 42 } } }, 3);
 * $.history(); // ['last command', 'previous command', ...]
 * $.session.evaluationCount; // 5
 * $.clear();
 * ```
 */
export const createReplUtilities = (options: CreateReplUtilitiesOptions): ReplUtilities => {
  const { session, history, logger } = options;

  const inspectFn = (obj: unknown, depth: number = DEFAULT_INSPECT_DEPTH): string => {
    const formatted = inspect(obj, {
      depth,
      colors: true,
      maxArrayLength: 1000,
      maxStringLength: 10000,
      breakLength: 80,
      compact: false,
      sorted: false,
    });

    // Log the formatted output
    logger.info(formatted);

    return formatted;
  };

  const clear = (): void => {
    // Log a clear marker - the UI can interpret this to clear the console
    logger.info('--- Console Cleared ---');
  };

  const getHistory = (): readonly string[] => {
    return history.getAll();
  };

  // Create a getter for session info that returns a fresh snapshot each time
  const getSessionInfo = (): SessionInfo => ({
    id: session.id,
    startedAt: session.startTime,
    evaluationCount: session.evaluationCount,
    variables: session.listVariables(),
  });

  // Return frozen utilities object with session as a getter
  return Object.freeze({
    inspect: inspectFn,
    clear,
    history: getHistory,
    get session(): SessionInfo {
      return getSessionInfo();
    },
  });
};
