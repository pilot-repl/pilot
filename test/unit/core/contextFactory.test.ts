import { describe, expect, it, vi } from 'vitest';
import type { ExtensionContext, WorkspaceFolder } from 'vscode';
import { createPilotApi, type PilotApiOptions } from '../../../src/api';
import {
  addCommandToHistory,
  addResultToHistory,
  createEmptyPersistentState,
  createReplContext,
  createScriptContext,
  type PersistentState,
  type ReplContextOptions,
  type ScriptContextOptions,
} from '../../../src/core/contextFactory';
import type { HistoryEntry } from '../../../src/types/repl';
import type { ScriptInfo } from '../../../src/types/script';
import type { Logger } from '../../../src/utils/logger';

/**
 * Create a mock ScriptInfo for testing
 */
const createMockScriptInfo = (overrides?: Partial<ScriptInfo>): ScriptInfo => ({
  path: '/home/user/.pilot/scripts/test-script.ts',
  name: 'test-script',
  displayName: 'test-script',
  location: 'global',
  extension: '.ts',
  ...overrides,
});

/**
 * Create a mock Logger for testing
 */
const createMockLogger = (): Logger & {
  messages: { level: string; message: string }[];
} => {
  const messages: { level: string; message: string }[] = [];
  return {
    messages,
    debug: vi.fn((message: string) => messages.push({ level: 'debug', message })),
    info: vi.fn((message: string) => messages.push({ level: 'info', message })),
    warn: vi.fn((message: string) => messages.push({ level: 'warn', message })),
    error: vi.fn((message: string) => messages.push({ level: 'error', message })),
  };
};

/**
 * Create a mock VS Code API for testing
 */
const createMockVscodeApi = () =>
  ({
    window: {
      createTerminal: vi.fn(() => ({
        name: 'mock-terminal',
        show: vi.fn(),
        sendText: vi.fn(),
        dispose: vi.fn(),
      })),
      showQuickPick: vi.fn(),
      showInputBox: vi.fn(),
      showInformationMessage: vi.fn().mockResolvedValue(undefined),
      showWarningMessage: vi.fn().mockResolvedValue(undefined),
      showErrorMessage: vi.fn().mockResolvedValue(undefined),
      withProgress: vi.fn(),
    },
    ProgressLocation: {
      Notification: 15,
    },
    Event: {
      None: vi.fn(),
    },
  }) as unknown as typeof import('vscode');

/**
 * Create a mock ExtensionContext for testing
 */
const createMockExtensionContext = () => {
  const workspaceStorage = new Map<string, unknown>();
  const globalStorage = new Map<string, unknown>();

  return {
    subscriptions: [],
    extensionPath: '/mock/extension/path',
    workspaceState: {
      get: vi.fn(<T>(key: string, defaultValue?: T): T | undefined => {
        if (workspaceStorage.has(key)) {
          return workspaceStorage.get(key) as T;
        }
        return defaultValue;
      }),
      update: vi.fn(async (key: string, value: unknown): Promise<void> => {
        if (value === undefined) {
          workspaceStorage.delete(key);
        } else {
          workspaceStorage.set(key, value);
        }
      }),
      keys: vi.fn((): readonly string[] => Array.from(workspaceStorage.keys())),
    },
    globalState: {
      get: vi.fn(<T>(key: string, defaultValue?: T): T | undefined => {
        if (globalStorage.has(key)) {
          return globalStorage.get(key) as T;
        }
        return defaultValue;
      }),
      update: vi.fn(async (key: string, value: unknown): Promise<void> => {
        if (value === undefined) {
          globalStorage.delete(key);
        } else {
          globalStorage.set(key, value);
        }
      }),
      keys: vi.fn((): readonly string[] => Array.from(globalStorage.keys())),
      setKeysForSync: vi.fn(),
    },
  } as unknown as ExtensionContext;
};

describe('Context Factory', () => {
  describe('createPilotApi (from api module)', () => {
    const createOptions = (): PilotApiOptions => ({
      scriptInfo: createMockScriptInfo(),
      scriptsFolder: '/home/user/.pilot/scripts',
      vscodeApi: createMockVscodeApi(),
      extensionContext: createMockExtensionContext(),
      logger: createMockLogger(),
    });

    it('should create an API object with all required methods', () => {
      const { api } = createPilotApi(createOptions());

      // UI methods
      expect(typeof api.pick).toBe('function');
      expect(typeof api.pickMany).toBe('function');
      expect(typeof api.input).toBe('function');
      expect(typeof api.confirm).toBe('function');

      // Notifications
      expect(typeof api.notify).toBe('function');
      expect(typeof api.progress).toBe('function');

      // State
      expect(api.state).toBeDefined();
      expect(typeof api.state.get).toBe('function');
      expect(typeof api.state.set).toBe('function');
      expect(typeof api.state.delete).toBe('function');
      expect(typeof api.state.keys).toBe('function');

      // Global state
      expect(api.globalState).toBeDefined();
      expect(typeof api.globalState.setKeysForSync).toBe('function');

      // Lifecycle
      expect(typeof api.register).toBe('function');
      expect(typeof api.onCleanup).toBe('function');

      // Logging
      expect(api.log).toBeDefined();
      expect(typeof api.log.debug).toBe('function');
      expect(typeof api.log.info).toBe('function');
      expect(typeof api.log.warn).toBe('function');
      expect(typeof api.log.error).toBe('function');
    });

    it('should return lifecycle manager', () => {
      const { lifecycle } = createPilotApi(createOptions());

      expect(lifecycle).toBeDefined();
      expect(typeof lifecycle.register).toBe('function');
      expect(typeof lifecycle.onCleanup).toBe('function');
      expect(typeof lifecycle.dispose).toBe('function');
    });

    it('should include script metadata in API', () => {
      const scriptInfo = createMockScriptInfo({
        path: '/custom/path/my-script.ts',
        name: 'my-script',
      });

      const { api } = createPilotApi({
        ...createOptions(),
        scriptInfo,
        scriptsFolder: '/custom/path',
      });

      expect(api.script.path).toBe('/custom/path/my-script.ts');
      expect(api.script.name).toBe('my-script');
      expect(api.scriptsFolder).toBe('/custom/path');
    });

    it('should include workspace folder when provided', () => {
      const workspaceFolder: WorkspaceFolder = {
        uri: { fsPath: '/workspace' } as WorkspaceFolder['uri'],
        name: 'my-workspace',
        index: 0,
      };

      const { api } = createPilotApi({
        ...createOptions(),
        workspaceFolder,
      });

      expect(api.workspaceFolder).toBe(workspaceFolder);
    });

    it('should have undefined workspace folder when not provided', () => {
      const { api } = createPilotApi(createOptions());

      expect(api.workspaceFolder).toBeUndefined();
    });

    it('should include vscode API reference', () => {
      const mockVscode = createMockVscodeApi();
      const { api } = createPilotApi({
        ...createOptions(),
        vscodeApi: mockVscode,
      });

      expect(api.vscode).toBe(mockVscode);
    });

    describe('log methods', () => {
      it('should log messages through provided logger', () => {
        const logger = createMockLogger();
        const { api } = createPilotApi({
          ...createOptions(),
          logger,
        });

        api.log.info('Info message');
        expect(logger.info).toHaveBeenCalledWith('Info message');

        api.log.debug('Debug message');
        expect(logger.debug).toHaveBeenCalledWith('Debug message');
      });
    });
  });

  describe('createScriptContext', () => {
    const createOptions = (): ScriptContextOptions => ({
      scriptInfo: createMockScriptInfo(),
      vscodeApi: createMockVscodeApi(),
      extensionContext: createMockExtensionContext(),
      logger: createMockLogger(),
    });

    it('should create context with all expected properties', () => {
      const context = createScriptContext(createOptions());

      expect(context.pilot).toBeDefined();
      expect(context.vscode).toBeDefined();
      expect(context.console).toBeDefined();
      expect(context.require).toBeDefined();
      expect(context.lifecycle).toBeDefined();
    });

    it('should return a frozen object', () => {
      const context = createScriptContext(createOptions());

      expect(Object.isFrozen(context)).toBe(true);
    });

    it('should include Node require function', () => {
      const context = createScriptContext(createOptions());

      expect(typeof context.require).toBe('function');
      // Should be able to require built-in modules
      expect(context.require('path')).toBeDefined();
    });

    describe('scoped console', () => {
      it('should have all console methods', () => {
        const context = createScriptContext(createOptions());

        expect(typeof context.console.log).toBe('function');
        expect(typeof context.console.info).toBe('function');
        expect(typeof context.console.debug).toBe('function');
        expect(typeof context.console.warn).toBe('function');
        expect(typeof context.console.error).toBe('function');
      });

      it('should log through provided logger with script scope', () => {
        const logger = createMockLogger();
        const scriptInfo = createMockScriptInfo({ name: 'my-script' });
        const context = createScriptContext({
          ...createOptions(),
          logger,
          scriptInfo,
        });

        context.console.log('Test message');

        expect(logger.info).toHaveBeenCalled();
        const call = (logger.info as ReturnType<typeof vi.fn>).mock.calls[0][0];
        expect(call).toContain('[my-script]');
        expect(call).toContain('Test message');
      });

      it('should route warn to logger.warn', () => {
        const logger = createMockLogger();
        const context = createScriptContext({
          ...createOptions(),
          logger,
        });

        context.console.warn('Warning!');

        expect(logger.warn).toHaveBeenCalled();
      });

      it('should route error to logger.error', () => {
        const logger = createMockLogger();
        const context = createScriptContext({
          ...createOptions(),
          logger,
        });

        context.console.error('Error!');

        expect(logger.error).toHaveBeenCalled();
      });

      it('should route debug to logger.debug', () => {
        const logger = createMockLogger();
        const context = createScriptContext({
          ...createOptions(),
          logger,
        });

        context.console.debug('Debug info');

        expect(logger.debug).toHaveBeenCalled();
      });
    });

    it('should create independent contexts for each call', () => {
      const context1 = createScriptContext(createOptions());
      const context2 = createScriptContext(createOptions());

      expect(context1).not.toBe(context2);
      expect(context1.pilot).not.toBe(context2.pilot);
    });
  });
});

describe('createReplContext', () => {
  const createReplOptions = (): ReplContextOptions => ({
    vscodeApi: createMockVscodeApi(),
    extensionContext: createMockExtensionContext(),
    pilotApi: createPilotApi({
      scriptInfo: createMockScriptInfo(),
      scriptsFolder: '/home/user/.pilot/scripts',
      vscodeApi: createMockVscodeApi(),
      extensionContext: createMockExtensionContext(),
      logger: createMockLogger(),
    }).api,
    logger: createMockLogger(),
    sessionId: 'test-session-123',
  });

  it('should create context with all expected properties', () => {
    const context = createReplContext(createReplOptions());

    expect(context.vscode).toBeDefined();
    expect(context.pilot).toBeDefined();
    expect(context.$).toBeDefined();
    expect(context.console).toBeDefined();
    expect(context.require).toBeDefined();
    expect(context.getState).toBeDefined();
  });

  it('should return a frozen object', () => {
    const context = createReplContext(createReplOptions());

    expect(Object.isFrozen(context)).toBe(true);
  });

  describe('$ utilities', () => {
    it('should have all required methods', () => {
      const context = createReplContext(createReplOptions());
      const $ = context.$;

      expect(typeof $.inspect).toBe('function');
      expect(typeof $.clear).toBe('function');
      expect(typeof $.history).toBe('function');
      expect(typeof $.saveSession).toBe('function');
      expect(typeof $.load).toBe('function');
      expect(typeof $.scripts).toBe('function');
      expect(typeof $.session).toBe('function');
      expect(typeof $._).toBe('function');
      expect(typeof $.set).toBe('function');
      expect(typeof $.get).toBe('function');
      expect(typeof $.vars).toBe('function');
      expect(typeof $.unset).toBe('function');
    });

    it('$.inspect should format values', () => {
      const context = createReplContext(createReplOptions());

      expect(context.$.inspect({ a: 1, b: 2 })).toContain('a');
      expect(context.$.inspect([1, 2, 3])).toContain('1');
    });

    it('$.session should return session info', () => {
      const context = createReplContext(createReplOptions());
      const info = context.$.session();

      expect(info.id).toBe('test-session-123');
      expect(info.commandCount).toBe(0);
      expect(info.variables).toEqual([]);
    });

    it('$.set and $.get should manage variables', () => {
      const context = createReplContext(createReplOptions());

      context.$.set('myVar', 42);
      expect(context.$.get('myVar')).toBe(42);
    });

    it('$.vars should list variable names', () => {
      const context = createReplContext(createReplOptions());

      context.$.set('a', 1);
      context.$.set('b', 2);

      expect(context.$.vars()).toEqual(['a', 'b']);
    });

    it('$.unset should remove variables', () => {
      const context = createReplContext(createReplOptions());

      context.$.set('myVar', 42);
      expect(context.$.unset('myVar')).toBe(true);
      expect(context.$.get('myVar')).toBeUndefined();
      expect(context.$.unset('nonexistent')).toBe(false);
    });

    it('$.clear should call onClear callback', () => {
      const onClear = vi.fn();
      const context = createReplContext({
        ...createReplOptions(),
        onClear,
      });

      context.$.clear();

      expect(onClear).toHaveBeenCalled();
    });
  });

  describe('persistent state', () => {
    it('should start with empty state when no existingState provided', () => {
      const context = createReplContext(createReplOptions());
      const state = context.getState();

      expect(state.variables).toEqual({});
      expect(state.resultHistory).toEqual([]);
      expect(state.commandHistory).toEqual([]);
    });

    it('should use provided existingState', () => {
      const existingState: PersistentState = {
        variables: { x: 10, y: 20 },
        resultHistory: [1, 2, 3],
        commandHistory: [],
      };

      const context = createReplContext({
        ...createReplOptions(),
        existingState,
      });

      expect(context.$.get('x')).toBe(10);
      expect(context.$.get('y')).toBe(20);
      expect(context.$._()).toBe(3); // Most recent
      expect(context.$._(1)).toBe(2); // Second most recent
    });

    it('should call onStateChange when state changes', () => {
      const onStateChange = vi.fn();
      const context = createReplContext({
        ...createReplOptions(),
        onStateChange,
      });

      context.$.set('test', 123);

      expect(onStateChange).toHaveBeenCalled();
      const newState = onStateChange.mock.calls[0][0] as PersistentState;
      expect(newState.variables).toHaveProperty('test', 123);
    });

    it('should preserve state across operations', () => {
      const context = createReplContext(createReplOptions());

      context.$.set('a', 1);
      context.$.set('b', 2);
      context.$.unset('a');

      const state = context.getState();
      expect(state.variables).toEqual({ b: 2 });
    });
  });

  it('should create independent contexts for each call', () => {
    const context1 = createReplContext(createReplOptions());
    const context2 = createReplContext(createReplOptions());

    context1.$.set('x', 100);

    expect(context1.$.get('x')).toBe(100);
    expect(context2.$.get('x')).toBeUndefined();
  });
});

describe('state utilities', () => {
  describe('createEmptyPersistentState', () => {
    it('should create empty state object', () => {
      const state = createEmptyPersistentState();

      expect(state.variables).toEqual({});
      expect(state.resultHistory).toEqual([]);
      expect(state.commandHistory).toEqual([]);
    });
  });

  describe('addResultToHistory', () => {
    it('should add result to history', () => {
      const state = createEmptyPersistentState();
      const newState = addResultToHistory(state, 42);

      expect(newState.resultHistory).toEqual([42]);
    });

    it('should limit history to 10 items', () => {
      let state = createEmptyPersistentState();
      for (let i = 0; i < 15; i++) {
        state = addResultToHistory(state, i);
      }

      expect(state.resultHistory).toHaveLength(10);
      expect(state.resultHistory[0]).toBe(5); // First kept
      expect(state.resultHistory[9]).toBe(14); // Last added
    });
  });

  describe('addCommandToHistory', () => {
    it('should add command entry to history', () => {
      const state = createEmptyPersistentState();
      const entry: HistoryEntry = {
        id: '1',
        code: 'console.log("hi")',
        result: {
          type: 'success',
          value: undefined,
          valueType: 'undefined',
          displayValue: 'undefined',
          durationMs: 1,
        },
        timestamp: Date.now(),
      };

      const newState = addCommandToHistory(state, entry);

      expect(newState.commandHistory).toHaveLength(1);
      expect(newState.commandHistory[0].code).toBe('console.log("hi")');
    });

    it('should limit history to maxSize', () => {
      let state = createEmptyPersistentState();
      for (let i = 0; i < 10; i++) {
        const entry: HistoryEntry = {
          id: String(i),
          code: `code-${i}`,
          result: {
            type: 'success',
            value: i,
            valueType: 'number',
            displayValue: String(i),
            durationMs: 1,
          },
          timestamp: Date.now(),
        };
        state = addCommandToHistory(state, entry, 5);
      }

      expect(state.commandHistory).toHaveLength(5);
      expect(state.commandHistory[0].code).toBe('code-5');
      expect(state.commandHistory[4].code).toBe('code-9');
    });
  });
});
