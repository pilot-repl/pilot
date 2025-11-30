/**
 * Command history module for REPL navigation
 *
 * Stores and manages REPL command history with support for navigation
 * and search functionality.
 *
 * @packageDocumentation
 */

/**
 * Options for creating a command history
 */
export interface CreateCommandHistoryOptions {
  /** Maximum number of commands to store (default: 100) */
  readonly maxSize?: number;
  /** Initial history entries */
  readonly initialHistory?: readonly string[];
}

/**
 * Command history manager for REPL
 */
export interface CommandHistory {
  /**
   * Add a command to the history
   * @param command - The command to add
   * @remarks Duplicate consecutive commands are not added
   */
  readonly add: (command: string) => void;

  /**
   * Get a command by index (0 = most recent)
   * @param index - Index into history (0 = most recent)
   * @returns The command at that index, or undefined if out of bounds
   */
  readonly get: (index: number) => string | undefined;

  /**
   * Get all commands as a readonly array (most recent first)
   * @returns Readonly array of all commands
   */
  readonly getAll: () => readonly string[];

  /**
   * Clear all history
   */
  readonly clear: () => void;

  /**
   * Get the current size of the history
   * @returns Number of commands in history
   */
  readonly size: () => number;

  /**
   * Search history for commands matching a query
   * @param query - Search query (case-insensitive substring match)
   * @returns Readonly array of matching commands (most recent first)
   */
  readonly search: (query: string) => readonly string[];
}

/**
 * Default maximum history size
 */
const DEFAULT_MAX_SIZE = 100;

/**
 * Create a command history manager
 *
 * The history manager tracks REPL commands with the following behaviors:
 * - Most recent command is at index 0
 * - Duplicate consecutive commands are not added
 * - Oldest commands are removed when max size is exceeded
 *
 * @param options - History configuration options
 * @returns A command history manager
 *
 * @example
 * ```typescript
 * const history = createCommandHistory({ maxSize: 50 });
 *
 * // Add commands
 * history.add('const x = 1');
 * history.add('x + 1');
 * history.add('x + 1'); // Duplicate, not added
 *
 * // Navigate history
 * console.log(history.get(0)); // 'x + 1' (most recent)
 * console.log(history.get(1)); // 'const x = 1'
 *
 * // Search history
 * const matches = history.search('const');
 * console.log(matches); // ['const x = 1']
 * ```
 */
export const createCommandHistory = (options: CreateCommandHistoryOptions = {}): CommandHistory => {
  const maxSize = options.maxSize ?? DEFAULT_MAX_SIZE;

  // Internal state - array stored with most recent first
  let commands: string[] = options.initialHistory ? [...options.initialHistory] : [];

  // Ensure initial history doesn't exceed maxSize
  if (commands.length > maxSize) {
    commands = commands.slice(0, maxSize);
  }

  const add = (command: string): void => {
    // Trim whitespace
    const trimmed = command.trim();

    // Don't add empty commands
    if (trimmed.length === 0) {
      return;
    }

    // Don't add duplicate consecutive commands
    if (commands.length > 0 && commands[0] === trimmed) {
      return;
    }

    // Add to front (most recent first)
    commands.unshift(trimmed);

    // Remove oldest if exceeding max size
    if (commands.length > maxSize) {
      commands = commands.slice(0, maxSize);
    }
  };

  const get = (index: number): string | undefined => {
    if (index < 0 || index >= commands.length) {
      return undefined;
    }
    return commands[index];
  };

  const getAll = (): readonly string[] => {
    // Return a copy to prevent external mutation
    return [...commands];
  };

  const clear = (): void => {
    commands = [];
  };

  const size = (): number => {
    return commands.length;
  };

  const search = (query: string): readonly string[] => {
    if (query.length === 0) {
      return getAll();
    }

    const lowerQuery = query.toLowerCase();
    return commands.filter((cmd) => cmd.toLowerCase().includes(lowerQuery));
  };

  return {
    add,
    get,
    getAll,
    clear,
    size,
    search,
  };
};
