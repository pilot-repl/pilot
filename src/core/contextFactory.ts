/**
 * Script context factory for creating execution contexts
 *
 * Creates the context object and Pilot API available to scripts during execution.
 * Supports both isolated (for scripts) and persistent (for REPL) modes.
 *
 * @packageDocumentation
 */

import { inspect } from 'node:util';
import type * as vscode from 'vscode';
import {
  createPilotApi as createPilotApiFactory,
  type LifecycleManager,
  type PilotApi,
} from '../api';
import type { HistoryEntry, ReplUtilities, SessionInfo } from '../types/repl';
import type { ScriptInfo } from '../types/script';
import type { Logger } from '../utils/logger';
import { getDir } from '../utils/paths';

/**
 * Context mode for script execution
 */
export type ContextMode = 'isolated' | 'persistent';

/**
 * State that can be passed to and returned from persistent contexts
 */
export interface PersistentState {
  /** User-defined variables */
  readonly variables: Readonly<Record<string, unknown>>;
  /** Result history for _, __, ___ */
  readonly resultHistory: readonly unknown[];
  /** Command history entries */
  readonly commandHistory: readonly HistoryEntry[];
}

/**
 * Options for creating a script context
 */
export interface ScriptContextOptions {
  /** Information about the script being executed */
  readonly scriptInfo: ScriptInfo;
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
  /** Current workspace folder (if available) */
  readonly workspaceFolder?: vscode.WorkspaceFolder;
  /** Context mode: 'isolated' (default) or 'persistent' */
  readonly mode?: ContextMode;
  /** Existing state for persistent mode */
  readonly existingState?: PersistentState;
}

/**
 * Script execution context passed to scripts
 */
export interface ScriptExecutionContext {
  /** The Pilot API object */
  readonly pilot: PilotApi;
  /** VS Code API */
  readonly vscode: typeof vscode;
  /** Scoped console that uses the logger */
  readonly console: Console;
  /** Node's require function */
  readonly require: NodeRequire;
  /** Lifecycle manager for cleanup */
  readonly lifecycle: LifecycleManager;
}

/**
 * Create a scoped console that uses the provided logger
 */
const createScopedConsole = (logger: Logger, scriptName: string): Console => {
  const scopedLog = (...args: unknown[]): void => {
    const message = args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ');
    logger.info(`[${scriptName}] ${message}`);
  };

  const scopedDebug = (...args: unknown[]): void => {
    const message = args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ');
    logger.debug(`[${scriptName}] ${message}`);
  };

  const scopedWarn = (...args: unknown[]): void => {
    const message = args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ');
    logger.warn(`[${scriptName}] ${message}`);
  };

  const scopedError = (...args: unknown[]): void => {
    const message = args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ');
    logger.error(`[${scriptName}] ${message}`);
  };

  // Create a console-like object with all required methods
  return {
    log: scopedLog,
    info: scopedLog,
    debug: scopedDebug,
    warn: scopedWarn,
    error: scopedError,
    // Other console methods that pass through or no-op
    trace: scopedDebug,
    dir: scopedLog,
    dirxml: scopedLog,
    table: scopedLog,
    count: () => {},
    countReset: () => {},
    assert: (condition?: boolean, ...data: unknown[]) => {
      if (!condition) {
        scopedError('Assertion failed:', ...data);
      }
    },
    clear: () => {},
    group: () => {},
    groupCollapsed: () => {},
    groupEnd: () => {},
    time: () => {},
    timeEnd: () => {},
    timeLog: () => {},
    timeStamp: () => {},
    profile: () => {},
    profileEnd: () => {},
    Console: console.Console,
  } as Console;
};

/**
 * Create a script execution context
 *
 * @param options - Options for creating the context
 * @returns The script execution context with pilot, vscode, console, require, and lifecycle
 *
 * @example
 * ```typescript
 * const context = createScriptContext({
 *   scriptInfo,
 *   vscodeApi: vscode,
 *   extensionContext: extContext,
 *   logger,
 * });
 *
 * // Context is ready to be passed to script execution
 * // context.pilot, context.vscode, context.console, context.require
 * // Don't forget to call context.lifecycle.dispose() when done
 * ```
 */
export const createScriptContext = (options: ScriptContextOptions): ScriptExecutionContext => {
  const { scriptInfo, vscodeApi, extensionContext, logger, workspaceFolder } = options;

  const scriptsFolder = getDir(scriptInfo.path);

  // Create the Pilot API using the factory
  const factoryOptions = {
    vscodeApi,
    extensionContext,
    scriptInfo,
    scriptsFolder,
    logger,
  };

  // Only add workspaceFolder if defined (for exactOptionalPropertyTypes)
  if (workspaceFolder !== undefined) {
    (factoryOptions as { workspaceFolder?: typeof workspaceFolder }).workspaceFolder =
      workspaceFolder;
  }

  const { api: pilotApi, lifecycle } = createPilotApiFactory(factoryOptions);

  const scopedConsole = createScopedConsole(logger, scriptInfo.name);

  return Object.freeze({
    pilot: pilotApi,
    vscode: vscodeApi,
    console: scopedConsole,
    require: require,
    lifecycle,
  });
};

/**
 * Options for creating a REPL context
 */
export interface ReplContextOptions {
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Pilot API */
  readonly pilotApi: PilotApi;
  /** Logger for output */
  readonly logger: Logger;
  /** Session ID */
  readonly sessionId: string;
  /** Existing state for persistent mode */
  readonly existingState?: PersistentState;
  /** Callback when state changes */
  readonly onStateChange?: (state: PersistentState) => void;
  /** Callback to clear console */
  readonly onClear?: () => void;
}

/**
 * REPL execution context with $ utilities
 */
export interface ReplExecutionContext {
  /** VS Code API */
  readonly vscode: typeof vscode;
  /** Pilot API */
  readonly pilot: PilotApi;
  /** REPL utilities */
  readonly $: ReplUtilities;
  /** Scoped console */
  readonly console: Console;
  /** Node's require function */
  readonly require: NodeJS.Require;
  /** Current state (for reading) */
  readonly getState: () => PersistentState;
}

/**
 * Create an empty persistent state
 */
export const createEmptyPersistentState = (): PersistentState => ({
  variables: {},
  resultHistory: [],
  commandHistory: [],
});

/**
 * Create REPL utilities ($ object)
 */
const createReplUtilities = (
  logger: Logger,
  sessionId: string,
  getState: () => PersistentState,
  setState: (updater: (state: PersistentState) => PersistentState) => void,
  onClear?: () => void,
): ReplUtilities => {
  return {
    inspect: (value: unknown, depth = 2): string => {
      return inspect(value, { depth, colors: false });
    },

    clear: (): void => {
      if (onClear) {
        onClear();
      } else {
        logger.info('Console cleared');
      }
    },

    history: (count = 10): readonly HistoryEntry[] => {
      const state = getState();
      return state.commandHistory.slice(-count);
    },

    saveSession: async (_filename?: string): Promise<string> => {
      logger.warn('$.saveSession is not yet implemented');
      return '';
    },

    load: async (_scriptPath: string): Promise<unknown> => {
      logger.warn('$.load is not yet implemented');
      return undefined;
    },

    scripts: async (): Promise<readonly ScriptInfo[]> => {
      logger.warn('$.scripts is not yet implemented');
      return [];
    },

    session: (): SessionInfo => {
      const state = getState();
      return {
        id: sessionId,
        createdAt: Date.now(),
        commandCount: state.commandHistory.length,
        variables: Object.keys(state.variables),
        isDirty: state.commandHistory.length > 0 || Object.keys(state.variables).length > 0,
      };
    },

    _: (index = 0): unknown => {
      const state = getState();
      const reverseIndex = state.resultHistory.length - 1 - index;
      return reverseIndex >= 0 ? state.resultHistory[reverseIndex] : undefined;
    },

    set: (name: string, value: unknown): void => {
      setState((state) => ({
        ...state,
        variables: {
          ...state.variables,
          [name]: value,
        },
      }));
    },

    get: (name: string): unknown => {
      const state = getState();
      return state.variables[name];
    },

    vars: (): readonly string[] => {
      const state = getState();
      return Object.keys(state.variables);
    },

    unset: (name: string): boolean => {
      const state = getState();
      if (!(name in state.variables)) {
        return false;
      }
      setState((s) => {
        const { [name]: _, ...rest } = s.variables;
        return {
          ...s,
          variables: rest,
        };
      });
      return true;
    },
  };
};

/**
 * Create a REPL execution context
 *
 * @param options - Options for creating the REPL context
 * @returns The REPL execution context with $, pilot, vscode, console, and require
 *
 * @example
 * ```typescript
 * const replContext = createReplContext({
 *   vscodeApi: vscode,
 *   extensionContext: extContext,
 *   pilotApi,
 *   logger,
 *   sessionId: 'session-123',
 * });
 *
 * // Context includes $ utilities for REPL use
 * // replContext.$, replContext.pilot, replContext.vscode
 * ```
 */
export const createReplContext = (options: ReplContextOptions): ReplExecutionContext => {
  const { vscodeApi, pilotApi, logger, sessionId, existingState, onStateChange, onClear } = options;

  // Mutable state that can be updated
  let currentState: PersistentState = existingState ?? createEmptyPersistentState();

  const getState = (): PersistentState => currentState;

  const setState = (updater: (state: PersistentState) => PersistentState): void => {
    currentState = updater(currentState);
    if (onStateChange) {
      onStateChange(currentState);
    }
  };

  const $ = createReplUtilities(logger, sessionId, getState, setState, onClear);

  const scopedConsole = createScopedConsole(logger, 'REPL');

  return Object.freeze({
    vscode: vscodeApi,
    pilot: pilotApi,
    $,
    console: scopedConsole,
    require: require,
    getState,
  });
};

/**
 * Add a result to the history
 */
export const addResultToHistory = (state: PersistentState, result: unknown): PersistentState => ({
  ...state,
  resultHistory: [...state.resultHistory, result].slice(-10), // Keep last 10 results
});

/**
 * Add a command entry to the history
 */
export const addCommandToHistory = (
  state: PersistentState,
  entry: HistoryEntry,
  maxSize = 100,
): PersistentState => ({
  ...state,
  commandHistory: [...state.commandHistory, entry].slice(-maxSize),
});
