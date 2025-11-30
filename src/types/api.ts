import type * as vscode from 'vscode';

/**
 * Options for quick pick UI
 */
export interface PickOptions<T> {
  /** Items to pick from */
  readonly items: readonly T[];
  /** Placeholder text */
  readonly placeholder?: string;
  /** Title for the picker */
  readonly title?: string;
  /** Allow multiple selections */
  readonly canPickMany?: boolean;
  /** Function to get label from item */
  readonly getLabel?: (item: T) => string;
  /** Function to get description from item */
  readonly getDescription?: (item: T) => string | undefined;
  /** Function to get detail from item */
  readonly getDetail?: (item: T) => string | undefined;
}

/**
 * Options for input box UI
 */
export interface InputOptions {
  /** Prompt text */
  readonly prompt?: string;
  /** Placeholder text */
  readonly placeholder?: string;
  /** Title for the input box */
  readonly title?: string;
  /** Initial value */
  readonly value?: string;
  /** Password mode (hide input) */
  readonly password?: boolean;
  /** Validation function - return error message or undefined */
  readonly validate?: (value: string) => string | undefined | Promise<string | undefined>;
}

/**
 * Options for confirmation dialog
 */
export interface ConfirmOptions {
  /** Message to display */
  readonly message: string;
  /** Detail text (shown below message) */
  readonly detail?: string;
  /** Text for confirm button */
  readonly confirmText?: string;
  /** Text for cancel button */
  readonly cancelText?: string;
  /** Whether this is a destructive action (changes button styling) */
  readonly isDestructive?: boolean;
}

/**
 * Progress options for long-running operations
 */
export interface ProgressOptions {
  /** Title shown in progress notification */
  readonly title: string;
  /** Whether the operation can be cancelled */
  readonly cancellable?: boolean;
  /** Location of progress indicator */
  readonly location?: 'notification' | 'window' | 'source-control';
}

/**
 * Progress reporter for updating progress UI
 */
export interface ProgressReporter {
  /** Report progress (0-100) */
  readonly report: (progress: { readonly message?: string; readonly increment?: number }) => void;
}

/**
 * State manager for persistent script state
 */
export interface StateManager {
  /** Get a value from workspace state */
  readonly get: <T>(key: string, defaultValue?: T) => T | undefined;
  /** Set a value in workspace state */
  readonly set: <T>(key: string, value: T) => Promise<void>;
  /** Delete a value from workspace state */
  readonly delete: (key: string) => Promise<void>;
  /** Get all keys in workspace state */
  readonly keys: () => readonly string[];
}

/**
 * Global state manager (persists across workspaces)
 */
export interface GlobalStateManager extends StateManager {
  /** Set keys to sync across machines */
  readonly setKeysForSync: (keys: readonly string[]) => void;
}

/**
 * Editor utilities for text manipulation
 */
export interface EditorUtils {
  /** Get the active text editor */
  readonly getActiveEditor: () => vscode.TextEditor | undefined;
  /** Get selected text in active editor */
  readonly getSelection: () => string | undefined;
  /** Replace selected text in active editor */
  readonly replaceSelection: (text: string) => Promise<boolean>;
  /** Insert text at cursor position */
  readonly insertText: (text: string) => Promise<boolean>;
  /** Get entire document text */
  readonly getDocumentText: () => string | undefined;
  /** Get current line text */
  readonly getCurrentLine: () => string | undefined;
  /** Get word at cursor */
  readonly getWordAtCursor: () => string | undefined;
}

/**
 * File system utilities
 */
export interface FileSystemUtils {
  /** Read file contents */
  readonly readFile: (path: string) => Promise<string>;
  /** Write file contents */
  readonly writeFile: (path: string, content: string) => Promise<void>;
  /** Check if path exists */
  readonly exists: (path: string) => Promise<boolean>;
  /** List directory contents */
  readonly readDirectory: (path: string) => Promise<readonly string[]>;
  /** Create directory (recursive) */
  readonly createDirectory: (path: string) => Promise<void>;
  /** Delete file or directory */
  readonly delete: (path: string, options?: { readonly recursive?: boolean }) => Promise<void>;
  /** Copy file or directory */
  readonly copy: (source: string, destination: string) => Promise<void>;
}

/**
 * Clipboard utilities
 */
export interface ClipboardUtils {
  /** Read text from clipboard */
  readonly readText: () => Promise<string>;
  /** Write text to clipboard */
  readonly writeText: (text: string) => Promise<void>;
}

/**
 * Terminal utilities
 */
export interface TerminalUtils {
  /** Create a new terminal */
  readonly create: (name?: string) => vscode.Terminal;
  /** Get active terminal */
  readonly getActive: () => vscode.Terminal | undefined;
  /** Send text to terminal */
  readonly sendText: (text: string, terminal?: vscode.Terminal) => void;
  /** Run command and wait for completion */
  readonly run: (
    command: string,
    options?: { readonly name?: string; readonly show?: boolean },
  ) => Promise<void>;
}

/**
 * The main Pilot API interface available to scripts
 */
export interface PilotAPI {
  // === UI Interactions ===

  /** Show a quick pick selection */
  readonly pick: <T>(options: PickOptions<T>) => Promise<T | undefined>;
  /** Show a quick pick with multiple selection */
  readonly pickMany: <T>(options: PickOptions<T>) => Promise<readonly T[] | undefined>;
  /** Show an input box */
  readonly input: (options?: InputOptions) => Promise<string | undefined>;
  /** Show a confirmation dialog */
  readonly confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Show an information message */
  readonly info: (message: string, ...actions: readonly string[]) => Promise<string | undefined>;
  /** Show a warning message */
  readonly warn: (message: string, ...actions: readonly string[]) => Promise<string | undefined>;
  /** Show an error message */
  readonly error: (message: string, ...actions: readonly string[]) => Promise<string | undefined>;

  // === Progress ===

  /** Run an operation with progress indicator */
  readonly withProgress: <T>(
    options: ProgressOptions,
    task: (progress: ProgressReporter, token: vscode.CancellationToken) => Promise<T>,
  ) => Promise<T>;

  // === State Management ===

  /** Workspace-scoped state */
  readonly state: StateManager;
  /** Global state (persists across workspaces) */
  readonly globalState: GlobalStateManager;

  // === Utilities ===

  /** Editor utilities */
  readonly editor: EditorUtils;
  /** File system utilities */
  readonly fs: FileSystemUtils;
  /** Clipboard utilities */
  readonly clipboard: ClipboardUtils;
  /** Terminal utilities */
  readonly terminal: TerminalUtils;

  // === Commands ===

  /** Execute a VS Code command */
  readonly executeCommand: <T>(command: string, ...args: readonly unknown[]) => Promise<T>;
  /** Register a temporary command (disposed when script ends) */
  readonly registerCommand: (id: string, handler: (...args: unknown[]) => unknown) => void;

  // === Logging ===

  /** Log to Pilot output channel */
  readonly log: (message: string) => void;
  /** Log debug message */
  readonly debug: (message: string) => void;

  // === Script Context ===

  /** Path to the currently executing script */
  readonly scriptPath: string;
  /** Path to the scripts folder */
  readonly scriptsFolder: string;
  /** Current workspace folder */
  readonly workspaceFolder: vscode.WorkspaceFolder | undefined;

  // === Direct VS Code Access ===

  /** Direct access to VS Code API (escape hatch) */
  readonly vscode: typeof vscode;
}

/**
 * Script module interface - what a script file exports
 */
export interface ScriptModule {
  /** Main function to execute */
  readonly default?: (pilot: PilotAPI) => void | Promise<void>;
  /** Alternative: named run function */
  readonly run?: (pilot: PilotAPI) => void | Promise<void>;
  /** Optional cleanup function */
  readonly cleanup?: () => void | Promise<void>;
  /** Optional activation handler (for activation scripts) */
  readonly activate?: (pilot: PilotAPI) => void | Promise<void>;
  /** Optional deactivation handler */
  readonly deactivate?: () => void | Promise<void>;
}
