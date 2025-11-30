import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createCreateScriptCommand } from '../../../src/commands/createScript';
import type { Logger } from '../../../src/utils/logger';

// Mock the external modules
vi.mock('../../../src/ui/creationWizard', () => ({
  showCreationWizard: vi.fn(),
  generateTemplateContent: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
  mkdir: vi.fn(),
  stat: vi.fn(),
  writeFile: vi.fn(),
  copyFile: vi.fn(),
  readdir: vi.fn(),
}));

import { copyFile, readdir, stat, writeFile } from 'node:fs/promises';
import { generateTemplateContent, showCreationWizard } from '../../../src/ui/creationWizard';

/**
 * Creates a mock VS Code API for testing
 */
const createMockVSCode = () => {
  const mock = {
    window: {
      showInformationMessage: vi.fn(),
      showErrorMessage: vi.fn(),
      showWarningMessage: vi.fn(),
      showTextDocument: vi.fn(),
    },
    workspace: {
      workspaceFolders: undefined as vscode.WorkspaceFolder[] | undefined,
      openTextDocument: vi.fn(),
    },
    Uri: {
      file: vi.fn((path: string) => ({ fsPath: path })),
    },
  };
  return mock as unknown as typeof vscode & {
    workspace: { workspaceFolders: vscode.WorkspaceFolder[] | undefined };
  };
};

/**
 * Creates a mock extension context for testing
 */
const createMockExtensionContext = () => {
  return {
    extensionPath: '/mock/extension/path',
    subscriptions: [],
    workspaceState: { get: vi.fn(), update: vi.fn(), keys: vi.fn().mockReturnValue([]) },
    globalState: {
      get: vi.fn(),
      update: vi.fn(),
      keys: vi.fn().mockReturnValue([]),
      setKeysForSync: vi.fn(),
    },
  } as unknown as vscode.ExtensionContext;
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

describe('createCreateScriptCommand', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;
  let mockExtensionContext: vscode.ExtensionContext;
  let mockLogger: Logger;

  beforeEach(() => {
    vi.clearAllMocks();
    mockVSCode = createMockVSCode();
    mockExtensionContext = createMockExtensionContext();
    mockLogger = createMockLogger();
    // Default: copyFile succeeds (for type definitions)
    vi.mocked(copyFile).mockResolvedValue(undefined);
    // Default: readdir returns empty vscode folder (for type definitions)
    vi.mocked(readdir).mockResolvedValue([]);
  });

  describe('factory function', () => {
    it('should return a function', () => {
      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      expect(typeof handler).toBe('function');
    });

    it('should return an async function', () => {
      vi.mocked(showCreationWizard).mockResolvedValue(undefined);

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      const result = handler();
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('handler execution', () => {
    it('should log when command starts', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue(undefined);

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.info).toHaveBeenCalledWith('Running pilot.createScript command');
    });

    it('should call showCreationWizard with correct options', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue(undefined);

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(showCreationWizard).toHaveBeenCalledWith(
        expect.objectContaining({
          vscodeApi: mockVSCode,
          hasWorkspace: false,
        }),
      );
    });

    it('should return early when wizard is cancelled', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue(undefined);

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.debug).toHaveBeenCalledWith('Creation wizard cancelled');
      expect(writeFile).not.toHaveBeenCalled();
    });

    it('should create script file when wizard completes', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'my-script',
        location: 'global',
        template: 'blank',
      });
      vi.mocked(generateTemplateContent).mockReturnValue('// Script content');
      vi.mocked(stat).mockRejectedValue(new Error('ENOENT')); // File doesn't exist
      vi.mocked(writeFile).mockResolvedValue(undefined);
      mockVSCode.workspace.openTextDocument = vi.fn().mockResolvedValue({});
      mockVSCode.window.showTextDocument = vi.fn().mockResolvedValue({});

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(generateTemplateContent).toHaveBeenCalledWith('my-script', 'blank');
      expect(writeFile).toHaveBeenCalledWith(
        expect.stringContaining('my-script.ts'),
        '// Script content',
        'utf-8',
      );
    });

    it('should show warning when file already exists', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'my-script',
        location: 'global',
        template: 'blank',
      });
      vi.mocked(stat).mockResolvedValue({} as Awaited<ReturnType<typeof stat>>); // File exists
      mockVSCode.window.showWarningMessage = vi.fn().mockResolvedValue(undefined); // User cancels

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showWarningMessage).toHaveBeenCalledWith(
        expect.stringContaining('already exists'),
        expect.anything(),
        'Overwrite',
      );
      expect(writeFile).not.toHaveBeenCalled();
    });

    it('should overwrite file when user confirms', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'my-script',
        location: 'global',
        template: 'blank',
      });
      vi.mocked(generateTemplateContent).mockReturnValue('// Script content');
      vi.mocked(stat).mockResolvedValue({} as Awaited<ReturnType<typeof stat>>); // File exists
      mockVSCode.window.showWarningMessage = vi.fn().mockResolvedValue('Overwrite');
      vi.mocked(writeFile).mockResolvedValue(undefined);
      mockVSCode.workspace.openTextDocument = vi.fn().mockResolvedValue({});
      mockVSCode.window.showTextDocument = vi.fn().mockResolvedValue({});

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(writeFile).toHaveBeenCalled();
    });

    it('should open created file in editor', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'my-script',
        location: 'global',
        template: 'blank',
      });
      vi.mocked(generateTemplateContent).mockReturnValue('// Script content');
      vi.mocked(stat).mockRejectedValue(new Error('ENOENT'));
      vi.mocked(writeFile).mockResolvedValue(undefined);
      const mockDocument = { fileName: 'my-script.ts' };
      mockVSCode.workspace.openTextDocument = vi.fn().mockResolvedValue(mockDocument);
      mockVSCode.window.showTextDocument = vi.fn().mockResolvedValue({});

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.workspace.openTextDocument).toHaveBeenCalled();
      expect(mockVSCode.window.showTextDocument).toHaveBeenCalledWith(mockDocument);
    });

    it('should show success message after script created', async () => {
      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'my-script',
        location: 'global',
        template: 'blank',
      });
      vi.mocked(generateTemplateContent).mockReturnValue('// Script content');
      vi.mocked(stat).mockRejectedValue(new Error('ENOENT'));
      vi.mocked(writeFile).mockResolvedValue(undefined);
      mockVSCode.workspace.openTextDocument = vi.fn().mockResolvedValue({});
      mockVSCode.window.showTextDocument = vi.fn().mockResolvedValue({});

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith(
        expect.stringContaining('Created script'),
      );
    });

    it('should use workspace location when selected', async () => {
      // Set up workspace folders
      mockVSCode.workspace.workspaceFolders = [
        { uri: { fsPath: '/workspace' }, name: 'workspace', index: 0 },
      ] as vscode.WorkspaceFolder[];

      vi.mocked(showCreationWizard).mockResolvedValue({
        scriptName: 'workspace-script',
        location: 'workspace',
        template: 'quick-action',
      });
      vi.mocked(generateTemplateContent).mockReturnValue('// Script content');
      vi.mocked(stat).mockRejectedValue(new Error('ENOENT'));
      vi.mocked(writeFile).mockResolvedValue(undefined);
      mockVSCode.workspace.openTextDocument = vi.fn().mockResolvedValue({});
      mockVSCode.window.showTextDocument = vi.fn().mockResolvedValue({});

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(writeFile).toHaveBeenCalledWith(
        expect.stringContaining('.pilot/scripts/workspace-script.ts'),
        expect.any(String),
        'utf-8',
      );
    });

    it('should pass hasWorkspace true when workspace is open', async () => {
      mockVSCode.workspace.workspaceFolders = [
        { uri: { fsPath: '/workspace' }, name: 'workspace', index: 0 },
      ] as vscode.WorkspaceFolder[];
      vi.mocked(showCreationWizard).mockResolvedValue(undefined);

      const handler = createCreateScriptCommand({
        vscodeApi: mockVSCode,
        extensionContext: mockExtensionContext,
        logger: mockLogger,
      });

      await handler();

      expect(showCreationWizard).toHaveBeenCalledWith(
        expect.objectContaining({
          hasWorkspace: true,
        }),
      );
    });
  });
});
