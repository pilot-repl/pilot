/**
 * Script runner module for executing script files
 *
 * Orchestrates the full execution pipeline: read, compile (if TypeScript), and execute.
 *
 * @packageDocumentation
 */

import { readFile } from 'node:fs/promises';
import type * as vscode from 'vscode';
import type { PilotError } from '../types/errors';
import { createAccessError, createExecutionError, createTimeoutError } from '../types/errors';
import type { ScriptExecutionResult, ScriptInfo } from '../types/script';
import type { Logger } from '../utils/logger';
import { isTypeScriptFile } from '../utils/paths';
import { errAsync, okAsync, ResultAsync } from '../utils/result';
import { createScriptContext } from './contextFactory';
import { compileTypeScript } from './typescriptCompiler';

/**
 * Options for running a script
 */
export interface RunScriptOptions {
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
  /** Current workspace folder (if available) */
  readonly workspaceFolder?: vscode.WorkspaceFolder;
  /** Optional execution timeout in milliseconds */
  readonly timeout?: number;
}

/**
 * Read a script file from disk
 */
const readScriptFile = (scriptPath: string): ResultAsync<string, PilotError> => {
  return ResultAsync.fromPromise(readFile(scriptPath, 'utf-8'), (error): PilotError => {
    const message = error instanceof Error ? error.message : String(error);
    return createAccessError(scriptPath, 'read', message);
  });
};

/**
 * Compile TypeScript to JavaScript if needed
 */
const compileIfNeeded = (
  sourceCode: string,
  scriptInfo: ScriptInfo,
): ResultAsync<string, PilotError> => {
  if (!isTypeScriptFile(scriptInfo.path)) {
    // JavaScript file, no compilation needed
    return okAsync(sourceCode);
  }

  // Compile TypeScript
  const result = compileTypeScript(sourceCode, scriptInfo.path);
  return result.isOk() ? okAsync(result.value) : errAsync(result.error);
};

/**
 * Wrap code to support top-level await
 */
const wrapAsAsyncFunction = (code: string): string => {
  return `
    return (async () => {
      ${code}
    })();
  `;
};

/**
 * Execute JavaScript code with the provided context
 */
const executeCode = async (
  code: string,
  scriptInfo: ScriptInfo,
  context: {
    pilot: unknown;
    vscode: unknown;
    console: Console;
    require: NodeRequire;
  },
  timeout?: number,
): Promise<unknown> => {
  // Wrap code to support top-level await
  const wrappedCode = wrapAsAsyncFunction(code);

  // Create function with named parameters for context injection
  // Using Function constructor to create a function with specific parameter names
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const fn = new AsyncFunction('pilot', 'vscode', 'console', 'require', wrappedCode);

  // Execute with timeout if specified
  if (timeout !== undefined && timeout > 0) {
    return Promise.race([
      fn(context.pilot, context.vscode, context.console, context.require),
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(createTimeoutError(scriptInfo.path, timeout));
        }, timeout);
      }),
    ]);
  }

  return fn(context.pilot, context.vscode, context.console, context.require);
};

/**
 * Run a script file
 *
 * Orchestrates the full execution pipeline:
 * 1. Read the script file from disk
 * 2. Compile TypeScript to JavaScript (if .ts file)
 * 3. Create isolated execution context
 * 4. Execute the code
 * 5. Return success or error result
 *
 * @param scriptInfo - Information about the script to run
 * @param options - Execution options
 * @returns ResultAsync containing execution result or error
 *
 * @example
 * ```typescript
 * const result = await runScript(scriptInfo, {
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   logger,
 * });
 *
 * result.match(
 *   (success) => console.log(`Script completed in ${success.durationMs}ms`),
 *   (error) => console.error(`Script failed: ${error.message}`)
 * );
 * ```
 */
export const runScript = (
  scriptInfo: ScriptInfo,
  options: RunScriptOptions,
): ResultAsync<ScriptExecutionResult, PilotError> => {
  const { vscodeApi, extensionContext, logger, workspaceFolder, timeout } = options;
  const startTime = Date.now();

  logger.info(`Running script: ${scriptInfo.name}`);

  return readScriptFile(scriptInfo.path)
    .andThen((sourceCode) => compileIfNeeded(sourceCode, scriptInfo))
    .andThen((compiledCode) => {
      // Create isolated execution context
      const contextOptions: Parameters<typeof createScriptContext>[0] = {
        scriptInfo,
        vscodeApi,
        extensionContext,
        logger,
        mode: 'isolated',
      };

      if (workspaceFolder !== undefined) {
        (contextOptions as { workspaceFolder?: typeof workspaceFolder }).workspaceFolder =
          workspaceFolder;
      }

      const context = createScriptContext(contextOptions);

      // Execute the code
      return ResultAsync.fromPromise(
        executeCode(compiledCode, scriptInfo, context, timeout),
        (error): PilotError => {
          // Check if it's a timeout error we threw
          if (
            typeof error === 'object' &&
            error !== null &&
            'type' in error &&
            error.type === 'timeout'
          ) {
            return error as PilotError;
          }

          // Wrap as execution error
          const cause = error instanceof Error ? error : new Error(String(error));
          return createExecutionError(scriptInfo.path, cause.message, cause);
        },
      ).map(
        (returnValue): ScriptExecutionResult => ({
          type: 'success',
          scriptInfo,
          returnValue,
          durationMs: Date.now() - startTime,
        }),
      );
    })
    .mapErr((error) => {
      logger.error(`Script failed: ${error.message}`);
      return error;
    });
};

/**
 * Create a script failure result from an error
 */
export const createScriptFailureResult = (
  scriptInfo: ScriptInfo,
  error: PilotError,
  durationMs: number,
): ScriptExecutionResult => {
  const base = {
    type: 'failure' as const,
    scriptInfo,
    message: error.message,
    durationMs,
  };

  if (error.cause !== undefined) {
    return { ...base, error: error.cause };
  }

  return base;
};
