/**
 * Pilot Extension Entry Point
 *
 * Main extension activation and deactivation handlers.
 * Uses functional composition to wire up all commands.
 *
 * @module extension
 */

import * as vscode from 'vscode';
import { createPilotApiForRepl } from './api/pilot';
import {
  createCreateScriptCommand,
  createEvaluateLineCommand,
  createEvaluateSelectionCommand,
  createOpenScriptsFolderCommand,
  createOpenSettingsCommand,
  createRunScriptCommand,
  createShowHelpCommand,
} from './commands';
import { getPilotSettings, onSettingsChanged } from './config/settings';
import {
  type AllPilotToolDependencies,
  createAllPilotTools,
  createRegistryDisposable,
  createToolLogger,
  createToolRegistry,
  type ReplInfrastructure,
  registerPilotChatParticipant,
} from './copilot';
import {
  type CommandHistory,
  type ConsolePanel,
  createCommandHistory,
  createInlineDecorationManager,
  createIntegratedConsolePanel,
  createReplEvaluator,
  createReplSession,
  type InlineDecorationManager,
  type ReplEvaluator,
  type ReplSessionState,
} from './repl';
import type { PilotSettings } from './types/config';
import { createLogger, type Logger } from './utils/logger';

/**
 * Extension dependencies injected into command factories
 */
interface ExtensionDependencies {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** The extension context */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
  /** Current Pilot settings (immutable) */
  readonly settings: Readonly<PilotSettings>;
}

/**
 * Shared REPL state for commands
 */
interface SharedReplState {
  /** The REPL session (persists across all evaluations) */
  session: ReplSessionState | undefined;
  /** The REPL evaluator */
  evaluator: ReplEvaluator | undefined;
  /** The console panel manager */
  panel: ConsolePanel | undefined;
  /** The inline decoration manager */
  decorationManager: InlineDecorationManager | undefined;
  /** Command history */
  history: CommandHistory | undefined;
}

/**
 * Command definition for registration
 */
interface CommandDefinition {
  readonly id: string;
  readonly handler: () => void | Promise<void>;
}

/**
 * Ensures the shared REPL infrastructure is initialized
 */
const ensureReplInfrastructure = (
  deps: ExtensionDependencies,
  state: SharedReplState,
): { evaluator: ReplEvaluator; decorationManager: InlineDecorationManager } => {
  const { vscodeApi, extensionContext, logger } = deps;

  // Create session on first use
  if (!state.session) {
    logger.info('Creating shared REPL session');
    state.session = createReplSession();
  }

  // Create evaluator on first use
  if (!state.evaluator) {
    logger.info('Creating shared REPL evaluator');

    const pilotApi = createPilotApiForRepl({
      vscodeApi,
      extensionContext,
      logger,
    });

    state.evaluator = createReplEvaluator({
      session: state.session,
      vscodeApi,
      extensionContext,
      pilotApi,
      logger,
    });
  }

  // Create decoration manager on first use
  if (!state.decorationManager) {
    logger.info('Creating inline decoration manager');
    state.decorationManager = createInlineDecorationManager({ vscodeApi });

    // Register for cleanup
    extensionContext.subscriptions.push({
      dispose: () => {
        state.decorationManager?.dispose();
        state.decorationManager = undefined;
      },
    });
  }

  return {
    evaluator: state.evaluator,
    decorationManager: state.decorationManager,
  };
};

/**
 * Ensures the console panel is initialized
 */
const ensureConsolePanel = (deps: ExtensionDependencies, state: SharedReplState): ConsolePanel => {
  const { vscodeApi, extensionContext, logger } = deps;

  // Ensure base infrastructure exists
  const { evaluator } = ensureReplInfrastructure(deps, state);

  // Create panel if not exists (or was disposed)
  if (!state.panel?.exists()) {
    logger.info('Creating console panel');

    // Create command history if not exists
    if (!state.history) {
      state.history = createCommandHistory({ maxSize: 100 });
    }

    // Create integrated console panel
    state.panel = createIntegratedConsolePanel({
      vscodeApi,
      extensionContext,
      logger,
      evaluator,
      history: state.history,
    });

    // Register for cleanup
    extensionContext.subscriptions.push({
      dispose: () => {
        state.panel?.dispose();
        state.panel = undefined;
      },
    });
  }

  return state.panel;
};

/**
 * Creates all command definitions using the provided dependencies
 *
 * @param deps - Extension dependencies to inject into command factories
 * @param replState - Shared REPL state
 * @returns Array of command definitions ready for registration
 */
const createCommandDefinitions = (
  deps: ExtensionDependencies,
  replState: SharedReplState,
): readonly CommandDefinition[] => {
  const { vscodeApi, extensionContext, logger, settings } = deps;

  return [
    {
      id: 'pilot.runScript',
      handler: createRunScriptCommand({
        vscodeApi,
        extensionContext,
        logger,
        globalScriptsPath: settings.globalScriptsPath || undefined,
      }),
    },
    {
      id: 'pilot.createScript',
      handler: createCreateScriptCommand({
        vscodeApi,
        extensionContext,
        logger,
      }),
    },
    {
      id: 'pilot.openScriptsFolder',
      handler: createOpenScriptsFolderCommand({
        vscodeApi,
        logger,
      }),
    },
    {
      id: 'pilot.openSettings',
      handler: createOpenSettingsCommand({
        vscodeApi,
        logger,
      }),
    },
    {
      id: 'pilot.showHelp',
      handler: createShowHelpCommand({
        vscodeApi,
        logger,
      }),
    },
    {
      id: 'pilot.openConsole',
      handler: async () => {
        logger.info('Running pilot.openConsole command');
        try {
          const panel = ensureConsolePanel(deps, replState);
          panel.show();
          logger.info('Console panel opened');
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          logger.error('Failed to open console', message);
          await vscodeApi.window.showErrorMessage(`Failed to open Pilot Console: ${message}`);
        }
      },
    },
    {
      id: 'pilot.evaluateSelection',
      handler: createEvaluateSelectionCommand({
        vscodeApi,
        logger,
        getEvaluator: () => ensureReplInfrastructure(deps, replState).evaluator,
        getDecorationManager: () => ensureReplInfrastructure(deps, replState).decorationManager,
      }),
    },
    {
      id: 'pilot.evaluateLine',
      handler: createEvaluateLineCommand({
        vscodeApi,
        logger,
        getEvaluator: () => ensureReplInfrastructure(deps, replState).evaluator,
        getDecorationManager: () => ensureReplInfrastructure(deps, replState).decorationManager,
      }),
    },
  ];
};

/**
 * Registers all commands and returns their disposables
 *
 * @param vscodeApi - The VS Code API namespace
 * @param definitions - Command definitions to register
 * @returns Array of disposables for the registered commands
 */
const registerCommands = (
  vscodeApi: typeof vscode,
  definitions: readonly CommandDefinition[],
): readonly vscode.Disposable[] => {
  return definitions.map((def) => vscodeApi.commands.registerCommand(def.id, def.handler));
};

/**
 * Registers all Copilot tools with the VS Code Language Model API
 *
 * Handles graceful degradation if the LM API is not available.
 *
 * @param vscodeApi - The VS Code API namespace
 * @param context - The extension context
 * @param logger - Logger for output
 * @param settings - Current pilot settings
 * @param deps - Extension dependencies
 * @param replState - Shared REPL state
 */
const registerCopilotTools = (
  vscodeApi: typeof vscode,
  context: vscode.ExtensionContext,
  logger: Logger,
  settings: Readonly<PilotSettings>,
  deps: ExtensionDependencies,
  replState: SharedReplState,
): void => {
  // Create tool logger if logging is enabled
  const toolLogger = createToolLogger(logger, settings['copilot.logToolCalls']);

  // Create tool registry
  const registry = createToolRegistry({
    vscode: vscodeApi,
    logger,
    toolLogger,
  });

  // Check if LM API is available
  if (!registry.isAvailable()) {
    logger.info('VS Code Language Model API not available, Copilot tools not registered');
    return;
  }

  // Create REPL infrastructure provider
  const getReplInfrastructure = (): ReplInfrastructure => {
    const { evaluator } = ensureReplInfrastructure(deps, replState);

    // Ensure history exists
    if (!replState.history) {
      replState.history = createCommandHistory({ maxSize: 100 });
    }

    // Ensure session exists
    if (!replState.session) {
      replState.session = createReplSession();
    }

    return {
      evaluator,
      panel: replState.panel,
      session: replState.session,
      history: replState.history,
    };
  };

  // Create console panel provider
  const getConsolePanel = (): ConsolePanel => {
    return ensureConsolePanel(deps, replState);
  };

  // Build unified tool dependencies
  const toolDeps: AllPilotToolDependencies = {
    vscode: vscodeApi,
    logger,
    extensionContext: context,
    getReplInfrastructure,
    getConsolePanel,
  };

  // Create all tools
  const tools = createAllPilotTools(toolDeps);

  // Register all tools
  const registeredCount = registry.registerTools(tools);
  logger.info(`Registered ${registeredCount} Copilot tools`);

  // Add registry disposal to subscriptions
  context.subscriptions.push(createRegistryDisposable(registry));
};

/**
 * Creates the output channel for extension logging
 *
 * @param vscodeApi - The VS Code API namespace
 * @returns The created output channel
 */
const createOutputChannel = (vscodeApi: typeof vscode): vscode.OutputChannel => {
  return vscodeApi.window.createOutputChannel('Pilot');
};

/**
 * Key for tracking if welcome message has been shown
 */
const WELCOME_SHOWN_KEY = 'pilot.welcomeMessageShown';

/**
 * Shows the welcome message if this is the first activation and settings allow it
 *
 * @param vscodeApi - The VS Code API namespace
 * @param context - The extension context
 * @param settings - Current pilot settings
 * @param logger - Logger for output
 */
const showWelcomeMessageIfNeeded = async (
  vscodeApi: typeof vscode,
  context: vscode.ExtensionContext,
  settings: Readonly<PilotSettings>,
  logger: Logger,
): Promise<void> => {
  // Check if we should show welcome message
  if (!settings.showWelcomeOnStartup) {
    logger.debug('Welcome message disabled in settings');
    return;
  }

  // Check if already shown
  const alreadyShown = context.globalState.get<boolean>(WELCOME_SHOWN_KEY, false);
  if (alreadyShown) {
    logger.debug('Welcome message already shown');
    return;
  }

  logger.info('Showing welcome message');

  const selection = await vscodeApi.window.showInformationMessage(
    'Welcome to Pilot! Create and run scripts to automate your VS Code workflow.',
    'Create Script',
    'Open Help',
    "Don't Show Again",
  );

  // Mark as shown
  await context.globalState.update(WELCOME_SHOWN_KEY, true);

  // Handle selection
  if (selection === 'Create Script') {
    await vscodeApi.commands.executeCommand('pilot.createScript');
  } else if (selection === 'Open Help') {
    await vscodeApi.commands.executeCommand('pilot.showHelp');
  }
};

/**
 * Initializes the extension with all dependencies and registers commands
 *
 * @param vscodeApi - The VS Code API namespace
 * @param context - The extension context
 * @returns Object containing logger and output channel for cleanup tracking
 */
const initializeExtension = (
  vscodeApi: typeof vscode,
  context: vscode.ExtensionContext,
): { logger: Logger; outputChannel: vscode.OutputChannel } => {
  // Read settings first
  const settings = getPilotSettings(vscodeApi);

  // Create output channel for logging
  const outputChannel = createOutputChannel(vscodeApi);
  context.subscriptions.push(outputChannel);

  // Create logger with level from settings
  const logger = createLogger(outputChannel, { minLevel: settings.logLevel });

  logger.info('Pilot extension is activating...');
  logger.debug('Settings loaded', settings);

  // Create dependencies object
  const deps: ExtensionDependencies = {
    vscodeApi,
    extensionContext: context,
    logger,
    settings,
  };

  // Create shared REPL state
  const replState: SharedReplState = {
    session: undefined,
    evaluator: undefined,
    panel: undefined,
    decorationManager: undefined,
    history: undefined,
  };

  // Create and register all commands
  const commandDefinitions = createCommandDefinitions(deps, replState);
  const disposables = registerCommands(vscodeApi, commandDefinitions);
  context.subscriptions.push(...disposables);

  // Register settings change listener
  const settingsChangeDisposable = onSettingsChanged(vscodeApi, (newSettings) => {
    logger.info('Pilot settings changed');
    logger.debug('New settings', newSettings);
    // Note: Some settings like logLevel would require recreating the logger
    // to take effect immediately. For now, log level changes require reload.
  });
  context.subscriptions.push(settingsChangeDisposable);

  logger.info(`Registered ${commandDefinitions.length} commands`);

  // Register Copilot tools if enabled
  if (settings['copilot.enableTools']) {
    registerCopilotTools(vscodeApi, context, logger, settings, deps, replState);

    // Register @pilot chat participant
    registerPilotChatParticipant({
      vscode: vscodeApi,
      extensionContext: context,
      logger,
    });
  } else {
    logger.info('Copilot tools disabled in settings');
  }
  logger.info('Pilot extension activated successfully');

  // Show welcome message asynchronously (don't block activation)
  showWelcomeMessageIfNeeded(vscodeApi, context, settings, logger).catch((error) => {
    logger.error('Failed to show welcome message', error);
  });

  return { logger, outputChannel };
};

/**
 * Module-level state for cleanup tracking
 * Kept minimal - only what's needed for deactivate
 */
let _extensionState: { logger: Logger; outputChannel: vscode.OutputChannel } | undefined;

/**
 * Activates the Pilot extension
 *
 * Called by VS Code when the extension is activated.
 * Initializes logging, creates dependencies, and registers all commands.
 *
 * @param context - The extension context provided by VS Code
 */
export const activate = (context: vscode.ExtensionContext): void => {
  _extensionState = initializeExtension(vscode, context);
};

/**
 * Deactivates the Pilot extension
 *
 * Called by VS Code when the extension is deactivated.
 * Cleanup is handled automatically via context.subscriptions.
 */
export const deactivate = (): void => {
  _extensionState = undefined;
};
