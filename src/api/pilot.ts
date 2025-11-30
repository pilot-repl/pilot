/**
 * Pilot API Factory Module
 *
 * Assembles all API modules into the complete `pilot` global object
 * that scripts use to interact with VS Code.
 *
 * @module api/pilot
 */

import type * as vscode from 'vscode';
import type { ScriptInfo } from '../types/script';
import type { Logger } from '../utils/logger';
import { createLifecycleManager, type LifecycleManager } from './lifecycle';
import { notify, type ProgressReporter, progress } from './notifications';
import { createGlobalStateManager, createStateManager } from './state';
import {
  type ConfirmOptions,
  confirm,
  type InputOptions,
  input,
  type PickOptions,
  pick,
  pickMany,
} from './ui';

/**
 * Options for creating the Pilot API
 */
export interface PilotApiOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** The extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Information about the script being executed */
  readonly scriptInfo: ScriptInfo;
  /** Path to the scripts folder */
  readonly scriptsFolder: string;
  /** Logger instance for the script */
  readonly logger: Logger;
  /** Current workspace folder (if available) */
  readonly workspaceFolder?: vscode.WorkspaceFolder;
}

/**
 * Script metadata available to scripts
 */
export interface ScriptMetadata {
  /** Absolute path to the script file */
  readonly path: string;
  /** Script name (filename without extension) */
  readonly name: string;
  /** Display name for UI */
  readonly displayName: string;
  /** Whether this is a global or workspace script */
  readonly location: 'global' | 'workspace';
  /** File extension (.ts or .js) */
  readonly extension: '.ts' | '.js';
  /** Optional description from script metadata */
  readonly description?: string;
}

/**
 * Scoped logger for scripts
 */
export interface ScriptLogger {
  /** Log a debug message */
  readonly debug: (message: string) => void;
  /** Log an info message */
  readonly info: (message: string) => void;
  /** Log a warning message */
  readonly warn: (message: string) => void;
  /** Log an error message */
  readonly error: (message: string) => void;
}

/**
 * The Pilot API object provided to scripts
 */
export interface PilotApi {
  // === UI Interactions ===

  /** Show a quick pick selection */
  readonly pick: <T>(items: readonly T[], options?: PickOptions<T>) => Promise<T | undefined>;
  /** Show a quick pick with multiple selection */
  readonly pickMany: <T>(
    items: readonly T[],
    options?: PickOptions<T>,
  ) => Promise<readonly T[] | undefined>;
  /** Show an input box */
  readonly input: (options?: InputOptions) => Promise<string | undefined>;
  /** Show a confirmation dialog */
  readonly confirm: (message: string, options?: ConfirmOptions) => Promise<boolean | undefined>;

  // === Notifications ===

  /** Show a notification message */
  readonly notify: (
    message: string,
    type?: 'info' | 'warn' | 'error',
  ) => Thenable<string | undefined>;
  /** Show a progress notification */
  readonly progress: <T>(
    title: string,
    task: (report: ProgressReporter) => Promise<T>,
  ) => Thenable<T>;

  // === State Management ===

  /** Workspace-scoped state (persists in workspace) */
  readonly state: {
    readonly get: <T>(key: string, defaultValue?: T) => T | undefined;
    readonly set: <T>(key: string, value: T) => Promise<void>;
    readonly delete: (key: string) => Promise<void>;
    readonly keys: () => readonly string[];
  };
  /** Global state (persists across workspaces) */
  readonly globalState: {
    readonly get: <T>(key: string, defaultValue?: T) => T | undefined;
    readonly set: <T>(key: string, value: T) => Promise<void>;
    readonly delete: (key: string) => Promise<void>;
    readonly keys: () => readonly string[];
    readonly setKeysForSync: (keys: readonly string[]) => void;
  };

  // === Lifecycle ===

  /** Register a disposable for cleanup when script ends */
  readonly register: (disposable: vscode.Disposable) => void;
  /** Register a cleanup callback */
  readonly onCleanup: (callback: () => void | Promise<void>) => void;

  // === Logging ===

  /** Scoped logger for the script */
  readonly log: ScriptLogger;

  // === Script Context ===

  /** Script metadata */
  readonly script: ScriptMetadata;
  /** Path to the scripts folder */
  readonly scriptsFolder: string;
  /** Current workspace folder */
  readonly workspaceFolder: vscode.WorkspaceFolder | undefined;

  // === Direct VS Code Access ===

  /** Direct access to VS Code API (escape hatch) */
  readonly vscode: typeof vscode;
}

/**
 * Result of creating a Pilot API
 */
export interface PilotApiFactoryResult {
  /** The Pilot API object */
  readonly api: PilotApi;
  /** The lifecycle manager for cleanup */
  readonly lifecycle: LifecycleManager;
}

/**
 * Creates a complete Pilot API object for a script
 *
 * @param options - Configuration options for the API
 * @returns The Pilot API object and lifecycle manager
 *
 * @example
 * ```ts
 * const { api, lifecycle } = createPilotApi({
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   scriptInfo: scriptInfo,
 *   scriptsFolder: '/path/to/.pilot/scripts',
 *   logger: logger,
 * });
 *
 * // Pass api to script
 * await scriptModule.default(api);
 *
 * // Cleanup when done
 * await lifecycle.dispose();
 * ```
 */
export const createPilotApi = (options: PilotApiOptions): PilotApiFactoryResult => {
  const { vscodeApi, extensionContext, scriptInfo, scriptsFolder, logger, workspaceFolder } =
    options;

  // Create lifecycle manager
  const lifecycle = createLifecycleManager();

  // Create state managers scoped to script name
  const stateManager = createStateManager(extensionContext.workspaceState, scriptInfo.name);
  const globalStateManager = createGlobalStateManager(
    extensionContext.globalState,
    scriptInfo.name,
  );

  // Create script metadata
  const script: ScriptMetadata = {
    path: scriptInfo.path,
    name: scriptInfo.name,
    displayName: scriptInfo.displayName,
    location: scriptInfo.location,
    extension: scriptInfo.extension,
  };

  // Add optional description if present
  if (scriptInfo.description !== undefined) {
    (script as { description?: string }).description = scriptInfo.description;
  }

  // Create scoped logger
  const log: ScriptLogger = {
    debug: (message: string) => logger.debug(message),
    info: (message: string) => logger.info(message),
    warn: (message: string) => logger.warn(message),
    error: (message: string) => logger.error(message),
  };

  // Assemble the API object
  const api: PilotApi = {
    // UI methods
    pick: <T>(items: readonly T[], pickOptions?: PickOptions<T>) =>
      pick(vscodeApi, items, pickOptions),
    pickMany: <T>(items: readonly T[], pickOptions?: PickOptions<T>) =>
      pickMany(vscodeApi, items, pickOptions),
    input: (inputOptions?: InputOptions) => input(vscodeApi, inputOptions),
    confirm: (message: string, confirmOptions?: ConfirmOptions) =>
      confirm(vscodeApi, message, confirmOptions),

    // Notification methods
    notify: (message: string, type?: 'info' | 'warn' | 'error') => notify(vscodeApi, message, type),
    progress: <T>(title: string, task: (report: ProgressReporter) => Promise<T>) =>
      progress(vscodeApi, title, task),

    // State management
    state: stateManager,
    globalState: globalStateManager,

    // Lifecycle
    register: lifecycle.register,
    onCleanup: lifecycle.onCleanup,

    // Logging
    log,

    // Script context
    script,
    scriptsFolder,
    workspaceFolder,

    // Direct VS Code access
    vscode: vscodeApi,
  };

  return {
    api,
    lifecycle,
  };
};

/**
 * Options for creating a Pilot API for the REPL
 */
export interface PilotApiForReplOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** The extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger instance */
  readonly logger: Logger;
}

/**
 * Creates a Pilot API object for use in the REPL
 *
 * This is a simplified version of the full Pilot API, suitable for
 * interactive REPL use without a specific script context.
 *
 * @param options - Configuration options for the API
 * @returns The Pilot API object
 *
 * @example
 * ```ts
 * const api = createPilotApiForRepl({
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   logger: logger,
 * });
 *
 * // Use in REPL evaluator
 * const evaluator = createReplEvaluator({ pilotApi: api, ... });
 * ```
 */
export const createPilotApiForRepl = (options: PilotApiForReplOptions): PilotApi => {
  const { vscodeApi, extensionContext, logger } = options;

  // Create lifecycle manager for REPL session
  const lifecycle = createLifecycleManager();

  // Create state managers scoped to 'repl'
  const stateManager = createStateManager(extensionContext.workspaceState, 'repl');
  const globalStateManager = createGlobalStateManager(extensionContext.globalState, 'repl');

  // Create REPL script metadata (virtual script info)
  const script: ScriptMetadata = {
    path: '<repl>',
    name: 'repl',
    displayName: 'REPL Session',
    location: 'global',
    extension: '.ts',
  };

  // Get workspace folder
  const workspaceFolder = vscodeApi.workspace.workspaceFolders?.[0];

  // Get scripts folder path
  const scriptsFolder = extensionContext.globalStorageUri.fsPath;

  // Create scoped logger
  const log: ScriptLogger = {
    debug: (message: string) => logger.debug(message),
    info: (message: string) => logger.info(message),
    warn: (message: string) => logger.warn(message),
    error: (message: string) => logger.error(message),
  };

  // Assemble the API object
  const api: PilotApi = {
    // UI methods
    pick: <T>(items: readonly T[], pickOptions?: PickOptions<T>) =>
      pick(vscodeApi, items, pickOptions),
    pickMany: <T>(items: readonly T[], pickOptions?: PickOptions<T>) =>
      pickMany(vscodeApi, items, pickOptions),
    input: (inputOptions?: InputOptions) => input(vscodeApi, inputOptions),
    confirm: (message: string, confirmOptions?: ConfirmOptions) =>
      confirm(vscodeApi, message, confirmOptions),

    // Notification methods
    notify: (message: string, type?: 'info' | 'warn' | 'error') => notify(vscodeApi, message, type),
    progress: <T>(title: string, task: (report: ProgressReporter) => Promise<T>) =>
      progress(vscodeApi, title, task),

    // State management
    state: stateManager,
    globalState: globalStateManager,

    // Lifecycle
    register: lifecycle.register,
    onCleanup: lifecycle.onCleanup,

    // Logging
    log,

    // Script context
    script,
    scriptsFolder,
    workspaceFolder,

    // Direct VS Code access
    vscode: vscodeApi,
  };

  return api;
};
