/**
 * Lifecycle Management Module
 *
 * Provides lifecycle management for pilot scripts, allowing them to register
 * disposables and cleanup callbacks that are automatically handled when the
 * script ends.
 *
 * @module api/lifecycle
 */

import type * as vscode from 'vscode';

/**
 * Cleanup callback function type
 * Can be synchronous or asynchronous
 */
export type CleanupCallback = () => void | Promise<void>;

/**
 * Lifecycle manager interface for script cleanup
 */
export interface LifecycleManager {
  /**
   * Registers a VS Code disposable for automatic cleanup
   * @param disposable - The disposable to register
   */
  readonly register: (disposable: vscode.Disposable) => void;

  /**
   * Registers a cleanup callback to be called when the script ends
   * @param callback - The cleanup function (sync or async)
   */
  readonly onCleanup: (callback: CleanupCallback) => void;

  /**
   * Disposes all registered items and calls cleanup callbacks
   * Cleanup callbacks are called first (in registration order),
   * then disposables are disposed
   * @returns Promise that resolves when all cleanup is complete
   */
  readonly dispose: () => Promise<void>;

  /**
   * Returns a readonly array of registered disposables
   */
  readonly getDisposables: () => readonly vscode.Disposable[];
}

/**
 * Creates a new lifecycle manager for tracking and cleaning up resources
 *
 * @returns A new LifecycleManager instance
 *
 * @example
 * ```ts
 * const lifecycle = createLifecycleManager();
 *
 * // Register a VS Code disposable
 * const watcher = vscode.workspace.createFileSystemWatcher('**\/*.ts');
 * lifecycle.register(watcher);
 *
 * // Register a cleanup callback
 * lifecycle.onCleanup(async () => {
 *   await saveState();
 * });
 *
 * // When script ends, dispose everything
 * await lifecycle.dispose();
 * ```
 */
export const createLifecycleManager = (): LifecycleManager => {
  const disposables: vscode.Disposable[] = [];
  const cleanupCallbacks: CleanupCallback[] = [];
  let isDisposed = false;

  /**
   * Registers a VS Code disposable for automatic cleanup
   */
  const register = (disposable: vscode.Disposable): void => {
    if (isDisposed) {
      // If already disposed, dispose the new item immediately
      disposable.dispose();
      return;
    }
    disposables.push(disposable);
  };

  /**
   * Registers a cleanup callback
   */
  const onCleanup = (callback: CleanupCallback): void => {
    if (isDisposed) {
      // If already disposed, call the callback immediately
      void Promise.resolve(callback());
      return;
    }
    cleanupCallbacks.push(callback);
  };

  /**
   * Disposes all registered items and calls cleanup callbacks
   */
  const dispose = async (): Promise<void> => {
    if (isDisposed) {
      return;
    }
    isDisposed = true;

    // Call cleanup callbacks first (in registration order)
    for (const callback of cleanupCallbacks) {
      try {
        await callback();
      } catch {
        // Silently ignore errors in cleanup callbacks
        // to ensure all callbacks get a chance to run
      }
    }

    // Then dispose all disposables
    for (const disposable of disposables) {
      try {
        disposable.dispose();
      } catch {
        // Silently ignore errors in dispose
        // to ensure all disposables get disposed
      }
    }

    // Clear arrays
    cleanupCallbacks.length = 0;
    disposables.length = 0;
  };

  /**
   * Returns a readonly array of registered disposables
   */
  const getDisposables = (): readonly vscode.Disposable[] => {
    return [...disposables];
  };

  return {
    register,
    onCleanup,
    dispose,
    getDisposables,
  };
};
