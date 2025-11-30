/**
 * Copilot Tool: pilot_repl_getState
 *
 * Gets the current state of the REPL session.
 * Provides a read-only snapshot of session info, variables, and history.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ToolDefinition } from '../../registration';
import { serializeValue } from '../../serializer';
import type {
  PilotReplGetStateInput,
  PilotReplGetStateOutput,
  ToolErrorResponse,
} from '../../types';
import type { ReplToolDependencies } from '../dependencies';

/**
 * Variable info with preview
 */
interface VariableInfo {
  readonly name: string;
  readonly type: string;
  readonly preview: string;
}

/**
 * Result history with serialized previews
 */
interface SerializedResultHistory {
  readonly _: string;
  readonly __: string;
  readonly ___: string;
}

/**
 * Extended output with additional details
 */
interface ExtendedGetStateOutput extends PilotReplGetStateOutput {
  /** Detailed variable information */
  readonly variableDetails?: readonly VariableInfo[];
  /** Result history (_, __, ___) with previews */
  readonly resultHistory?: SerializedResultHistory;
}

/**
 * JSON Schema for pilot_repl_getState input
 */
const inputSchema = {
  type: 'object',
  properties: {
    includeHistory: {
      type: 'boolean',
      description: 'Whether to include command history. Defaults to false.',
    },
    historyLimit: {
      type: 'number',
      description: 'Maximum number of history entries to include. Defaults to 20.',
    },
  },
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Gets the current state of the REPL session.

Returns information about:
- Session: ID, start time, evaluation count
- Variables: Names and types of all stored variables
- Result history: The last 3 results (_, __, ___)
- Command history: Previously executed commands (optional)

Use this to understand what's available in the REPL context before evaluating code.`;

/**
 * Tool tags for discovery
 */
const tags = ['repl', 'state', 'session', 'variables', 'history'] as const;

/**
 * Get the type name for a value
 */
const getTypeName = (value: unknown): string => {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    return 'undefined';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (value instanceof Date) {
    return 'Date';
  }
  if (value instanceof RegExp) {
    return 'RegExp';
  }
  if (value instanceof Error) {
    return 'Error';
  }
  if (value instanceof Map) {
    return 'Map';
  }
  if (value instanceof Set) {
    return 'Set';
  }
  if (value instanceof Promise) {
    return 'Promise';
  }
  return typeof value;
};

/**
 * Create a preview string for a value
 */
const createPreview = (value: unknown, maxLength = 50): string => {
  const serialized = serializeValue(value);
  const str = typeof serialized === 'string' ? serialized : JSON.stringify(serialized);
  if (str.length <= maxLength) {
    return str;
  }
  return `${str.slice(0, maxLength - 3)}...`;
};

/**
 * Handler for pilot_repl_getState
 *
 * Queries the REPL session state without making any modifications.
 */
const createHandler = (
  deps: ReplToolDependencies,
): ((
  input: PilotReplGetStateInput,
  token: vscode.CancellationToken,
) => Promise<ExtendedGetStateOutput | ToolErrorResponse>) => {
  const { logger, getReplInfrastructure } = deps;

  return async (
    input: PilotReplGetStateInput,
    _token: vscode.CancellationToken,
  ): Promise<ExtendedGetStateOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_repl_getState called', input);

      // Get the REPL infrastructure
      const infrastructure = getReplInfrastructure();
      const { session, panel, history } = infrastructure;

      // Check if panel is open
      const isOpen = panel?.exists() ?? false;

      // Get session info
      const sessionInfo = {
        id: session.id,
        createdAt: session.startTime,
        commandCount: session.evaluationCount,
        variables: session.listVariables(),
        isDirty: session.evaluationCount > 0,
      };

      // Get variable names
      const variableNames = session.listVariables();

      // Get variable details with types and previews
      const variableDetails: VariableInfo[] = variableNames.map((name) => {
        const value = session.getVariable(name);
        return {
          name,
          type: getTypeName(value),
          preview: createPreview(value),
        };
      });

      // Get result history
      const resultHistory = session.getResultHistory();
      const serializedResultHistory: SerializedResultHistory = {
        _: createPreview(resultHistory._),
        __: createPreview(resultHistory.__),
        ___: createPreview(resultHistory.___),
      };

      // Build command history if requested
      let historyEntries: ExtendedGetStateOutput['history'] | undefined;
      if (input.includeHistory) {
        const limit = input.historyLimit ?? 20;
        const commands = history.getAll().slice(0, limit);
        // Map to HistoryEntry format (simplified - just code strings for now)
        historyEntries = commands.map((code, index) => ({
          id: `history-${index}`,
          code,
          result: {
            type: 'success' as const,
            value: undefined,
            valueType: 'unknown',
            displayValue: '',
            durationMs: 0,
          },
          timestamp: Date.now(),
        }));
      }

      // Build response
      const response: ExtendedGetStateOutput = {
        success: true,
        isOpen,
        session: sessionInfo,
        variables: variableNames,
        variableDetails,
        resultHistory: serializedResultHistory,
        ...(historyEntries ? { history: historyEntries } : {}),
      };

      logger.info(`REPL state retrieved: ${variableNames.length} variables, open=${isOpen}`);

      return response;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_repl_getState failed', errorMessage);

      return {
        success: false,
        error: `Failed to get REPL state: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_repl_getState tool definition
 *
 * @param deps - REPL tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createReplGetStateTool({
 *   vscode,
 *   logger,
 *   getReplInfrastructure: () => replState,
 *   getConsolePanel: () => ensureConsolePanel(deps, replState),
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createReplGetStateTool = (
  deps: ReplToolDependencies,
): ToolDefinition<PilotReplGetStateInput, ExtendedGetStateOutput> => {
  return {
    name: 'pilot_repl_getState',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
