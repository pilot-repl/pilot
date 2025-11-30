/**
 * Enhanced script picker module
 *
 * Provides a rich quick pick interface for selecting scripts with
 * grouping, icons, and recent scripts support.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { ScriptInfo } from '../types/script';

/**
 * Options for the script picker
 */
export interface ShowScriptPickerOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Available scripts to display */
  readonly scripts: readonly ScriptInfo[];
  /** Recently used scripts (shown at top) */
  readonly recentScripts?: readonly ScriptInfo[];
  /** Custom title for the picker */
  readonly title?: string;
  /** Custom placeholder text */
  readonly placeholder?: string;
}

/**
 * Quick pick item with script data
 */
interface ScriptQuickPickItem extends vscode.QuickPickItem {
  /** The script this item represents */
  readonly script?: ScriptInfo;
  /** Whether this is a separator */
  readonly kind?: vscode.QuickPickItemKind;
}

/**
 * Get icon for script
 *
 * Uses custom icon from metadata if provided, otherwise falls back to
 * file type icon based on extension.
 *
 * @param script - The script info
 * @returns Icon string for VS Code quick pick (wrapped in $(...))
 */
const getScriptIcon = (script: ScriptInfo): string => {
  // Use custom icon from metadata if provided
  if (script.icon) {
    return `$(${script.icon})`;
  }
  // Fall back to file type icon
  return script.extension === '.ts' ? '$(file-code)' : '$(file)';
};

/**
 * Format location as a readable string
 *
 * @param location - Script location type
 * @returns Formatted location string
 */
const formatLocation = (location: 'global' | 'workspace'): string => {
  return location === 'global' ? 'Global' : 'Workspace';
};

/**
 * Format author and version info for display
 *
 * @param script - The script info
 * @returns Formatted author/version string or undefined
 */
const formatAuthorVersion = (script: ScriptInfo): string | undefined => {
  const parts: string[] = [];
  if (script.author) {
    parts.push(`by ${script.author}`);
  }
  if (script.version) {
    parts.push(`v${script.version}`);
  }
  return parts.length > 0 ? parts.join(' ') : undefined;
};

/**
 * Build the description line for a script item
 *
 * Shows location and optionally author/version info.
 *
 * @param script - The script info
 * @returns Description string
 */
const buildDescription = (script: ScriptInfo): string => {
  const location = formatLocation(script.location);
  const authorVersion = formatAuthorVersion(script);

  if (authorVersion) {
    return `${location} · ${authorVersion}`;
  }
  return location;
};

/**
 * Create a quick pick item from a script
 *
 * @param script - The script to create an item for
 * @param isRecent - Whether this is a recent script
 * @returns Quick pick item
 */
const createScriptItem = (script: ScriptInfo, isRecent: boolean = false): ScriptQuickPickItem => {
  const icon = getScriptIcon(script);
  const recentBadge = isRecent ? ' $(history)' : '';

  return {
    label: `${icon} ${script.displayName}${recentBadge}`,
    description: buildDescription(script),
    detail: script.description ?? script.path,
    script,
  };
};

/**
 * Create a separator item for grouping
 *
 * @param label - Separator label
 * @param vscodeApi - VS Code API for QuickPickItemKind
 * @returns Separator quick pick item
 */
const createSeparator = (label: string, vscodeApi: typeof vscode): ScriptQuickPickItem => ({
  label,
  kind: vscodeApi.QuickPickItemKind.Separator,
});

/**
 * Group scripts by location
 *
 * @param scripts - Scripts to group
 * @returns Object with workspace and global script arrays
 */
const groupScriptsByLocation = (
  scripts: readonly ScriptInfo[],
): { workspace: ScriptInfo[]; global: ScriptInfo[] } => {
  const workspace: ScriptInfo[] = [];
  const global: ScriptInfo[] = [];

  for (const script of scripts) {
    if (script.location === 'workspace') {
      workspace.push(script);
    } else {
      global.push(script);
    }
  }

  return { workspace, global };
};

/**
 * Filter out recent scripts from the main list to avoid duplicates
 *
 * @param scripts - All scripts
 * @param recentScripts - Recent scripts to exclude
 * @returns Filtered scripts
 */
const filterOutRecent = (
  scripts: readonly ScriptInfo[],
  recentScripts: readonly ScriptInfo[],
): ScriptInfo[] => {
  const recentPaths = new Set(recentScripts.map((s) => s.path));
  return scripts.filter((s) => !recentPaths.has(s.path));
};

/**
 * Sort scripts alphabetically by display name
 *
 * @param scripts - Scripts to sort
 * @returns Sorted scripts
 */
const sortByDisplayName = (scripts: readonly ScriptInfo[]): ScriptInfo[] => {
  return [...scripts].sort((a, b) => a.displayName.localeCompare(b.displayName));
};

/**
 * Build the complete list of quick pick items
 *
 * @param options - Picker options
 * @returns Array of quick pick items
 */
const buildQuickPickItems = (options: ShowScriptPickerOptions): ScriptQuickPickItem[] => {
  const { vscodeApi, scripts, recentScripts = [] } = options;
  const items: ScriptQuickPickItem[] = [];

  // Add recent scripts section if provided
  if (recentScripts.length > 0) {
    items.push(createSeparator('Recent', vscodeApi));
    for (const script of recentScripts) {
      items.push(createScriptItem(script, true));
    }
  }

  // Filter out recent scripts from main list
  const remainingScripts =
    recentScripts.length > 0 ? filterOutRecent(scripts, recentScripts) : [...scripts];

  // Group by location
  const { workspace, global } = groupScriptsByLocation(remainingScripts);

  // Add workspace scripts section
  if (workspace.length > 0) {
    items.push(createSeparator('Workspace Scripts', vscodeApi));
    for (const script of sortByDisplayName(workspace)) {
      items.push(createScriptItem(script));
    }
  }

  // Add global scripts section
  if (global.length > 0) {
    items.push(createSeparator('Global Scripts', vscodeApi));
    for (const script of sortByDisplayName(global)) {
      items.push(createScriptItem(script));
    }
  }

  return items;
};

/**
 * Show an enhanced script picker with grouping and icons
 *
 * Displays scripts organized by:
 * 1. Recent scripts (if provided)
 * 2. Workspace scripts
 * 3. Global scripts
 *
 * Each script shows an icon based on file type, location, and optional description.
 *
 * @param options - Picker options
 * @returns Selected script, or undefined if cancelled
 *
 * @example
 * ```typescript
 * const selected = await showScriptPicker({
 *   vscodeApi: vscode,
 *   scripts: allScripts,
 *   recentScripts: lastUsedScripts.slice(0, 5),
 *   title: 'Run Script',
 *   placeholder: 'Select a script to run...',
 * });
 *
 * if (selected) {
 *   await runScript(selected);
 * }
 * ```
 */
export const showScriptPicker = async (
  options: ShowScriptPickerOptions,
): Promise<ScriptInfo | undefined> => {
  const { vscodeApi, title, placeholder } = options;

  // Build the items list
  const items = buildQuickPickItems(options);

  // Show the quick pick
  const selected = await vscodeApi.window.showQuickPick(items, {
    title: title ?? 'Select Script',
    placeHolder: placeholder ?? 'Choose a script...',
    matchOnDescription: true,
    matchOnDetail: true,
  });

  // Return the selected script (or undefined if cancelled/separator)
  return selected?.script;
};

/**
 * Show a simple script picker without grouping
 *
 * Useful for simpler use cases where grouping is not needed.
 *
 * @param options - Picker options (without recent scripts support)
 * @returns Selected script, or undefined if cancelled
 */
export const showSimpleScriptPicker = async (
  options: Omit<ShowScriptPickerOptions, 'recentScripts'>,
): Promise<ScriptInfo | undefined> => {
  const { vscodeApi, scripts, title, placeholder } = options;

  const items: ScriptQuickPickItem[] = sortByDisplayName(scripts).map((script) =>
    createScriptItem(script),
  );

  const selected = await vscodeApi.window.showQuickPick(items, {
    title: title ?? 'Select Script',
    placeHolder: placeholder ?? 'Choose a script...',
    matchOnDescription: true,
    matchOnDetail: true,
  });

  return selected?.script;
};
