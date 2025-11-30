/**
 * Inline decorations module for displaying evaluation results in the editor
 *
 * Shows results and errors as decorations after the evaluated code line.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';

/**
 * Options for creating the inline decoration manager
 */
export interface CreateInlineDecorationManagerOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
}

/**
 * Result to display as a decoration
 */
export interface InlineResult {
  /** The display value (formatted string) */
  readonly displayValue: string;
  /** Execution duration in milliseconds */
  readonly durationMs?: number;
}

/**
 * Error to display as a decoration
 */
export interface InlineError {
  /** The error message */
  readonly message: string;
}

/**
 * Inline decoration manager interface
 */
export interface InlineDecorationManager {
  /**
   * Show a result decoration at the specified line
   * @param editor - The text editor to decorate
   * @param line - The line number (0-indexed)
   * @param result - The result to display
   */
  readonly showResult: (editor: vscode.TextEditor, line: number, result: InlineResult) => void;

  /**
   * Show an error decoration at the specified line
   * @param editor - The text editor to decorate
   * @param line - The line number (0-indexed)
   * @param error - The error to display
   */
  readonly showError: (editor: vscode.TextEditor, line: number, error: InlineError) => void;

  /**
   * Clear all decorations
   * @param editor - Optional specific editor to clear (clears all if not specified)
   */
  readonly clearAll: (editor?: vscode.TextEditor) => void;

  /**
   * Clear decoration at a specific line
   * @param editor - The text editor
   * @param line - The line number (0-indexed)
   */
  readonly clearLine: (editor: vscode.TextEditor, line: number) => void;

  /**
   * Dispose all decoration types (call on cleanup)
   */
  readonly dispose: () => void;
}

/**
 * Result arrow prefix
 */
const RESULT_PREFIX = ' → ';

/**
 * Error prefix
 */
const ERROR_PREFIX = ' ✖ ';

/**
 * Maximum length for inline display
 */
const MAX_INLINE_LENGTH = 80;

/**
 * Truncate a string for inline display
 */
const truncateForInline = (str: string, maxLength: number = MAX_INLINE_LENGTH): string => {
  // Replace newlines with spaces for inline display
  const singleLine = str.replace(/\n/g, ' ').replace(/\s+/g, ' ');

  if (singleLine.length <= maxLength) {
    return singleLine;
  }

  return `${singleLine.slice(0, maxLength - 3)}...`;
};

/**
 * Format a result for inline display
 */
const formatResultText = (result: InlineResult): string => {
  const truncated = truncateForInline(result.displayValue);

  if (result.durationMs !== undefined && result.durationMs >= 1) {
    const duration =
      result.durationMs < 1000
        ? `${Math.round(result.durationMs)}ms`
        : `${(result.durationMs / 1000).toFixed(2)}s`;
    return `${RESULT_PREFIX}${truncated} (${duration})`;
  }

  return `${RESULT_PREFIX}${truncated}`;
};

/**
 * Format an error for inline display
 */
const formatErrorText = (error: InlineError): string => {
  const truncated = truncateForInline(error.message);
  return `${ERROR_PREFIX}${truncated}`;
};

/**
 * Create result decoration type
 */
const createResultDecorationType = (vscodeApi: typeof vscode): vscode.TextEditorDecorationType => {
  return vscodeApi.window.createTextEditorDecorationType({
    after: {
      color: new vscodeApi.ThemeColor('editorLineNumber.foreground'),
      fontStyle: 'italic',
      margin: '0 0 0 1em',
    },
    isWholeLine: true,
  });
};

/**
 * Create error decoration type
 */
const createErrorDecorationType = (vscodeApi: typeof vscode): vscode.TextEditorDecorationType => {
  return vscodeApi.window.createTextEditorDecorationType({
    after: {
      color: new vscodeApi.ThemeColor('errorForeground'),
      fontStyle: 'italic',
      margin: '0 0 0 1em',
    },
    isWholeLine: true,
  });
};

/**
 * Track decoration state for an editor
 */
interface EditorDecorationState {
  /** Result decorations by line number */
  readonly results: Map<number, vscode.DecorationOptions>;
  /** Error decorations by line number */
  readonly errors: Map<number, vscode.DecorationOptions>;
}

/**
 * Create a new empty decoration state
 */
const createEmptyState = (): EditorDecorationState => ({
  results: new Map(),
  errors: new Map(),
});

/**
 * Create an inline decoration manager
 *
 * The manager handles creating, showing, and clearing decorations
 * for inline evaluation results in the editor.
 *
 * @param options - Manager creation options
 * @returns Inline decoration manager
 *
 * @example
 * ```typescript
 * const manager = createInlineDecorationManager({ vscodeApi: vscode });
 *
 * // Show result at line 5
 * manager.showResult(editor, 5, { displayValue: '42', durationMs: 1.5 });
 *
 * // Show error at line 10
 * manager.showError(editor, 10, { message: 'ReferenceError: x is not defined' });
 *
 * // Clear all decorations
 * manager.clearAll();
 * ```
 */
export const createInlineDecorationManager = (
  options: CreateInlineDecorationManagerOptions,
): InlineDecorationManager => {
  const { vscodeApi } = options;

  // Create decoration types
  const resultDecorationType = createResultDecorationType(vscodeApi);
  const errorDecorationType = createErrorDecorationType(vscodeApi);

  // Track decorations per editor (WeakMap to allow GC of closed editors)
  const editorStates = new WeakMap<vscode.TextEditor, EditorDecorationState>();

  /**
   * Get or create decoration state for an editor
   */
  const getState = (editor: vscode.TextEditor): EditorDecorationState => {
    let state = editorStates.get(editor);
    if (!state) {
      state = createEmptyState();
      editorStates.set(editor, state);
    }
    return state;
  };

  /**
   * Apply decorations to an editor
   */
  const applyDecorations = (editor: vscode.TextEditor): void => {
    const state = getState(editor);

    // Apply result decorations
    editor.setDecorations(resultDecorationType, Array.from(state.results.values()));

    // Apply error decorations
    editor.setDecorations(errorDecorationType, Array.from(state.errors.values()));
  };

  /**
   * Create a decoration options object for a line
   */
  const createDecorationOptions = (
    editor: vscode.TextEditor,
    line: number,
    text: string,
  ): vscode.DecorationOptions => {
    const lineLength = editor.document.lineAt(line).text.length;
    const position = new vscodeApi.Position(line, lineLength);

    return {
      range: new vscodeApi.Range(position, position),
      renderOptions: {
        after: {
          contentText: text,
        },
      },
    };
  };

  const showResult = (editor: vscode.TextEditor, line: number, result: InlineResult): void => {
    // Validate line number
    if (line < 0 || line >= editor.document.lineCount) {
      return;
    }

    const state = getState(editor);
    const text = formatResultText(result);
    const decoration = createDecorationOptions(editor, line, text);

    // Remove any existing error on this line
    state.errors.delete(line);

    // Add/update result decoration
    state.results.set(line, decoration);

    // Apply decorations
    applyDecorations(editor);
  };

  const showError = (editor: vscode.TextEditor, line: number, error: InlineError): void => {
    // Validate line number
    if (line < 0 || line >= editor.document.lineCount) {
      return;
    }

    const state = getState(editor);
    const text = formatErrorText(error);
    const decoration = createDecorationOptions(editor, line, text);

    // Remove any existing result on this line
    state.results.delete(line);

    // Add/update error decoration
    state.errors.set(line, decoration);

    // Apply decorations
    applyDecorations(editor);
  };

  const clearAll = (editor?: vscode.TextEditor): void => {
    if (editor) {
      // Clear specific editor
      const state = getState(editor);
      state.results.clear();
      state.errors.clear();
      applyDecorations(editor);
    } else {
      // Clear all visible editors
      for (const visibleEditor of vscodeApi.window.visibleTextEditors) {
        const state = editorStates.get(visibleEditor);
        if (state) {
          state.results.clear();
          state.errors.clear();
          applyDecorations(visibleEditor);
        }
      }
    }
  };

  const clearLine = (editor: vscode.TextEditor, line: number): void => {
    const state = getState(editor);

    // Remove decorations at this line
    state.results.delete(line);
    state.errors.delete(line);

    // Apply decorations
    applyDecorations(editor);
  };

  const dispose = (): void => {
    resultDecorationType.dispose();
    errorDecorationType.dispose();
  };

  return {
    showResult,
    showError,
    clearAll,
    clearLine,
    dispose,
  };
};
