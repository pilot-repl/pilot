/**
 * Recent Scripts Tracker Module
 *
 * Tracks recently used scripts and persists them across sessions
 * using VS Code's globalState storage.
 *
 * @packageDocumentation
 */

/**
 * Storage interface for persisting recent scripts
 * Compatible with VS Code's Memento (globalState/workspaceState)
 */
export interface RecentScriptsStorage {
  /** Get a value from storage */
  get<T>(key: string, defaultValue: T): T;
  /** Update a value in storage */
  update(key: string, value: unknown): Thenable<void>;
}

/**
 * Recent scripts tracker interface
 */
export interface RecentScriptsTracker {
  /** Add a script to the recent list (moves to front if already present) */
  readonly add: (scriptPath: string) => Promise<void>;
  /** Get recent script paths (most recent first) */
  readonly getRecent: () => readonly string[];
  /** Clear all recent scripts */
  readonly clear: () => Promise<void>;
  /** Remove a specific script from the recent list */
  readonly remove: (scriptPath: string) => Promise<void>;
}

/**
 * Storage key for recent scripts
 */
const STORAGE_KEY = 'pilot.recentScripts';

/**
 * Default maximum number of recent scripts to track
 */
const DEFAULT_MAX_ITEMS = 10;

/**
 * Add a script to the front of the list, removing duplicates
 *
 * @param list - Current list of script paths
 * @param scriptPath - Path to add
 * @param maxItems - Maximum items to keep
 * @returns New list with script at front
 */
const addToFront = (
  list: readonly string[],
  scriptPath: string,
  maxItems: number,
): readonly string[] => {
  // Remove existing entry if present (will be moved to front)
  const filtered = list.filter((path) => path !== scriptPath);
  // Add to front and limit size
  return [scriptPath, ...filtered].slice(0, maxItems);
};

/**
 * Remove a script from the list
 *
 * @param list - Current list of script paths
 * @param scriptPath - Path to remove
 * @returns New list without the script
 */
const removeFromList = (list: readonly string[], scriptPath: string): readonly string[] => {
  return list.filter((path) => path !== scriptPath);
};

/**
 * Create a recent scripts tracker
 *
 * Factory function that creates a tracker backed by the provided storage.
 * The tracker maintains a list of recently used script paths, with the
 * most recently used at index 0.
 *
 * @param storage - VS Code Memento (globalState or workspaceState)
 * @param maxItems - Maximum number of scripts to track (default: 10)
 * @returns Recent scripts tracker object
 *
 * @example
 * ```typescript
 * // Create tracker using extension context's globalState
 * const tracker = createRecentScriptsTracker(context.globalState);
 *
 * // Add a script after running it
 * await tracker.add('/path/to/script.ts');
 *
 * // Get recent scripts for the picker
 * const recentPaths = tracker.getRecent();
 * const recentScripts = scripts.filter(s => recentPaths.includes(s.path));
 * ```
 */
export const createRecentScriptsTracker = (
  storage: RecentScriptsStorage,
  maxItems: number = DEFAULT_MAX_ITEMS,
): RecentScriptsTracker => {
  /**
   * Get current list from storage
   */
  const getList = (): readonly string[] => {
    return storage.get<readonly string[]>(STORAGE_KEY, []);
  };

  /**
   * Save list to storage
   */
  const saveList = async (list: readonly string[]): Promise<void> => {
    await storage.update(STORAGE_KEY, list);
  };

  return {
    add: async (scriptPath: string): Promise<void> => {
      const current = getList();
      const updated = addToFront(current, scriptPath, maxItems);
      await saveList(updated);
    },

    getRecent: (): readonly string[] => {
      return getList();
    },

    clear: async (): Promise<void> => {
      await saveList([]);
    },

    remove: async (scriptPath: string): Promise<void> => {
      const current = getList();
      const updated = removeFromList(current, scriptPath);
      await saveList(updated);
    },
  };
};

/**
 * Get recent scripts that match discovered scripts
 *
 * Filters the recent script paths to only include scripts that
 * still exist in the discovered scripts list.
 *
 * @param recentPaths - Recent script paths from tracker
 * @param discoveredScripts - Currently available scripts
 * @returns Scripts in recent order, filtered to existing scripts
 */
export const filterRecentScripts = <T extends { readonly path: string }>(
  recentPaths: readonly string[],
  discoveredScripts: readonly T[],
): readonly T[] => {
  // Create a map for O(1) lookup
  const scriptsByPath = new Map(discoveredScripts.map((s) => [s.path, s]));

  // Return scripts in recent order, filtering out non-existent ones
  return recentPaths
    .map((path) => scriptsByPath.get(path))
    .filter((script): script is T => script !== undefined);
};
