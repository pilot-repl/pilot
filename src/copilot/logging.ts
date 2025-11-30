/**
 * Copilot Tool Logger
 *
 * Wraps the existing logger infrastructure to provide specialized
 * logging for Copilot tool invocations.
 *
 * @packageDocumentation
 */

import type { Logger } from '../utils/logger';
import { createScopedLogger } from '../utils/logger';
import { formatValue } from '../utils/valueFormatter';
import type { CopilotToolName } from './types';

/**
 * Tool logger interface for Copilot tools
 */
export interface ToolLogger {
  /**
   * Log a tool invocation with its input
   *
   * @param toolName - Name of the tool being invoked
   * @param input - Input parameters for the tool
   */
  readonly logToolCall: (toolName: CopilotToolName, input: unknown) => void;

  /**
   * Log a successful tool result
   *
   * @param toolName - Name of the tool that completed
   * @param output - Output from the tool
   * @param durationMs - Execution duration in milliseconds
   */
  readonly logToolResult: (toolName: CopilotToolName, output: unknown, durationMs: number) => void;

  /**
   * Log a tool error
   *
   * @param toolName - Name of the tool that failed
   * @param error - Error that occurred
   */
  readonly logToolError: (toolName: CopilotToolName, error: unknown) => void;
}

/**
 * Format duration for display
 */
const formatDuration = (durationMs: number): string => {
  if (durationMs < 1) {
    return '<1ms';
  }
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`;
  }
  return `${(durationMs / 1000).toFixed(2)}s`;
};

/**
 * Format input/output for logging
 * Uses compact formatting for readability in logs
 */
const formatForLog = (value: unknown): string => {
  if (value === undefined) {
    return 'undefined';
  }
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'string') {
    // Truncate very long strings in logs for readability
    if (value.length > 200) {
      return JSON.stringify(`${value.slice(0, 200)}...`);
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object') {
    try {
      const json = JSON.stringify(value);
      // Truncate very long objects in logs for readability
      if (json.length > 500) {
        return `${json.slice(0, 500)}...`;
      }
      return json;
    } catch {
      return formatValue(value, { depth: 2 });
    }
  }
  return String(value);
};

/**
 * Create a no-op tool logger (when logging is disabled)
 */
const createNoOpToolLogger = (): ToolLogger => {
  const noop = (): void => {};
  return Object.freeze({
    logToolCall: noop,
    logToolResult: noop,
    logToolError: noop,
  });
};

/**
 * Create an active tool logger that logs to the scoped logger
 */
const createActiveToolLogger = (scopedLogger: Logger): ToolLogger => {
  return Object.freeze({
    logToolCall: (toolName: CopilotToolName, input: unknown): void => {
      const formattedInput = formatForLog(input);
      scopedLogger.info(`${toolName} called with: ${formattedInput}`);
    },

    logToolResult: (toolName: CopilotToolName, output: unknown, durationMs: number): void => {
      const duration = formatDuration(durationMs);
      const formattedOutput = formatForLog(output);
      scopedLogger.info(`${toolName} completed in ${duration}: ${formattedOutput}`);
    },

    logToolError: (toolName: CopilotToolName, error: unknown): void => {
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : formatForLog(error);
      scopedLogger.error(`${toolName} failed: ${errorMessage}`);
    },
  });
};

/**
 * Create a tool logger for Copilot tools
 *
 * When enabled, logs tool invocations, results, and errors to the output channel.
 * When disabled, returns a no-op logger that doesn't log anything.
 *
 * @param parentLogger - The parent logger to create a scoped logger from
 * @param enabled - Whether logging is enabled
 * @returns A tool logger instance
 *
 * @example
 * ```typescript
 * const logger = createLoggerWithContext(outputChannel);
 * const toolLogger = createToolLogger(logger, true);
 *
 * toolLogger.logToolCall('pilot_repl_evaluate', { code: 'const x = 1' });
 * // Output: 2024-01-01T00:00:00.000Z [INFO][Copilot] pilot_repl_evaluate called with: {"code":"const x = 1"}
 *
 * toolLogger.logToolResult('pilot_repl_evaluate', { success: true }, 15);
 * // Output: 2024-01-01T00:00:00.000Z [INFO][Copilot] pilot_repl_evaluate completed in 15ms: {"success":true}
 *
 * toolLogger.logToolError('pilot_repl_evaluate', new Error('Syntax error'));
 * // Output: 2024-01-01T00:00:00.000Z [ERROR][Copilot] pilot_repl_evaluate failed: Syntax error
 * ```
 */
export const createToolLogger = (parentLogger: Logger, enabled: boolean): ToolLogger => {
  if (!enabled) {
    return createNoOpToolLogger();
  }

  const scopedLogger = createScopedLogger(
    parentLogger as Parameters<typeof createScopedLogger>[0],
    'Copilot',
  );
  return createActiveToolLogger(scopedLogger);
};
