/**
 * Open Scripts Folder Command Implementation
 *
 * Opens the scripts folder in the system file explorer or reveals it in VS Code.
 *
 * @module commands/openScriptsFolder
 */

import { mkdir } from 'node:fs/promises';
import type * as vscode from 'vscode';
import { pick } from '../api/ui';
import type { Logger } from '../utils/logger';
import { getGlobalScriptsDir, getWorkspaceScriptsDir } from '../utils/paths';

/**
 * Options for creating the open scripts folder command
 */
export interface OpenScriptsFolderCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Folder location option for quick pick
 */
interface FolderOption {
  readonly label: string;
  readonly value: 'global' | 'workspace';
  readonly path: string;
  readonly description: string;
}

/**
 * Ensures a directory exists, creating it if necessary
 */
const ensureDirectory = async (dirPath: string): Promise<void> => {
  try {
    await mkdir(dirPath, { recursive: true });
  } catch {
    // Directory might already exist, which is fine
  }
};

/**
 * Gets the workspace root if available
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }
  const firstFolder = folders[0];
  return firstFolder?.uri.fsPath;
};

/**
 * Opens a folder in the system file explorer
 */
const openFolder = async (vscodeApi: typeof vscode, folderPath: string): Promise<boolean> => {
  try {
    const uri = vscodeApi.Uri.file(folderPath);
    await vscodeApi.env.openExternal(uri);
    return true;
  } catch {
    return false;
  }
};

/**
 * Creates the open scripts folder command handler
 *
 * @param options - Command options including VS Code API and logger
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createOpenScriptsFolderCommand({
 *   vscodeApi: vscode,
 *   logger,
 * });
 *
 * vscode.commands.registerCommand('pilot.openScriptsFolder', handler);
 * ```
 */
export const createOpenScriptsFolderCommand = (
  options: OpenScriptsFolderCommandOptions,
): (() => Promise<void>) => {
  const { vscodeApi, logger } = options;

  return async (): Promise<void> => {
    logger.info('Running pilot.openScriptsFolder command');

    // Build folder options
    const globalScriptsDir = getGlobalScriptsDir();
    const workspaceRoot = getWorkspaceRoot(vscodeApi);

    const folderOptions: FolderOption[] = [
      {
        label: 'Global Scripts',
        value: 'global',
        path: globalScriptsDir,
        description: globalScriptsDir,
      },
    ];

    // Add workspace option if available
    if (workspaceRoot !== undefined) {
      const workspaceScriptsDir = getWorkspaceScriptsDir(workspaceRoot);
      folderOptions.unshift({
        label: 'Workspace Scripts',
        value: 'workspace',
        path: workspaceScriptsDir,
        description: workspaceScriptsDir,
      });
    }

    // If only one option, open it directly
    let selectedFolder: FolderOption | undefined;

    if (folderOptions.length === 1) {
      selectedFolder = folderOptions[0];
    } else {
      // Show quick pick to select folder
      selectedFolder = await pick(vscodeApi, folderOptions, {
        title: 'Open Scripts Folder',
        placeholder: 'Select which scripts folder to open...',
        getLabel: (opt) => opt.label,
        getDescription: (opt) => opt.description,
      });
    }

    // User cancelled
    if (selectedFolder === undefined) {
      logger.debug('Folder selection cancelled');
      return;
    }

    logger.debug(`Selected folder: ${selectedFolder.value} (${selectedFolder.path})`);

    // Ensure directory exists
    await ensureDirectory(selectedFolder.path);
    logger.debug(`Ensured directory exists: ${selectedFolder.path}`);

    // Open the folder
    const success = await openFolder(vscodeApi, selectedFolder.path);

    if (success) {
      logger.info(`Opened scripts folder: ${selectedFolder.path}`);
    } else {
      logger.error(`Failed to open scripts folder: ${selectedFolder.path}`);
      await vscodeApi.window.showErrorMessage(
        `Pilot: Failed to open scripts folder: ${selectedFolder.path}`,
      );
    }
  };
};
