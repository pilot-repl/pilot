import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createOpenScriptsFolderCommand } from '../../../src/commands/openScriptsFolder';
import type { Logger } from '../../../src/utils/logger';

// Mock the external modules
vi.mock('../../../src/api/ui', () => ({
  pick: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
  mkdir: vi.fn(),
}));

import { pick } from '../../../src/api/ui';

/**
 * Creates a mock VS Code API for testing
 * Using a separate interface to allow mutable workspaceFolders
 */
const createMockVSCode = () => {
  const mock = {
    window: {
      showInformationMessage: vi.fn(),
      showErrorMessage: vi.fn(),
    },
    workspace: {
      workspaceFolders: undefined as vscode.WorkspaceFolder[] | undefined,
    },
    Uri: {
      file: vi.fn((path: string) => ({ fsPath: path })),
    },
    env: {
      openExternal: vi.fn(),
    },
  };
  return mock;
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

describe('createOpenScriptsFolderCommand', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;
  let mockLogger: Logger;

  beforeEach(() => {
    vi.clearAllMocks();
    mockVSCode = createMockVSCode();
    mockLogger = createMockLogger();
  });

  /**
   * Helper to get mock as typeof vscode for passing to command
   */
  const getVSCodeApi = () => mockVSCode as unknown as typeof vscode;

  describe('factory function', () => {
    it('should return a function', () => {
      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      expect(typeof handler).toBe('function');
    });

    it('should return an async function', () => {
      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      const result = handler();
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('handler execution', () => {
    it('should log when command starts', async () => {
      vi.mocked(mockVSCode.env.openExternal).mockResolvedValue(true);

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.info).toHaveBeenCalledWith('Running pilot.openScriptsFolder command');
    });

    it('should open global folder directly when no workspace', async () => {
      mockVSCode.workspace.workspaceFolders = undefined;
      vi.mocked(mockVSCode.env.openExternal).mockResolvedValue(true);

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      // Should not show picker since only one option
      expect(pick).not.toHaveBeenCalled();
      expect(mockVSCode.env.openExternal).toHaveBeenCalled();
    });

    it('should show picker when workspace is open', async () => {
      mockVSCode.workspace.workspaceFolders = [
        { uri: { fsPath: '/workspace' }, name: 'workspace', index: 0 },
      ] as vscode.WorkspaceFolder[];
      vi.mocked(pick).mockResolvedValue(undefined);

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      expect(pick).toHaveBeenCalledWith(
        getVSCodeApi(),
        expect.arrayContaining([
          expect.objectContaining({ label: 'Workspace Scripts', value: 'workspace' }),
          expect.objectContaining({ label: 'Global Scripts', value: 'global' }),
        ]),
        expect.objectContaining({
          title: 'Open Scripts Folder',
        }),
      );
    });

    it('should return early when user cancels selection', async () => {
      mockVSCode.workspace.workspaceFolders = [
        { uri: { fsPath: '/workspace' }, name: 'workspace', index: 0 },
      ] as vscode.WorkspaceFolder[];
      vi.mocked(pick).mockResolvedValue(undefined);

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.debug).toHaveBeenCalledWith('Folder selection cancelled');
      expect(mockVSCode.env.openExternal).not.toHaveBeenCalled();
    });

    it('should open selected folder', async () => {
      mockVSCode.workspace.workspaceFolders = [
        { uri: { fsPath: '/workspace' }, name: 'workspace', index: 0 },
      ] as vscode.WorkspaceFolder[];
      vi.mocked(pick).mockResolvedValue({
        label: 'Global Scripts',
        value: 'global',
        path: '/home/user/.pilot/scripts',
        description: '/home/user/.pilot/scripts',
      });
      vi.mocked(mockVSCode.env.openExternal).mockResolvedValue(true);

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.env.openExternal).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Opened scripts folder'),
      );
    });

    it('should show error when opening folder fails', async () => {
      mockVSCode.workspace.workspaceFolders = undefined;
      vi.mocked(mockVSCode.env.openExternal).mockRejectedValue(new Error('Failed to open'));

      const handler = createOpenScriptsFolderCommand({
        vscodeApi: getVSCodeApi(),
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showErrorMessage).toHaveBeenCalledWith(
        expect.stringContaining('Failed to open scripts folder'),
      );
    });
  });
});
