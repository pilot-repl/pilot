/**
 * Script Helpers Module
 *
 * Provides common utility functions for scripts working with VS Code.
 * All functions are pure wrappers around VS Code API that return values
 * directly (undefined for missing items).
 *
 * @module api/helpers
 */

import type * as vscode from 'vscode';

/**
 * Returns the active text editor or undefined if none is active.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @returns The active text editor, or undefined if no editor is active
 *
 * @example
 * ```ts
 * const editor = getActiveEditor(vscode);
 * if (editor) {
 *   console.log('Active file:', editor.document.fileName);
 * }
 * ```
 */
export const getActiveEditor = (vsCodeApi: typeof vscode): vscode.TextEditor | undefined => {
  return vsCodeApi.window.activeTextEditor;
};

/**
 * Returns the selected text from the active editor or undefined if no selection.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @returns The selected text, or undefined if no editor or no selection
 *
 * @example
 * ```ts
 * const selection = getSelectedText(vscode);
 * if (selection) {
 *   console.log('Selected:', selection);
 * }
 * ```
 */
export const getSelectedText = (vsCodeApi: typeof vscode): string | undefined => {
  const editor = vsCodeApi.window.activeTextEditor;
  if (!editor) {
    return undefined;
  }

  const selection = editor.selection;
  if (selection.isEmpty) {
    return undefined;
  }

  return editor.document.getText(selection);
};

/**
 * Inserts text at the current cursor position in the active editor.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param text - The text to insert
 * @returns true if insertion was successful, false otherwise
 *
 * @example
 * ```ts
 * const success = await insertText(vscode, 'Hello, World!');
 * if (success) {
 *   console.log('Text inserted');
 * }
 * ```
 */
export const insertText = async (vsCodeApi: typeof vscode, text: string): Promise<boolean> => {
  const editor = vsCodeApi.window.activeTextEditor;
  if (!editor) {
    return false;
  }

  return editor.edit((editBuilder) => {
    editBuilder.insert(editor.selection.active, text);
  });
};

/**
 * Replaces the current selection with the provided text.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param text - The text to replace the selection with
 * @returns true if replacement was successful, false otherwise
 *
 * @example
 * ```ts
 * const success = await replaceSelection(vscode, 'new text');
 * if (success) {
 *   console.log('Selection replaced');
 * }
 * ```
 */
export const replaceSelection = async (
  vsCodeApi: typeof vscode,
  text: string,
): Promise<boolean> => {
  const editor = vsCodeApi.window.activeTextEditor;
  if (!editor) {
    return false;
  }

  return editor.edit((editBuilder) => {
    editBuilder.replace(editor.selection, text);
  });
};

/**
 * Opens a file in the editor.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param path - The file path to open
 * @returns The opened text document, or undefined if opening failed
 *
 * @example
 * ```ts
 * const doc = await openFile(vscode, '/path/to/file.ts');
 * if (doc) {
 *   console.log('Opened:', doc.fileName);
 * }
 * ```
 */
export const openFile = async (
  vsCodeApi: typeof vscode,
  path: string,
): Promise<vscode.TextDocument | undefined> => {
  try {
    const uri = vsCodeApi.Uri.file(path);
    const document = await vsCodeApi.workspace.openTextDocument(uri);
    await vsCodeApi.window.showTextDocument(document);
    return document;
  } catch {
    return undefined;
  }
};

/**
 * Returns the first workspace folder path or undefined if no workspace is open.
 *
 * @param vsCodeApi - The VS Code API namespace
 * @returns The workspace folder path, or undefined if no workspace is open
 *
 * @example
 * ```ts
 * const workspacePath = getWorkspaceFolder(vscode);
 * if (workspacePath) {
 *   console.log('Workspace:', workspacePath);
 * }
 * ```
 */
export const getWorkspaceFolder = (vsCodeApi: typeof vscode): string | undefined => {
  const folders = vsCodeApi.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }

  const firstFolder = folders[0];
  return firstFolder?.uri.fsPath;
};
