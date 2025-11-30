/**
 * Copilot Tool Registration Module
 *
 * Provides infrastructure for registering Pilot tools with VS Code's
 * Language Model API.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { Logger } from '../utils/logger';
import type { ToolLogger } from './logging';
import type { CopilotToolName, ToolErrorResponse } from './types';

// =============================================================================
// Types
// =============================================================================

/**
 * Tool definition for registration
 */
export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  /** Unique tool name (must match contribution point in package.json) */
  readonly name: CopilotToolName;
  /** Human-readable description for the language model */
  readonly description: string;
  /** JSON Schema for the input */
  readonly inputSchema: object;
  /** Tags for tool discovery */
  readonly tags?: readonly string[];
  /** Handler function that executes the tool */
  readonly handler: (
    input: TInput,
    token: vscode.CancellationToken,
  ) => Promise<TOutput | ToolErrorResponse>;
  /** Optional preparation for invocation (customize progress message, require confirmation) */
  readonly prepareInvocation?: (
    input: TInput,
    token: vscode.CancellationToken,
  ) => Promise<vscode.PreparedToolInvocation | undefined>;
}

/**
 * Options for creating a tool registry
 */
export interface ToolRegistryOptions {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for status messages */
  readonly logger: Logger;
  /** Tool logger for invocation logging */
  readonly toolLogger: ToolLogger;
}

/**
 * Tool registry interface
 */
export interface ToolRegistry {
  /** Register a single tool definition */
  readonly registerTool: <TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>) => boolean;
  /** Register all Pilot tools (must call with tool definitions) */
  readonly registerTools: (definitions: readonly ToolDefinition[]) => number;
  /** Check if the LM API is available */
  readonly isAvailable: () => boolean;
  /** Get the count of registered tools */
  readonly registeredCount: () => number;
  /** Dispose all registrations */
  readonly dispose: () => void;
}

/**
 * Result of a tool invocation for the LM
 */
interface ToolResult {
  readonly success: boolean;
  readonly data?: unknown;
  readonly error?: string;
}

// =============================================================================
// Implementation
// =============================================================================

/**
 * Check if VS Code LM API is available
 *
 * @param vscodeApi - The VS Code API namespace
 * @returns True if lm.registerTool is available
 */
const isLmApiAvailable = (vscodeApi: typeof vscode): boolean => {
  return typeof vscodeApi?.lm?.registerTool === 'function';
};

/**
 * Create a VS Code LanguageModelTool from a ToolDefinition
 *
 * @param definition - The tool definition
 * @param toolLogger - Logger for tool invocations
 * @param vscodeApi - VS Code API namespace (for constructors)
 * @returns A LanguageModelTool instance
 */
const createLanguageModelTool = <TInput, TOutput>(
  definition: ToolDefinition<TInput, TOutput>,
  toolLogger: ToolLogger,
  vscodeApi: typeof vscode,
): vscode.LanguageModelTool<TInput> => {
  return {
    invoke: async (
      options: vscode.LanguageModelToolInvocationOptions<TInput>,
      token: vscode.CancellationToken,
    ): Promise<vscode.LanguageModelToolResult> => {
      const startTime = Date.now();
      toolLogger.logToolCall(definition.name, options.input);

      try {
        const result = await definition.handler(options.input, token);
        const durationMs = Date.now() - startTime;

        // Check if it's an error response
        if (result && typeof result === 'object' && 'success' in result && !result.success) {
          const errorResponse = result as ToolErrorResponse;
          toolLogger.logToolError(definition.name, errorResponse.error);
          return new vscodeApi.LanguageModelToolResult([
            new vscodeApi.LanguageModelTextPart(
              JSON.stringify({ success: false, error: errorResponse.error }),
            ),
          ]);
        }

        toolLogger.logToolResult(definition.name, result, durationMs);

        // Convert result to LanguageModelToolResult
        const toolResult: ToolResult = {
          success: true,
          data: result,
        };

        return new vscodeApi.LanguageModelToolResult([
          new vscodeApi.LanguageModelTextPart(JSON.stringify(toolResult)),
        ]);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        toolLogger.logToolError(definition.name, error);

        const errorResult: ToolResult = {
          success: false,
          error: errorMessage,
        };

        return new vscodeApi.LanguageModelToolResult([
          new vscodeApi.LanguageModelTextPart(JSON.stringify(errorResult)),
        ]);
      }
    },

    // Only add prepareInvocation if defined in the definition
    ...(definition.prepareInvocation
      ? {
          prepareInvocation: async (
            options: vscode.LanguageModelToolInvocationPrepareOptions<TInput>,
            token: vscode.CancellationToken,
          ): Promise<vscode.PreparedToolInvocation | undefined> => {
            return definition.prepareInvocation?.(options.input, token);
          },
        }
      : {}),
  };
};

/**
 * Create a no-op tool registry (when LM API is not available)
 *
 * @param logger - Logger for status messages
 * @returns A no-op ToolRegistry
 */
const createNoOpRegistry = (logger: Logger): ToolRegistry => {
  logger.warn('VS Code LM API is not available. Copilot tools will not be registered.');

  return Object.freeze({
    registerTool: (): boolean => false,
    registerTools: (): number => 0,
    isAvailable: (): boolean => false,
    registeredCount: (): number => 0,
    dispose: (): void => {},
  });
};

/**
 * Create an active tool registry
 *
 * @param options - Registry options
 * @returns An active ToolRegistry
 */
const createActiveRegistry = (options: ToolRegistryOptions): ToolRegistry => {
  const { vscode: vscodeApi, logger, toolLogger } = options;
  const disposables: vscode.Disposable[] = [];
  let registeredCount = 0;

  const registerTool = <TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): boolean => {
    try {
      const tool = createLanguageModelTool(definition, toolLogger, vscodeApi);
      const disposable = vscodeApi.lm.registerTool(definition.name, tool);
      disposables.push(disposable);
      registeredCount++;
      logger.debug(`Registered Copilot tool: ${definition.name}`);
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to register tool ${definition.name}: ${errorMessage}`);
      return false;
    }
  };

  const registerTools = (definitions: readonly ToolDefinition[]): number => {
    let count = 0;
    for (const definition of definitions) {
      if (registerTool(definition)) {
        count++;
      }
    }
    logger.info(`Registered ${count}/${definitions.length} Copilot tools`);
    return count;
  };

  const dispose = (): void => {
    for (const disposable of disposables) {
      try {
        disposable.dispose();
      } catch {
        // Ignore disposal errors
      }
    }
    disposables.length = 0;
    registeredCount = 0;
    logger.info('Disposed all Copilot tool registrations');
  };

  return Object.freeze({
    registerTool,
    registerTools,
    isAvailable: (): boolean => true,
    registeredCount: (): number => registeredCount,
    dispose,
  });
};

/**
 * Create a tool registry for registering Copilot tools with VS Code
 *
 * The registry handles:
 * - Checking LM API availability
 * - Registering tools with proper error handling
 * - Logging tool invocations
 * - Cleanup on dispose
 *
 * @param options - Registry options
 * @returns A ToolRegistry instance
 *
 * @example
 * ```typescript
 * const registry = createToolRegistry({
 *   vscode,
 *   logger,
 *   toolLogger,
 * });
 *
 * // Register individual tool
 * registry.registerTool({
 *   name: 'pilot_repl_evaluate',
 *   description: 'Evaluate code in the REPL',
 *   inputSchema: { ... },
 *   handler: async (input) => { ... }
 * });
 *
 * // Or register all at once
 * registry.registerTools(allToolDefinitions);
 *
 * // Cleanup
 * registry.dispose();
 * ```
 */
export const createToolRegistry = (options: ToolRegistryOptions): ToolRegistry => {
  const { vscode: vscodeApi, logger } = options;

  if (!isLmApiAvailable(vscodeApi)) {
    return createNoOpRegistry(logger);
  }

  logger.info('VS Code LM API is available. Initializing Copilot tool registry.');
  return createActiveRegistry(options);
};

/**
 * Create a disposable from a tool registry
 *
 * @param registry - The tool registry
 * @returns A Disposable that cleans up the registry
 */
export const createRegistryDisposable = (registry: ToolRegistry): vscode.Disposable => {
  return {
    dispose: (): void => {
      registry.dispose();
    },
  };
};
