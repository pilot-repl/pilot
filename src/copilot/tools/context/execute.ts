/**
 * Copilot Tool: pilot_execute
 *
 * One-shot code execution tool for quick code execution outside the REPL.
 * Creates a fresh context each time (no variable persistence).
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import { compileTypeScript } from '../../../core/typescriptCompiler';
import type { Logger } from '../../../utils/logger';
import type { ToolDefinition } from '../../registration';
import { serializeValue } from '../../serializer';
import type { ToolErrorResponse } from '../../types';

/**
 * Dependencies for the execute tool
 */
export interface ExecuteToolDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
  /** Extension context */
  readonly extensionContext: vscode.ExtensionContext;
}

/**
 * Input for pilot_execute tool
 */
export interface PilotExecuteInput {
  /** Code to execute (required) */
  readonly code: string;
  /** Wait for async result (default: true) */
  readonly awaitResult?: boolean;
  /** Timeout in ms (default: 30000) */
  readonly timeout?: number;
}

/**
 * Output for pilot_execute tool
 */
export interface PilotExecuteOutput {
  /** Whether execution succeeded */
  readonly success: true;
  /** Serialized result (if any) */
  readonly result?: string;
  /** Type of result */
  readonly resultType?: string;
  /** Execution time in ms */
  readonly duration: number;
}

/**
 * Error output for pilot_execute tool
 */
export interface PilotExecuteErrorOutput {
  readonly success: false;
  /** Error message */
  readonly error: string;
  /** Execution time in ms */
  readonly duration: number;
}

/**
 * JSON Schema for pilot_execute input
 */
const inputSchema = {
  type: 'object',
  properties: {
    code: {
      type: 'string',
      description: 'The TypeScript or JavaScript code to execute.',
    },
    awaitResult: {
      type: 'boolean',
      description: 'Whether to wait for async results. Default: true.',
    },
    timeout: {
      type: 'number',
      description: 'Timeout in milliseconds. Default: 30000.',
    },
  },
  required: ['code'],
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Executes TypeScript or JavaScript code in a fresh, isolated context with access to the VS Code API.

Unlike the REPL, this tool:
- Creates a fresh context each time (no variable persistence)
- Has no result history (_, __, ___)
- Is faster for simple operations
- Does not update any UI

Available in context:
- vscode: Full VS Code API namespace
- console: Scoped console for logging
- require: Node.js require function

Use this for quick, one-off operations that don't need session state.
For interactive exploration with persistent state, use the REPL tools instead.`;

/**
 * Tool tags for discovery
 */
const tags = ['execute', 'code', 'vscode', 'pilot'] as const;

/**
 * Default timeout in milliseconds
 */
const DEFAULT_TIMEOUT = 30000;

/**
 * Check if code appears to be TypeScript (has type annotations)
 */
const looksLikeTypeScript = (code: string): boolean => {
  const typePatterns = [
    /:\s*(string|number|boolean|any|unknown|void|never|object)\b/,
    /:\s*\w+\[\]/,
    /:\s*\w+</,
    /<\w+>/,
    /\bas\s+\w+/,
    /interface\s+\w+/,
    /type\s+\w+\s*=/,
    /:\s*\(\s*\w+/,
    /\)\s*:\s*\w+/,
  ];

  return typePatterns.some((pattern) => pattern.test(code));
};

/**
 * Check if a single statement needs to be wrapped in a return
 */
const statementNeedsReturn = (statement: string): boolean => {
  const trimmed = statement.trim();

  if (trimmed.length === 0) {
    return false;
  }

  const noReturnPatterns = [
    /^(const|let|var)\s+/,
    /^function\s+\w+\s*\(/,
    /^class\s+/,
    /^if\s*\(/,
    /^for\s*\(/,
    /^while\s*\(/,
    /^switch\s*\(/,
    /^try\s*\{/,
    /^import\s+/,
    /^export\s+/,
    /^return\s+/,
    /^throw\s+/,
  ];

  return !noReturnPatterns.some((pattern) => pattern.test(trimmed));
};

/**
 * Check if code contains balanced curly braces
 */
const hasBalancedBraces = (code: string): boolean => {
  let depth = 0;
  for (const char of code) {
    if (char === '{') {
      depth++;
    }
    if (char === '}') {
      depth--;
    }
    if (depth < 0) {
      return false;
    }
  }
  return depth === 0;
};

/**
 * Split code into statements (simple heuristic)
 */
const splitIntoStatements = (code: string): string[] => {
  const trimmed = code.trim();

  if (!trimmed.includes(';')) {
    return trimmed.length > 0 ? [trimmed] : [];
  }

  if (trimmed.includes('{')) {
    if (hasBalancedBraces(trimmed)) {
      if (trimmed.endsWith('}')) {
        return [trimmed];
      }
    }
  }

  const statements = trimmed
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return statements;
};

/**
 * Wrap code to support top-level await
 */
const wrapForAsyncExecution = (code: string): string => {
  return `return (async () => {\n${code}\n})()`;
};

/**
 * Prepare code for execution
 */
const prepareCode = (code: string, isTypeScript: boolean): string => {
  let prepared = code.trim();

  const statements = splitIntoStatements(prepared);

  if (statements.length === 0) {
    prepared = 'return undefined;';
  } else if (statements.length === 1) {
    const stmt = statements[0] ?? '';
    if (statementNeedsReturn(stmt)) {
      prepared = `return (${stmt});`;
    } else {
      prepared = `${stmt};`;
    }
  } else {
    const lastStmt = statements[statements.length - 1] ?? '';
    const beforeLast = `${statements.slice(0, -1).join(';\n')};`;

    if (statementNeedsReturn(lastStmt)) {
      prepared = `${beforeLast}\nreturn (${lastStmt});`;
    } else {
      prepared = `${statements.join(';\n')};`;
    }
  }

  prepared = wrapForAsyncExecution(prepared);

  if (isTypeScript) {
    const compileResult = compileTypeScript(prepared, 'execute.ts');
    if (compileResult.isErr()) {
      throw new Error(compileResult.error.message);
    }
    prepared = compileResult.value;
  }

  return prepared;
};

/**
 * Create a scoped console that logs through the provided logger
 */
const createScopedConsole = (logger: Logger): Console => {
  const formatArgs = (...args: unknown[]): string => {
    return args.map((arg) => (typeof arg === 'string' ? arg : String(arg))).join(' ');
  };

  return {
    log: (...args: unknown[]) => logger.info(`[execute] ${formatArgs(...args)}`),
    info: (...args: unknown[]) => logger.info(`[execute] ${formatArgs(...args)}`),
    debug: (...args: unknown[]) => logger.debug(`[execute] ${formatArgs(...args)}`),
    warn: (...args: unknown[]) => logger.warn(`[execute] ${formatArgs(...args)}`),
    error: (...args: unknown[]) => logger.error(`[execute] ${formatArgs(...args)}`),
    trace: (...args: unknown[]) => logger.debug(`[execute] ${formatArgs(...args)}`),
    dir: (obj: unknown) => logger.info(`[execute] ${String(obj)}`),
    dirxml: (...args: unknown[]) => logger.info(`[execute] ${formatArgs(...args)}`),
    table: (data: unknown) => logger.info(`[execute] ${String(data)}`),
    count: () => {},
    countReset: () => {},
    assert: (condition?: boolean, ...data: unknown[]) => {
      if (!condition) {
        logger.error(`[execute] Assertion failed: ${formatArgs(...data)}`);
      }
    },
    clear: () => {},
    group: () => {},
    groupCollapsed: () => {},
    groupEnd: () => {},
    time: () => {},
    timeEnd: () => {},
    timeLog: () => {},
    timeStamp: () => {},
    profile: () => {},
    profileEnd: () => {},
    Console: console.Console,
  } as Console;
};

/**
 * Build the execution context for fresh execution
 */
const buildFreshContext = (
  vscodeApi: typeof vscode,
  scopedConsole: Console,
): Record<string, unknown> => {
  return {
    vscode: vscodeApi,
    console: scopedConsole,
    require: require,
  };
};

/**
 * Execute code with timeout
 */
const executeWithTimeout = async (
  code: string,
  context: Record<string, unknown>,
  timeout: number,
  awaitResult: boolean,
): Promise<unknown> => {
  const argNames = Object.keys(context);
  const argValues = Object.values(context);

  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const fn = new Function(...argNames, code);
  const result = fn(...argValues);

  if (!awaitResult) {
    return result;
  }

  // Handle async results with timeout
  if (result instanceof Promise) {
    return Promise.race([
      result,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error(`Execution timed out after ${timeout}ms`)), timeout);
      }),
    ]);
  }

  return result;
};

/**
 * Handler for pilot_execute
 */
const createHandler = (
  deps: ExecuteToolDependencies,
): ((
  input: PilotExecuteInput,
  token: vscode.CancellationToken,
) => Promise<PilotExecuteOutput | PilotExecuteErrorOutput | ToolErrorResponse>) => {
  const { vscode: vscodeApi, logger } = deps;

  return async (
    input: PilotExecuteInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotExecuteOutput | PilotExecuteErrorOutput | ToolErrorResponse> => {
    const startTime = performance.now();

    try {
      logger.debug('pilot_execute called', { codeLength: input.code.length });

      const { code, awaitResult = true, timeout = DEFAULT_TIMEOUT } = input;

      if (!code || code.trim().length === 0) {
        return {
          success: false,
          error: 'Code is required and cannot be empty',
          duration: performance.now() - startTime,
        };
      }

      // Detect TypeScript and prepare code
      const isTypeScript = looksLikeTypeScript(code);
      const preparedCode = prepareCode(code, isTypeScript);

      // Create fresh isolated context
      const scopedConsole = createScopedConsole(logger);
      const context = buildFreshContext(vscodeApi, scopedConsole);

      // Execute with timeout
      const value = await executeWithTimeout(preparedCode, context, timeout, awaitResult);

      const duration = performance.now() - startTime;

      // Serialize the result
      const serialized = serializeValue(value);

      logger.info('Code executed successfully', { duration, resultType: serialized.type });

      return {
        success: true,
        result: serialized.formatted,
        resultType: serialized.type,
        duration,
      };
    } catch (error) {
      const duration = performance.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);

      logger.error('pilot_execute failed', errorMessage);

      return {
        success: false,
        error: errorMessage,
        duration,
      };
    }
  };
};

/**
 * Create the pilot_execute tool definition
 *
 * @param deps - Execute tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createExecuteTool({
 *   vscode,
 *   logger,
 *   extensionContext,
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createExecuteTool = (
  deps: ExecuteToolDependencies,
): ToolDefinition<PilotExecuteInput, PilotExecuteOutput | PilotExecuteErrorOutput> => {
  return {
    name: 'pilot_execute',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
