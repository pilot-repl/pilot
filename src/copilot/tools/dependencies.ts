/**
 * Shared Dependencies for Copilot Tools
 *
 * Provides type definitions for dependencies that Copilot tools need
 * to access the extension's infrastructure.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { CommandHistory, ConsolePanel, ReplEvaluator, ReplSessionState } from '../../repl';
import type { Logger } from '../../utils/logger';

/**
 * REPL infrastructure state
 *
 * This mirrors the SharedReplState from extension.ts and provides
 * access to the REPL components.
 */
export interface ReplInfrastructure {
  /** The REPL evaluator for executing code */
  readonly evaluator: ReplEvaluator;
  /** The console panel for UI */
  readonly panel: ConsolePanel | undefined;
  /** The REPL session state */
  readonly session: ReplSessionState;
  /** Command history */
  readonly history: CommandHistory;
}

/**
 * Provider function for REPL infrastructure
 *
 * This is a lazy provider that ensures the REPL infrastructure
 * is initialized before returning it.
 */
export type ReplInfrastructureProvider = () => ReplInfrastructure;

/**
 * Provider function for console panel
 *
 * This is a lazy provider that ensures the console panel
 * is initialized before returning it.
 */
export type ConsolePanelProvider = () => ConsolePanel;

/**
 * Dependencies for REPL-related Copilot tools
 */
export interface ReplToolDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
  /** Provider for REPL infrastructure */
  readonly getReplInfrastructure: ReplInfrastructureProvider;
  /** Provider for console panel (lazily creates if needed) */
  readonly getConsolePanel: ConsolePanelProvider;
}

/**
 * Base dependencies shared by all Copilot tools
 */
export interface BaseToolDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Dependencies for Script-related Copilot tools
 */
export interface ScriptToolDependencies extends BaseToolDependencies {
  /** Extension context for script execution */
  readonly extensionContext: vscode.ExtensionContext;
}

/**
 * Dependencies for Context-related Copilot tools
 */
export interface ContextToolDependencies extends BaseToolDependencies {
  /** Optional provider for REPL infrastructure (for REPL state queries) */
  readonly getReplInfrastructure?: ReplInfrastructureProvider;
}
