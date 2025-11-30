/**
 * Evaluate Selection Command Implementation
 *
 * Evaluates the selected code in the Pilot REPL and shows results inline.
 *
 * @module commands/evaluateSelection
 */

import type * as vscode from 'vscode';
import type { ReplEvaluator } from '../repl/evaluator';
import type { InlineDecorationManager } from '../repl/inlineDecorations';
import type { Logger } from '../utils/logger';

/**
 * Options for creating the evaluate selection command
 */
export interface EvaluateSelectionCommandOptions {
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
 * Get the selected text from the active editor
 *
 * @param editor - The active text editor
 * @returns The selected text, or undefined if no selection
 */
const getSelectedText = (editor: vscode.TextEditor): string | undefined => {
  const selection = editor.selection;

  // Check if there's an actual selection (not just a cursor position)
  if (selection.isEmpty) {
    return undefined;
  }

  return editor.document.getText(selection);
};

/**
 * Creates the evaluate selection command handler
 *
 * Evaluates the selected code using the shared REPL session and displays
 * results inline as decorations.
 *
 * @param options - Command options including VS Code API, logger, and REPL dependencies
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createEvaluateSelectionCommand({
 *   vscodeApi: vscode,
 *   logger,
 *   getEvaluator: () => sharedEvaluator,
 *   getDecorationManager: () => decorationManager,
 * });
 *
 * vscode.commands.registerCommand('pilot.evaluateSelection', handler);
 * ```
 */
export const createEvaluateSelectionCommand = (
  options: EvaluateSelectionCommandOptions,
): (() => Promise<void>) => {
  const { vscodeApi, logger, getEvaluator, getDecorationManager } = options;

  return async (): Promise<void> => {
    logger.info('Running pilot.evaluateSelection command');

    // Get active editor
    const editor = vscodeApi.window.activeTextEditor;
    if (!editor) {
      logger.debug('No active editor');
      await vscodeApi.window.showWarningMessage(
        'Pilot: No active editor. Open a file to evaluate code.',
      );
      return;
    }

    // Get selected text
    const selectedText = getSelectedText(editor);
    if (!selectedText) {
      logger.debug('No text selected');
      await vscodeApi.window.showWarningMessage('Pilot: Select some code to evaluate.');
      return;
    }

    // Get the line number where the selection ends (for decoration placement)
    const endLine = editor.selection.end.line;

    logger.debug('Evaluating selection', {
      lineCount: selectedText.split('\n').length,
      endLine,
    });

    try {
      // Get the shared evaluator and decoration manager
      const evaluator = getEvaluator();
      const decorationManager = getDecorationManager();

      // Evaluate the selected code
      const result = await evaluator.evaluate(selectedText);

      // Show result or error as inline decoration
      result.match(
        (success) => {
          decorationManager.showResult(editor, endLine, {
            displayValue: success.displayValue,
            durationMs: success.durationMs,
          });
          logger.info('Evaluation successful', { duration: success.durationMs });
        },
        (error) => {
          decorationManager.showError(editor, endLine, {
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
