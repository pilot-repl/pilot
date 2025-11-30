import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { notify, progress } from '../../../src/api/notifications';

/**
 * Creates a mock VS Code API for testing notification functions
 */
const createMockVSCode = () => {
  return {
    window: {
      showInformationMessage: vi.fn().mockResolvedValue(undefined),
      showWarningMessage: vi.fn().mockResolvedValue(undefined),
      showErrorMessage: vi.fn().mockResolvedValue(undefined),
      withProgress: vi.fn(),
    },
    ProgressLocation: {
      Notification: 15,
      SourceControl: 1,
      Window: 10,
    },
  } as unknown as typeof vscode;
};

describe('notify', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should call showInformationMessage by default', async () => {
    await notify(mockVSCode, 'Test message');

    expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith('Test message');
    expect(mockVSCode.window.showWarningMessage).not.toHaveBeenCalled();
    expect(mockVSCode.window.showErrorMessage).not.toHaveBeenCalled();
  });

  it('should call showInformationMessage for info type', async () => {
    await notify(mockVSCode, 'Info message', 'info');

    expect(mockVSCode.window.showInformationMessage).toHaveBeenCalledWith('Info message');
  });

  it('should call showWarningMessage for warn type', async () => {
    await notify(mockVSCode, 'Warning message', 'warn');

    expect(mockVSCode.window.showWarningMessage).toHaveBeenCalledWith('Warning message');
    expect(mockVSCode.window.showInformationMessage).not.toHaveBeenCalled();
    expect(mockVSCode.window.showErrorMessage).not.toHaveBeenCalled();
  });

  it('should call showErrorMessage for error type', async () => {
    await notify(mockVSCode, 'Error message', 'error');

    expect(mockVSCode.window.showErrorMessage).toHaveBeenCalledWith('Error message');
    expect(mockVSCode.window.showInformationMessage).not.toHaveBeenCalled();
    expect(mockVSCode.window.showWarningMessage).not.toHaveBeenCalled();
  });

  it('should return the result from VS Code API', async () => {
    vi.mocked(mockVSCode.window.showInformationMessage).mockResolvedValue(
      'OK' as unknown as vscode.MessageItem,
    );

    const result = await notify(mockVSCode, 'Click OK');

    expect(result).toBe('OK');
  });
});

describe('progress', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should call withProgress with correct options', async () => {
    vi.mocked(mockVSCode.window.withProgress).mockImplementation(async (_options, task) => {
      const mockProgress = { report: vi.fn() };
      return task(mockProgress, {} as vscode.CancellationToken);
    });

    await progress(mockVSCode, 'Loading...', async () => 'done');

    expect(mockVSCode.window.withProgress).toHaveBeenCalledWith(
      expect.objectContaining({
        location: mockVSCode.ProgressLocation.Notification,
        title: 'Loading...',
        cancellable: false,
      }),
      expect.any(Function),
    );
  });

  it('should pass report function to task', async () => {
    const reportMock = vi.fn();
    vi.mocked(mockVSCode.window.withProgress).mockImplementation(async (_options, task) => {
      const mockProgress = { report: reportMock };
      return task(mockProgress, {} as vscode.CancellationToken);
    });

    await progress(mockVSCode, 'Processing...', async (report) => {
      report({ message: 'Step 1' });
      report({ increment: 50 });
      report({ message: 'Step 2', increment: 100 });
      return 'completed';
    });

    expect(reportMock).toHaveBeenCalledTimes(3);
    expect(reportMock).toHaveBeenNthCalledWith(1, { message: 'Step 1' });
    expect(reportMock).toHaveBeenNthCalledWith(2, { increment: 50 });
    expect(reportMock).toHaveBeenNthCalledWith(3, { message: 'Step 2', increment: 100 });
  });

  it('should return the task result', async () => {
    vi.mocked(mockVSCode.window.withProgress).mockImplementation(async (_options, task) => {
      const mockProgress = { report: vi.fn() };
      return task(mockProgress, {} as vscode.CancellationToken);
    });

    const result = await progress(mockVSCode, 'Working...', async () => {
      return { success: true, count: 42 };
    });

    expect(result).toEqual({ success: true, count: 42 });
  });

  it('should propagate errors from task', async () => {
    vi.mocked(mockVSCode.window.withProgress).mockImplementation(async (_options, task) => {
      const mockProgress = { report: vi.fn() };
      return task(mockProgress, {} as vscode.CancellationToken);
    });

    await expect(
      progress(mockVSCode, 'Failing...', async () => {
        throw new Error('Task failed');
      }),
    ).rejects.toThrow('Task failed');
  });

  it('should work with async operations in task', async () => {
    vi.mocked(mockVSCode.window.withProgress).mockImplementation(async (_options, task) => {
      const mockProgress = { report: vi.fn() };
      return task(mockProgress, {} as vscode.CancellationToken);
    });

    const steps: string[] = [];

    const result = await progress(mockVSCode, 'Async work...', async (report) => {
      steps.push('start');
      report({ message: 'Starting' });

      await Promise.resolve();
      steps.push('middle');
      report({ increment: 50 });

      await Promise.resolve();
      steps.push('end');
      report({ increment: 100 });

      return steps;
    });

    expect(result).toEqual(['start', 'middle', 'end']);
  });
});
