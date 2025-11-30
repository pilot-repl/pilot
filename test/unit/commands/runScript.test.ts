import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createRunScriptCommand } from '../../../src/commands/runScript';
import type { Logger } from '../../../src/utils/logger';
import { createMockExtensionContext } from '../mocks/vscode';

// Mock the external modules
vi.mock('../../../src/core/scriptDiscovery', () => ({
  discoverAllScripts: vi.fn(),
}));

vi.mock('../../../src/core/scriptRunner', () => ({
  runScript: vi.fn(),
}));

vi.mock('../../../src/ui/scriptPicker', () => ({
  showScriptPicker: vi.fn(),
}));

import { discoverAllScripts } from '../../../src/core/scriptDiscovery';
import { runScript } from '../../../src/core/scriptRunner';
import { showScriptPicker } from '../../../src/ui/scriptPicker';

/**
 * Creates a mock VS Code API for testing
 */
const createMockVSCode = () => {
  return {
    window: {
      showInformationMessage: vi.fn(),
      showErrorMessage: vi.fn(),
      showWarningMessage: vi.fn(),
      showQuickPick: vi.fn(),
    },
    workspace: {
      workspaceFolders: undefined as vscode.WorkspaceFolder[] | undefined,
    },
    Uri: {
      file: vi.fn((path: string) => ({ fsPath: path })),
    },
    QuickPickItemKind: {
      Separator: -1,
      Default: 0,
    },
  } as unknown as typeof vscode;
};

/**
 * Creates a mock logger for testing
 */
const createMockLogger = (): Logger => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
});

describe('createRunScriptCommand', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;
  let mockLogger: Logger;
  let mockContext: vscode.ExtensionContext;

  beforeEach(() => {
    vi.clearAllMocks();
    mockVSCode = createMockVSCode();
    mockLogger = createMockLogger();
    mockContext = createMockExtensionContext();
    // Mock globalState.get to return empty array for recent scripts
    vi.mocked(mockContext.globalState.get).mockReturnValue([]);
  });

  describe('factory function', () => {
    it('should return a function', () => {
      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      expect(typeof handler).toBe('function');
    });

    it('should return an async function', async () => {
      // Need to mock the discovery for when handler is called
      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([]));

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      const result = handler();
      expect(result).toBeInstanceOf(Promise);
      await result; // Ensure the promise completes
    });
  });

  describe('handler execution', () => {
    it('should log when command starts', async () => {
      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([]));

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.info).toHaveBeenCalledWith('Running pilot.runScript command');
    });

    it('should show info message when no scripts found', async () => {
      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([]));

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith(
        expect.stringContaining('No scripts found'),
      );
    });

    it('should show error message when discovery fails', async () => {
      vi.mocked(discoverAllScripts).mockReturnValue(
        errAsync({ type: 'DISCOVERY_ERROR', message: 'Discovery failed' } as never),
      );

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showErrorMessage).toHaveBeenCalledWith(
        expect.stringContaining('Could not discover scripts'),
      );
    });

    it('should call showScriptPicker with discovered scripts', async () => {
      const mockScripts = [
        {
          name: 'test-script',
          displayName: 'test-script',
          path: '/path/to/script.ts',
          location: 'global' as const,
          extension: '.ts' as const,
        },
      ];

      vi.mocked(discoverAllScripts).mockReturnValue(okAsync(mockScripts));
      vi.mocked(showScriptPicker).mockResolvedValue(undefined);

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(showScriptPicker).toHaveBeenCalledWith(
        expect.objectContaining({
          vscodeApi: mockVSCode,
          scripts: mockScripts,
          title: 'Run Script',
          placeholder: expect.stringContaining('Select a script'),
        }),
      );
    });

    it('should not run script when user cancels selection', async () => {
      const mockScripts = [
        {
          name: 'test-script',
          displayName: 'test-script',
          path: '/path/to/script.ts',
          location: 'global' as const,
          extension: '.ts' as const,
        },
      ];

      vi.mocked(discoverAllScripts).mockReturnValue(okAsync(mockScripts));
      vi.mocked(showScriptPicker).mockResolvedValue(undefined);

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(runScript).not.toHaveBeenCalled();
      expect(mockLogger.debug).toHaveBeenCalledWith('Script selection cancelled');
    });

    it('should run selected script', async () => {
      const mockScript = {
        name: 'test-script',
        displayName: 'test-script',
        path: '/path/to/script.ts',
        location: 'global' as const,
        extension: '.ts' as const,
      };

      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([mockScript]));
      vi.mocked(showScriptPicker).mockResolvedValue(mockScript);
      vi.mocked(runScript).mockReturnValue(
        okAsync({ type: 'success' as const, scriptInfo: mockScript, durationMs: 100 }),
      );

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(runScript).toHaveBeenCalledWith(
        mockScript,
        expect.objectContaining({
          vscodeApi: mockVSCode,
          extensionContext: mockContext,
          logger: mockLogger,
        }),
      );
    });

    it('should show success message after script runs', async () => {
      const mockScript = {
        name: 'test-script',
        displayName: 'Test Script',
        path: '/path/to/script.ts',
        location: 'global' as const,
        extension: '.ts' as const,
      };

      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([mockScript]));
      vi.mocked(showScriptPicker).mockResolvedValue(mockScript);
      vi.mocked(runScript).mockReturnValue(
        okAsync({ type: 'success' as const, scriptInfo: mockScript, durationMs: 100 }),
      );

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith(
        expect.stringContaining('Test Script'),
      );
    });

    it('should show error message when script execution fails', async () => {
      const mockScript = {
        name: 'test-script',
        displayName: 'test-script',
        path: '/path/to/script.ts',
        location: 'global' as const,
        extension: '.ts' as const,
      };

      vi.mocked(discoverAllScripts).mockReturnValue(okAsync([mockScript]));
      vi.mocked(showScriptPicker).mockResolvedValue(mockScript);
      vi.mocked(runScript).mockReturnValue(
        errAsync({ type: 'EXECUTION_ERROR', message: 'Script execution failed' } as never),
      );

      const handler = createRunScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showErrorMessage).toHaveBeenCalledWith(
        expect.stringContaining('Script execution failed'),
      );
    });
  });
});
