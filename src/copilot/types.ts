/**
 * Copilot Tool Types for Pilot VS Code Extension
 *
 * Comprehensive type definitions for all 16 Copilot tools providing
 * full access to Pilot functionality through the agent.
 *
 * @packageDocumentation
 */

import type { EvalResult, HistoryEntry, SessionInfo } from '../types/repl';
import type { ScriptInfo, ScriptLocation } from '../types/script';

// =============================================================================
// Common Types
// =============================================================================

/**
 * Standard success response for tools with no specific output
 */
export interface ToolSuccessResponse {
  readonly success: true;
}

/**
 * Standard error response for tool failures
 */
export interface ToolErrorResponse {
  readonly success: false;
  readonly error: string;
}

/**
 * Union type for tool responses
 */
export type ToolResponse<T> = (T & { readonly success: true }) | ToolErrorResponse;

// =============================================================================
// REPL Tool Types (8 tools)
// =============================================================================

/**
 * Input for pilot_repl_open tool
 *
 * Opens the Pilot REPL console panel.
 */
export interface PilotReplOpenInput {
  /** Whether to focus the console panel after opening */
  readonly focus?: boolean;
  /** Whether to preserve existing session if one exists */
  readonly preserveSession?: boolean;
}

/**
 * Output for pilot_repl_open tool
 */
export interface PilotReplOpenOutput {
  readonly success: true;
  /** The session ID of the opened REPL */
  readonly sessionId: string;
  /** Whether this is a new session or existing */
  readonly isNewSession: boolean;
}

/**
 * Input for pilot_repl_close tool
 *
 * Closes the Pilot REPL console panel.
 */
export interface PilotReplCloseInput {
  /** Whether to save the session before closing */
  readonly saveSession?: boolean;
}

/**
 * Output for pilot_repl_close tool
 */
export interface PilotReplCloseOutput {
  readonly success: true;
  /** Whether a session was saved */
  readonly sessionSaved: boolean;
}

/**
 * Input for pilot_repl_evaluate tool
 *
 * Evaluates TypeScript or JavaScript code in the REPL context.
 */
export interface PilotReplEvaluateInput {
  /** The code to evaluate */
  readonly code: string;
  /** Whether to add to history */
  readonly addToHistory?: boolean;
  /** Timeout in milliseconds (uses copilot.maxTimeout setting if not specified) */
  readonly timeout?: number;
}

/**
 * Output for pilot_repl_evaluate tool
 */
export interface PilotReplEvaluateOutput {
  readonly success: true;
  /** The evaluation result */
  readonly result: EvalResult;
}

/**
 * Input for pilot_repl_getState tool
 *
 * Gets the current state of the REPL session.
 */
export interface PilotReplGetStateInput {
  /** Whether to include full history in the response */
  readonly includeHistory?: boolean;
  /** Maximum number of history entries to include */
  readonly historyLimit?: number;
}

/**
 * Output for pilot_repl_getState tool
 */
export interface PilotReplGetStateOutput {
  readonly success: true;
  /** Whether the REPL is currently open */
  readonly isOpen: boolean;
  /** Current session info (if open) */
  readonly session: SessionInfo | null;
  /** Command history (if requested) */
  readonly history?: readonly HistoryEntry[];
  /** Names of variables in the session */
  readonly variables: readonly string[];
}

/**
 * Input for pilot_repl_clear tool
 *
 * Clears the REPL console output.
 */
export interface PilotReplClearInput {
  /** Whether to also clear the history */
  readonly clearHistory?: boolean;
}

/**
 * Output for pilot_repl_clear tool
 */
export interface PilotReplClearOutput {
  readonly success: true;
  /** Whether history was cleared */
  readonly historyCleared: boolean;
}

/**
 * Input for pilot_repl_reset tool
 *
 * Resets the REPL session, clearing all state.
 */
export interface PilotReplResetInput {
  /** Whether to keep the console open after reset */
  readonly keepOpen?: boolean;
}

/**
 * Output for pilot_repl_reset tool
 */
export interface PilotReplResetOutput {
  readonly success: true;
  /** The new session ID after reset */
  readonly newSessionId: string;
}

/**
 * Input for pilot_repl_saveSession tool
 *
 * Saves the current REPL session to a file.
 */
export interface PilotReplSaveSessionInput {
  /** Custom filename for the session (optional) */
  readonly filename?: string;
  /** Whether to include history in the save */
  readonly includeHistory?: boolean;
}

/**
 * Output for pilot_repl_saveSession tool
 */
export interface PilotReplSaveSessionOutput {
  readonly success: true;
  /** Path to the saved session file */
  readonly filePath: string;
  /** Number of variables saved */
  readonly variableCount: number;
  /** Number of history entries saved */
  readonly historyCount: number;
}

/**
 * Input for pilot_repl_loadScript tool
 *
 * Loads and executes a script file in the REPL context.
 */
export interface PilotReplLoadScriptInput {
  /** Path to the script file (absolute or relative to scripts folder) */
  readonly scriptPath: string;
  /** Whether to add the execution to history */
  readonly addToHistory?: boolean;
}

/**
 * Output for pilot_repl_loadScript tool
 */
export interface PilotReplLoadScriptOutput {
  readonly success: true;
  /** The script that was loaded */
  readonly scriptInfo: ScriptInfo;
  /** Result of executing the script */
  readonly result: EvalResult;
}

// =============================================================================
// Script Tool Types (6 tools)
// =============================================================================

/**
 * Input for pilot_listScripts tool
 *
 * Lists all available Pilot scripts.
 */
export interface PilotListScriptsInput {
  /** Filter by location */
  readonly location?: ScriptLocation;
  /** Filter by category */
  readonly category?: string;
  /** Include hidden scripts */
  readonly includeHidden?: boolean;
}

/**
 * Output for pilot_listScripts tool
 */
export interface PilotListScriptsOutput {
  readonly success: true;
  /** List of discovered scripts */
  readonly scripts: readonly ScriptInfo[];
  /** Total count of scripts */
  readonly count: number;
}

/**
 * Input for pilot_runScript tool
 *
 * Runs a Pilot script by name or path.
 */
export interface PilotRunScriptInput {
  /** Script name or path */
  readonly script: string;
  /** Arguments to pass to the script */
  readonly args?: readonly unknown[];
  /** Timeout in milliseconds */
  readonly timeout?: number;
}

/**
 * Output for pilot_runScript tool
 */
export interface PilotRunScriptOutput {
  readonly success: true;
  /** The script that was run */
  readonly scriptInfo: ScriptInfo;
  /** Return value from the script (if any) */
  readonly returnValue?: unknown;
  /** Execution duration in milliseconds */
  readonly durationMs: number;
}

/**
 * Script template type for creation
 */
export type ScriptTemplate =
  | 'blank'
  | 'quick-action'
  | 'editor-enhancement'
  | 'file-operations'
  | 'terminal-command'
  | 'workspace-manager';

/**
 * Input for pilot_createScript tool
 *
 * Creates a new Pilot script.
 */
export interface PilotCreateScriptInput {
  /** Name for the new script */
  readonly name: string;
  /** Where to create the script */
  readonly location: ScriptLocation;
  /** Template to use */
  readonly template?: ScriptTemplate;
  /** Initial content (overrides template) */
  readonly content?: string;
  /** Script description for metadata */
  readonly description?: string;
  /** Category for organization */
  readonly category?: string;
  /** Whether to open the script after creation */
  readonly openAfterCreate?: boolean;
}

/**
 * Output for pilot_createScript tool
 */
export interface PilotCreateScriptOutput {
  readonly success: true;
  /** Info about the created script */
  readonly scriptInfo: ScriptInfo;
  /** Absolute path to the created file */
  readonly filePath: string;
}

/**
 * Input for pilot_readScript tool
 *
 * Reads the content of a Pilot script.
 */
export interface PilotReadScriptInput {
  /** Script name or path */
  readonly script: string;
  /** Whether to include parsed metadata */
  readonly includeMetadata?: boolean;
}

/**
 * Output for pilot_readScript tool
 */
export interface PilotReadScriptOutput {
  readonly success: true;
  /** Info about the script */
  readonly scriptInfo: ScriptInfo;
  /** The script content */
  readonly content: string;
  /** Parsed metadata (if requested) */
  readonly metadata?: ScriptMetadataInfo;
}

/**
 * Parsed script metadata from JSDoc comments
 */
export interface ScriptMetadataInfo {
  /** Script name from metadata */
  readonly name?: string;
  /** Script description */
  readonly description?: string;
  /** Script author */
  readonly author?: string;
  /** Script version */
  readonly version?: string;
  /** Script category */
  readonly category?: string;
  /** Script icon (codicon name) */
  readonly icon?: string;
  /** Whether script is hidden */
  readonly hidden?: boolean;
}

/**
 * Input for pilot_modifyScript tool
 *
 * Modifies an existing Pilot script.
 */
export interface PilotModifyScriptInput {
  /** Script name or path */
  readonly script: string;
  /** New content for the script */
  readonly content: string;
  /** Whether to create a backup before modifying */
  readonly backup?: boolean;
}

/**
 * Output for pilot_modifyScript tool
 */
export interface PilotModifyScriptOutput {
  readonly success: true;
  /** Info about the modified script */
  readonly scriptInfo: ScriptInfo;
  /** Path to backup file (if created) */
  readonly backupPath?: string;
}

/**
 * Input for pilot_deleteScript tool
 *
 * Deletes a Pilot script.
 */
export interface PilotDeleteScriptInput {
  /** Script name or path */
  readonly script: string;
  /** Whether to create a backup before deleting */
  readonly backup?: boolean;
}

/**
 * Output for pilot_deleteScript tool
 */
export interface PilotDeleteScriptOutput {
  readonly success: true;
  /** Info about the deleted script */
  readonly scriptInfo: ScriptInfo;
  /** Path to backup file (if created) */
  readonly backupPath?: string;
}

// =============================================================================
// Context/Execute Tool Types (2 tools)
// =============================================================================

/**
 * Information about the current editor state
 */
export interface EditorContextInfo {
  /** Path to the active file */
  readonly filePath: string | null;
  /** Language ID of the active file */
  readonly languageId: string | null;
  /** Current selection text (if any) */
  readonly selection: string | null;
  /** Current line number (1-indexed) */
  readonly lineNumber: number | null;
  /** Current column number (1-indexed) */
  readonly column: number | null;
  /** Whether the editor is dirty (unsaved changes) */
  readonly isDirty: boolean;
}

/**
 * Information about the current workspace
 */
export interface WorkspaceContextInfo {
  /** Name of the workspace */
  readonly name: string | null;
  /** Root folder paths */
  readonly folders: readonly string[];
  /** Path to workspace file (if multi-root) */
  readonly workspaceFile: string | null;
}

/**
 * Input for pilot_getContext tool
 *
 * Gets comprehensive context about the current VS Code state.
 */
export interface PilotGetContextInput {
  /** Whether to include editor information */
  readonly includeEditor?: boolean;
  /** Whether to include workspace information */
  readonly includeWorkspace?: boolean;
  /** Whether to include REPL state */
  readonly includeRepl?: boolean;
  /** Whether to include available scripts */
  readonly includeScripts?: boolean;
}

/**
 * Output for pilot_getContext tool
 */
export interface PilotGetContextOutput {
  readonly success: true;
  /** Current editor context */
  readonly editor?: EditorContextInfo;
  /** Current workspace context */
  readonly workspace?: WorkspaceContextInfo;
  /** Current REPL state */
  readonly repl?: {
    readonly isOpen: boolean;
    readonly sessionId: string | null;
    readonly variables: readonly string[];
  };
  /** Available scripts summary */
  readonly scripts?: {
    readonly globalCount: number;
    readonly workspaceCount: number;
  };
}

/**
 * Input for pilot_execute tool
 *
 * Executes arbitrary TypeScript/JavaScript code with full access to VS Code API.
 */
export interface PilotExecuteInput {
  /** The code to execute */
  readonly code: string;
  /** Timeout in milliseconds */
  readonly timeout?: number;
  /** Whether to capture console output */
  readonly captureConsole?: boolean;
}

/**
 * Captured console output entry
 */
export interface ConsoleOutputEntry {
  /** Console method used (log, warn, error, etc.) */
  readonly method: 'log' | 'warn' | 'error' | 'info' | 'debug';
  /** The logged arguments as strings */
  readonly args: readonly string[];
  /** Timestamp of the log */
  readonly timestamp: number;
}

/**
 * Output for pilot_execute tool
 */
export interface PilotExecuteOutput {
  readonly success: true;
  /** The evaluation result */
  readonly result: EvalResult;
  /** Captured console output (if requested) */
  readonly consoleOutput?: readonly ConsoleOutputEntry[];
}

// =============================================================================
// Tool Registration Types
// =============================================================================

/**
 * All REPL tool names
 */
export type ReplToolName =
  | 'pilot_repl_open'
  | 'pilot_repl_close'
  | 'pilot_repl_evaluate'
  | 'pilot_repl_getState'
  | 'pilot_repl_clear'
  | 'pilot_repl_reset'
  | 'pilot_repl_saveSession'
  | 'pilot_repl_loadScript';

/**
 * All script tool names
 */
export type ScriptToolName =
  | 'pilot_listScripts'
  | 'pilot_runScript'
  | 'pilot_createScript'
  | 'pilot_readScript'
  | 'pilot_modifyScript'
  | 'pilot_deleteScript';

/**
 * All context/execute tool names
 */
export type ContextToolName = 'pilot_getContext' | 'pilot_execute';

/**
 * All Copilot tool names
 */
export type CopilotToolName = ReplToolName | ScriptToolName | ContextToolName;

/**
 * Mapping of tool names to their input types
 */
export interface CopilotToolInputMap {
  readonly pilot_repl_open: PilotReplOpenInput;
  readonly pilot_repl_close: PilotReplCloseInput;
  readonly pilot_repl_evaluate: PilotReplEvaluateInput;
  readonly pilot_repl_getState: PilotReplGetStateInput;
  readonly pilot_repl_clear: PilotReplClearInput;
  readonly pilot_repl_reset: PilotReplResetInput;
  readonly pilot_repl_saveSession: PilotReplSaveSessionInput;
  readonly pilot_repl_loadScript: PilotReplLoadScriptInput;
  readonly pilot_listScripts: PilotListScriptsInput;
  readonly pilot_runScript: PilotRunScriptInput;
  readonly pilot_createScript: PilotCreateScriptInput;
  readonly pilot_readScript: PilotReadScriptInput;
  readonly pilot_modifyScript: PilotModifyScriptInput;
  readonly pilot_deleteScript: PilotDeleteScriptInput;
  readonly pilot_getContext: PilotGetContextInput;
  readonly pilot_execute: PilotExecuteInput;
}

/**
 * Mapping of tool names to their output types
 */
export interface CopilotToolOutputMap {
  readonly pilot_repl_open: PilotReplOpenOutput;
  readonly pilot_repl_close: PilotReplCloseOutput;
  readonly pilot_repl_evaluate: PilotReplEvaluateOutput;
  readonly pilot_repl_getState: PilotReplGetStateOutput;
  readonly pilot_repl_clear: PilotReplClearOutput;
  readonly pilot_repl_reset: PilotReplResetOutput;
  readonly pilot_repl_saveSession: PilotReplSaveSessionOutput;
  readonly pilot_repl_loadScript: PilotReplLoadScriptOutput;
  readonly pilot_listScripts: PilotListScriptsOutput;
  readonly pilot_runScript: PilotRunScriptOutput;
  readonly pilot_createScript: PilotCreateScriptOutput;
  readonly pilot_readScript: PilotReadScriptOutput;
  readonly pilot_modifyScript: PilotModifyScriptOutput;
  readonly pilot_deleteScript: PilotDeleteScriptOutput;
  readonly pilot_getContext: PilotGetContextOutput;
  readonly pilot_execute: PilotExecuteOutput;
}

/**
 * Get the input type for a specific tool
 */
export type ToolInput<T extends CopilotToolName> = CopilotToolInputMap[T];

/**
 * Get the output type for a specific tool
 */
export type ToolOutput<T extends CopilotToolName> = CopilotToolOutputMap[T];
