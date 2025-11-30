/**
 * REPL Copilot Tools
 *
 * Tools for interacting with the Pilot REPL console.
 * Provides 6 core tools: open, close, evaluate, getState, clear, reset.
 *
 * @packageDocumentation
 */

import type { ToolDefinition } from '../../registration';
import type { ReplToolDependencies } from '../dependencies';
import { createReplClearTool } from './clear';
import { createReplCloseTool } from './close';
import { createReplEvaluateTool } from './evaluate';
import { createReplGetStateTool } from './getState';
import { createReplOpenTool } from './open';
import { createReplResetTool } from './reset';

// Re-export types from clear.ts
export type { ClearTarget, PilotReplClearInput, PilotReplClearOutput } from './clear';
// Re-export all tool factories
export { createReplClearTool } from './clear';
export { createReplCloseTool } from './close';
export { createReplEvaluateTool } from './evaluate';
export { createReplGetStateTool } from './getState';
export { createReplOpenTool } from './open';
// Re-export types from reset.ts
export type {
  PilotReplResetInput,
  PilotReplResetOutput,
  PreviousSessionStats,
} from './reset';
export { createReplResetTool } from './reset';

/**
 * Create all REPL tools with shared dependencies
 *
 * This is a convenience function for bulk registration of all 6 REPL tools.
 * Returns an immutable array of tool definitions.
 *
 * @param deps - REPL tool dependencies shared by all tools
 * @returns Array of all 6 REPL tool definitions
 *
 * @example
 * ```typescript
 * const replTools = createAllReplTools({
 *   vscode,
 *   logger,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * // Register all tools
 * replTools.forEach(tool => registry.registerTool(tool));
 * ```
 */
export const createAllReplTools = (deps: ReplToolDependencies): readonly ToolDefinition[] => {
  return Object.freeze([
    createReplOpenTool(deps),
    createReplCloseTool(deps),
    createReplEvaluateTool(deps),
    createReplGetStateTool(deps),
    createReplClearTool(deps),
    createReplResetTool(deps),
  ] as readonly ToolDefinition[]);
};
