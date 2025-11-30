/**
 * Run Script Command Implementation
 *
 * Discovers scripts from global and workspace locations, shows a quick pick,
 * and executes the selected script.
 *
 * @module commands/runScript
 */

import type * as vscode from 'vscode';
import { discoverAllScripts } from '../core/scriptDiscovery';
import { runScript } from '../core/scriptRunner';
import type { ScriptInfo } from '../types/script';
import { createRecentScriptsTracker, filterRecentScripts } from '../ui/recentScripts';
import { showScriptPicker } from '../ui/scriptPicker';
import type { Logger } from '../utils/logger';
import { expandHome, getGlobalScriptsDir, getWorkspaceScriptsDir, joinPath } from '../utils/paths';

/**
 * Options for creating the run script command
 */
export interface RunScriptCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** The extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
  /** Optional custom global scripts path (overrides default ~/.pilot/scripts) */
  readonly globalScriptsPath?: string | undefined;
}

/**
 * Gets the workspace scripts directory if a workspace is open
 */
const getWorkspaceScriptsDirIfAvailable = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }
  const firstFolder = folders[0];
  return firstFolder ? getWorkspaceScriptsDir(firstFolder.uri.fsPath) : undefined;
};

/**
 * Gets the current workspace folder if available
 */
const getWorkspaceFolder = (vscodeApi: typeof vscode): vscode.WorkspaceFolder | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0];
};

/**
 * Creates the run script command handler
 *
 * @param options - Command options including VS Code API, context, and logger
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createRunScriptCommand({
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   logger,
 * });
 *
 * vscode.commands.registerCommand('pilot.runScript', handler);
 * ```
 */
export const createRunScriptCommand = (options: RunScriptCommandOptions): (() => Promise<void>) => {
  const { vscodeApi, extensionContext, logger, globalScriptsPath } = options;

  // Create recent scripts tracker using global state
  const recentScriptsTracker = createRecentScriptsTracker(extensionContext.globalState);

  return async (): Promise<void> => {
    logger.info('Running pilot.runScript command');

    // Discover scripts from global and workspace locations
    // Use custom global path if provided, otherwise default to ~/.pilot/scripts
    const globalScriptsDir = globalScriptsPath
      ? joinPath(expandHome(globalScriptsPath), 'scripts')
      : getGlobalScriptsDir();
    const workspaceScriptsDir = getWorkspaceScriptsDirIfAvailable(vscodeApi);

    logger.debug(`Using global scripts directory: ${globalScriptsDir}`);

    const discoveryResult = await discoverAllScripts(globalScriptsDir, workspaceScriptsDir);

    // Handle discovery errors
    if (discoveryResult.isErr()) {
      const error = discoveryResult.error;
      logger.error(`Failed to discover scripts: ${error.message}`);
      await vscodeApi.window.showErrorMessage(
        `Pilot: Could not discover scripts. ${error.message}`,
      );
      return;
    }

    const scripts = discoveryResult.value as ScriptInfo[];

    // Check if any scripts were found
    if (scripts.length === 0) {
      logger.info('No scripts found');
      await vscodeApi.window.showInformationMessage(
        'Pilot: No scripts found. Use "Pilot: Create Script" to create one, or add scripts to ~/.pilot/scripts or .pilot/scripts in your workspace.',
      );
      return;
    }

    logger.debug(`Found ${scripts.length} scripts`);

    // Get recent scripts that still exist
    const recentPaths = recentScriptsTracker.getRecent();
    const recentScripts = filterRecentScripts(recentPaths, scripts);

    // Show enhanced script picker with recent scripts
    const selectedScript = await showScriptPicker({
      vscodeApi,
      scripts,
      recentScripts,
      title: 'Run Script',
      placeholder: 'Select a script to run...',
    });

    // User cancelled
    if (!selectedScript) {
      logger.debug('Script selection cancelled');
      return;
    }

    logger.info(`Selected script: ${selectedScript.name}`);

    // Run the selected script
    const workspaceFolder = getWorkspaceFolder(vscodeApi);
    const runOptions = {
      vscodeApi,
      extensionContext,
      logger,
      ...(workspaceFolder !== undefined ? { workspaceFolder } : {}),
    };
    const executionResult = await runScript(selectedScript, runOptions);

    // Handle execution result
    if (executionResult.isErr()) {
      const error = executionResult.error;
      logger.error(`Script execution failed: ${error.message}`);
      await vscodeApi.window.showErrorMessage(`Pilot: ${error.message}`);
      return;
    }

    // Add to recent scripts after successful execution
    await recentScriptsTracker.add(selectedScript.path);

    const result = executionResult.value;
    logger.info(`Script completed in ${result.durationMs}ms`);
    await vscodeApi.window.showInformationMessage(
      `Pilot: Script "${selectedScript.displayName}" completed successfully`,
    );
  };
};
