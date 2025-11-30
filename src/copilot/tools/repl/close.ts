/**
 * Copilot Tool: pilot_repl_close
 *
 * Closes the Pilot REPL console panel.
 * This is a thin wrapper around the existing REPL infrastructure.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ToolDefinition } from '../../registration';
import type { PilotReplCloseInput, PilotReplCloseOutput, ToolErrorResponse } from '../../types';
import type { ReplToolDependencies } from '../dependencies';

/**
 * JSON Schema for pilot_repl_close input
 */
const inputSchema = {
  type: 'object',
  properties: {
    saveSession: {
      type: 'boolean',
      description:
        'Whether to preserve the session state when closing. If true (default), the session remains available for later. If false, the session is disposed.',
    },
  },
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Closes the Pilot REPL console panel.

By default, the session is preserved so you can reopen it later with the same state.
Set saveSession to false to completely dispose the session and free resources.

Returns whether the session was preserved.`;

/**
 * Tool tags for discovery
 */
const tags = ['repl', 'console', 'session', 'close'] as const;

/**
 * Handler for pilot_repl_close
 *
 * Closes the console panel using the existing infrastructure.
 * Optionally disposes the session completely.
 */
const createHandler = (
  deps: ReplToolDependencies,
): ((
  input: PilotReplCloseInput,
  token: vscode.CancellationToken,
) => Promise<PilotReplCloseOutput | ToolErrorResponse>) => {
  const { logger, getReplInfrastructure } = deps;

  return async (
    input: PilotReplCloseInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotReplCloseOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_repl_close called', input);

      // Get the current infrastructure state
      const infrastructure = getReplInfrastructure();
      const panel = infrastructure.panel;

      // Check if panel exists
      if (!panel?.exists()) {
        logger.debug('REPL panel is not open, nothing to close');
        return {
          success: true,
          sessionSaved: true, // Session preserved (wasn't open anyway)
        };
      }

      // Determine whether to preserve session (default: true)
      const preserveSession = input.saveSession !== false;

      if (preserveSession) {
        // Hide the panel but keep session state
        panel.hide();
        logger.info('REPL panel hidden, session preserved');
      } else {
        // Dispose the panel and reset session
        panel.dispose();
        infrastructure.session.reset();
        logger.info('REPL panel disposed, session reset');
      }

      return {
        success: true,
        sessionSaved: preserveSession,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_repl_close failed', errorMessage);

      return {
        success: false,
        error: `Failed to close REPL: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_repl_close tool definition
 *
 * @param deps - REPL tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createReplCloseTool({
 *   vscode,
 *   logger,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createReplCloseTool = (
  deps: ReplToolDependencies,
): ToolDefinition<PilotReplCloseInput, PilotReplCloseOutput> => {
  return {
    name: 'pilot_repl_close',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
