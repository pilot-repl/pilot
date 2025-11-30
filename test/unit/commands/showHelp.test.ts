import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createShowHelpCommand } from '../../../src/commands/showHelp';
import type { Logger } from '../../../src/utils/logger';

// Mock the external modules
vi.mock('../../../src/api/ui', () => ({
  pick: vi.fn(),
}));

import { pick } from '../../../src/api/ui';

/**
 * Creates a mock VS Code API for testing
 */
const createMockVSCode = () => {
  return {
    window: {
      showInformationMessage: vi.fn(),
    },
    commands: {
      executeCommand: vi.fn(),
    },
    Uri: {
      parse: vi.fn((url: string) => ({ toString: () => url })),
    },
    env: {
      openExternal: vi.fn(),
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

describe('createShowHelpCommand', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;
  let mockLogger: Logger;

  beforeEach(() => {
    vi.clearAllMocks();
    mockVSCode = createMockVSCode();
    mockLogger = createMockLogger();
  });

  describe('factory function', () => {
    it('should return a function', () => {
      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      expect(typeof handler).toBe('function');
    });

    it('should return an async function', () => {
      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      const result = handler();
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('handler execution', () => {
    it('should log when command starts', async () => {
      vi.mocked(pick).mockResolvedValue(undefined);

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.info).toHaveBeenCalledWith('Running pilot.showHelp command');
    });

    it('should show help menu with options', async () => {
      vi.mocked(pick).mockResolvedValue(undefined);

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(pick).toHaveBeenCalledWith(
        mockVSCode,
        expect.arrayContaining([
          expect.objectContaining({ action: 'docs' }),
          expect.objectContaining({ action: 'keybindings' }),
          expect.objectContaining({ action: 'issues' }),
          expect.objectContaining({ action: 'about' }),
        ]),
        expect.objectContaining({
          title: 'Pilot Help',
        }),
      );
    });

    it('should return early when user cancels', async () => {
      vi.mocked(pick).mockResolvedValue(undefined);

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockLogger.debug).toHaveBeenCalledWith('Help menu cancelled');
      expect(mockVSCode.env.openExternal).not.toHaveBeenCalled();
    });

    it('should open documentation URL when docs selected', async () => {
      vi.mocked(pick).mockResolvedValueOnce({
        label: '$(book) View Documentation',
        description: 'Open Pilot documentation',
        action: 'docs',
      });
      vi.mocked(mockVSCode.env.openExternal).mockResolvedValue(true);

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.Uri.parse).toHaveBeenCalledWith(expect.stringContaining('github'));
      expect(mockVSCode.env.openExternal).toHaveBeenCalled();
    });

    it('should open issues URL when issues selected', async () => {
      vi.mocked(pick).mockResolvedValueOnce({
        label: '$(bug) Report an Issue',
        description: 'Open GitHub issues page',
        action: 'issues',
      });
      vi.mocked(mockVSCode.env.openExternal).mockResolvedValue(true);

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.Uri.parse).toHaveBeenCalledWith(expect.stringContaining('issues'));
      expect(mockVSCode.env.openExternal).toHaveBeenCalled();
    });

    it('should show about message when about selected', async () => {
      vi.mocked(pick).mockResolvedValueOnce({
        label: '$(info) About Pilot',
        description: 'Show version and info',
        action: 'about',
      });

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith(
        expect.stringContaining('Pilot'),
        expect.objectContaining({ modal: true }),
      );
    });

    it('should show keybindings picker when keybindings selected', async () => {
      vi.mocked(pick)
        .mockResolvedValueOnce({
          label: '$(keyboard) View Keybindings',
          description: 'Show all Pilot keyboard shortcuts',
          action: 'keybindings',
        })
        .mockResolvedValueOnce(undefined); // Cancel keybindings picker

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      // Should have been called twice - once for help menu, once for keybindings
      expect(pick).toHaveBeenCalledTimes(2);
      expect(pick).toHaveBeenLastCalledWith(
        mockVSCode,
        expect.arrayContaining([expect.objectContaining({ command: 'pilot.runScript' })]),
        expect.objectContaining({
          title: 'Pilot Keybindings',
        }),
      );
    });

    it('should execute command when keybinding selected', async () => {
      vi.mocked(pick)
        .mockResolvedValueOnce({
          label: '$(keyboard) View Keybindings',
          description: 'Show all Pilot keyboard shortcuts',
          action: 'keybindings',
        })
        .mockResolvedValueOnce({
          label: 'Run Script',
          description: 'Ctrl+Alt+P R',
          command: 'pilot.runScript',
        });

      const handler = createShowHelpCommand({
        vscodeApi: mockVSCode,
        logger: mockLogger,
      });

      await handler();

      expect(mockVSCode.commands.executeCommand).toHaveBeenCalledWith('pilot.runScript');
    });
  });
});
