/**
 * REPL (Read-Eval-Print-Loop) types for the Pilot Console
 *
 * These types support both interactive REPL sessions and inline evaluation.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { PilotAPI } from './api';
import type { ScriptInfo } from './script';

/**
 * Result of evaluating code in the REPL
 */
export interface EvalSuccess {
  readonly type: 'success';
  /** The evaluated value */
  readonly value: unknown;
  /** Type of the value (typeof result) */
  readonly valueType: string;
  /** Display string for the value (formatted for output) */
  readonly displayValue: string;
  /** Execution duration in milliseconds */
  readonly durationMs: number;
}

/**
 * Error from evaluating code in the REPL
 */
export interface EvalError {
  readonly type: 'error';
  /** Error message */
  readonly message: string;
  /** Stack trace (if available) */
  readonly stack?: string;
  /** Line number where error occurred (if available) */
  readonly line?: number;
  /** Column number where error occurred (if available) */
  readonly column?: number;
  /** Execution duration before error in milliseconds */
  readonly durationMs: number;
}

/**
 * Result of an evaluation - discriminated union
 */
export type EvalResult = EvalSuccess | EvalError;

/**
 * Type guard for successful evaluation result
 */
export const isEvalSuccess = (result: EvalResult): result is EvalSuccess =>
  result.type === 'success';

/**
 * Type guard for evaluation error
 */
export const isEvalError = (result: EvalResult): result is EvalError => result.type === 'error';

/**
 * A single entry in the REPL command history
 */
export interface HistoryEntry {
  /** Unique identifier for this entry */
  readonly id: string;
  /** The code that was evaluated */
  readonly code: string;
  /** Result of the evaluation */
  readonly result: EvalResult;
  /** Timestamp when the code was executed */
  readonly timestamp: number;
}

/**
 * Context available during REPL evaluation
 *
 * This is the global scope available to code executed in the REPL.
 */
export interface ReplContext {
  /** VS Code API */
  readonly vscode: typeof vscode;
  /** Pilot API */
  readonly pilot: PilotAPI;
  /** REPL utilities object */
  readonly $: ReplUtilities;
  /** Node's require function */
  readonly require: NodeRequire;
  /** Console for output */
  readonly console: Console;
}

/**
 * REPL utilities available via the `$` object
 *
 * These are convenience functions for interactive use in the console.
 */
export interface ReplUtilities {
  /**
   * Pretty-print/inspect a value
   * @param value - Value to inspect
   * @param depth - How deep to inspect nested objects
   */
  readonly inspect: (value: unknown, depth?: number) => string;

  /**
   * Clear the console output
   */
  readonly clear: () => void;

  /**
   * Get command history
   * @param count - Number of entries to return (default: 10)
   */
  readonly history: (count?: number) => readonly HistoryEntry[];

  /**
   * Save current session variables to a file
   * @param filename - Optional filename (defaults to session-{timestamp}.json)
   */
  readonly saveSession: (filename?: string) => Promise<string>;

  /**
   * Load and execute a script file
   * @param scriptPath - Path to script file
   */
  readonly load: (scriptPath: string) => Promise<unknown>;

  /**
   * List available scripts
   */
  readonly scripts: () => Promise<readonly ScriptInfo[]>;

  /**
   * Get information about the current session
   */
  readonly session: () => SessionInfo;

  /**
   * Get a previously stored result by index (e.g., $_(0) for most recent)
   * @param index - Index into history (0 = most recent)
   */
  readonly _: (index?: number) => unknown;

  /**
   * Store a value with a name for later retrieval
   * @param name - Variable name
   * @param value - Value to store
   */
  readonly set: (name: string, value: unknown) => void;

  /**
   * Get a stored value by name
   * @param name - Variable name
   */
  readonly get: (name: string) => unknown;

  /**
   * List all stored variable names
   */
  readonly vars: () => readonly string[];

  /**
   * Delete a stored variable
   * @param name - Variable name to delete
   */
  readonly unset: (name: string) => boolean;
}

/**
 * Information about the current REPL session
 */
export interface SessionInfo {
  /** Unique session identifier */
  readonly id: string;
  /** When the session was created */
  readonly createdAt: number;
  /** Number of commands executed in this session */
  readonly commandCount: number;
  /** Names of user-defined variables */
  readonly variables: readonly string[];
  /** Whether the session has unsaved changes */
  readonly isDirty: boolean;
}

/**
 * Options for creating a REPL session
 */
export interface ReplSessionOptions {
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Pilot API */
  readonly pilotApi: PilotAPI;
  /** Maximum history size */
  readonly historySize?: number;
  /** Whether to persist session variables */
  readonly persistSession?: boolean;
  /** Initial variables to inject into session */
  readonly initialVariables?: Readonly<Record<string, unknown>>;
}

/**
 * A REPL session that manages evaluation context and history
 */
export interface ReplSession {
  /** Unique session identifier */
  readonly id: string;

  /**
   * Evaluate code in the REPL context
   * @param code - TypeScript or JavaScript code to evaluate
   * @returns Evaluation result
   */
  readonly evaluate: (code: string) => Promise<EvalResult>;

  /**
   * Get the command history
   * @param count - Number of entries to return
   */
  readonly getHistory: (count?: number) => readonly HistoryEntry[];

  /**
   * Clear the command history
   */
  readonly clearHistory: () => void;

  /**
   * Get a stored variable value
   * @param name - Variable name
   */
  readonly getVariable: (name: string) => unknown;

  /**
   * Set a variable in the session
   * @param name - Variable name
   * @param value - Value to store
   */
  readonly setVariable: (name: string, value: unknown) => void;

  /**
   * Delete a variable from the session
   * @param name - Variable name
   */
  readonly deleteVariable: (name: string) => boolean;

  /**
   * Get all variable names in the session
   */
  readonly getVariableNames: () => readonly string[];

  /**
   * Get the REPL context for code execution
   */
  readonly getContext: () => ReplContext;

  /**
   * Get session information
   */
  readonly getSessionInfo: () => SessionInfo;

  /**
   * Save the session to persistent storage
   */
  readonly save: () => Promise<void>;

  /**
   * Load a previously saved session
   * @param sessionId - Session ID to load
   */
  readonly load: (sessionId: string) => Promise<boolean>;

  /**
   * Dispose the session and clean up resources
   */
  readonly dispose: () => void;
}

/**
 * Options for inline evaluation (evaluate selection/line)
 */
export interface InlineEvalOptions {
  /** The code to evaluate */
  readonly code: string;
  /** The editor where the code is from */
  readonly editor: vscode.TextEditor;
  /** The range of the code in the editor */
  readonly range: vscode.Range;
  /** Whether to show the result inline */
  readonly showInline?: boolean;
}

/**
 * Result of inline evaluation with display info
 */
export interface InlineEvalResult {
  /** The evaluation result */
  readonly result: EvalResult;
  /** Decoration for displaying inline (if showInline was true) */
  readonly decoration?: vscode.DecorationOptions;
}
