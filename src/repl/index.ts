/**
 * REPL module - Pilot Console / REPL functionality
 *
 * @packageDocumentation
 */

export {
  type ConsolePanel,
  type CreateConsolePanelOptions,
  type CreateIntegratedConsolePanelOptions,
  createConsolePanel,
  createIntegratedConsolePanel,
  createMessageHandler,
  type ExtensionToWebviewMessage,
  generateWebviewHtml,
  type MessageHandler,
  type ShowPanelOptions,
  type WebviewToExtensionMessage,
} from './consolePanel';
export {
  type CreateReplEvaluatorOptions,
  createReplEvaluator,
  type ReplActions,
  type ReplEvaluator,
} from './evaluator';
export {
  type CommandHistory,
  type CreateCommandHistoryOptions,
  createCommandHistory,
} from './history';
export {
  type CreateInlineDecorationManagerOptions,
  createInlineDecorationManager,
  type InlineDecorationManager,
  type InlineError,
  type InlineResult,
} from './inlineDecorations';
export {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatOutput,
  formatResult,
  formatValue,
  getValueType,
} from './outputRenderer';
export {
  type CreateReplSessionOptions,
  createReplSession,
  type ReplSessionSnapshot,
  type ReplSessionState,
  type ResultHistory,
} from './session';
export {
  type CreateReplUtilitiesOptions,
  createReplUtilities,
  type ReplUtilities,
  type SessionInfo,
} from './utilities';
