/**
 * UI Helper Functions Module
 *
 * Provides wrapper functions for VS Code's quick pick, input box, and
 * confirmation dialog APIs. These functions simplify common UI interactions
 * in pilot scripts.
 *
 * @module api/ui
 */

import type * as vscode from 'vscode';

/**
 * Options for the pick function
 */
export interface PickOptions<T> {
  /** Title for the picker */
  readonly title?: string;
  /** Placeholder text shown when no input */
  readonly placeholder?: string;
  /** Match against item descriptions */
  readonly matchOnDescription?: boolean;
  /** Match against item details */
  readonly matchOnDetail?: boolean;
  /** Function to get label from item (for non-string items) */
  readonly getLabel?: (item: T) => string;
  /** Function to get description from item */
  readonly getDescription?: (item: T) => string | undefined;
  /** Function to get detail from item */
  readonly getDetail?: (item: T) => string | undefined;
}

/**
 * Options for the input function
 */
export interface InputOptions {
  /** Title for the input box */
  readonly title?: string;
  /** Prompt text explaining what to enter */
  readonly prompt?: string;
  /** Placeholder text shown when empty */
  readonly placeholder?: string;
  /** Initial value */
  readonly value?: string;
  /** Hide input for passwords */
  readonly password?: boolean;
  /** Validation function - return error message or undefined/null for valid */
  readonly validateInput?: (
    value: string,
  ) => string | undefined | null | Promise<string | undefined | null>;
}

/**
 * Options for the confirm function
 */
export interface ConfirmOptions {
  /** Title for the confirmation dialog */
  readonly title?: string;
  /** Label for the Yes/confirm button */
  readonly yesLabel?: string;
  /** Label for the No/cancel button */
  readonly noLabel?: string;
}

/**
 * Internal quick pick item with original value reference
 */
interface QuickPickItemWithValue<T> extends vscode.QuickPickItem {
  readonly _originalValue: T;
}

/**
 * Converts an item to a QuickPickItem
 */
const toQuickPickItem = <T>(item: T, options?: PickOptions<T>): QuickPickItemWithValue<T> => {
  if (typeof item === 'string') {
    return {
      label: item,
      _originalValue: item,
    };
  }

  // Check if item already has a label property
  const itemWithLabel = item as { label?: string };
  const label = options?.getLabel?.(item) ?? itemWithLabel.label ?? String(item);

  const result: QuickPickItemWithValue<T> = {
    label,
    _originalValue: item,
  };

  const description = options?.getDescription?.(item);
  if (description !== undefined) {
    (result as { description?: string }).description = description;
  }

  const detail = options?.getDetail?.(item);
  if (detail !== undefined) {
    (result as { detail?: string }).detail = detail;
  }

  return result;
};

/**
 * Builds QuickPickOptions object, omitting undefined values
 */
const buildQuickPickOptions = <T>(
  options: PickOptions<T> | undefined,
  canPickMany: boolean,
): vscode.QuickPickOptions => {
  const result: vscode.QuickPickOptions = { canPickMany };

  if (options?.title !== undefined) {
    result.title = options.title;
  }
  if (options?.placeholder !== undefined) {
    result.placeHolder = options.placeholder;
  }
  if (options?.matchOnDescription !== undefined) {
    result.matchOnDescription = options.matchOnDescription;
  }
  if (options?.matchOnDetail !== undefined) {
    result.matchOnDetail = options.matchOnDetail;
  }

  return result;
};

/**
 * Shows a quick pick selection dialog
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param items - Array of items to pick from (strings or objects)
 * @param options - Optional configuration for the picker
 * @returns The selected item, or undefined if cancelled
 *
 * @example
 * ```ts
 * // Simple string selection
 * const color = await pick(vscode, ['red', 'green', 'blue']);
 *
 * // Object selection with custom labels
 * const user = await pick(vscode, users, {
 *   getLabel: u => u.name,
 *   getDescription: u => u.email
 * });
 * ```
 */
export const pick = async <T>(
  vsCodeApi: typeof vscode,
  items: readonly T[],
  options?: PickOptions<T>,
): Promise<T | undefined> => {
  const quickPickItems = items.map((item) => toQuickPickItem(item, options));
  const quickPickOptions = buildQuickPickOptions(options, false);

  const selected = await vsCodeApi.window.showQuickPick(quickPickItems, quickPickOptions);

  if (!selected || Array.isArray(selected)) {
    return undefined;
  }

  return (selected as QuickPickItemWithValue<T>)._originalValue;
};

/**
 * Shows a multi-select quick pick dialog
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param items - Array of items to pick from
 * @param options - Optional configuration for the picker
 * @returns Array of selected items, or undefined if cancelled
 *
 * @example
 * ```ts
 * const selectedFiles = await pickMany(vscode, fileList, {
 *   title: 'Select files to process',
 *   getLabel: f => f.name
 * });
 * ```
 */
export const pickMany = async <T>(
  vsCodeApi: typeof vscode,
  items: readonly T[],
  options?: PickOptions<T>,
): Promise<readonly T[] | undefined> => {
  const quickPickItems = items.map((item) => toQuickPickItem(item, options));
  const quickPickOptions = buildQuickPickOptions(options, true);

  const selected = await vsCodeApi.window.showQuickPick(quickPickItems, quickPickOptions);

  if (!selected) {
    return undefined;
  }

  // With canPickMany: true, selected is always an array
  if (!Array.isArray(selected)) {
    return undefined;
  }

  return (selected as QuickPickItemWithValue<T>[]).map((item) => item._originalValue);
};

/**
 * Builds InputBoxOptions object, omitting undefined values
 */
const buildInputBoxOptions = (options: InputOptions | undefined): vscode.InputBoxOptions => {
  const result: vscode.InputBoxOptions = {};

  if (options?.title !== undefined) {
    result.title = options.title;
  }
  if (options?.prompt !== undefined) {
    result.prompt = options.prompt;
  }
  if (options?.placeholder !== undefined) {
    result.placeHolder = options.placeholder;
  }
  if (options?.value !== undefined) {
    result.value = options.value;
  }
  if (options?.password !== undefined) {
    result.password = options.password;
  }
  if (options?.validateInput !== undefined) {
    result.validateInput = options.validateInput;
  }

  return result;
};

/**
 * Shows an input box dialog
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param options - Optional configuration for the input box
 * @returns The entered string, or undefined if cancelled
 *
 * @example
 * ```ts
 * const name = await input(vscode, {
 *   prompt: 'Enter your name',
 *   placeholder: 'John Doe'
 * });
 *
 * const password = await input(vscode, {
 *   prompt: 'Enter password',
 *   password: true
 * });
 * ```
 */
export const input = async (
  vsCodeApi: typeof vscode,
  options?: InputOptions,
): Promise<string | undefined> => {
  const inputBoxOptions = buildInputBoxOptions(options);
  return vsCodeApi.window.showInputBox(inputBoxOptions);
};

/**
 * Shows a Yes/No confirmation dialog
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param message - The confirmation message to display
 * @param options - Optional configuration for button labels
 * @returns true for Yes, false for No, undefined if cancelled
 *
 * @example
 * ```ts
 * const confirmed = await confirm(vscode, 'Delete all files?');
 * if (confirmed) {
 *   // User clicked Yes
 * }
 *
 * const proceed = await confirm(vscode, 'Continue?', {
 *   yesLabel: 'Proceed',
 *   noLabel: 'Cancel'
 * });
 * ```
 */
export const confirm = async (
  vsCodeApi: typeof vscode,
  message: string,
  options?: ConfirmOptions,
): Promise<boolean | undefined> => {
  const yesLabel = options?.yesLabel ?? 'Yes';
  const noLabel = options?.noLabel ?? 'No';

  const items: vscode.QuickPickItem[] = [
    { label: yesLabel, description: message },
    { label: noLabel },
  ];

  const quickPickOptions: vscode.QuickPickOptions = {
    placeHolder: message,
  };

  if (options?.title !== undefined) {
    quickPickOptions.title = options.title;
  }

  const selected = await vsCodeApi.window.showQuickPick(items, quickPickOptions);

  if (!selected || Array.isArray(selected)) {
    return undefined;
  }

  return selected.label === yesLabel;
};
