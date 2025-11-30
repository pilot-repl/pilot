/**
 * Copilot Tools Module
 *
 * Contains all 12 Copilot tool implementations organized by category:
 * - REPL Tools (6): open, close, evaluate, getState, clear, reset
 * - Script Tools (4): list, run, create, read
 * - Context Tools (2): getContext, execute
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { Logger } from '../../utils/logger';
import type { ToolDefinition } from '../registration';
import { type AllContextToolDependencies, createAllContextTools } from './context';
import type {
  ConsolePanelProvider,
  ReplInfrastructureProvider,
  ReplToolDependencies,
  ScriptToolDependencies,
} from './dependencies';
import { createAllReplTools } from './repl';
import { createAllScriptTools } from './scripts';

// =============================================================================
// Dependencies
// =============================================================================

export type {
  BaseToolDependencies,
  ConsolePanelProvider,
  ContextToolDependencies,
  ReplInfrastructure,
  ReplInfrastructureProvider,
  ReplToolDependencies,
  ScriptToolDependencies,
} from './dependencies';

// =============================================================================
// REPL Tools (6)
// =============================================================================

export type {
  ClearTarget,
  PilotReplClearInput,
  PilotReplClearOutput,
  PilotReplResetInput,
  PilotReplResetOutput,
  PreviousSessionStats,
} from './repl';
export {
  createAllReplTools,
  createReplClearTool,
  createReplCloseTool,
  createReplEvaluateTool,
  createReplGetStateTool,
  createReplOpenTool,
  createReplResetTool,
} from './repl';

// =============================================================================
// Script Tools (4)
// =============================================================================

export type {
  PilotCreateScriptInput,
  PilotCreateScriptOutput,
  PilotListScriptsInput,
  PilotListScriptsOutput,
  PilotReadScriptInput,
  PilotReadScriptOutput,
  PilotRunScriptInput,
  PilotRunScriptOutput,
  ScriptInfoWithContent,
} from './scripts';
export {
  createAllScriptTools,
  createCreateScriptTool,
  createListScriptsTool,
  createReadScriptTool,
  createRunScriptTool,
} from './scripts';

// =============================================================================
// Context Tools (2)
// =============================================================================

export type {
  ActiveEditorContext,
  AllContextToolDependencies,
  ContextType,
  ExecuteToolDependencies,
  OpenEditorInfo,
  PilotExecuteErrorOutput,
  PilotExecuteInput,
  PilotExecuteOutput,
  PilotGetContextInput,
  PilotGetContextOutput,
  ReplStateContext,
  SelectionContext,
  TerminalInfo,
  WorkspaceFolderInfo,
} from './context';
export { createAllContextTools, createExecuteTool, createGetContextTool } from './context';

// =============================================================================
// Unified Dependencies
// =============================================================================

/**
 * Unified dependencies for all Pilot Copilot tools
 *
 * This interface combines all dependencies needed for all 12 tools.
 * Provides a single injection point for the extension to wire up all tools.
 */
export interface AllPilotToolDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
  /** Extension context for script execution and state */
  readonly extensionContext: vscode.ExtensionContext;
  /** Provider for REPL infrastructure (lazily initializes REPL) */
  readonly getReplInfrastructure: ReplInfrastructureProvider;
  /** Provider for console panel (lazily creates if needed) */
  readonly getConsolePanel: ConsolePanelProvider;
}

// =============================================================================
// Unified Factory
// =============================================================================

/**
 * Create all 12 Pilot Copilot tools with unified dependencies
 *
 * This is the main entry point for registering all Pilot tools with the
 * VS Code Language Model API. It creates all tool definitions from the
 * three tool groups and returns them as a single immutable array.
 *
 * Tool Groups:
 * - REPL Tools (6): open, close, evaluate, getState, clear, reset
 * - Script Tools (4): list, run, create, read
 * - Context Tools (2): getContext, execute
 *
 * @param deps - Unified dependencies for all tools
 * @returns Immutable array of all 12 tool definitions
 *
 * @example
 * ```typescript
 * const allTools = createAllPilotTools({
 *   vscode,
 *   logger,
 *   extensionContext,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * // Register all tools with the registry
 * registry.registerTools(allTools);
 * ```
 */
export const createAllPilotTools = (deps: AllPilotToolDependencies): readonly ToolDefinition[] => {
  // Build dependencies for REPL tools
  const replDeps: ReplToolDependencies = {
    vscode: deps.vscode,
    logger: deps.logger,
    getReplInfrastructure: deps.getReplInfrastructure,
    getConsolePanel: deps.getConsolePanel,
  };

  // Build dependencies for Script tools
  const scriptDeps: ScriptToolDependencies = {
    vscode: deps.vscode,
    logger: deps.logger,
    extensionContext: deps.extensionContext,
  };

  // Build dependencies for Context tools
  const contextDeps: AllContextToolDependencies = {
    vscode: deps.vscode,
    logger: deps.logger,
    extensionContext: deps.extensionContext,
    getReplInfrastructure: deps.getReplInfrastructure,
  };

  // Create all tools from each group
  const replTools = createAllReplTools(replDeps);
  const scriptTools = createAllScriptTools(scriptDeps);
  const contextTools = createAllContextTools(contextDeps);

  // Combine into a single immutable array
  return Object.freeze([
    ...replTools,
    ...scriptTools,
    ...contextTools,
  ] as readonly ToolDefinition[]);
};
