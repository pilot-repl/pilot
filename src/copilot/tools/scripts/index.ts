/**
 * Script Copilot Tools
 *
 * Tools for managing and running Pilot scripts.
 * Provides 4 core tools: list, run, create, read.
 *
 * @packageDocumentation
 */

import type { ToolDefinition } from '../../registration';
import type { ScriptToolDependencies } from '../dependencies';
import { createCreateScriptTool } from './create';
import { createListScriptsTool } from './list';
import { createReadScriptTool } from './read';
import { createRunScriptTool } from './run';

// Re-export types from create.ts
export type { PilotCreateScriptInput, PilotCreateScriptOutput } from './create';
// Re-export all tool factories
export { createCreateScriptTool } from './create';
// Re-export types from list.ts
export type {
  PilotListScriptsInput,
  PilotListScriptsOutput,
  ScriptInfoWithContent,
} from './list';
export { createListScriptsTool } from './list';
// Re-export types from read.ts
export type { PilotReadScriptInput, PilotReadScriptOutput } from './read';
export { createReadScriptTool } from './read';
// Re-export types from run.ts
export type { PilotRunScriptInput, PilotRunScriptOutput } from './run';
export { createRunScriptTool } from './run';

/**
 * Create all Script tools with shared dependencies
 *
 * This is a convenience function for bulk registration of all 4 Script tools.
 * Returns an immutable array of tool definitions.
 *
 * @param deps - Script tool dependencies shared by all tools
 * @returns Array of all 4 Script tool definitions
 *
 * @example
 * ```typescript
 * const scriptTools = createAllScriptTools({
 *   vscode,
 *   logger,
 *   extensionContext,
 * });
 *
 * // Register all tools
 * scriptTools.forEach(tool => registry.registerTool(tool));
 * ```
 */
export const createAllScriptTools = (deps: ScriptToolDependencies): readonly ToolDefinition[] => {
  return Object.freeze([
    createListScriptsTool(deps),
    createRunScriptTool(deps),
    createCreateScriptTool(deps),
    createReadScriptTool(deps),
  ] as readonly ToolDefinition[]);
};
