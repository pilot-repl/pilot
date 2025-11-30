import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CreateInlineDecorationManagerOptions,
  createInlineDecorationManager,
  type InlineDecorationManager,
  type InlineError,
  type InlineResult,
} from '../../../src/repl/inlineDecorations';

/**
 * Mock Position class (must be a proper class for 'new' keyword)
 */
class MockPosition {
  constructor(
    public line: number,
    public character: number,
  ) {}
  isEqual = vi.fn();
  isBefore = vi.fn();
  isAfter = vi.fn();
  compareTo = vi.fn();
  translate = vi.fn();
  with = vi.fn();
}

/**
 * Mock Range class (must be a proper class for 'new' keyword)
 */
class MockRange {
  isEmpty = false;
  isSingleLine = true;
  contains = vi.fn();
  isEqual = vi.fn();
  intersection = vi.fn();
  union = vi.fn();
  with = vi.fn();

  constructor(
    public start: unknown,
    public end: unknown,
  ) {}
}

/**
 * Mock ThemeColor class (must be a proper class for 'new' keyword)
 */
class MockThemeColor {
  constructor(public id: string) {}
}

/**
 * Create a mock decoration type
 */
const createMockDecorationType = () => ({
  key: `decoration-${Math.random().toString(36).slice(2)}`,
  dispose: vi.fn(),
});

/**
 * Create a mock text line
 */
const createMockTextLine = (text: string, lineNumber: number) => ({
  lineNumber,
  text,
  range: {
    start: { line: lineNumber, character: 0 },
    end: { line: lineNumber, character: text.length },
  },
  rangeIncludingLineBreak: {
    start: { line: lineNumber, character: 0 },
    end: { line: lineNumber + 1, character: 0 },
  },
  firstNonWhitespaceCharacterIndex: text.search(/\S/),
  isEmptyOrWhitespace: text.trim().length === 0,
});

/**
 * Create a mock document
 */
const createMockDocument = (lines: string[]) => ({
  lineCount: lines.length,
  lineAt: vi.fn((line: number) => createMockTextLine(lines[line] ?? '', line)),
  getText: vi.fn(() => lines.join('\n')),
  uri: { fsPath: '/mock/file.ts', scheme: 'file' },
});

/**
 * Create a mock text editor
 */
const createMockTextEditor = (lines: string[] = ['const x = 1', 'const y = 2', 'x + y']) => ({
  document: createMockDocument(lines),
  selection: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
  selections: [],
  visibleRanges: [],
  options: {},
  viewColumn: 1,
  setDecorations: vi.fn(),
  edit: vi.fn(),
  insertSnippet: vi.fn(),
  revealRange: vi.fn(),
  show: vi.fn(),
  hide: vi.fn(),
});

/**
 * Create a mock VS Code API
 */
const createMockVscodeApi = () => ({
  window: {
    createTextEditorDecorationType: vi.fn(() => createMockDecorationType()) as ReturnType<
      typeof vi.fn
    >,
    visibleTextEditors: [] as ReturnType<typeof createMockTextEditor>[],
  },
  Position: MockPosition,
  Range: MockRange,
  ThemeColor: MockThemeColor,
});

describe('Inline Decorations', () => {
  let mockVscodeApi: ReturnType<typeof createMockVscodeApi>;
  let options: CreateInlineDecorationManagerOptions;

  beforeEach(() => {
    mockVscodeApi = createMockVscodeApi();
    options = {
      vscodeApi: mockVscodeApi as unknown as CreateInlineDecorationManagerOptions['vscodeApi'],
    };
  });

  describe('createInlineDecorationManager', () => {
    it('should create a decoration manager', () => {
      const manager = createInlineDecorationManager(options);

      expect(manager).toBeDefined();
      expect(typeof manager.showResult).toBe('function');
      expect(typeof manager.showError).toBe('function');
      expect(typeof manager.clearAll).toBe('function');
      expect(typeof manager.clearLine).toBe('function');
      expect(typeof manager.dispose).toBe('function');
    });

    it('should create two decoration types on initialization', () => {
      createInlineDecorationManager(options);

      expect(mockVscodeApi.window.createTextEditorDecorationType).toHaveBeenCalledTimes(2);
    });

    it('should create result decoration type with correct styling', () => {
      createInlineDecorationManager(options);

      const calls = mockVscodeApi.window.createTextEditorDecorationType.mock.calls;
      const resultOptions = calls[0]?.[0] as
        | { after?: { fontStyle?: string }; isWholeLine?: boolean }
        | undefined;

      expect(resultOptions).toBeDefined();
      expect(resultOptions?.after).toBeDefined();
      expect(resultOptions?.after?.fontStyle).toBe('italic');
      expect(resultOptions?.isWholeLine).toBe(true);
    });

    it('should create error decoration type with correct styling', () => {
      createInlineDecorationManager(options);

      const calls = mockVscodeApi.window.createTextEditorDecorationType.mock.calls;
      const errorOptions = calls[1]?.[0] as
        | { after?: { fontStyle?: string }; isWholeLine?: boolean }
        | undefined;

      expect(errorOptions).toBeDefined();
      expect(errorOptions?.after).toBeDefined();
      expect(errorOptions?.after?.fontStyle).toBe('italic');
      expect(errorOptions?.isWholeLine).toBe(true);
    });
  });

  describe('showResult', () => {
    let manager: InlineDecorationManager;
    let mockEditor: ReturnType<typeof createMockTextEditor>;

    beforeEach(() => {
      manager = createInlineDecorationManager(options);
      mockEditor = createMockTextEditor();
    });

    it('should set decorations on the editor', () => {
      const result: InlineResult = { displayValue: '42' };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      expect(mockEditor.setDecorations).toHaveBeenCalled();
    });

    it('should include arrow prefix in result text', () => {
      const result: InlineResult = { displayValue: 'hello' };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      // Find the call with result decorations (non-empty array)
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      expect(resultCall).toBeDefined();
      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).toContain('→');
      expect(decorations[0]?.renderOptions.after.contentText).toContain('hello');
    });

    it('should include duration when provided and >= 1ms', () => {
      const result: InlineResult = { displayValue: '42', durationMs: 5 };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).toContain('5ms');
    });

    it('should format duration in seconds when >= 1000ms', () => {
      const result: InlineResult = { displayValue: '42', durationMs: 1500 };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).toContain('1.50s');
    });

    it('should not include duration when < 1ms', () => {
      const result: InlineResult = { displayValue: '42', durationMs: 0.5 };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).not.toContain('ms');
    });

    it('should truncate long results', () => {
      const longValue = 'a'.repeat(100);
      const result: InlineResult = { displayValue: longValue };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      const text = decorations[0]?.renderOptions.after.contentText ?? '';
      expect(text.length).toBeLessThan(100);
      expect(text).toContain('...');
    });

    it('should replace newlines with spaces', () => {
      const result: InlineResult = { displayValue: 'line1\nline2\nline3' };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = resultCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).not.toContain('\n');
    });

    it('should not show decoration for invalid line numbers', () => {
      const result: InlineResult = { displayValue: '42' };

      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        -1,
        result,
      );
      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        100,
        result,
      );

      // Should not have any decorations set with values
      const calls = mockEditor.setDecorations.mock.calls;
      const hasNonEmptyDecorations = calls.some((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      expect(hasNonEmptyDecorations).toBe(false);
    });

    it('should remove existing error on the same line', () => {
      const error: InlineError = { message: 'error' };
      const result: InlineResult = { displayValue: '42' };

      // First show error
      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, error);

      // Reset mock to track new calls
      mockEditor.setDecorations.mockClear();

      // Then show result on same line
      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      // Error decorations should be empty, result should have one decoration
      const calls = mockEditor.setDecorations.mock.calls;
      expect(calls.length).toBe(2); // Two calls: one for results, one for errors

      // One call should have decorations, one should be empty
      const nonEmptyCount = calls.filter((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      }).length;

      expect(nonEmptyCount).toBe(1);
    });
  });

  describe('showError', () => {
    let manager: InlineDecorationManager;
    let mockEditor: ReturnType<typeof createMockTextEditor>;

    beforeEach(() => {
      manager = createInlineDecorationManager(options);
      mockEditor = createMockTextEditor();
    });

    it('should set decorations on the editor', () => {
      const error: InlineError = { message: 'Something went wrong' };

      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, error);

      expect(mockEditor.setDecorations).toHaveBeenCalled();
    });

    it('should include error prefix in text', () => {
      const error: InlineError = { message: 'ReferenceError: x is not defined' };

      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, error);

      const calls = mockEditor.setDecorations.mock.calls;
      const errorCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = errorCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      expect(decorations[0]?.renderOptions.after.contentText).toContain('✖');
      expect(decorations[0]?.renderOptions.after.contentText).toContain('ReferenceError');
    });

    it('should truncate long error messages', () => {
      const longMessage = `Error: ${'x'.repeat(100)}`;
      const error: InlineError = { message: longMessage };

      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, error);

      const calls = mockEditor.setDecorations.mock.calls;
      const errorCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      const decorations = errorCall?.[1] as Array<{
        renderOptions: { after: { contentText: string } };
      }>;
      const text = decorations[0]?.renderOptions.after.contentText ?? '';
      expect(text.length).toBeLessThan(100);
      expect(text).toContain('...');
    });

    it('should not show decoration for invalid line numbers', () => {
      const error: InlineError = { message: 'error' };

      manager.showError(
        mockEditor as unknown as Parameters<typeof manager.showError>[0],
        -1,
        error,
      );
      manager.showError(
        mockEditor as unknown as Parameters<typeof manager.showError>[0],
        100,
        error,
      );

      const calls = mockEditor.setDecorations.mock.calls;
      const hasNonEmptyDecorations = calls.some((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      expect(hasNonEmptyDecorations).toBe(false);
    });

    it('should remove existing result on the same line', () => {
      const result: InlineResult = { displayValue: '42' };
      const error: InlineError = { message: 'error' };

      // First show result
      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      // Reset mock
      mockEditor.setDecorations.mockClear();

      // Then show error on same line
      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, error);

      // One call should have decorations (error), one should be empty (results cleared)
      const calls = mockEditor.setDecorations.mock.calls;
      const nonEmptyCount = calls.filter((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      }).length;

      expect(nonEmptyCount).toBe(1);
    });
  });

  describe('clearAll', () => {
    let manager: InlineDecorationManager;
    let mockEditor: ReturnType<typeof createMockTextEditor>;

    beforeEach(() => {
      manager = createInlineDecorationManager(options);
      mockEditor = createMockTextEditor();
    });

    it('should clear decorations for a specific editor', () => {
      const result: InlineResult = { displayValue: '42' };
      manager.showResult(
        mockEditor as unknown as Parameters<typeof manager.showResult>[0],
        0,
        result,
      );

      mockEditor.setDecorations.mockClear();

      manager.clearAll(mockEditor as unknown as Parameters<typeof manager.clearAll>[0]);

      // Both decoration types should be set with empty arrays
      expect(mockEditor.setDecorations).toHaveBeenCalledTimes(2);

      const calls = mockEditor.setDecorations.mock.calls;
      for (const call of calls) {
        const decorations = call[1] as unknown[];
        expect(decorations.length).toBe(0);
      }
    });

    it('should clear decorations for all visible editors when no editor specified', () => {
      const editor1 = createMockTextEditor();
      const editor2 = createMockTextEditor();

      mockVscodeApi.window.visibleTextEditors = [editor1, editor2] as unknown as ReturnType<
        typeof createMockTextEditor
      >[];

      // Show decorations on both editors
      manager.showResult(editor1 as unknown as Parameters<typeof manager.showResult>[0], 0, {
        displayValue: '1',
      });
      manager.showResult(editor2 as unknown as Parameters<typeof manager.showResult>[0], 0, {
        displayValue: '2',
      });

      editor1.setDecorations.mockClear();
      editor2.setDecorations.mockClear();

      manager.clearAll();

      // Both editors should have decorations cleared
      expect(editor1.setDecorations).toHaveBeenCalled();
      expect(editor2.setDecorations).toHaveBeenCalled();
    });

    it('should be idempotent (multiple clears have no effect)', () => {
      manager.clearAll(mockEditor as unknown as Parameters<typeof manager.clearAll>[0]);
      manager.clearAll(mockEditor as unknown as Parameters<typeof manager.clearAll>[0]);
      manager.clearAll(mockEditor as unknown as Parameters<typeof manager.clearAll>[0]);

      // Should not throw or cause issues
      expect(true).toBe(true);
    });
  });

  describe('clearLine', () => {
    let manager: InlineDecorationManager;
    let mockEditor: ReturnType<typeof createMockTextEditor>;

    beforeEach(() => {
      manager = createInlineDecorationManager(options);
      mockEditor = createMockTextEditor();
    });

    it('should clear decoration at specific line', () => {
      // Add decorations at multiple lines
      manager.showResult(mockEditor as unknown as Parameters<typeof manager.showResult>[0], 0, {
        displayValue: '1',
      });
      manager.showResult(mockEditor as unknown as Parameters<typeof manager.showResult>[0], 1, {
        displayValue: '2',
      });

      mockEditor.setDecorations.mockClear();

      // Clear only line 0
      manager.clearLine(mockEditor as unknown as Parameters<typeof manager.clearLine>[0], 0);

      // Should have one decoration remaining (line 1)
      const calls = mockEditor.setDecorations.mock.calls;
      const resultCall = calls.find((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      expect(resultCall).toBeDefined();
      const decorations = resultCall?.[1] as unknown[];
      expect(decorations.length).toBe(1);
    });

    it('should clear error decoration at specific line', () => {
      manager.showError(mockEditor as unknown as Parameters<typeof manager.showError>[0], 0, {
        message: 'error',
      });

      mockEditor.setDecorations.mockClear();

      manager.clearLine(mockEditor as unknown as Parameters<typeof manager.clearLine>[0], 0);

      // Error decorations should be empty
      const calls = mockEditor.setDecorations.mock.calls;
      const hasNonEmptyDecorations = calls.some((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });

      expect(hasNonEmptyDecorations).toBe(false);
    });

    it('should be safe to call for line with no decoration', () => {
      manager.clearLine(mockEditor as unknown as Parameters<typeof manager.clearLine>[0], 5);

      // Should not throw
      expect(true).toBe(true);
    });
  });

  describe('dispose', () => {
    it('should dispose both decoration types', () => {
      const manager = createInlineDecorationManager(options);

      manager.dispose();

      // The mock decoration types should have dispose called
      const calls = mockVscodeApi.window.createTextEditorDecorationType.mock.results;
      for (const result of calls) {
        expect(result.value.dispose).toHaveBeenCalled();
      }
    });
  });

  describe('multiple editors', () => {
    it('should track decorations independently per editor', () => {
      const manager = createInlineDecorationManager(options);
      const editor1 = createMockTextEditor();
      const editor2 = createMockTextEditor();

      // Add different decorations to each editor
      manager.showResult(editor1 as unknown as Parameters<typeof manager.showResult>[0], 0, {
        displayValue: 'editor1',
      });
      manager.showResult(editor2 as unknown as Parameters<typeof manager.showResult>[0], 0, {
        displayValue: 'editor2',
      });

      // Clear only editor1
      editor1.setDecorations.mockClear();
      editor2.setDecorations.mockClear();

      manager.clearAll(editor1 as unknown as Parameters<typeof manager.clearAll>[0]);

      // Editor1 should have empty decorations
      const editor1Calls = editor1.setDecorations.mock.calls;
      const editor1HasDecorations = editor1Calls.some((call) => {
        const decorations = call[1] as unknown[];
        return decorations.length > 0;
      });
      expect(editor1HasDecorations).toBe(false);

      // Editor2 should not have been touched
      expect(editor2.setDecorations).not.toHaveBeenCalled();
    });
  });
});
