/**
 * Pilot Tool Invoker
 *
 * Provides direct tool invocation for the @pilot chat participant.
 * This bypasses the global vscode.lm.invokeTool() and directly calls
 * the tool handlers, giving tighter control and faster execution.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ToolDefinition } from './registration';
import type { AllPilotToolDependencies } from './tools';
import { createAllPilotTools } from './tools';

// =============================================================================
// Types
// =============================================================================

/**
 * Result of a tool invocation
 */
export interface ToolInvocationResult {
  /** Whether the tool executed successfully */
  readonly success: boolean;
  /** The tool result data (if success) */
  readonly data?: unknown;
  /** Error message (if failed) */
  readonly error?: string;
}

/**
 * Tool invoker interface
 */
export interface ToolInvoker {
  /**
   * Invoke a tool by name with the given input
   *
   * @param name - The tool name (e.g., 'pilot_repl_evaluate')
   * @param input - The tool input (must match the tool's input schema)
   * @param token - Cancellation token
   * @returns The tool result
   */
  readonly invoke: (
    name: string,
    input: unknown,
    token: vscode.CancellationToken,
  ) => Promise<ToolInvocationResult>;

  /**
   * Check if a handler exists for the given tool name
   *
   * @param name - The tool name to check
   * @returns True if a handler exists
   */
  readonly hasHandler: (name: string) => boolean;

  /**
   * Get the list of available tool names
   *
   * @returns Array of registered tool names
   */
  readonly getToolNames: () => readonly string[];
}

/**
 * Dependencies for creating a tool invoker
 */
export interface ToolInvokerDependencies extends AllPilotToolDependencies {
  /** Optional tool logger for invocation logging */
  readonly toolLogger?: {
    logToolCall: (name: string, input: unknown) => void;
    logToolResult: (name: string, result: unknown, durationMs: number) => void;
    logToolError: (name: string, error: unknown) => void;
  };
}

// =============================================================================
// Implementation
// =============================================================================

/**
 * Build a handler map from tool definitions
 */
const buildHandlerMap = (
  tools: readonly ToolDefinition[],
): ReadonlyMap<string, ToolDefinition['handler']> => {
  const map = new Map<string, ToolDefinition['handler']>();

  for (const tool of tools) {
    map.set(tool.name, tool.handler);
  }

  return map;
};

/**
 * Create a tool invoker for direct tool invocation
 *
 * The invoker maps tool names to their handler functions and provides
 * a unified interface for invoking tools from the chat participant.
 *
 * @param deps - Dependencies including REPL infrastructure and logger
 * @returns A ToolInvoker instance
 *
 * @example
 * ```typescript
 * const invoker = createToolInvoker({
 *   vscode,
 *   logger,
 *   extensionContext,
 *   getReplInfrastructure,
 *   getConsolePanel,
 * });
 *
 * // Invoke a tool
 * const result = await invoker.invoke(
 *   'pilot_repl_evaluate',
 *   { code: 'vscode.window.activeTextEditor' },
 *   token
 * );
 *
 * if (result.success) {
 *   console.log('Result:', result.data);
 * } else {
 *   console.error('Error:', result.error);
 * }
 * ```
 */
export const createToolInvoker = (deps: ToolInvokerDependencies): ToolInvoker => {
  const { logger, toolLogger } = deps;

  // Create all tool definitions
  const tools = createAllPilotTools(deps);

  // Build handler map
  const handlers = buildHandlerMap(tools);

  logger.debug(`Tool invoker created with ${handlers.size} handlers`);

  const invoke = async (
    name: string,
    input: unknown,
    token: vscode.CancellationToken,
  ): Promise<ToolInvocationResult> => {
    const handler = handlers.get(name);

    if (!handler) {
      const error = `Unknown tool: ${name}`;
      logger.warn(error);
      return { success: false, error };
    }

    const startTime = Date.now();

    // Log the invocation if logger is available
    toolLogger?.logToolCall(name, input);

    try {
      // Invoke the handler
      const result = await handler(input, token);
      const durationMs = Date.now() - startTime;

      // Check if result is an error response
      if (result && typeof result === 'object' && 'success' in result && !result.success) {
        const errorResult = result as { success: false; error: string };
        toolLogger?.logToolError(name, errorResult.error);
        return { success: false, error: errorResult.error };
      }

      // Log successful result
      toolLogger?.logToolResult(name, result, durationMs);

      return { success: true, data: result };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const durationMs = Date.now() - startTime;

      logger.error(`Tool ${name} failed after ${durationMs}ms: ${errorMessage}`);
      toolLogger?.logToolError(name, error);

      return { success: false, error: errorMessage };
    }
  };

  const hasHandler = (name: string): boolean => {
    return handlers.has(name);
  };

  const getToolNames = (): readonly string[] => {
    return Array.from(handlers.keys());
  };

  return Object.freeze({
    invoke,
    hasHandler,
    getToolNames,
  });
};

/**
 * Create a LanguageModelToolResult from a ToolInvocationResult
 *
 * Converts the internal tool result format to the VS Code API format
 * for use in chat responses.
 *
 * @param result - The tool invocation result
 * @param vscodeApi - VS Code API namespace (for constructors)
 * @returns A LanguageModelToolResult
 */
export const toLanguageModelToolResult = (
  result: ToolInvocationResult,
  vscodeApi: typeof vscode,
): vscode.LanguageModelToolResult => {
  const content = JSON.stringify(result);
  return new vscodeApi.LanguageModelToolResult([new vscodeApi.LanguageModelTextPart(content)]);
};
