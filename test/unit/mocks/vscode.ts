import { vi } from 'vitest';
import type { ExtensionContext } from 'vscode';

/**
 * Creates a mock VS Code ExtensionContext for testing
 */
export const createMockExtensionContext = (): ExtensionContext =>
  ({
    subscriptions: [],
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
    extensionPath: '/mock/extension/path',
    extensionUri: { fsPath: '/mock/extension/path' } as ExtensionContext['extensionUri'],
    storagePath: '/mock/storage/path',
    storageUri: { fsPath: '/mock/storage/path' } as ExtensionContext['storageUri'],
    globalStoragePath: '/mock/global/storage/path',
    globalStorageUri: {
      fsPath: '/mock/global/storage/path',
    } as ExtensionContext['globalStorageUri'],
    logPath: '/mock/log/path',
    logUri: { fsPath: '/mock/log/path' } as ExtensionContext['logUri'],
    extensionMode: 3, // ExtensionMode.Production
    extension: {
      id: 'pilot-dev.pilot',
      extensionUri: { fsPath: '/mock/extension/path' } as ExtensionContext['extensionUri'],
      extensionPath: '/mock/extension/path',
      isActive: true,
      packageJSON: { name: 'pilot', version: '0.0.1' },
      exports: undefined,
      activate: vi.fn(),
      extensionKind: 1,
    } as ExtensionContext['extension'],
    environmentVariableCollection: {
      persistent: true,
      description: 'Pilot',
      replace: vi.fn(),
      append: vi.fn(),
      prepend: vi.fn(),
      get: vi.fn(),
      forEach: vi.fn(),
      delete: vi.fn(),
      clear: vi.fn(),
      getScoped: vi.fn(),
    } as unknown as ExtensionContext['environmentVariableCollection'],
    secrets: {
      get: vi.fn(),
      store: vi.fn(),
      delete: vi.fn(),
      onDidChange: vi.fn(),
    },
    asAbsolutePath: vi.fn((relativePath: string) => `/mock/extension/path/${relativePath}`),
    languageModelAccessInformation: {
      onDidChange: vi.fn(),
      canSendRequest: vi.fn(),
    },
  }) as unknown as ExtensionContext;
