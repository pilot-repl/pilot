/**
 * Evaluate Line Command Implementation
 *
 * Evaluates the current line in the Pilot REPL and shows results inline.
 *
 * @module commands/evaluateLine
 */

import type * as vscode from 'vscode';
import type { ReplEvaluator } from '../repl/evaluator';
import type { InlineDecorationManager } from '../repl/inlineDecorations';
import type { Logger } from '../utils/logger';

/**
 * Options for creating the evaluate line command
 */
export interface EvaluateLineCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
  /** Function to get or create the shared REPL evaluator */
  readonly getEvaluator: () => ReplEvaluator;
  /** Function to get or create the inline decoration manager */
  readonly getDecorationManager: () => InlineDecorationManager;
}

/**
 * Get the current line text from the active editor
 *
 * @param editor - The active text editor
 * @returns The line text trimmed, or undefined if empty
 */
const getCurrentLineText = (editor: vscode.TextEditor): string | undefined => {
  const position = editor.selection.active;
  const line = editor.document.lineAt(position.line);
  const text = line.text.trim();

  // Return undefined if line is empty or only whitespace
  if (text.length === 0) {
    return undefined;
  }

  return text;
};

/**
 * Creates the evaluate line command handler
 *
 * Evaluates the current line using the shared REPL session and displays
 * results inline as decorations.
 *
 * @param options - Command options including VS Code API, logger, and REPL dependencies
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createEvaluateLineCommand({
 *   vscodeApi: vscode,
 *   logger,
 *   getEvaluator: () => sharedEvaluator,
 *   getDecorationManager: () => decorationManager,
 * });
 *
 * vscode.commands.registerCommand('pilot.evaluateLine', handler);
 * ```
 */
export const createEvaluateLineCommand = (
  options: EvaluateLineCommandOptions,
): (() => Promise<void>) => {
  const { vscodeApi, logger, getEvaluator, getDecorationManager } = options;

  return async (): Promise<void> => {
    logger.info('Running pilot.evaluateLine command');

    // Get active editor
    const editor = vscodeApi.window.activeTextEditor;
    if (!editor) {
      logger.debug('No active editor');
      await vscodeApi.window.showWarningMessage(
        'Pilot: No active editor. Open a file to evaluate code.',
      );
      return;
    }

    // Get current line text
    const lineText = getCurrentLineText(editor);
    if (!lineText) {
      logger.debug('Current line is empty');
      await vscodeApi.window.showWarningMessage(
        'Pilot: Current line is empty. Position cursor on a line with code.',
      );
      return;
    }

    // Get the line number for decoration placement
    const lineNumber = editor.selection.active.line;

    logger.debug('Evaluating line', {
      lineNumber,
      codeLength: lineText.length,
    });

    try {
      // Get the shared evaluator and decoration manager
      const evaluator = getEvaluator();
      const decorationManager = getDecorationManager();

      // Evaluate the line
      const result = await evaluator.evaluate(lineText);

      // Show result or error as inline decoration
      result.match(
        (success) => {
          decorationManager.showResult(editor, lineNumber, {
            displayValue: success.displayValue,
            durationMs: success.durationMs,
          });
          logger.info('Evaluation successful', { duration: success.durationMs });
        },
        (error) => {
          decorationManager.showError(editor, lineNumber, {
            message: error.message,
          });
          logger.info('Evaluation failed', { message: error.message });
        },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error('Unexpected evaluation error', message);
      await vscodeApi.window.showErrorMessage(`Pilot: Evaluation failed unexpectedly: ${message}`);
    }
  };
};
