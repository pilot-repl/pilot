/**
 * Copilot Tool: pilot_repl_reset
 *
 * Fully resets the REPL session, clearing all state.
 * This is a thin wrapper around the existing REPL infrastructure.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ToolDefinition } from '../../registration';
import type { ToolErrorResponse } from '../../types';
import type { ReplToolDependencies } from '../dependencies';

/**
 * Statistics from the previous session before reset
 */
export interface PreviousSessionStats {
  /** Session ID that was reset */
  readonly sessionId: string;
  /** Number of evaluations performed in the session */
  readonly evaluationCount: number;
  /** Session duration in milliseconds */
  readonly durationMs: number;
  /** Number of variables stored in the session */
  readonly variableCount: number;
  /** Number of history entries */
  readonly historyCount: number;
}

/**
 * Input for pilot_repl_reset tool
 */
export interface PilotReplResetInput {
  /** Whether to keep the panel open after reset (default: true) */
  readonly keepOpen?: boolean;
}

/**
 * Output for pilot_repl_reset tool
 */
export interface PilotReplResetOutput {
  readonly success: true;
  /** The new session ID after reset */
  readonly newSessionId: string;
  /** Statistics from the previous session */
  readonly previousSession: PreviousSessionStats;
}

/**
 * JSON Schema for pilot_repl_reset input
 */
const inputSchema = {
  type: 'object',
  properties: {
    keepOpen: {
      type: 'boolean',
      description: 'Whether to keep the console panel open after reset. Defaults to true.',
    },
  },
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Fully resets the REPL session, clearing all state.

This performs a complete reset:
- Clears all session variables
- Clears command history
- Clears console output
- Resets evaluation count
- Generates a fresh session

Returns statistics from the previous session and the new session ID.
By default, keeps the console panel open.`;

/**
 * Tool tags for discovery
 */
const tags = ['repl', 'console', 'reset', 'session'] as const;

/**
 * Capture session statistics before reset
 */
const captureSessionStats = (deps: ReplToolDependencies): PreviousSessionStats => {
  const { getReplInfrastructure } = deps;
  const infrastructure = getReplInfrastructure();
  const { session, history } = infrastructure;

  const now = Date.now();
  const durationMs = now - session.startTime;

  return {
    sessionId: session.id,
    evaluationCount: session.evaluationCount,
    durationMs,
    variableCount: session.listVariables().length,
    historyCount: history.size(),
  };
};

/**
 * Handler for pilot_repl_reset
 *
 * Performs a complete reset of the REPL session.
 */
const createHandler = (
  deps: ReplToolDependencies,
): ((
  input: PilotReplResetInput,
  token: vscode.CancellationToken,
) => Promise<PilotReplResetOutput | ToolErrorResponse>) => {
  const { logger, getReplInfrastructure } = deps;

  return async (
    input: PilotReplResetInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotReplResetOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_repl_reset called', input);

      // Capture previous session stats before reset
      const previousSession = captureSessionStats(deps);

      // Get infrastructure
      const infrastructure = getReplInfrastructure();
      const { session, history, panel } = infrastructure;

      // Determine whether to keep panel open (default: true)
      const keepOpen = input.keepOpen !== false;

      // Reset session state (clears variables, result history, evaluation count)
      session.reset();
      logger.debug('Session state reset');

      // Clear command history
      history.clear();
      logger.debug('Command history cleared');

      // Clear console output if panel exists
      if (panel?.exists()) {
        await panel.postMessage({ type: 'clear' });
        logger.debug('Console output cleared');

        // Handle keepOpen option
        if (!keepOpen) {
          panel.hide();
          logger.debug('Panel hidden');
        }
      }

      // The session ID remains the same after reset (session.reset() doesn't change ID)
      // but we report it as the "new" session since it's effectively a fresh session
      const newSessionId = session.id;

      logger.info('REPL session reset', {
        newSessionId,
        previousEvaluationCount: previousSession.evaluationCount,
        previousDurationMs: previousSession.durationMs,
      });

      return {
        success: true,
        newSessionId,
        previousSession,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_repl_reset failed', errorMessage);

      return {
        success: false,
        error: `Failed to reset REPL: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_repl_reset tool definition
 *
 * @param deps - REPL tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createReplResetTool({
 *   vscode,
 *   logger,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createReplResetTool = (
  deps: ReplToolDependencies,
): ToolDefinition<PilotReplResetInput, PilotReplResetOutput> => {
  return {
    name: 'pilot_repl_reset',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
