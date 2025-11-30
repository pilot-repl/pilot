/**
 * REPL evaluator module for executing code in session context
 *
 * Compiles TypeScript and executes JavaScript with access to session state,
 * VS Code API, and Pilot API.
 *
 * @packageDocumentation
 */
/** biome-ignore-all lint/complexity/useLiteralKeys: biome limitation */

import { inspect } from 'node:util';
import type * as vscode from 'vscode';
import type { PilotApi } from '../api/pilot';
import { compileTypeScript } from '../core/typescriptCompiler';
import type {
  EvalResult,
  EvalSuccess,
  EvalError as ReplEvalError,
  ReplUtilities,
} from '../types/repl';
import type { Logger } from '../utils/logger';
import { errAsync, ResultAsync } from '../utils/result';
import type { ReplSessionState } from './session';

/**
 * Help text for the REPL console
 */
const HELP_TEXT = `

PILOT REPL CONSOLE HELP
──────────────────────

AVAILABLE GLOBALS:
─────────────────
vscode     - Full VS Code API
pilot      - Pilot API for UI, notifications, state
$          - REPL utilities (see below)
console    - Console for logging
require    - Node.js require function
_, __, ___ - Last 3 evaluation results

REPL UTILITIES ($):
──────────────────
$.clear()           - Clear the console
$.inspect(value)    - Pretty-print a value
$.history(n)        - Get last n commands
$.session()         - Get session info
$._(n)              - Get nth previous result
$.set(name, value)  - Store a variable
$.get(name)         - Retrieve a stored variable
$.vars()            - List stored variables
$.unset(name)       - Delete a stored variable

EXAMPLES:
────────
vscode.window.activeTextEditor    // Get active editor
pilot.notify("Hello!")            // Show notification
await pilot.input()               // Prompt for input
$.set("x", 42)                    // Store value

Type 'help()' to show this message again.
`.trim();

/**
 * Callbacks for REPL actions that need to communicate with the UI
 */
export interface ReplActions {
  /** Called when $.clear() is executed - should clear the console UI */
  readonly onClear?: () => void;
  /** Get command history entries */
  readonly getCommandHistory?: (count: number) => readonly string[];
  /** Called after any evaluation completes - should update the console UI */
  readonly onEvaluationResult?: (code: string, result: EvalResult) => void;
}

/**
 * Options for creating a REPL evaluator
 */
export interface CreateReplEvaluatorOptions {
  /** The REPL session for state management */
  readonly session: ReplSessionState;
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Pilot API instance */
  readonly pilotApi: PilotApi;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * REPL evaluator for executing code in session context
 */
export interface ReplEvaluator {
  /**
   * Evaluate code in the REPL context
   * @param code - TypeScript or JavaScript code to evaluate
   * @returns ResultAsync with evaluation result or error
   */
  readonly evaluate: (code: string) => ResultAsync<EvalSuccess, ReplEvalError>;

  /**
   * Get the current session
   */
  readonly getSession: () => ReplSessionState;

  /**
   * Set action callbacks for REPL utilities
   * Call this after the console panel is created to wire up UI actions
   * @param actions - Callbacks for REPL actions
   */
  readonly setActions: (actions: ReplActions) => void;
}

/**
 * Check if code appears to be TypeScript (has type annotations)
 */
const looksLikeTypeScript = (code: string): boolean => {
  // Simple heuristics for detecting TypeScript
  const typePatterns = [
    /:\s*(string|number|boolean|any|unknown|void|never|object)\b/, // Type annotations
    /:\s*\w+\[\]/, // Array types
    /:\s*\w+</, // Generic types
    /<\w+>/, // Generic type parameters
    /\bas\s+\w+/, // Type assertions
    /interface\s+\w+/, // Interface declarations
    /type\s+\w+\s*=/, // Type aliases
    /:\s*\(\s*\w+/, // Function parameter types
    /\)\s*:\s*\w+/, // Return type annotations
  ];

  return typePatterns.some((pattern) => pattern.test(code));
};

/**
 * Format a value for display in REPL output
 */
const formatDisplayValue = (value: unknown, depth = 2): string => {
  if (value === undefined) {
    return 'undefined';
  }
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'string') {
    // For multi-line strings, display as-is; for single-line, use JSON.stringify
    if (value.includes('\n')) {
      return value;
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'function') {
    const name = value.name || 'anonymous';
    return `[Function: ${name}]`;
  }
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
  if (typeof value === 'object') {
    return inspect(value, { depth, colors: false, maxArrayLength: 100 });
  }
  return String(value);
};

/**
 * Get the type string for a value
 */
const getValueType = (value: unknown): string => {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (value instanceof Error) {
    return 'error';
  }
  if (value instanceof Promise) {
    return 'promise';
  }
  return typeof value;
};

/**
 * Create a scoped console that logs through the provided logger
 */
const createScopedConsole = (logger: Logger): Console => {
  const formatArgs = (...args: unknown[]): string => {
    return args.map((arg) => (typeof arg === 'string' ? arg : formatDisplayValue(arg))).join(' ');
  };

  return {
    log: (...args: unknown[]) => logger.info(formatArgs(...args)),
    info: (...args: unknown[]) => logger.info(formatArgs(...args)),
    debug: (...args: unknown[]) => logger.debug(formatArgs(...args)),
    warn: (...args: unknown[]) => logger.warn(formatArgs(...args)),
    error: (...args: unknown[]) => logger.error(formatArgs(...args)),
    trace: (...args: unknown[]) => logger.debug(formatArgs(...args)),
    dir: (obj: unknown) => logger.info(formatDisplayValue(obj, 4)),
    dirxml: (...args: unknown[]) => logger.info(formatArgs(...args)),
    table: (data: unknown) => logger.info(formatDisplayValue(data)),
    count: () => {},
    countReset: () => {},
    assert: (condition?: boolean, ...data: unknown[]) => {
      if (!condition) {
        logger.error(`Assertion failed: ${formatArgs(...data)}`);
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
 * Wrap code to support top-level await
 */
const wrapForAsyncExecution = (code: string): string => {
  // Wrap in async IIFE to support top-level await
  // Must return the IIFE so the outer function returns the Promise
  return `return (async () => {\n${code}\n})()`;
};

/**
 * Check if a single statement needs to be wrapped in a return
 */
const statementNeedsReturn = (statement: string): boolean => {
  const trimmed = statement.trim();

  // Empty statement
  if (trimmed.length === 0) {
    return false;
  }

  // Don't add return for statements that can't have one
  const noReturnPatterns = [
    /^(const|let|var)\s+/, // Variable declarations
    /^function\s+\w+\s*\(/, // Named function declarations
    /^class\s+/, // Class declarations
    /^if\s*\(/, // If statements
    /^for\s*\(/, // For loops
    /^while\s*\(/, // While loops
    /^switch\s*\(/, // Switch statements
    /^try\s*\{/, // Try blocks
    /^import\s+/, // Import statements
    /^export\s+/, // Export statements
    /^return\s+/, // Already has return
    /^throw\s+/, // Throw statements
  ];

  return !noReturnPatterns.some((pattern) => pattern.test(trimmed));
};

/**
 * Split code into statements, properly handling strings, template literals, and nested structures
 */
const splitIntoStatements = (code: string): string[] => {
  const trimmed = code.trim();

  if (trimmed.length === 0) {
    return [];
  }

  // If no semicolons, it's a single statement
  if (!trimmed.includes(';')) {
    return [trimmed];
  }

  const statements: string[] = [];
  let current = '';
  let i = 0;

  // Track nesting depth for different brackets
  let braceDepth = 0; // { }
  let parenDepth = 0; // ( )
  let bracketDepth = 0; // [ ]

  // Track string/template state
  let inString: false | "'" | '"' | '`' = false;
  let inTemplateExpr = 0; // Depth of ${} inside template literals

  while (i < trimmed.length) {
    const char = trimmed.charAt(i);
    const nextChar = trimmed.charAt(i + 1);

    // Handle escape sequences in strings
    if (inString && char === '\\' && i + 1 < trimmed.length) {
      current += char + nextChar;
      i += 2;
      continue;
    }

    // Handle string/template literal boundaries
    if (!inString) {
      if (char === "'" || char === '"' || char === '`') {
        inString = char;
        current += char;
        i++;
        continue;
      }
    } else {
      // Inside a string
      if (char === inString) {
        // Check if we're in a template literal with nested ${}
        if (inString === '`' && inTemplateExpr > 0) {
          // Stay in template literal, just add the char
          current += char;
          i++;
          continue;
        }
        // End of string
        inString = false;
        current += char;
        i++;
        continue;
      }

      // Handle ${} inside template literals
      if (inString === '`' && char === '$' && nextChar === '{') {
        inTemplateExpr++;
        current += '${';
        i += 2;
        continue;
      }

      if (inString === '`' && inTemplateExpr > 0 && char === '}') {
        inTemplateExpr--;
        current += char;
        i++;
        continue;
      }

      // Regular character inside string
      current += char;
      i++;
      continue;
    }

    // Not in a string - track bracket depth
    if (char === '{') {
      braceDepth++;
    } else if (char === '}') {
      braceDepth--;
    } else if (char === '(') {
      parenDepth++;
    } else if (char === ')') {
      parenDepth--;
    } else if (char === '[') {
      bracketDepth++;
    } else if (char === ']') {
      bracketDepth--;
    }

    // Check for statement separator (semicolon at top level)
    if (char === ';' && braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
      const stmt = current.trim();
      if (stmt.length > 0) {
        statements.push(stmt);
      }
      current = '';
      i++;
      continue;
    }

    current += char;
    i++;
  }

  // Don't forget the last statement (may not end with semicolon)
  const lastStmt = current.trim();
  if (lastStmt.length > 0) {
    statements.push(lastStmt);
  }

  return statements;
};

/**
 * Prepare code for execution
 * For multi-statement code, adds return to the last expression if needed
 */
const prepareCode = (code: string, isTypeScript: boolean): string => {
  let prepared = code.trim();

  // Split into statements
  const statements = splitIntoStatements(prepared);

  if (statements.length === 0) {
    prepared = 'return undefined;';
  } else if (statements.length === 1) {
    // Single statement
    const stmt = statements[0] ?? '';
    if (statementNeedsReturn(stmt)) {
      prepared = `return (${stmt});`;
    } else {
      prepared = `${stmt};`;
    }
  } else {
    // Multiple statements - add return to last if it's an expression
    const lastStmt = statements[statements.length - 1] ?? '';
    const beforeLast = `${statements.slice(0, -1).join(';\n')};`;

    if (statementNeedsReturn(lastStmt)) {
      prepared = `${beforeLast}\nreturn (${lastStmt});`;
    } else {
      prepared = `${statements.join(';\n')};`;
    }
  }

  // Wrap for async execution
  prepared = wrapForAsyncExecution(prepared);

  // If TypeScript, compile to JavaScript
  if (isTypeScript) {
    const compileResult = compileTypeScript(prepared, 'repl.ts');
    if (compileResult.isErr()) {
      throw new Error(compileResult.error.message);
    }
    prepared = compileResult.value;
  }

  return prepared;
};

/**
 * Build the execution context with all available variables
 */
const buildExecutionContext = (
  session: ReplSessionState,
  vscodeApi: typeof vscode,
  pilotApi: PilotApi,
  scopedConsole: Console,
  logger: Logger,
  getActions: () => ReplActions,
): Record<string, unknown> => {
  const history = session.getResultHistory();

  // Build context with all session variables
  const context: Record<string, unknown> = {};

  // Add session variables first (can be overwritten by special vars)
  for (const name of session.listVariables()) {
    context[name] = session.getVariable(name);
  }

  // Create REPL utilities ($)
  const replUtilities: ReplUtilities = {
    inspect: (value: unknown, depth = 2): string => {
      return require('node:util').inspect(value, { depth, colors: false });
    },
    clear: (): void => {
      const actions = getActions();
      if (actions.onClear) {
        actions.onClear();
      } else {
        logger.warn('$.clear() called but no console panel is connected');
      }
    },
    history: (count = 10): readonly import('../types/repl').HistoryEntry[] => {
      const actions = getActions();
      if (actions.getCommandHistory) {
        const commands = actions.getCommandHistory(count);
        // Convert to HistoryEntry format (simplified - just the commands)
        return commands.map((code, index) => ({
          id: `hist-${index}`,
          code,
          result: {
            type: 'success' as const,
            value: undefined,
            valueType: 'undefined',
            displayValue: '',
            durationMs: 0,
          },
          timestamp: Date.now(),
        }));
      }
      return [];
    },
    saveSession: async (_filename?: string): Promise<string> => {
      logger.warn('$.saveSession is not yet implemented');
      return '';
    },
    load: async (_scriptPath: string): Promise<unknown> => {
      logger.warn('$.load is not yet implemented');
      return undefined;
    },
    scripts: async (): Promise<readonly import('../types/script').ScriptInfo[]> => {
      logger.warn('$.scripts is not yet implemented');
      return [];
    },
    session: (): import('../types/repl').SessionInfo => {
      return {
        id: 'repl-session',
        createdAt: Date.now(),
        commandCount: session.evaluationCount,
        variables: session.listVariables(),
        isDirty: session.listVariables().length > 0,
      };
    },
    _: (index = 0): unknown => {
      const histArr = [history._, history.__, history.___];
      return index >= 0 && index < histArr.length ? histArr[index] : undefined;
    },
    set: (name: string, value: unknown): void => {
      session.setVariable(name, value);
    },
    get: (name: string): unknown => {
      return session.getVariable(name);
    },
    vars: (): readonly string[] => {
      return session.listVariables();
    },
    unset: (name: string): boolean => {
      return session.deleteVariable(name);
    },
  };

  // Create help function - returns the help text directly to display in REPL
  const help = (): string => {
    return HELP_TEXT;
  };

  // Add special variables (these take precedence)
  context['vscode'] = vscodeApi;
  context['pilot'] = pilotApi;
  context['console'] = scopedConsole;
  context['require'] = require;
  context['$'] = replUtilities;
  context['help'] = help;

  // Result history
  context['_'] = history._;
  context['__'] = history.__;
  context['___'] = history.___;

  return context;
};

/**
 * Execute code in the given context
 */
const executeCode = async (
  code: string,
  context: Record<string, unknown>,
): Promise<{ value: unknown; durationMs: number }> => {
  const startTime = performance.now();

  // Build function arguments from context
  const argNames = Object.keys(context);
  const argValues = Object.values(context);

  // Create and execute the function
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const fn = new Function(...argNames, code);
  const value = await fn(...argValues);

  const durationMs = performance.now() - startTime;

  return { value, durationMs };
};

/**
 * Create a REPL evaluator
 *
 * The evaluator compiles TypeScript (if needed) and executes code with access to:
 * - `vscode` - VS Code API
 * - `pilot` - Pilot API
 * - `_`, `__`, `___` - Result history
 * - `console` - Redirected to logger
 * - `require` - Node's require
 * - All session variables
 *
 * @param options - Evaluator creation options
 * @returns A REPL evaluator
 *
 * @example
 * ```typescript
 * const evaluator = createReplEvaluator({
 *   session,
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   pilotApi: pilot,
 *   logger,
 * });
 *
 * const result = await evaluator.evaluate('1 + 1');
 * result.match(
 *   (success) => console.log(success.displayValue), // "2"
 *   (error) => console.error(error.message)
 * );
 * ```
 */
export const createReplEvaluator = (options: CreateReplEvaluatorOptions): ReplEvaluator => {
  const { session, vscodeApi, extensionContext: _extensionContext, pilotApi, logger } = options;

  // Create scoped console
  const scopedConsole = createScopedConsole(logger);

  // Mutable actions state - can be set after creation via setActions()
  let currentActions: ReplActions = {};

  // Getter for actions (used by buildExecutionContext)
  const getActions = (): ReplActions => currentActions;

  const evaluate = (code: string): ResultAsync<EvalSuccess, ReplEvalError> => {
    const startTime = performance.now();

    // Detect if TypeScript
    const isTypeScript = looksLikeTypeScript(code);

    try {
      // Prepare code (add return, wrap async, compile TS)
      const preparedCode = prepareCode(code, isTypeScript);

      // Build execution context
      const context = buildExecutionContext(
        session,
        vscodeApi,
        pilotApi,
        scopedConsole,
        logger,
        getActions,
      );

      // Execute and return result
      return ResultAsync.fromPromise(executeCode(preparedCode, context), (error): ReplEvalError => {
        const durationMs = performance.now() - startTime;
        const err = error instanceof Error ? error : new Error(String(error));

        // Try to extract line/column from stack trace
        let line: number | undefined;
        let column: number | undefined;

        if (err.stack) {
          // Look for line numbers in stack trace
          const match = /<anonymous>:(\d+):(\d+)/.exec(err.stack);
          if (match?.[1] && match[2]) {
            line = Number.parseInt(match[1], 10) - 2; // Adjust for wrapper
            column = Number.parseInt(match[2], 10);
          }
        }

        // Build a more helpful error message
        const locationInfo =
          line !== undefined
            ? ` (line ${line}${column !== undefined ? `, column ${column}` : ''})`
            : '';
        const errorMessage = `Evaluation failed${locationInfo}: ${err.message}`;

        const result: ReplEvalError = {
          type: 'error',
          message: errorMessage,
          durationMs,
        };

        // Only add optional properties if defined
        if (err.stack !== undefined) {
          (result as { stack?: string }).stack = err.stack;
        }
        if (line !== undefined) {
          (result as { line?: number }).line = line;
        }
        if (column !== undefined) {
          (result as { column?: number }).column = column;
        }

        // Notify UI of the evaluation error
        currentActions.onEvaluationResult?.(code, result);

        return result;
      }).map(({ value, durationMs }): EvalSuccess => {
        // Update session with result
        session.pushResult(value);
        session.incrementEvaluationCount();

        const result: EvalSuccess = {
          type: 'success',
          value,
          valueType: getValueType(value),
          displayValue: formatDisplayValue(value),
          durationMs,
        };

        // Notify UI of the evaluation result
        currentActions.onEvaluationResult?.(code, result);

        return result;
      });
    } catch (error) {
      // Handle synchronous errors (e.g., compilation errors)
      const durationMs = performance.now() - startTime;
      const err = error instanceof Error ? error : new Error(String(error));

      const evalError: ReplEvalError = {
        type: 'error',
        message: err.message,
        durationMs,
      };

      // Only add stack if defined
      if (err.stack !== undefined) {
        (evalError as { stack?: string }).stack = err.stack;
      }

      // Notify UI of the evaluation error
      currentActions.onEvaluationResult?.(code, evalError);

      return errAsync(evalError);
    }
  };

  const getSession = (): ReplSessionState => session;

  const setActions = (actions: ReplActions): void => {
    currentActions = actions;
    logger.debug('REPL actions registered', {
      hasOnClear: !!actions.onClear,
      hasGetCommandHistory: !!actions.getCommandHistory,
      hasOnEvaluationResult: !!actions.onEvaluationResult,
    });
  };

  return {
    evaluate,
    getSession,
    setActions,
  };
};

// Re-export ResultAsync for convenience
export { ResultAsync } from '../utils/result';
