import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createPilotApi } from '../../../src/api/pilot';
import type { ScriptInfo } from '../../../src/types/script';
import type { Logger } from '../../../src/utils/logger';

/**
 * Creates a mock VS Code API for testing
 */
const createMockVSCode = () => {
  return {
    window: {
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
  } as unknown as typeof vscode;
};

/**
 * Creates a mock extension context for testing
 */
const createMockExtensionContext = () => {
  const workspaceStorage = new Map<string, unknown>();
  const globalStorage = new Map<string, unknown>();

  return {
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
    subscriptions: [],
  } as unknown as vscode.ExtensionContext;
};

/**
 * Creates a mock script info for testing
 */
const createMockScriptInfo = (overrides?: Partial<ScriptInfo>): ScriptInfo => ({
  path: '/workspace/.pilot/scripts/test-script.ts',
  name: 'test-script',
  displayName: 'Test Script',
  location: 'workspace',
  extension: '.ts',
  ...overrides,
});

/**
 * Creates a mock logger for testing
 */
const createMockLogger = (): Logger => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
});

describe('createPilotApi', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;
  let mockContext: ReturnType<typeof createMockExtensionContext>;
  let mockScriptInfo: ScriptInfo;
  let mockLogger: Logger;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
    mockContext = createMockExtensionContext();
    mockScriptInfo = createMockScriptInfo();
    mockLogger = createMockLogger();
  });

  it('should return a complete API object', () => {
    const { api } = createPilotApi({
      vscodeApi: mockVSCode,
      extensionContext: mockContext,
      scriptInfo: mockScriptInfo,
      scriptsFolder: '/workspace/.pilot/scripts',
      logger: mockLogger,
    });

    expect(api).toBeDefined();
  });

  it('should return a lifecycle manager', () => {
    const { lifecycle } = createPilotApi({
      vscodeApi: mockVSCode,
      extensionContext: mockContext,
      scriptInfo: mockScriptInfo,
      scriptsFolder: '/workspace/.pilot/scripts',
      logger: mockLogger,
    });

    expect(lifecycle).toBeDefined();
    expect(lifecycle.register).toBeTypeOf('function');
    expect(lifecycle.onCleanup).toBeTypeOf('function');
    expect(lifecycle.dispose).toBeTypeOf('function');
  });

  describe('API methods presence', () => {
    it('should have all UI methods', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.pick).toBeTypeOf('function');
      expect(api.pickMany).toBeTypeOf('function');
      expect(api.input).toBeTypeOf('function');
      expect(api.confirm).toBeTypeOf('function');
    });

    it('should have all notification methods', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.notify).toBeTypeOf('function');
      expect(api.progress).toBeTypeOf('function');
    });

    it('should have state management', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.state).toBeDefined();
      expect(api.state.get).toBeTypeOf('function');
      expect(api.state.set).toBeTypeOf('function');
      expect(api.state.delete).toBeTypeOf('function');
      expect(api.state.keys).toBeTypeOf('function');

      expect(api.globalState).toBeDefined();
      expect(api.globalState.get).toBeTypeOf('function');
      expect(api.globalState.set).toBeTypeOf('function');
      expect(api.globalState.delete).toBeTypeOf('function');
      expect(api.globalState.keys).toBeTypeOf('function');
      expect(api.globalState.setKeysForSync).toBeTypeOf('function');
    });

    it('should have lifecycle methods', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.register).toBeTypeOf('function');
      expect(api.onCleanup).toBeTypeOf('function');
    });

    it('should have logging methods', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.log).toBeDefined();
      expect(api.log.debug).toBeTypeOf('function');
      expect(api.log.info).toBeTypeOf('function');
      expect(api.log.warn).toBeTypeOf('function');
      expect(api.log.error).toBeTypeOf('function');
    });

    it('should have script context', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.script).toBeDefined();
      expect(api.scriptsFolder).toBeDefined();
      expect(api.vscode).toBeDefined();
    });
  });

  describe('script metadata', () => {
    it('should contain correct script metadata', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.script.path).toBe('/workspace/.pilot/scripts/test-script.ts');
      expect(api.script.name).toBe('test-script');
      expect(api.script.displayName).toBe('Test Script');
      expect(api.script.location).toBe('workspace');
      expect(api.script.extension).toBe('.ts');
    });

    it('should include description when provided', () => {
      const scriptWithDesc = createMockScriptInfo({ description: 'A test script' });
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: scriptWithDesc,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.script.description).toBe('A test script');
    });

    it('should not include description when not provided', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.script.description).toBeUndefined();
    });
  });

  describe('state scoping', () => {
    it('should scope state to script name', async () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      await api.state.set('myKey', 'myValue');

      // Verify the state was set with namespaced key
      expect(mockContext.workspaceState.update).toHaveBeenCalledWith(
        'pilot.state.test-script.myKey',
        'myValue',
      );
    });

    it('should scope global state to script name', async () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      await api.globalState.set('globalKey', 'globalValue');

      expect(mockContext.globalState.update).toHaveBeenCalledWith(
        'pilot.state.test-script.globalKey',
        'globalValue',
      );
    });
  });

  describe('logging', () => {
    it('should forward log calls to the logger', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      api.log.debug('debug message');
      api.log.info('info message');
      api.log.warn('warn message');
      api.log.error('error message');

      expect(mockLogger.debug).toHaveBeenCalledWith('debug message');
      expect(mockLogger.info).toHaveBeenCalledWith('info message');
      expect(mockLogger.warn).toHaveBeenCalledWith('warn message');
      expect(mockLogger.error).toHaveBeenCalledWith('error message');
    });
  });

  describe('context values', () => {
    it('should include scripts folder', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.scriptsFolder).toBe('/workspace/.pilot/scripts');
    });

    it('should include workspace folder when provided', () => {
      const mockWorkspaceFolder = {
        uri: { fsPath: '/workspace' },
        name: 'my-workspace',
        index: 0,
      } as vscode.WorkspaceFolder;

      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
        workspaceFolder: mockWorkspaceFolder,
      });

      expect(api.workspaceFolder).toBe(mockWorkspaceFolder);
    });

    it('should have undefined workspace folder when not provided', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.workspaceFolder).toBeUndefined();
    });

    it('should include VS Code API', () => {
      const { api } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api.vscode).toBe(mockVSCode);
    });
  });

  describe('independent instances', () => {
    it('should create independent API instances', () => {
      const { api: api1 } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: createMockScriptInfo({ name: 'script1' }),
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      const { api: api2 } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: createMockScriptInfo({ name: 'script2' }),
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      expect(api1.script.name).toBe('script1');
      expect(api2.script.name).toBe('script2');
    });

    it('should create independent lifecycle managers', async () => {
      const { lifecycle: lifecycle1 } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      const { lifecycle: lifecycle2 } = createPilotApi({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        scriptInfo: mockScriptInfo,
        scriptsFolder: '/workspace/.pilot/scripts',
        logger: mockLogger,
      });

      const callback1 = vi.fn();
      const callback2 = vi.fn();

      lifecycle1.onCleanup(callback1);
      lifecycle2.onCleanup(callback2);

      await lifecycle1.dispose();

      expect(callback1).toHaveBeenCalled();
      expect(callback2).not.toHaveBeenCalled();
    });
  });
});
