import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import {
  getActiveEditor,
  getSelectedText,
  getWorkspaceFolder,
  insertText,
  openFile,
  replaceSelection,
} from '../../../src/api/helpers';

/**
 * Mutable workspace mock for testing
 */
interface MutableWorkspace {
  workspaceFolders: readonly vscode.WorkspaceFolder[] | undefined;
  openTextDocument: ReturnType<typeof vi.fn>;
}

/**
 * Creates a mock VS Code API for testing helper functions
 */
const createMockVSCode = () => {
  return {
    window: {
      activeTextEditor: undefined as vscode.TextEditor | undefined,
      showTextDocument: vi.fn(),
    },
    workspace: {
      workspaceFolders: undefined as readonly vscode.WorkspaceFolder[] | undefined,
      openTextDocument: vi.fn(),
    },
    Uri: {
      file: vi.fn((path: string) => ({ fsPath: path, scheme: 'file' })),
    },
  } as unknown as typeof vscode;
};

/**
 * Creates a mock text editor
 */
const createMockEditor = (
  options: {
    selection?: Partial<vscode.Selection>;
    selectionText?: string;
    fileName?: string;
  } = {},
): vscode.TextEditor => {
  const mockSelection = {
    isEmpty: options.selection?.isEmpty ?? true,
    active: options.selection?.active ?? { line: 0, character: 0 },
    ...options.selection,
  } as vscode.Selection;

  const mockDocument = {
    fileName: options.fileName ?? '/path/to/file.ts',
    getText: vi.fn((range?: vscode.Range) => {
      if (range && options.selectionText) {
        return options.selectionText;
      }
      return '';
    }),
  } as unknown as vscode.TextDocument;

  return {
    selection: mockSelection,
    document: mockDocument,
    edit: vi.fn().mockResolvedValue(true),
  } as unknown as vscode.TextEditor;
};

/**
 * Creates a mock workspace folder
 */
const createMockWorkspaceFolder = (path: string): vscode.WorkspaceFolder => ({
  uri: { fsPath: path, scheme: 'file' } as vscode.Uri,
  name: 'workspace',
  index: 0,
});

describe('getActiveEditor', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return undefined when no editor is active', () => {
    mockVSCode.window.activeTextEditor = undefined;

    const result = getActiveEditor(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should return the active text editor when one is active', () => {
    const mockEditor = createMockEditor();
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = getActiveEditor(mockVSCode);

    expect(result).toBe(mockEditor);
  });
});

describe('getSelectedText', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return undefined when no editor is active', () => {
    mockVSCode.window.activeTextEditor = undefined;

    const result = getSelectedText(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should return undefined when selection is empty', () => {
    const mockEditor = createMockEditor({ selection: { isEmpty: true } });
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = getSelectedText(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should return selected text when selection exists', () => {
    const mockEditor = createMockEditor({
      selection: { isEmpty: false },
      selectionText: 'selected text content',
    });
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = getSelectedText(mockVSCode);

    expect(result).toBe('selected text content');
    expect(mockEditor.document.getText).toHaveBeenCalledWith(mockEditor.selection);
  });
});

describe('insertText', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return false when no editor is active', async () => {
    mockVSCode.window.activeTextEditor = undefined;

    const result = await insertText(mockVSCode, 'text to insert');

    expect(result).toBe(false);
  });

  it('should insert text at cursor position and return true on success', async () => {
    const mockEditor = createMockEditor();
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = await insertText(mockVSCode, 'inserted text');

    expect(result).toBe(true);
    expect(mockEditor.edit).toHaveBeenCalled();
  });

  it('should call editBuilder.insert with correct parameters', async () => {
    const mockInsert = vi.fn();
    const mockEditor = createMockEditor({
      selection: { active: { line: 5, character: 10 } } as Partial<vscode.Selection>,
    });
    vi.mocked(mockEditor.edit).mockImplementation(
      async (callback: (editBuilder: vscode.TextEditorEdit) => void) => {
        callback({ insert: mockInsert } as unknown as vscode.TextEditorEdit);
        return true;
      },
    );
    mockVSCode.window.activeTextEditor = mockEditor;

    await insertText(mockVSCode, 'hello');

    expect(mockInsert).toHaveBeenCalledWith(mockEditor.selection.active, 'hello');
  });

  it('should return false when edit fails', async () => {
    const mockEditor = createMockEditor();
    vi.mocked(mockEditor.edit).mockResolvedValue(false);
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = await insertText(mockVSCode, 'text');

    expect(result).toBe(false);
  });
});

describe('replaceSelection', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return false when no editor is active', async () => {
    mockVSCode.window.activeTextEditor = undefined;

    const result = await replaceSelection(mockVSCode, 'replacement text');

    expect(result).toBe(false);
  });

  it('should replace selection and return true on success', async () => {
    const mockEditor = createMockEditor();
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = await replaceSelection(mockVSCode, 'new text');

    expect(result).toBe(true);
    expect(mockEditor.edit).toHaveBeenCalled();
  });

  it('should call editBuilder.replace with correct parameters', async () => {
    const mockReplace = vi.fn();
    const mockEditor = createMockEditor();
    vi.mocked(mockEditor.edit).mockImplementation(
      async (callback: (editBuilder: vscode.TextEditorEdit) => void) => {
        callback({ replace: mockReplace } as unknown as vscode.TextEditorEdit);
        return true;
      },
    );
    mockVSCode.window.activeTextEditor = mockEditor;

    await replaceSelection(mockVSCode, 'replacement');

    expect(mockReplace).toHaveBeenCalledWith(mockEditor.selection, 'replacement');
  });

  it('should return false when edit fails', async () => {
    const mockEditor = createMockEditor();
    vi.mocked(mockEditor.edit).mockResolvedValue(false);
    mockVSCode.window.activeTextEditor = mockEditor;

    const result = await replaceSelection(mockVSCode, 'text');

    expect(result).toBe(false);
  });
});

describe('openFile', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should open file and return the document', async () => {
    const mockDocument = { fileName: '/path/to/file.ts' } as vscode.TextDocument;
    vi.mocked(mockVSCode.workspace.openTextDocument).mockResolvedValue(mockDocument);
    vi.mocked(mockVSCode.window.showTextDocument).mockResolvedValue({} as vscode.TextEditor);

    const result = await openFile(mockVSCode, '/path/to/file.ts');

    expect(result).toBe(mockDocument);
    expect(mockVSCode.Uri.file).toHaveBeenCalledWith('/path/to/file.ts');
    expect(mockVSCode.workspace.openTextDocument).toHaveBeenCalled();
    expect(mockVSCode.window.showTextDocument).toHaveBeenCalledWith(mockDocument);
  });

  it('should return undefined when file cannot be opened', async () => {
    vi.mocked(mockVSCode.workspace.openTextDocument).mockRejectedValue(new Error('File not found'));

    const result = await openFile(mockVSCode, '/nonexistent/file.ts');

    expect(result).toBeUndefined();
  });

  it('should return undefined when showTextDocument fails', async () => {
    const mockDocument = { fileName: '/path/to/file.ts' } as vscode.TextDocument;
    vi.mocked(mockVSCode.workspace.openTextDocument).mockResolvedValue(mockDocument);
    vi.mocked(mockVSCode.window.showTextDocument).mockRejectedValue(
      new Error('Cannot show document'),
    );

    const result = await openFile(mockVSCode, '/path/to/file.ts');

    expect(result).toBeUndefined();
  });
});

describe('getWorkspaceFolder', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return undefined when no workspace is open', () => {
    (mockVSCode.workspace as unknown as MutableWorkspace).workspaceFolders = undefined;

    const result = getWorkspaceFolder(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should return undefined when workspace folders array is empty', () => {
    (mockVSCode.workspace as unknown as MutableWorkspace).workspaceFolders = [];

    const result = getWorkspaceFolder(mockVSCode);

    expect(result).toBeUndefined();
  });

  it('should return the first workspace folder path', () => {
    (mockVSCode.workspace as unknown as MutableWorkspace).workspaceFolders = [
      createMockWorkspaceFolder('/first/workspace'),
      createMockWorkspaceFolder('/second/workspace'),
    ];

    const result = getWorkspaceFolder(mockVSCode);

    expect(result).toBe('/first/workspace');
  });

  it('should return path when single workspace folder exists', () => {
    (mockVSCode.workspace as unknown as MutableWorkspace).workspaceFolders = [
      createMockWorkspaceFolder('/my/project'),
    ];

    const result = getWorkspaceFolder(mockVSCode);

    expect(result).toBe('/my/project');
  });
});
