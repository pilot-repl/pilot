/**
 * Open Settings Command Implementation
 *
 * Opens VS Code's settings UI filtered to show only Pilot settings.
 *
 * @module commands/openSettings
 */

import type * as vscode from 'vscode';
import type { Logger } from '../utils/logger';

/**
 * Options for creating the open settings command
 */
export interface OpenSettingsCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Settings filter query to show only Pilot settings
 */
const PILOT_SETTINGS_FILTER = '@ext:pilot-dev.pilot';

/**
 * Creates the open settings command handler
 *
 * @param options - Command options including VS Code API and logger
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createOpenSettingsCommand({
 *   vscodeApi: vscode,
 *   logger,
 * });
 *
 * vscode.commands.registerCommand('pilot.openSettings', handler);
 * ```
 */
export const createOpenSettingsCommand = (
  options: OpenSettingsCommandOptions,
): (() => Promise<void>) => {
  const { vscodeApi, logger } = options;

  return async (): Promise<void> => {
    logger.info('Running pilot.openSettings command');

    try {
      // Execute VS Code's built-in open settings command with filter
      await vscodeApi.commands.executeCommand(
        'workbench.action.openSettings',
        PILOT_SETTINGS_FILTER,
      );
      logger.debug('Opened settings UI with Pilot filter');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to open settings: ${message}`);
      await vscodeApi.window.showErrorMessage(`Pilot: Could not open settings. ${message}`);
    }
  };
};
