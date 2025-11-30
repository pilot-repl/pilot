/**
 * Copilot Tool: pilot_repl_clear
 *
 * Clears REPL output, history, variables, or all based on target.
 * This is a thin wrapper around the existing REPL infrastructure.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ToolDefinition } from '../../registration';
import type { ToolErrorResponse } from '../../types';
import type { ReplToolDependencies } from '../dependencies';

/**
 * Clear target options
 */
export type ClearTarget = 'output' | 'history' | 'variables' | 'all';

/**
 * Input for pilot_repl_clear tool
 */
export interface PilotReplClearInput {
  /** What to clear: 'output', 'history', 'variables', or 'all' (default: 'output') */
  readonly target?: ClearTarget;
}

/**
 * Output for pilot_repl_clear tool
 */
export interface PilotReplClearOutput {
  readonly success: true;
  /** List of what was cleared */
  readonly cleared: readonly ClearTarget[];
}

/**
 * JSON Schema for pilot_repl_clear input
 */
const inputSchema = {
  type: 'object',
  properties: {
    target: {
      type: 'string',
      enum: ['output', 'history', 'variables', 'all'],
      description:
        'What to clear: "output" clears the console display, "history" clears command history, "variables" clears session variables, "all" clears everything. Defaults to "output".',
    },
  },
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Clears REPL output, history, variables, or all.

Targets:
- "output": Clears the console output display
- "history": Clears the command history
- "variables": Clears all session variables
- "all": Clears output, history, and variables

Returns the list of what was cleared.`;

/**
 * Tool tags for discovery
 */
const tags = ['repl', 'console', 'clear', 'reset'] as const;

/**
 * Clear output by sending message to console panel
 */
const clearOutput = async (deps: ReplToolDependencies): Promise<boolean> => {
  const { getReplInfrastructure, logger } = deps;
  const infrastructure = getReplInfrastructure();
  const panel = infrastructure.panel;

  if (panel?.exists()) {
    await panel.postMessage({ type: 'clear' });
    logger.debug('Cleared console output');
    return true;
  }

  logger.debug('Console panel not open, nothing to clear for output');
  return false;
};

/**
 * Clear command history
 */
const clearHistory = (deps: ReplToolDependencies): boolean => {
  const { getReplInfrastructure, logger } = deps;
  const infrastructure = getReplInfrastructure();

  infrastructure.history.clear();
  logger.debug('Cleared command history');
  return true;
};

/**
 * Clear session variables by resetting session state
 */
const clearVariables = (deps: ReplToolDependencies): boolean => {
  const { getReplInfrastructure, logger } = deps;
  const infrastructure = getReplInfrastructure();

  // Reset clears variables, result history, and evaluation count
  // For a targeted clear, we only want to clear variables
  // Since ReplSessionState.reset() clears everything, we use it here
  // A more targeted approach would require adding a clearVariables method
  infrastructure.session.reset();
  logger.debug('Cleared session variables');
  return true;
};

/**
 * Handler for pilot_repl_clear
 *
 * Clears REPL components based on the specified target.
 */
const createHandler = (
  deps: ReplToolDependencies,
): ((
  input: PilotReplClearInput,
  token: vscode.CancellationToken,
) => Promise<PilotReplClearOutput | ToolErrorResponse>) => {
  const { logger } = deps;

  return async (
    input: PilotReplClearInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotReplClearOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_repl_clear called', input);

      const target: ClearTarget = input.target ?? 'output';
      const cleared: ClearTarget[] = [];

      if (target === 'output' || target === 'all') {
        await clearOutput(deps);
        cleared.push('output');
      }

      if (target === 'history' || target === 'all') {
        clearHistory(deps);
        cleared.push('history');
      }

      if (target === 'variables' || target === 'all') {
        clearVariables(deps);
        cleared.push('variables');
      }

      logger.info('REPL cleared', { target, cleared });

      return {
        success: true,
        cleared,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_repl_clear failed', errorMessage);

      return {
        success: false,
        error: `Failed to clear REPL: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_repl_clear tool definition
 *
 * @param deps - REPL tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createReplClearTool({
 *   vscode,
 *   logger,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createReplClearTool = (
  deps: ReplToolDependencies,
): ToolDefinition<PilotReplClearInput, PilotReplClearOutput> => {
  return {
    name: 'pilot_repl_clear',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
