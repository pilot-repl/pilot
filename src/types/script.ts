import type * as vscode from 'vscode';

/**
 * Location type for scripts - determines where the script is stored
 */
export type ScriptLocation = 'global' | 'workspace';

/**
 * Metadata about a discovered script file
 */
export interface ScriptInfo {
  /** Absolute path to the script file */
  readonly path: string;
  /** Script name (filename without extension) */
  readonly name: string;
  /** Display name for UI (may include folder context or metadata name) */
  readonly displayName: string;
  /** Whether this is a global or workspace script */
  readonly location: ScriptLocation;
  /** File extension (.ts or .js) */
  readonly extension: '.ts' | '.js';
  /** Optional description from script metadata */
  readonly description?: string;
  /** Optional VS Code codicon name from metadata */
  readonly icon?: string;
  /** Optional category for grouping from metadata */
  readonly category?: string;
  /** Optional author from metadata */
  readonly author?: string;
  /** Optional version from metadata */
  readonly version?: string;
  /** If true, don't show in script picker */
  readonly hidden?: boolean;
  /** Last modified timestamp */
  readonly lastModified?: number;
}

/**
 * Context provided to scripts during execution
 */
export interface ScriptContext {
  /** The VS Code API */
  readonly vscode: typeof vscode;
  /** The extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Path to the script being executed */
  readonly scriptPath: string;
  /** Information about the script */
  readonly scriptInfo: ScriptInfo;
  /** Absolute path to the scripts folder containing this script */
  readonly scriptsFolder: string;
  /** Current workspace folder (if available) */
  readonly workspaceFolder?: vscode.WorkspaceFolder;
  /** Abort signal for cancellation */
  readonly abortSignal?: AbortSignal;
}

/**
 * Successful script execution result
 */
export interface ScriptSuccessResult {
  readonly type: 'success';
  readonly scriptInfo: ScriptInfo;
  /** Value returned by the script (if any) */
  readonly returnValue?: unknown;
  /** Execution duration in milliseconds */
  readonly durationMs: number;
}

/**
 * Failed script execution result
 */
export interface ScriptFailureResult {
  readonly type: 'failure';
  readonly scriptInfo: ScriptInfo;
  /** Error message */
  readonly message: string;
  /** Original error (if available) */
  readonly error?: Error;
  /** Execution duration in milliseconds before failure */
  readonly durationMs: number;
}

/**
 * Result of executing a script - discriminated union for pattern matching
 */
export type ScriptExecutionResult = ScriptSuccessResult | ScriptFailureResult;

/**
 * Type guard for successful script result
 */
export const isScriptSuccess = (result: ScriptExecutionResult): result is ScriptSuccessResult =>
  result.type === 'success';

/**
 * Type guard for failed script result
 */
export const isScriptFailure = (result: ScriptExecutionResult): result is ScriptFailureResult =>
  result.type === 'failure';
