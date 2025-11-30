/**
 * Notification Functions Module
 *
 * Provides wrapper functions for VS Code's notification and progress APIs.
 * These functions simplify showing messages and progress indicators in pilot scripts.
 *
 * @module api/notifications
 */

import type * as vscode from 'vscode';

/**
 * Notification type determining which VS Code method to call
 */
export type NotificationType = 'info' | 'warn' | 'error';

/**
 * Progress report interface for updating progress UI
 */
export interface ProgressReport {
  /** Update the progress message */
  readonly message?: string;
  /** Increment progress (0-100) */
  readonly increment?: number;
}

/**
 * Progress reporter function type
 */
export type ProgressReporter = (report: ProgressReport) => void;

/**
 * Shows a notification message
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param message - The message to display
 * @param type - The notification type ('info', 'warn', 'error'), defaults to 'info'
 * @returns A thenable that resolves when the message is dismissed
 *
 * @example
 * ```ts
 * await notify(vscode, 'Operation completed successfully');
 * await notify(vscode, 'Something might be wrong', 'warn');
 * await notify(vscode, 'Operation failed', 'error');
 * ```
 */
export const notify = (
  vsCodeApi: typeof vscode,
  message: string,
  type: NotificationType = 'info',
): Thenable<string | undefined> => {
  switch (type) {
    case 'warn':
      return vsCodeApi.window.showWarningMessage(message);
    case 'error':
      return vsCodeApi.window.showErrorMessage(message);

    default:
      return vsCodeApi.window.showInformationMessage(message);
  }
};

/**
 * Shows a progress notification while executing a task
 *
 * @param vsCodeApi - The VS Code API namespace
 * @param title - The title shown in the progress notification
 * @param task - The async task to execute, receives a report function for progress updates
 * @returns A promise that resolves with the task's result
 *
 * @example
 * ```ts
 * const result = await progress(vscode, 'Processing files...', async (report) => {
 *   report({ message: 'Starting...', increment: 0 });
 *   await doWork();
 *   report({ message: 'Halfway done', increment: 50 });
 *   await doMoreWork();
 *   report({ message: 'Complete', increment: 100 });
 *   return 'done';
 * });
 * ```
 */
export const progress = <T>(
  vsCodeApi: typeof vscode,
  title: string,
  task: (report: ProgressReporter) => Promise<T>,
): Thenable<T> => {
  return vsCodeApi.window.withProgress(
    {
      location: vsCodeApi.ProgressLocation.Notification,
      title,
      cancellable: false,
    },
    async (progressIndicator) => {
      const report: ProgressReporter = (update) => {
        progressIndicator.report(update);
      };
      return task(report);
    },
  );
};
