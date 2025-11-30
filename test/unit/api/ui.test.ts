import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { confirm, input, pick, pickMany } from '../../../src/api/ui';

/**
 * Extended QuickPickItem with original value reference (matches internal implementation)
 */
interface QuickPickItemWithValue<T> extends vscode.QuickPickItem {
  readonly _originalValue: T;
}

/**
 * Creates a mock VS Code API for testing UI functions
 */
const createMockVSCode = () => {
  return {
    window: {
      showQuickPick: vi.fn(),
      showInputBox: vi.fn(),
    },
  } as unknown as typeof vscode;
};

/**
 * Helper to create a mock quick pick item with original value
 */
const mockQuickPickItem = <T>(label: string, value: T): QuickPickItemWithValue<T> => ({
  label,
  _originalValue: value,
});

/**
 * Helper to set mock return value for showQuickPick
 */
const mockShowQuickPick = (mock: ReturnType<typeof createMockVSCode>, value: unknown): void => {
  vi.mocked(mock.window.showQuickPick).mockResolvedValue(value as vscode.QuickPickItem);
};

describe('pick', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should call showQuickPick with items converted to QuickPickItems', async () => {
    const items = ['red', 'green', 'blue'];
    mockShowQuickPick(mockVSCode, mockQuickPickItem('green', 'green'));

    await pick(mockVSCode, items);

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ label: 'red' }),
        expect.objectContaining({ label: 'green' }),
        expect.objectContaining({ label: 'blue' }),
      ]),
      expect.objectContaining({ canPickMany: false }),
    );
  });

  it('should return the selected item', async () => {
    const items = ['apple', 'banana', 'cherry'];
    mockShowQuickPick(mockVSCode, mockQuickPickItem('banana', 'banana'));

    const result = await pick(mockVSCode, items);

    expect(result).toBe('banana');
  });

  it('should return undefined when cancelled', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    const result = await pick(mockVSCode, ['a', 'b', 'c']);

    expect(result).toBeUndefined();
  });

  it('should pass title and placeholder options', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    await pick(mockVSCode, ['a'], {
      title: 'Select an option',
      placeholder: 'Type to search...',
    });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({
        title: 'Select an option',
        placeHolder: 'Type to search...',
      }),
    );
  });

  it('should pass matchOnDescription and matchOnDetail options', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    await pick(mockVSCode, ['a'], {
      matchOnDescription: true,
      matchOnDetail: true,
    });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({
        matchOnDescription: true,
        matchOnDetail: true,
      }),
    );
  });

  it('should use getLabel for custom label extraction', async () => {
    const users = [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
    ];
    mockShowQuickPick(mockVSCode, mockQuickPickItem('Alice', users[0]));

    await pick(mockVSCode, users, {
      getLabel: (u) => u.name,
    });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Alice' }),
        expect.objectContaining({ label: 'Bob' }),
      ]),
      expect.any(Object),
    );
  });

  it('should use getDescription and getDetail for item metadata', async () => {
    const items = [{ label: 'Item 1', desc: 'Description', det: 'Detail' }];
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    await pick(mockVSCode, items, {
      getDescription: (i) => i.desc,
      getDetail: (i) => i.det,
    });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          label: 'Item 1',
          description: 'Description',
          detail: 'Detail',
        }),
      ]),
      expect.any(Object),
    );
  });

  it('should return original object when object is selected', async () => {
    const users = [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
    ];
    mockShowQuickPick(mockVSCode, mockQuickPickItem('Bob', users[1]));

    const result = await pick(mockVSCode, users, {
      getLabel: (u) => u.name,
    });

    expect(result).toBe(users[1]);
    expect(result).toEqual({ id: 2, name: 'Bob' });
  });
});

describe('pickMany', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should call showQuickPick with canPickMany: true', async () => {
    mockShowQuickPick(mockVSCode, []);

    await pickMany(mockVSCode, ['a', 'b', 'c']);

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ canPickMany: true }),
    );
  });

  it('should return array of selected items', async () => {
    const items = ['one', 'two', 'three'];
    mockShowQuickPick(mockVSCode, [
      mockQuickPickItem('one', 'one'),
      mockQuickPickItem('three', 'three'),
    ]);

    const result = await pickMany(mockVSCode, items);

    expect(result).toEqual(['one', 'three']);
  });

  it('should return undefined when cancelled', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    const result = await pickMany(mockVSCode, ['a', 'b']);

    expect(result).toBeUndefined();
  });

  it('should return empty array when no items selected', async () => {
    mockShowQuickPick(mockVSCode, []);

    const result = await pickMany(mockVSCode, ['a', 'b']);

    expect(result).toEqual([]);
  });

  it('should return original objects for object selections', async () => {
    const files = [
      { path: '/a.ts', size: 100 },
      { path: '/b.ts', size: 200 },
      { path: '/c.ts', size: 300 },
    ];
    mockShowQuickPick(mockVSCode, [
      mockQuickPickItem('/a.ts', files[0]),
      mockQuickPickItem('/c.ts', files[2]),
    ]);

    const result = await pickMany(mockVSCode, files, {
      getLabel: (f) => f.path,
    });

    expect(result).toEqual([files[0], files[2]]);
  });
});

describe('input', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should call showInputBox with correct options', async () => {
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue('test input');

    await input(mockVSCode, {
      title: 'Enter name',
      prompt: 'Please enter your name',
      placeholder: 'John Doe',
      value: 'initial',
    });

    expect(mockVSCode.window.showInputBox).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Enter name',
        prompt: 'Please enter your name',
        placeHolder: 'John Doe',
        value: 'initial',
      }),
    );
  });

  it('should return the entered value', async () => {
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue('user input');

    const result = await input(mockVSCode);

    expect(result).toBe('user input');
  });

  it('should return undefined when cancelled', async () => {
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue(undefined);

    const result = await input(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should pass password option', async () => {
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue('secret');

    await input(mockVSCode, { password: true });

    expect(mockVSCode.window.showInputBox).toHaveBeenCalledWith(
      expect.objectContaining({ password: true }),
    );
  });

  it('should pass validateInput function', async () => {
    const validateFn = vi.fn((value: string) => (value.length < 3 ? 'Too short' : undefined));
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue('abc');

    await input(mockVSCode, { validateInput: validateFn });

    expect(mockVSCode.window.showInputBox).toHaveBeenCalledWith(
      expect.objectContaining({ validateInput: validateFn }),
    );
  });

  it('should work with no options', async () => {
    vi.mocked(mockVSCode.window.showInputBox).mockResolvedValue('value');

    const result = await input(mockVSCode);

    expect(result).toBe('value');
    expect(mockVSCode.window.showInputBox).toHaveBeenCalledWith({});
  });
});

describe('confirm', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should show Yes/No quick pick options', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'Yes' });

    await confirm(mockVSCode, 'Are you sure?');

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Yes' }),
        expect.objectContaining({ label: 'No' }),
      ]),
      expect.any(Object),
    );
  });

  it('should return true when Yes is selected', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({
      label: 'Yes',
      description: 'Delete files?',
    });

    const result = await confirm(mockVSCode, 'Delete files?');

    expect(result).toBe(true);
  });

  it('should return false when No is selected', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'No' });

    const result = await confirm(mockVSCode, 'Continue?');

    expect(result).toBe(false);
  });

  it('should return undefined when cancelled', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue(undefined);

    const result = await confirm(mockVSCode, 'Proceed?');

    expect(result).toBeUndefined();
  });

  it('should use custom button labels', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'Proceed' });

    await confirm(mockVSCode, 'Continue?', {
      yesLabel: 'Proceed',
      noLabel: 'Cancel',
    });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Proceed' }),
        expect.objectContaining({ label: 'Cancel' }),
      ]),
      expect.any(Object),
    );
  });

  it('should return true when custom yes label is selected', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'Proceed' });

    const result = await confirm(mockVSCode, 'Continue?', {
      yesLabel: 'Proceed',
      noLabel: 'Cancel',
    });

    expect(result).toBe(true);
  });

  it('should pass title option', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'Yes' });

    await confirm(mockVSCode, 'Delete?', { title: 'Confirm Deletion' });

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ title: 'Confirm Deletion' }),
    );
  });

  it('should use message as placeholder', async () => {
    vi.mocked(mockVSCode.window.showQuickPick).mockResolvedValue({ label: 'Yes' });

    await confirm(mockVSCode, 'Are you sure you want to delete?');

    expect(mockVSCode.window.showQuickPick).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ placeHolder: 'Are you sure you want to delete?' }),
    );
  });
});
