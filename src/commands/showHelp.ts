/**
 * Show Help Command Implementation
 *
 * Shows helpful information about Pilot including documentation links,
 * keybindings, and version info.
 *
 * @module commands/showHelp
 */

import type * as vscode from 'vscode';
import { pick } from '../api/ui';
import type { Logger } from '../utils/logger';

/**
 * Options for creating the show help command
 */
export interface ShowHelpCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Help menu option
 */
interface HelpOption {
  readonly label: string;
  readonly description: string;
  readonly action: string;
}

/**
 * Keybinding information
 */
interface KeybindingInfo {
  readonly command: string;
  readonly title: string;
  readonly key: string;
  readonly mac: string;
}

/**
 * Extension version
 */
const EXTENSION_VERSION = '0.0.1';

/**
 * Extension name
 */
const EXTENSION_NAME = 'Pilot';

/**
 * Documentation URL (placeholder)
 */
const DOCS_URL = 'https://github.com/pilot-repl/pilot#readme';

/**
 * Issues URL
 */
const ISSUES_URL = 'https://github.com/pilot-repl/pilot/issues';

/**
 * Help menu options
 */
const HELP_OPTIONS: readonly HelpOption[] = [
  {
    label: '$(book) View Documentation',
    description: 'Open Pilot documentation',
    action: 'docs',
  },
  {
    label: '$(keyboard) View Keybindings',
    description: 'Show all Pilot keyboard shortcuts',
    action: 'keybindings',
  },
  {
    label: '$(bug) Report an Issue',
    description: 'Open GitHub issues page',
    action: 'issues',
  },
  {
    label: '$(info) About Pilot',
    description: 'Show version and info',
    action: 'about',
  },
];

/**
 * All Pilot keybindings
 */
const KEYBINDINGS: readonly KeybindingInfo[] = [
  {
    command: 'pilot.runScript',
    title: 'Run Script',
    key: 'Ctrl+Alt+P R',
    mac: 'Cmd+Alt+P R',
  },
  {
    command: 'pilot.createScript',
    title: 'Create Script',
    key: 'Ctrl+Alt+P N',
    mac: 'Cmd+Alt+P N',
  },
  {
    command: 'pilot.openScriptsFolder',
    title: 'Open Scripts Folder',
    key: 'Ctrl+Alt+P O',
    mac: 'Cmd+Alt+P O',
  },
  {
    command: 'pilot.openSettings',
    title: 'Settings',
    key: 'Ctrl+Alt+P S',
    mac: 'Cmd+Alt+P S',
  },
  {
    command: 'pilot.showHelp',
    title: 'Help',
    key: 'Ctrl+Alt+P H',
    mac: 'Cmd+Alt+P H',
  },
  {
    command: 'pilot.openConsole',
    title: 'Open Console',
    key: 'Ctrl+Alt+P C',
    mac: 'Cmd+Alt+P C',
  },
  {
    command: 'pilot.evaluateSelection',
    title: 'Evaluate Selection',
    key: 'Ctrl+Alt+P E',
    mac: 'Cmd+Alt+P E',
  },
  {
    command: 'pilot.evaluateLine',
    title: 'Evaluate Line',
    key: 'Ctrl+Alt+P L',
    mac: 'Cmd+Alt+P L',
  },
];

/**
 * Formats keybinding for display based on platform
 */
const formatKeybinding = (keybinding: KeybindingInfo, isMac: boolean): string => {
  return isMac ? keybinding.mac : keybinding.key;
};

/**
 * Creates the show help command handler
 *
 * @param options - Command options including VS Code API and logger
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createShowHelpCommand({
 *   vscodeApi: vscode,
 *   logger,
 * });
 *
 * vscode.commands.registerCommand('pilot.showHelp', handler);
 * ```
 */
export const createShowHelpCommand = (options: ShowHelpCommandOptions): (() => Promise<void>) => {
  const { vscodeApi, logger } = options;

  /**
   * Shows the keybindings quick pick
   */
  const showKeybindings = async (): Promise<void> => {
    const isMac = process.platform === 'darwin';

    const keybindingItems = KEYBINDINGS.map((kb) => ({
      label: kb.title,
      description: formatKeybinding(kb, isMac),
      command: kb.command,
    }));

    const selected = await pick(vscodeApi, keybindingItems, {
      title: 'Pilot Keybindings',
      placeholder: 'Select a command to execute...',
      getLabel: (item) => item.label,
      getDescription: (item) => item.description,
    });

    // If user selected a keybinding, execute that command
    if (selected) {
      await vscodeApi.commands.executeCommand(selected.command);
    }
  };

  /**
   * Shows the about message
   */
  const showAbout = async (): Promise<void> => {
    const message = `${EXTENSION_NAME} v${EXTENSION_VERSION}\n\nMaking VS Code hackable. Pilot your VS Code experience Like never before.\n\nVisit the documentation for more info.`;
    await vscodeApi.window.showInformationMessage(message, { modal: true });
  };

  /**
   * Opens a URL in the browser
   */
  const openUrl = async (url: string): Promise<void> => {
    const uri = vscodeApi.Uri.parse(url);
    await vscodeApi.env.openExternal(uri);
  };

  return async (): Promise<void> => {
    logger.info('Running pilot.showHelp command');

    // Show help menu
    const selected = await pick(vscodeApi, HELP_OPTIONS, {
      title: 'Pilot Help',
      placeholder: 'Select a help topic...',
      getLabel: (opt) => opt.label,
      getDescription: (opt) => opt.description,
    });

    // User cancelled
    if (selected === undefined) {
      logger.debug('Help menu cancelled');
      return;
    }

    logger.debug(`Selected help option: ${selected.action}`);

    // Handle selected action
    switch (selected.action) {
      case 'docs':
        await openUrl(DOCS_URL);
        break;
      case 'keybindings':
        await showKeybindings();
        break;
      case 'issues':
        await openUrl(ISSUES_URL);
        break;
      case 'about':
        await showAbout();
        break;
      default:
        logger.warn(`Unknown help action: ${selected.action}`);
    }
  };
};
