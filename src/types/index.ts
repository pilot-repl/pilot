/**
 * Core type definitions for the Pilot VS Code extension
 *
 * @packageDocumentation
 */

// API types
export type {
  ClipboardUtils,
  ConfirmOptions,
  EditorUtils,
  FileSystemUtils,
  GlobalStateManager,
  InputOptions,
  PickOptions,
  PilotAPI,
  ProgressOptions,
  ProgressReporter,
  ScriptModule,
  StateManager,
  TerminalUtils,
} from './api';
// Configuration types
export type {
  ActivationConfig,
  ConsoleSettings,
  LogLevel,
  PilotConfig,
  PilotSettings,
  ScriptMetadata,
  ScriptsConfig,
  ShortcutConfig,
  TypeScriptConfig,
} from './config';
export { DEFAULT_SETTINGS } from './config';
// Error types
export type {
  AccessError,
  CancelledError,
  CompilationError,
  ConfigError,
  ExecutionError,
  PilotError,
  ScriptNotFoundError,
  TimeoutError,
} from './errors';
export {
  createAccessError,
  createCancelledError,
  createCompilationError,
  createConfigError,
  createExecutionError,
  createScriptNotFoundError,
  createTimeoutError,
  isAccessError,
  isCancelledError,
  isCompilationError,
  isConfigError,
  isExecutionError,
  isScriptNotFoundError,
  isTimeoutError,
} from './errors';
// REPL types
export type {
  EvalError,
  EvalResult,
  EvalSuccess,
  HistoryEntry,
  InlineEvalOptions,
  InlineEvalResult,
  ReplContext,
  ReplSession,
  ReplSessionOptions,
  ReplUtilities,
  SessionInfo,
} from './repl';
export { isEvalError, isEvalSuccess } from './repl';
// Script types
export type {
  ScriptContext,
  ScriptExecutionResult,
  ScriptFailureResult,
  ScriptInfo,
  ScriptLocation,
  ScriptSuccessResult,
} from './script';
export { isScriptFailure, isScriptSuccess } from './script';
