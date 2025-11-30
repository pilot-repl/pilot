/**
 * State Management Module
 *
 * Provides persistent key-value storage for scripts using VS Code's Memento API.
 * Keys are namespaced with a scope prefix to avoid collisions between scripts.
 *
 * @module api/state
 */

import type * as vscode from 'vscode';
import type { GlobalStateManager, StateManager } from '../types';

/**
 * Key prefix used for all pilot state storage
 */
const KEY_PREFIX = 'pilot.state';

/**
 * Builds a namespaced key for storage
 * @param scope - The scope prefix (e.g., script name)
 * @param key - The user-provided key
 * @returns The fully namespaced key
 */
const buildKey = (scope: string, key: string): string => `${KEY_PREFIX}.${scope}.${key}`;

/**
 * Extracts the user key from a namespaced storage key
 * @param scope - The scope prefix
 * @param namespacedKey - The full namespaced key
 * @returns The user key portion, or undefined if not in scope
 */
const extractKey = (scope: string, namespacedKey: string): string | undefined => {
  const prefix = `${KEY_PREFIX}.${scope}.`;
  if (namespacedKey.startsWith(prefix)) {
    return namespacedKey.slice(prefix.length);
  }
  return undefined;
};

/**
 * Creates a state manager that provides namespaced key-value storage
 *
 * @param storage - VS Code's Memento storage (workspaceState or globalState)
 * @param scope - A prefix for keys to namespace storage (e.g., script name)
 * @returns A StateManager instance for the given scope
 *
 * @example
 * ```ts
 * const state = createStateManager(context.workspaceState, 'my-script');
 * await state.set('lastRun', Date.now());
 * const lastRun = state.get<number>('lastRun');
 * ```
 */
export const createStateManager = (storage: vscode.Memento, scope: string): StateManager => {
  /**
   * Get a value from storage
   * @param key - The key to retrieve
   * @param defaultValue - Optional default value if key doesn't exist
   * @returns The stored value, default value, or undefined
   */
  const get = <T>(key: string, defaultValue?: T): T | undefined => {
    const namespacedKey = buildKey(scope, key);
    return storage.get<T>(namespacedKey, defaultValue as T);
  };

  /**
   * Set a value in storage
   * @param key - The key to store
   * @param value - The value to store
   * @returns Promise that resolves when stored
   */
  const set = async <T>(key: string, value: T): Promise<void> => {
    const namespacedKey = buildKey(scope, key);
    await storage.update(namespacedKey, value);
  };

  /**
   * Delete a value from storage
   * @param key - The key to delete
   * @returns Promise that resolves when deleted
   */
  const deleteKey = async (key: string): Promise<void> => {
    const namespacedKey = buildKey(scope, key);
    await storage.update(namespacedKey, undefined);
  };

  /**
   * Get all keys in this scope
   * @returns Array of user keys (without namespace prefix)
   */
  const keys = (): readonly string[] => {
    const allKeys = storage.keys();
    const scopedKeys: string[] = [];

    for (const namespacedKey of allKeys) {
      const userKey = extractKey(scope, namespacedKey);
      if (userKey !== undefined) {
        scopedKeys.push(userKey);
      }
    }

    return scopedKeys;
  };

  /**
   * Clear all keys in this scope
   * @returns Promise that resolves when all keys are cleared
   */
  const clear = async (): Promise<void> => {
    const scopedKeys = keys();
    const promises = scopedKeys.map((key) => deleteKey(key));
    await Promise.all(promises);
  };

  return {
    get,
    set,
    delete: deleteKey,
    keys,
    clear,
  } as StateManager & { readonly clear: () => Promise<void> };
};

/**
 * Creates a global state manager with sync capability
 *
 * @param storage - VS Code's global state Memento with setKeysForSync
 * @param scope - A prefix for keys to namespace storage
 * @returns A GlobalStateManager instance for the given scope
 *
 * @example
 * ```ts
 * const globalState = createGlobalStateManager(context.globalState, 'my-script');
 * globalState.setKeysForSync(['preference', 'settings']);
 * ```
 */
export const createGlobalStateManager = (
  storage: vscode.Memento & { setKeysForSync(keys: readonly string[]): void },
  scope: string,
): GlobalStateManager => {
  const baseManager = createStateManager(storage, scope);

  /**
   * Set keys to sync across machines
   * @param userKeys - User keys (without namespace) to sync
   */
  const setKeysForSync = (userKeys: readonly string[]): void => {
    const namespacedKeys = userKeys.map((key) => buildKey(scope, key));
    storage.setKeysForSync(namespacedKeys);
  };

  return {
    ...baseManager,
    setKeysForSync,
  };
};
