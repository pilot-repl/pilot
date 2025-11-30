/**
 * Disposable manager factory for VS Code extension resource management
 *
 * Provides a functional approach to tracking and disposing VS Code resources.
 *
 * @packageDocumentation
 */

import type { Disposable } from 'vscode';

/**
 * Interface for the disposable manager
 */
export interface DisposableManager {
  /**
   * Add a disposable to be tracked
   * @param disposable - The disposable to track
   * @returns The same disposable (for chaining)
   */
  readonly add: <T extends Disposable>(disposable: T) => T;

  /**
   * Add multiple disposables to be tracked
   * @param disposables - Array of disposables to track
   */
  readonly addMany: (disposables: readonly Disposable[]) => void;

  /**
   * Remove a disposable from tracking without disposing it
   * @param disposable - The disposable to remove
   * @returns true if the disposable was found and removed
   */
  readonly remove: (disposable: Disposable) => boolean;

  /**
   * Dispose all tracked items and clear the list
   */
  readonly disposeAll: () => void;

  /**
   * Get a VS Code Disposable that calls disposeAll when disposed
   * Useful for `context.subscriptions.push(manager.toDisposable())`
   * @returns A Disposable that disposes all tracked items
   */
  readonly toDisposable: () => Disposable;

  /**
   * Get the current count of tracked disposables
   */
  readonly count: () => number;
}

/**
 * Create a disposable manager for tracking and disposing VS Code resources
 *
 * @returns An immutable disposable manager object
 *
 * @example
 * ```typescript
 * const manager = createDisposableManager();
 *
 * // Track disposables
 * manager.add(vscode.workspace.onDidChangeConfiguration(handler));
 * manager.add(vscode.commands.registerCommand('myCommand', callback));
 *
 * // Register with extension context for automatic cleanup
 * context.subscriptions.push(manager.toDisposable());
 *
 * // Or manually dispose all
 * manager.disposeAll();
 * ```
 */
export const createDisposableManager = (): DisposableManager => {
  // Disposables stored in closure - not exposed
  const disposables: Disposable[] = [];

  const add = <T extends Disposable>(disposable: T): T => {
    disposables.push(disposable);
    return disposable;
  };

  const addMany = (items: readonly Disposable[]): void => {
    for (const item of items) {
      disposables.push(item);
    }
  };

  const remove = (disposable: Disposable): boolean => {
    const index = disposables.indexOf(disposable);
    if (index !== -1) {
      disposables.splice(index, 1);
      return true;
    }
    return false;
  };

  const disposeAll = (): void => {
    // Dispose in reverse order (LIFO - last in, first out)
    // This is often the safest order for cleanup
    while (disposables.length > 0) {
      const disposable = disposables.pop();
      if (disposable) {
        try {
          disposable.dispose();
        } catch {
          // Ignore disposal errors to ensure all items get disposed
        }
      }
    }
  };

  const toDisposable = (): Disposable => ({
    dispose: disposeAll,
  });

  const count = (): number => disposables.length;

  return Object.freeze({
    add,
    addMany,
    remove,
    disposeAll,
    toDisposable,
    count,
  });
};
