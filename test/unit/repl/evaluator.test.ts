import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionContext } from 'vscode';
import type { PilotApi } from '../../../src/api/pilot';
import { createReplEvaluator, type ReplEvaluator } from '../../../src/repl/evaluator';
import { createReplSession, type ReplSessionState } from '../../../src/repl/session';
import type { Logger } from '../../../src/utils/logger';

/**
 * Create a mock VS Code API for testing
 */
const createMockVscodeApi = () =>
  ({
    window: {
      createTerminal: vi.fn(),
      showQuickPick: vi.fn(),
      showInputBox: vi.fn(),
      showInformationMessage: vi.fn(),
      showWarningMessage: vi.fn(),
      showErrorMessage: vi.fn(),
      withProgress: vi.fn(),
    },
    ProgressLocation: {
      Notification: 15,
    },
  }) as unknown as typeof import('vscode');

/**
 * Create a mock Extension Context for testing
 */
const createMockExtensionContext = (): ExtensionContext =>
  ({
    subscriptions: [],
    extensionPath: '/mock/extension/path',
    workspaceState: {
      get: vi.fn(),
      update: vi.fn(),
      keys: vi.fn(() => []),
    },
    globalState: {
      get: vi.fn(),
      update: vi.fn(),
      keys: vi.fn(() => []),
      setKeysForSync: vi.fn(),
    },
  }) as unknown as ExtensionContext;

/**
 * Create a mock Logger for testing
 */
const createMockLogger = (): Logger & { messages: Array<{ level: string; message: string }> } => {
  const messages: Array<{ level: string; message: string }> = [];
  return {
    messages,
    debug: vi.fn((message: string) => messages.push({ level: 'debug', message })),
    info: vi.fn((message: string) => messages.push({ level: 'info', message })),
    warn: vi.fn((message: string) => messages.push({ level: 'warn', message })),
    error: vi.fn((message: string) => messages.push({ level: 'error', message })),
  };
};

/**
 * Create a mock Pilot API for testing
 */
const createMockPilotApi = (): PilotApi =>
  ({
    pick: vi.fn(),
    pickMany: vi.fn(),
    input: vi.fn(),
    confirm: vi.fn(),
    notify: vi.fn(),
    progress: vi.fn(),
    state: {
      get: vi.fn(),
      set: vi.fn(),
      delete: vi.fn(),
      keys: vi.fn(() => []),
    },
    globalState: {
      get: vi.fn(),
      set: vi.fn(),
      delete: vi.fn(),
      keys: vi.fn(() => []),
      setKeysForSync: vi.fn(),
    },
    register: vi.fn(),
    onCleanup: vi.fn(),
    log: {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    script: {
      path: '/test/script.ts',
      name: 'test-script',
      displayName: 'Test Script',
      location: 'global',
      extension: '.ts',
    },
    scriptsFolder: '/test/scripts',
    workspaceFolder: undefined,
    vscode: createMockVscodeApi(),
  }) as unknown as PilotApi;

describe('REPL Evaluator', () => {
  let session: ReplSessionState;
  let evaluator: ReplEvaluator;
  let logger: ReturnType<typeof createMockLogger>;
  let vscodeApi: ReturnType<typeof createMockVscodeApi>;
  let pilotApi: PilotApi;

  beforeEach(() => {
    session = createReplSession({ id: 'test-session' });
    logger = createMockLogger();
    vscodeApi = createMockVscodeApi();
    pilotApi = createMockPilotApi();

    evaluator = createReplEvaluator({
      session,
      vscodeApi,
      extensionContext: createMockExtensionContext(),
      pilotApi,
      logger,
    });
  });

  describe('createReplEvaluator', () => {
    it('should create an evaluator with evaluate method', () => {
      expect(evaluator.evaluate).toBeDefined();
      expect(typeof evaluator.evaluate).toBe('function');
    });

    it('should create an evaluator with getSession method', () => {
      expect(evaluator.getSession).toBeDefined();
      expect(typeof evaluator.getSession).toBe('function');
    });

    it('should return the same session from getSession', () => {
      expect(evaluator.getSession()).toBe(session);
    });
  });

  describe('evaluate - JavaScript execution', () => {
    it('should evaluate simple numeric expressions', async () => {
      const result = await evaluator.evaluate('1 + 1');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.type).toBe('success');
      expect(success.value).toBe(2);
      expect(success.valueType).toBe('number');
      expect(success.displayValue).toBe('2');
    });

    it('should evaluate string expressions', async () => {
      const result = await evaluator.evaluate('"hello" + " " + "world"');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('hello world');
      expect(success.valueType).toBe('string');
      expect(success.displayValue).toBe('"hello world"');
    });

    it('should evaluate object literals', async () => {
      const result = await evaluator.evaluate('({ a: 1, b: 2 })');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toEqual({ a: 1, b: 2 });
      expect(success.valueType).toBe('object');
    });

    it('should evaluate array literals', async () => {
      const result = await evaluator.evaluate('[1, 2, 3]');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toEqual([1, 2, 3]);
      expect(success.valueType).toBe('array');
    });

    it('should handle undefined result', async () => {
      const result = await evaluator.evaluate('undefined');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBeUndefined();
      expect(success.valueType).toBe('undefined');
      expect(success.displayValue).toBe('undefined');
    });

    it('should handle null result', async () => {
      const result = await evaluator.evaluate('null');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBeNull();
      expect(success.valueType).toBe('null');
      expect(success.displayValue).toBe('null');
    });

    it('should evaluate function definitions', async () => {
      const result = await evaluator.evaluate('function add(a, b) { return a + b; }');

      // Function declarations don't return a value
      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBeUndefined();
    });

    it('should evaluate arrow functions and return them', async () => {
      const result = await evaluator.evaluate('(a, b) => a + b');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.valueType).toBe('function');
      expect(success.displayValue).toContain('[Function');
    });
  });

  describe('evaluate - TypeScript compilation', () => {
    it('should compile and execute TypeScript with type annotations', async () => {
      const result = await evaluator.evaluate('const x: number = 42; x');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(42);
    });

    it('should strip interface definitions', async () => {
      const code = `
        interface Person { name: string }
        const p: Person = { name: "Alice" };
        p.name
      `;
      const result = await evaluator.evaluate(code);

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('Alice');
    });

    it('should handle type assertions', async () => {
      const result = await evaluator.evaluate('(42 as number) + 8');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(50);
    });
  });

  describe('evaluate - top-level await', () => {
    it('should support top-level await', async () => {
      const result = await evaluator.evaluate('await Promise.resolve(42)');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(42);
    });

    it('should support await with delay', async () => {
      const result = await evaluator.evaluate(`
        await new Promise(resolve => setTimeout(resolve, 10));
        "completed"
      `);

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('completed');
    });

    it('should handle rejected promises', async () => {
      const result = await evaluator.evaluate('await Promise.reject(new Error("test error"))');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('error');
      expect(error.message).toContain('test error');
    });
  });

  describe('evaluate - session variables', () => {
    it('should access session variables in code', async () => {
      session.setVariable('myVar', 100);

      const result = await evaluator.evaluate('myVar + 5');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(105);
    });

    it('should access multiple session variables', async () => {
      session.setVariable('x', 10);
      session.setVariable('y', 20);

      const result = await evaluator.evaluate('x * y');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(200);
    });
  });

  describe('evaluate - result history', () => {
    it('should update _ after evaluation', async () => {
      await evaluator.evaluate('42');

      expect(session.getResultHistory()._).toBe(42);
    });

    it('should shift history on subsequent evaluations', async () => {
      await evaluator.evaluate('1');
      await evaluator.evaluate('2');
      await evaluator.evaluate('3');

      const history = session.getResultHistory();
      expect(history._).toBe(3);
      expect(history.__).toBe(2);
      expect(history.___).toBe(1);
    });

    it('should access _ in code', async () => {
      await evaluator.evaluate('100');
      const result = await evaluator.evaluate('_ + 1');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(101);
    });

    it('should access __ and ___ in code', async () => {
      await evaluator.evaluate('1');
      await evaluator.evaluate('2');
      await evaluator.evaluate('3');

      const result = await evaluator.evaluate('_ + __ + ___');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe(6); // 3 + 2 + 1
    });
  });

  describe('evaluate - context access', () => {
    it('should have access to vscode API', async () => {
      const result = await evaluator.evaluate('typeof vscode');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('object');
    });

    it('should have access to pilot API', async () => {
      const result = await evaluator.evaluate('typeof pilot');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('object');
    });

    it('should have access to console', async () => {
      const result = await evaluator.evaluate('typeof console.log');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('function');
    });

    it('should have access to require', async () => {
      const result = await evaluator.evaluate('typeof require');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('function');
    });

    it('should be able to require built-in modules', async () => {
      const result = await evaluator.evaluate("require('path').basename('/foo/bar.js')");

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.value).toBe('bar.js');
    });
  });

  describe('evaluate - console redirection', () => {
    it('should redirect console.log to logger', async () => {
      await evaluator.evaluate('console.log("test message")');

      expect(logger.info).toHaveBeenCalled();
      expect(logger.messages.some((m) => m.message.includes('test message'))).toBe(true);
    });

    it('should redirect console.error to logger', async () => {
      await evaluator.evaluate('console.error("error message")');

      expect(logger.error).toHaveBeenCalled();
      expect(logger.messages.some((m) => m.message.includes('error message'))).toBe(true);
    });

    it('should redirect console.warn to logger', async () => {
      await evaluator.evaluate('console.warn("warning message")');

      expect(logger.warn).toHaveBeenCalled();
      expect(logger.messages.some((m) => m.message.includes('warning message'))).toBe(true);
    });
  });

  describe('evaluate - error handling', () => {
    it('should return error for runtime errors', async () => {
      const result = await evaluator.evaluate('nonexistentVariable');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('error');
      expect(error.message).toContain('nonexistentVariable');
    });

    it('should return error for syntax errors', async () => {
      const result = await evaluator.evaluate('const x = {');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('error');
    });

    it('should return error for thrown errors', async () => {
      const result = await evaluator.evaluate('throw new Error("custom error")');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('error');
      expect(error.message).toContain('custom error');
    });

    it('should include duration in error result', async () => {
      const result = await evaluator.evaluate('throw new Error("test")');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.durationMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('evaluate - evaluation count', () => {
    it('should increment evaluation count on success', async () => {
      expect(session.evaluationCount).toBe(0);

      await evaluator.evaluate('1');
      expect(session.evaluationCount).toBe(1);

      await evaluator.evaluate('2');
      expect(session.evaluationCount).toBe(2);
    });

    it('should not increment evaluation count on error', async () => {
      expect(session.evaluationCount).toBe(0);

      await evaluator.evaluate('undefinedVar');
      expect(session.evaluationCount).toBe(0);
    });
  });

  describe('evaluate - execution duration', () => {
    it('should track execution duration', async () => {
      const result = await evaluator.evaluate('1 + 1');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('should measure longer operations', async () => {
      const result = await evaluator.evaluate(`
        await new Promise(resolve => setTimeout(resolve, 50));
        "done"
      `);

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.durationMs).toBeGreaterThanOrEqual(40); // Allow some variance
    });
  });

  describe('evaluate - display value formatting', () => {
    it('should format numbers', async () => {
      const result = await evaluator.evaluate('42.5');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.displayValue).toBe('42.5');
    });

    it('should format strings with quotes', async () => {
      const result = await evaluator.evaluate('"hello"');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.displayValue).toBe('"hello"');
    });

    it('should format objects', async () => {
      const result = await evaluator.evaluate('({ a: 1 })');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.displayValue).toContain('a');
      expect(success.displayValue).toContain('1');
    });

    it('should format arrays', async () => {
      const result = await evaluator.evaluate('[1, 2, 3]');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.displayValue).toContain('1');
      expect(success.displayValue).toContain('2');
      expect(success.displayValue).toContain('3');
    });

    it('should format functions', async () => {
      // Define a function and set it as a variable
      session.setVariable('myFunc', function namedFunc() {});
      const result = await evaluator.evaluate('myFunc');

      expect(result.isOk()).toBe(true);
      const success = result._unsafeUnwrap();
      expect(success.displayValue).toContain('[Function');
    });
  });
});
