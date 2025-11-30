/**
 * Pilot Script Type Definitions
 *
 * This file provides type definitions for Pilot scripts.
 * The vscode and pilot APIs are available globally - no imports needed!
 *
 * DO NOT EDIT - This file is managed by the Pilot extension.
 */

/// <reference path="./vscode/index.d.ts" />

/**
 * Options for the pick function
 */
interface PilotPickOptions<T> {
  /** Title for the picker */
  readonly title?: string;
  /** Placeholder text shown when no input */
  readonly placeholder?: string;
  /** Match against item descriptions */
  readonly matchOnDescription?: boolean;
  /** Match against item details */
  readonly matchOnDetail?: boolean;
  /** Function to get label from item (for non-string items) */
  readonly getLabel?: (item: T) => string;
  /** Function to get description from item */
  readonly getDescription?: (item: T) => string | undefined;
  /** Function to get detail from item */
  readonly getDetail?: (item: T) => string | undefined;
}

/**
 * Options for the input function
 */
interface PilotInputOptions {
  /** Title for the input box */
  readonly title?: string;
  /** Prompt text explaining what to enter */
  readonly prompt?: string;
  /** Placeholder text shown when empty */
  readonly placeholder?: string;
  /** Initial value */
  readonly value?: string;
  /** Hide input for passwords */
  readonly password?: boolean;
  /** Validation function - return error message or undefined/null for valid */
  readonly validateInput?: (
    value: string,
  ) => string | undefined | null | Promise<string | undefined | null>;
}

/**
 * Options for the confirm function
 */
interface PilotConfirmOptions {
  /** Title for the confirmation dialog */
  readonly title?: string;
  /** Label for the Yes/confirm button */
  readonly yesLabel?: string;
  /** Label for the No/cancel button */
  readonly noLabel?: string;
}

/**
 * Progress report interface
 */
interface PilotProgressReport {
  /** Update the progress message */
  readonly message?: string;
  /** Increment progress (0-100) */
  readonly increment?: number;
}

/**
 * Script metadata
 */
interface PilotScriptMetadata {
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
interface PilotLogger {
  readonly debug: (message: string) => void;
  readonly info: (message: string) => void;
  readonly warn: (message: string) => void;
  readonly error: (message: string) => void;
}

/**
 * State manager for persistent storage
 */
interface PilotStateManager {
  readonly get: <T>(key: string, defaultValue?: T) => T | undefined;
  readonly set: <T>(key: string, value: T) => Promise<void>;
  readonly delete: (key: string) => Promise<void>;
  readonly keys: () => readonly string[];
}

/**
 * Global state manager with sync capability
 */
interface PilotGlobalStateManager extends PilotStateManager {
  readonly setKeysForSync: (keys: readonly string[]) => void;
}

/**
 * The Pilot API object
 *
 * Provides simplified access to VS Code functionality.
 *
 * @example
 * ```ts
 * // Show a quick pick
 * const choice = await pilot.pick(['Option A', 'Option B']);
 *
 * // Show input box
 * const name = await pilot.input({ prompt: 'Enter your name' });
 *
 * // Show notification
 * await pilot.notify('Hello World!');
 * ```
 */
interface Pilot {
  // === UI Interactions ===

  /**
   * Show a quick pick selection dialog
   */
  readonly pick: <T>(items: readonly T[], options?: PilotPickOptions<T>) => Promise<T | undefined>;

  /**
   * Show a quick pick with multiple selection
   */
  readonly pickMany: <T>(
    items: readonly T[],
    options?: PilotPickOptions<T>,
  ) => Promise<readonly T[] | undefined>;

  /**
   * Show an input box dialog
   */
  readonly input: (options?: PilotInputOptions) => Promise<string | undefined>;

  /**
   * Show a confirmation dialog
   */
  readonly confirm: (
    message: string,
    options?: PilotConfirmOptions,
  ) => Promise<boolean | undefined>;

  // === Notifications ===

  /**
   * Show a notification message
   */
  readonly notify: (
    message: string,
    type?: 'info' | 'warn' | 'error',
  ) => Thenable<string | undefined>;

  /**
   * Show a progress notification while executing a task
   */
  readonly progress: <T>(
    title: string,
    task: (report: (r: PilotProgressReport) => void) => Promise<T>,
  ) => Thenable<T>;

  // === State Management ===

  /** Workspace-scoped state (persists in workspace) */
  readonly state: PilotStateManager;

  /** Global state (persists across workspaces) */
  readonly globalState: PilotGlobalStateManager;

  // === Lifecycle ===

  /** Register a disposable for cleanup when script ends */
  readonly register: (disposable: { dispose(): unknown }) => void;

  /** Register a cleanup callback */
  readonly onCleanup: (callback: () => void | Promise<void>) => void;

  // === Logging ===

  /** Scoped logger for the script */
  readonly log: PilotLogger;

  // === Script Context ===

  /** Script metadata */
  readonly script: PilotScriptMetadata;

  /** Path to the scripts folder */
  readonly scriptsFolder: string;

  /** Current workspace folder, or undefined if no workspace is open */
  readonly workspaceFolder: typeof vscode.workspace.workspaceFolders extends readonly (infer T)[]
    ? T | undefined
    : never;

  // === Direct VS Code Access ===

  /** Direct access to VS Code API (escape hatch) */
  readonly vscode: typeof vscode;
}

// === Global Declarations ===

declare global {
  /**
   * The Pilot API object available in all scripts
   *
   * Provides simplified access to VS Code functionality including
   * UI dialogs, notifications, state management, and lifecycle hooks.
   */
  const pilot: Pilot;

  /**
   * The VS Code API namespace
   *
   * Direct access to all VS Code extension APIs for advanced use cases.
   * No import needed - it's available globally!
   */
  // @ts-expect-error: TS6133
  const vscode: typeof import('./vscode/index');

  /**
   * Console is available for logging
   */
  // @ts-expect-error: TS6133
  const console: Console;
}

export {};
