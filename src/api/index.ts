/**
 * API Module Index
 *
 * Exports all Pilot API functionality for use by scripts and the extension.
 *
 * @module api
 */

// Helper utilities
export {
  getActiveEditor,
  getSelectedText,
  getWorkspaceFolder,
  insertText,
  openFile,
  replaceSelection,
} from './helpers';
// Lifecycle management
export type { CleanupCallback, LifecycleManager } from './lifecycle';
export { createLifecycleManager } from './lifecycle';
// Notifications
export type { NotificationType, ProgressReport, ProgressReporter } from './notifications';
export { notify, progress } from './notifications';
// Main Pilot API factory
export type {
  PilotApi,
  PilotApiFactoryResult,
  PilotApiOptions,
  ScriptLogger,
  ScriptMetadata,
} from './pilot';
export { createPilotApi } from './pilot';
// State management
export { createGlobalStateManager, createStateManager } from './state';
// UI interactions
export type { ConfirmOptions, InputOptions, PickOptions } from './ui';
export { confirm, input, pick, pickMany } from './ui';
