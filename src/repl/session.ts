/**
 * REPL session factory for managing persistent evaluation state
 *
 * Creates sessions that track variables, result history, and evaluation counts
 * across multiple code evaluations in the Pilot Console.
 *
 * @packageDocumentation
 */

/**
 * Result history entry for _, __, ___
 */
export interface ResultHistory {
  /** Most recent result (_) */
  readonly _: unknown;
  /** Second most recent result (__) */
  readonly __: unknown;
  /** Third most recent result (___) */
  readonly ___: unknown;
}

/**
 * Options for creating a REPL session
 */
export interface CreateReplSessionOptions {
  /** Optional session ID (auto-generated if not provided) */
  readonly id?: string;
  /** Initial variables to inject into session */
  readonly initialVariables?: Readonly<Record<string, unknown>>;
}

/**
 * A REPL session that manages persistent evaluation state
 */
export interface ReplSessionState {
  /** Unique session identifier */
  readonly id: string;
  /** Session start time (Unix timestamp) */
  readonly startTime: number;
  /** Number of evaluations performed in this session */
  readonly evaluationCount: number;

  /**
   * Get a stored variable by name
   * @param name - Variable name
   * @returns The stored value or undefined if not found
   */
  readonly getVariable: (name: string) => unknown;

  /**
   * Store a variable with the given name
   * @param name - Variable name
   * @param value - Value to store
   */
  readonly setVariable: (name: string, value: unknown) => void;

  /**
   * List all stored variable names
   * @returns Array of variable names
   */
  readonly listVariables: () => readonly string[];

  /**
   * Check if a variable exists
   * @param name - Variable name
   * @returns True if variable exists
   */
  readonly hasVariable: (name: string) => boolean;

  /**
   * Delete a variable
   * @param name - Variable name to delete
   * @returns True if variable was deleted
   */
  readonly deleteVariable: (name: string) => boolean;

  /**
   * Push a result to the history, shifting _, __, ___
   * @param value - The result value to add
   */
  readonly pushResult: (value: unknown) => void;

  /**
   * Get the result history (_, __, ___)
   * @returns Object with _, __, ___ properties
   */
  readonly getResultHistory: () => ResultHistory;

  /**
   * Increment evaluation count (call after each evaluation)
   */
  readonly incrementEvaluationCount: () => void;

  /**
   * Reset all session state (variables, history, count)
   */
  readonly reset: () => void;

  /**
   * Get a snapshot of all session data
   */
  readonly getSnapshot: () => ReplSessionSnapshot;
}

/**
 * Snapshot of session state (for serialization/persistence)
 */
export interface ReplSessionSnapshot {
  readonly id: string;
  readonly startTime: number;
  readonly evaluationCount: number;
  readonly variables: Readonly<Record<string, unknown>>;
  readonly resultHistory: ResultHistory;
}

/**
 * Generate a unique session ID
 */
const generateSessionId = (): string => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `pilot-repl-${timestamp}-${random}`;
};

/**
 * Create an empty result history
 */
const createEmptyResultHistory = (): ResultHistory => ({
  _: undefined,
  __: undefined,
  ___: undefined,
});

/**
 * Create a new REPL session
 *
 * The session manages persistent state across code evaluations including:
 * - User-defined variables
 * - Result history for _, __, ___
 * - Evaluation count
 *
 * @param options - Session creation options
 * @returns A new REPL session
 *
 * @example
 * ```typescript
 * const session = createReplSession();
 *
 * // Store and retrieve variables
 * session.setVariable('x', 42);
 * console.log(session.getVariable('x')); // 42
 *
 * // Track result history
 * session.pushResult(1);
 * session.pushResult(2);
 * session.pushResult(3);
 *
 * const history = session.getResultHistory();
 * console.log(history._);   // 3 (most recent)
 * console.log(history.__);  // 2
 * console.log(history.___); // 1
 *
 * // Reset clears all state
 * session.reset();
 * ```
 */
export const createReplSession = (options: CreateReplSessionOptions = {}): ReplSessionState => {
  // Session state (encapsulated via closure)
  const sessionId = options.id ?? generateSessionId();
  const sessionStartTime = Date.now();

  // Mutable internal state
  let variables: Record<string, unknown> = options.initialVariables
    ? { ...options.initialVariables }
    : {};
  let resultHistory: ResultHistory = createEmptyResultHistory();
  let evaluationCount = 0;

  const getVariable = (name: string): unknown => {
    return variables[name];
  };

  const setVariable = (name: string, value: unknown): void => {
    variables[name] = value;
  };

  const listVariables = (): readonly string[] => {
    return Object.keys(variables);
  };

  const hasVariable = (name: string): boolean => {
    return name in variables;
  };

  const deleteVariable = (name: string): boolean => {
    if (!(name in variables)) {
      return false;
    }
    const { [name]: _, ...rest } = variables;
    variables = rest;
    return true;
  };

  const pushResult = (value: unknown): void => {
    // Shift history: ___ <- __ <- _ <- new value
    resultHistory = {
      _: value,
      __: resultHistory._,
      ___: resultHistory.__,
    };
  };

  const getResultHistory = (): ResultHistory => {
    return resultHistory;
  };

  const incrementEvaluationCount = (): void => {
    evaluationCount += 1;
  };

  const reset = (): void => {
    variables = {};
    resultHistory = createEmptyResultHistory();
    evaluationCount = 0;
  };

  const getSnapshot = (): ReplSessionSnapshot => ({
    id: sessionId,
    startTime: sessionStartTime,
    evaluationCount,
    variables: { ...variables },
    resultHistory: { ...resultHistory },
  });

  // Return the session object with readonly getters for id, startTime, evaluationCount
  return {
    get id() {
      return sessionId;
    },
    get startTime() {
      return sessionStartTime;
    },
    get evaluationCount() {
      return evaluationCount;
    },
    getVariable,
    setVariable,
    listVariables,
    hasVariable,
    deleteVariable,
    pushResult,
    getResultHistory,
    incrementEvaluationCount,
    reset,
    getSnapshot,
  };
};
