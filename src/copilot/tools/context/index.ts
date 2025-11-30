/**
 * Context Copilot Tools
 *
 * Tools for querying VS Code state and context, and executing code.
 * Provides 2 core tools: getContext, execute.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { Logger } from '../../../utils/logger';
import type { ToolDefinition } from '../../registration';
import type { ContextToolDependencies, ReplInfrastructureProvider } from '../dependencies';
import { createExecuteTool, type ExecuteToolDependencies } from './execute';
import { createGetContextTool } from './getContext';

// =============================================================================
// Type Exports
// =============================================================================

// Execute tool types
export type {
  ExecuteToolDependencies,
  PilotExecuteErrorOutput,
  PilotExecuteInput,
  PilotExecuteOutput,
} from './execute';

// GetContext tool types
export type {
  ActiveEditorContext,
  ContextType,
  OpenEditorInfo,
  PilotGetContextInput,
  PilotGetContextOutput,
  ReplStateContext,
  SelectionContext,
  TerminalInfo,
  WorkspaceFolderInfo,
} from './getContext';

// =============================================================================
// Factory Exports
// =============================================================================

export { createExecuteTool } from './execute';
export { createGetContextTool } from './getContext';

// =============================================================================
// Combined Dependencies
// =============================================================================

/**
 * Combined dependencies for all context tools
 *
 * This interface provides everything needed for both getContext and execute tools.
 */
export interface AllContextToolDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
  /** Extension context for script execution */
  readonly extensionContext: vscode.ExtensionContext;
  /** Optional provider for REPL infrastructure (for REPL state queries) */
  readonly getReplInfrastructure?: ReplInfrastructureProvider;
}

// =============================================================================
// Combined Factory
// =============================================================================

/**
 * Create all context tools with shared dependencies
 *
 * This is a convenience function for bulk registration of all context tools.
 * Returns an immutable array of tool definitions.
 *
 * @param deps - Combined dependencies for all context tools
 * @returns Array of all context tool definitions
 *
 * @example
 * ```typescript
 * const contextTools = createAllContextTools({
 *   vscode,
 *   logger,
 *   extensionContext,
 *   getReplInfrastructure: () => replState,
 * });
 *
 * // Register all tools
 * contextTools.forEach(tool => registry.registerTool(tool));
 * ```
 */
export const createAllContextTools = (
  deps: AllContextToolDependencies,
): readonly ToolDefinition[] => {
  // Build dependencies for getContext tool
  const getContextDeps: ContextToolDependencies = {
    vscode: deps.vscode,
    logger: deps.logger,
    getReplInfrastructure: deps.getReplInfrastructure,
  };

  // Build dependencies for execute tool
  const executeDeps: ExecuteToolDependencies = {
    vscode: deps.vscode,
    logger: deps.logger,
    extensionContext: deps.extensionContext,
  };

  return Object.freeze([
    createGetContextTool(getContextDeps),
    createExecuteTool(executeDeps),
  ] as readonly ToolDefinition[]);
};
