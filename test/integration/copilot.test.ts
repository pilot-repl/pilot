/**
 * Copilot Tools Integration Tests
 *
 * Tests the Copilot tool registration and invocation flow.
 * Uses mock dependencies to verify tools work correctly.
 *
 * @packageDocumentation
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CancellationToken, Disposable } from 'vscode';
import { createToolLogger, type ToolLogger } from '../../src/copilot/logging';
import {
  createToolRegistry,
  type ToolDefinition,
  type ToolRegistry,
} from '../../src/copilot/registration';
import type { Logger } from '../../src/utils/logger';

// =============================================================================
// Mock Factories
// =============================================================================

/**
 * Create a mock logger
 */
const createMockLogger = (): Logger => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
});

/**
 * Create a mock cancellation token
 */
const createMockToken = (isCancelled = false): CancellationToken => ({
  isCancellationRequested: isCancelled,
  onCancellationRequested: vi.fn() as unknown as CancellationToken['onCancellationRequested'],
});

/**
 * Mock LanguageModelToolResult class
 */
class MockLanguageModelToolResult {
  readonly parts: unknown[];
  constructor(parts: unknown[]) {
    this.parts = parts;
  }
}

/**
 * Mock LanguageModelTextPart class
 */
class MockLanguageModelTextPart {
  readonly type = 'text';
  readonly value: string;
  constructor(text: string) {
    this.value = text;
  }
}

/**
 * Create a mock VS Code API with LM support
 */
const createMockVSCodeWithLm = () => {
  const registeredTools: Map<string, unknown> = new Map();
  const disposables: Disposable[] = [];

  return {
    lm: {
      registerTool: vi.fn((name: string, tool: unknown): Disposable => {
        registeredTools.set(name, tool);
        const disposable = {
          dispose: vi.fn(() => {
            registeredTools.delete(name);
          }),
        };
        disposables.push(disposable);
        return disposable;
      }),
    },
    LanguageModelToolResult: MockLanguageModelToolResult,
    LanguageModelTextPart: MockLanguageModelTextPart,
    window: {
      activeTextEditor: undefined,
      visibleTextEditors: [],
      terminals: [],
      activeTerminal: undefined,
      showInformationMessage: vi.fn(),
      showWarningMessage: vi.fn(),
      showErrorMessage: vi.fn(),
      showQuickPick: vi.fn(),
      showInputBox: vi.fn(),
      createOutputChannel: vi.fn(() => ({
        appendLine: vi.fn(),
        append: vi.fn(),
        clear: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
        dispose: vi.fn(),
      })),
      withProgress: vi.fn(),
    },
    workspace: {
      workspaceFolders: [
        {
          uri: { fsPath: '/mock/workspace' },
          name: 'mock-workspace',
          index: 0,
        },
      ],
      getConfiguration: vi.fn(() => ({
        get: vi.fn(),
        update: vi.fn(),
        has: vi.fn(),
      })),
      fs: {
        readFile: vi.fn(),
        writeFile: vi.fn(),
        stat: vi.fn(),
        readDirectory: vi.fn(),
      },
    },
    Uri: {
      file: vi.fn((path: string) => ({ fsPath: path, path, scheme: 'file' })),
      parse: vi.fn((uri: string) => ({ fsPath: uri, path: uri, scheme: 'file' })),
    },
    _registeredTools: registeredTools,
    _disposables: disposables,
  };
};

/**
 * Get a registered tool's invoke function (asserts it exists)
 */
const getRegisteredToolInvoke = (
  mockVSCode: ReturnType<typeof createMockVSCodeWithLm>,
  toolName: string,
): ((options: { input: unknown }, token: CancellationToken) => Promise<unknown>) => {
  const tool = mockVSCode._registeredTools.get(toolName) as
    | { invoke: (options: { input: unknown }, token: CancellationToken) => Promise<unknown> }
    | undefined;
  if (!tool?.invoke) {
    throw new Error(`Tool ${toolName} not registered`);
  }
  return tool.invoke;
};

/**
 * Parse tool result JSON from MockLanguageModelToolResult
 */
const parseToolResult = (result: MockLanguageModelToolResult): unknown => {
  const textPart = result.parts[0] as MockLanguageModelTextPart;
  return JSON.parse(textPart.value);
};

// =============================================================================
// Integration Tests
// =============================================================================

describe('Copilot Tools Integration', () => {
  let mockVSCode: ReturnType<typeof createMockVSCodeWithLm>;
  let mockLogger: Logger;
  let toolLogger: ToolLogger;
  let registry: ToolRegistry;

  beforeEach(() => {
    mockVSCode = createMockVSCodeWithLm();
    mockLogger = createMockLogger();

    // Create tool logger
    toolLogger = createToolLogger(mockLogger, true);

    // Create registry
    registry = createToolRegistry({
      vscode: mockVSCode as unknown as typeof import('vscode'),
      logger: mockLogger,
      toolLogger,
    });
  });

  describe('Tool Registration', () => {
    it('should register tools when LM API is available', () => {
      expect(registry.isAvailable()).toBe(true);
      expect(registry.registeredCount()).toBe(0);
    });

    it('should successfully register a single tool', () => {
      const toolDef: ToolDefinition = {
        name: 'pilot_repl_open',
        description: 'Opens the REPL',
        inputSchema: { type: 'object', properties: {} },
        handler: vi.fn().mockResolvedValue({ success: true }),
      };

      const result = registry.registerTool(toolDef);

      expect(result).toBe(true);
      expect(registry.registeredCount()).toBe(1);
      expect(mockVSCode.lm.registerTool).toHaveBeenCalledWith(
        'pilot_repl_open',
        expect.any(Object),
      );
    });

    it('should register multiple tools at once', () => {
      const tools: ToolDefinition[] = [
        {
          name: 'pilot_repl_open',
          description: 'Open REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_close',
          description: 'Close REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
      ];

      const count = registry.registerTools(tools);

      expect(count).toBe(3);
      expect(registry.registeredCount()).toBe(3);
    });

    it('should dispose all tools on cleanup', () => {
      registry.registerTool({
        name: 'pilot_execute',
        description: 'Execute code',
        inputSchema: {},
        handler: vi.fn().mockResolvedValue({ success: true }),
      });

      expect(registry.registeredCount()).toBe(1);

      registry.dispose();

      expect(registry.registeredCount()).toBe(0);
      expect(mockVSCode._disposables[0].dispose).toHaveBeenCalled();
    });
  });

  describe('REPL Tool Invocation', () => {
    describe('pilot_repl_open', () => {
      it('should open the REPL console panel', async () => {
        const mockPanel = {
          show: vi.fn(),
          exists: () => true,
          isVisible: () => false,
        };

        const getConsolePanel = vi.fn(() => mockPanel);

        const handler = vi.fn().mockImplementation(async () => {
          getConsolePanel().show();
          return {
            success: true,
            sessionId: 'mock-session-id',
            isNewSession: true,
          };
        });

        registry.registerTool({
          name: 'pilot_repl_open',
          description: 'Open REPL',
          inputSchema: { type: 'object', properties: {} },
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_open');
        expect(invoke).toBeDefined();

        const result = await invoke({ input: { focus: true } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toEqual({
          success: true,
          data: {
            success: true,
            sessionId: 'mock-session-id',
            isNewSession: true,
          },
        });
      });
    });

    describe('pilot_repl_evaluate', () => {
      it('should evaluate code and return result', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          result: {
            value: 42,
            valueType: 'number',
            displayValue: '42',
          },
          durationMs: 15,
        });

        registry.registerTool({
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {
            type: 'object',
            properties: { code: { type: 'string' } },
            required: ['code'],
          },
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_evaluate');
        const result = await invoke?.(
          { input: { code: '1 + 41', addToHistory: true } },
          createMockToken(),
        );
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(handler).toHaveBeenCalledWith(
          { code: '1 + 41', addToHistory: true },
          expect.any(Object),
        );
        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            result: { value: 42, valueType: 'number' },
          },
        });
      });

      it('should handle evaluation errors', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: false,
          error: 'SyntaxError: Unexpected token',
        });

        registry.registerTool({
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_evaluate');
        const result = await invoke({ input: { code: 'invalid (' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: false,
          error: 'SyntaxError: Unexpected token',
        });
      });

      it('should handle empty code input', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: false,
          error: 'Code is required and cannot be empty',
        });

        registry.registerTool({
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_evaluate');
        const result = await invoke?.({ input: { code: '' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: false,
          error: 'Code is required and cannot be empty',
        });
      });
    });

    describe('pilot_repl_getState', () => {
      it('should return REPL session state', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          isOpen: true,
          session: {
            id: 'mock-session-id',
            createdAt: Date.now(),
            commandCount: 5,
            variables: ['x', 'y', 'result'],
            isDirty: true,
          },
          variables: ['x', 'y', 'result'],
        });

        registry.registerTool({
          name: 'pilot_repl_getState',
          description: 'Get REPL state',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_getState');
        const result = await invoke?.({ input: { includeHistory: false } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            isOpen: true,
            variables: ['x', 'y', 'result'],
          },
        });
      });
    });

    describe('pilot_repl_clear', () => {
      it('should clear REPL output', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          cleared: ['output'],
        });

        registry.registerTool({
          name: 'pilot_repl_clear',
          description: 'Clear REPL',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_clear');
        const result = await invoke?.({ input: { target: 'output' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: { success: true, cleared: ['output'] },
        });
      });

      it('should clear all REPL state', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          cleared: ['output', 'history', 'variables'],
        });

        registry.registerTool({
          name: 'pilot_repl_clear',
          description: 'Clear REPL',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_clear');
        const result = await invoke?.({ input: { target: 'all' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: { cleared: ['output', 'history', 'variables'] },
        });
      });
    });

    describe('pilot_repl_reset', () => {
      it('should reset the REPL session', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          newSessionId: 'new-session-id',
          previousSession: {
            sessionId: 'old-session-id',
            evaluationCount: 10,
            durationMs: 60000,
            variableCount: 5,
            historyCount: 10,
          },
        });

        registry.registerTool({
          name: 'pilot_repl_reset',
          description: 'Reset REPL',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_reset');
        const result = await invoke?.({ input: { keepOpen: true } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            newSessionId: 'new-session-id',
            previousSession: expect.objectContaining({
              evaluationCount: 10,
            }),
          },
        });
      });
    });
  });

  describe('Script Tool Invocation', () => {
    describe('pilot_listScripts', () => {
      it('should list all available scripts', async () => {
        const mockScripts = [
          {
            name: 'hello-world',
            path: '/mock/scripts/hello-world.ts',
            displayName: 'hello-world',
            location: 'global' as const,
            extension: '.ts' as const,
          },
          {
            name: 'workspace-script',
            path: '/mock/workspace/.pilot/scripts/workspace-script.ts',
            displayName: 'workspace-script',
            location: 'workspace' as const,
            extension: '.ts' as const,
          },
        ];

        const handler = vi.fn().mockResolvedValue({
          success: true,
          scripts: mockScripts,
          count: 2,
          breakdown: { global: 1, workspace: 1 },
        });

        registry.registerTool({
          name: 'pilot_listScripts',
          description: 'List scripts',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_listScripts');
        const result = await invoke?.({ input: { location: 'all' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            count: 2,
            breakdown: { global: 1, workspace: 1 },
          },
        });
      });

      it('should filter scripts by location', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          scripts: [
            {
              name: 'global-script',
              path: '/mock/scripts/global-script.ts',
              location: 'global',
            },
          ],
          count: 1,
          breakdown: { global: 1, workspace: 0 },
        });

        registry.registerTool({
          name: 'pilot_listScripts',
          description: 'List scripts',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_listScripts');
        const result = await invoke?.({ input: { location: 'global' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(handler).toHaveBeenCalledWith({ location: 'global' }, expect.any(Object));
        expect(parsed).toMatchObject({
          success: true,
          data: { count: 1 },
        });
      });
    });

    describe('pilot_runScript', () => {
      it('should run a script by name', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          scriptName: 'hello-world',
          result: { message: 'Hello from script!' },
          durationMs: 50,
        });

        registry.registerTool({
          name: 'pilot_runScript',
          description: 'Run script',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_runScript');
        const result = await invoke({ input: { script: 'hello-world' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            scriptName: 'hello-world',
          },
        });
      });

      it('should handle script not found', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: false,
          error: 'Script not found: non-existent-script',
        });

        registry.registerTool({
          name: 'pilot_runScript',
          description: 'Run script',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_runScript');
        const result = await invoke(
          { input: { script: 'non-existent-script' } },
          createMockToken(),
        );
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: false,
          error: 'Script not found: non-existent-script',
        });
      });
    });

    describe('pilot_createScript', () => {
      it('should create a new script', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          path: '/mock/scripts/new-script.ts',
          name: 'new-script',
          location: 'global',
        });

        registry.registerTool({
          name: 'pilot_createScript',
          description: 'Create script',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_createScript');
        const result = await invoke(
          {
            input: {
              name: 'new-script',
              content: 'vscode.window.showInformationMessage("Hello!");',
              location: 'global',
            },
          },
          createMockToken(),
        );
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            name: 'new-script',
            location: 'global',
          },
        });
      });
    });

    describe('pilot_readScript', () => {
      it('should read script content', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          content: 'vscode.window.showInformationMessage("Hello!");',
          path: '/mock/scripts/hello-world.ts',
          name: 'hello-world',
          location: 'global',
          metadata: { description: 'A hello world script' },
          size: 50,
          lastModified: new Date().toISOString(),
        });

        registry.registerTool({
          name: 'pilot_readScript',
          description: 'Read script',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_readScript');
        const result = await invoke({ input: { script: 'hello-world' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            name: 'hello-world',
            content: expect.any(String),
          },
        });
      });
    });
  });

  describe('Context Tool Invocation', () => {
    describe('pilot_getContext', () => {
      it('should return active editor context', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          activeEditor: {
            filePath: '/mock/file.ts',
            languageId: 'typescript',
            lineNumber: 10,
            column: 5,
            isDirty: false,
            lineCount: 100,
            fileName: 'file.ts',
          },
        });

        registry.registerTool({
          name: 'pilot_getContext',
          description: 'Get context',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_getContext');
        const result = await invoke({ input: { include: ['activeEditor'] } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            activeEditor: expect.objectContaining({
              languageId: 'typescript',
            }),
          },
        });
      });

      it('should return selection context', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          selection: {
            text: 'selected text',
            startLine: 5,
            startColumn: 1,
            endLine: 5,
            endColumn: 14,
            isEmpty: false,
            isMultiLine: false,
          },
        });

        registry.registerTool({
          name: 'pilot_getContext',
          description: 'Get context',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_getContext');
        const result = await invoke({ input: { include: ['selection'] } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            selection: expect.objectContaining({
              text: 'selected text',
            }),
          },
        });
      });

      it('should return multiple context types', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          activeEditor: { filePath: '/mock/file.ts', languageId: 'typescript' },
          workspaceFolders: [{ name: 'mock-workspace', path: '/mock/workspace', index: 0 }],
          terminals: [{ name: 'bash', processId: 1234, isActive: true }],
        });

        registry.registerTool({
          name: 'pilot_getContext',
          description: 'Get context',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_getContext');
        const result = await invoke(
          { input: { include: ['activeEditor', 'workspaceFolders', 'terminals'] } },
          createMockToken(),
        );
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            activeEditor: expect.any(Object),
            workspaceFolders: expect.any(Array),
            terminals: expect.any(Array),
          },
        });
      });
    });

    describe('pilot_execute', () => {
      it('should execute one-shot code', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: true,
          result: {
            value: ['file1.ts', 'file2.ts'],
            valueType: 'array',
            displayValue: "['file1.ts', 'file2.ts']",
          },
          durationMs: 20,
        });

        registry.registerTool({
          name: 'pilot_execute',
          description: 'Execute code',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_execute');
        const result = await invoke(
          {
            input: {
              code: 'vscode.workspace.workspaceFolders?.map(f => f.name)',
              awaitResult: true,
            },
          },
          createMockToken(),
        );
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: true,
          data: {
            success: true,
            result: expect.objectContaining({
              valueType: 'array',
            }),
          },
        });
      });

      it('should handle execution errors', async () => {
        const handler = vi.fn().mockResolvedValue({
          success: false,
          error: 'ReferenceError: undefinedVariable is not defined',
        });

        registry.registerTool({
          name: 'pilot_execute',
          description: 'Execute code',
          inputSchema: {},
          handler,
        });

        const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_execute');
        const result = await invoke({ input: { code: 'undefinedVariable' } }, createMockToken());
        const parsed = parseToolResult(result as MockLanguageModelToolResult);

        expect(parsed).toMatchObject({
          success: false,
          error: expect.stringContaining('ReferenceError'),
        });
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle handler throwing an exception', async () => {
      const handler = vi.fn().mockRejectedValue(new Error('Unexpected failure'));

      registry.registerTool({
        name: 'pilot_execute',
        description: 'Execute code',
        inputSchema: {},
        handler,
      });

      const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_execute');
      const result = await invoke({ input: { code: 'test' } }, createMockToken());
      const parsed = parseToolResult(result as MockLanguageModelToolResult);

      expect(parsed).toMatchObject({
        success: false,
        error: 'Unexpected failure',
      });
    });

    it('should log tool errors', async () => {
      const handler = vi.fn().mockResolvedValue({
        success: false,
        error: 'Validation failed',
      });

      registry.registerTool({
        name: 'pilot_runScript',
        description: 'Run script',
        inputSchema: {},
        handler,
      });

      const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_runScript');
      await invoke({ input: { script: 'test' } }, createMockToken());

      // Tool logger should have logged the error
      expect(mockLogger.debug).toHaveBeenCalled();
    });

    it('should handle non-Error exceptions', async () => {
      const handler = vi.fn().mockRejectedValue('String error');

      registry.registerTool({
        name: 'pilot_execute',
        description: 'Execute code',
        inputSchema: {},
        handler,
      });

      const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_execute');
      const result = await invoke({ input: { code: 'test' } }, createMockToken());
      const parsed = parseToolResult(result as MockLanguageModelToolResult);

      expect(parsed).toMatchObject({
        success: false,
        error: 'String error',
      });
    });
  });

  describe('Tool Logging', () => {
    it('should log tool invocations when enabled', async () => {
      const handler = vi.fn().mockResolvedValue({ success: true, value: 42 });

      registry.registerTool({
        name: 'pilot_repl_evaluate',
        description: 'Evaluate code',
        inputSchema: {},
        handler,
      });

      const invoke = getRegisteredToolInvoke(mockVSCode, 'pilot_repl_evaluate');
      await invoke({ input: { code: '1 + 1' } }, createMockToken());

      // Logger should have been called for tool call
      expect(mockLogger.debug).toHaveBeenCalled();
    });
  });

  describe('All 12 Tools Registration', () => {
    it('should register all Pilot tools successfully', () => {
      const allTools: ToolDefinition[] = [
        // REPL Tools (6)
        {
          name: 'pilot_repl_open',
          description: 'Open REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_close',
          description: 'Close REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_getState',
          description: 'Get REPL state',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_clear',
          description: 'Clear REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_repl_reset',
          description: 'Reset REPL',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        // Script Tools (4)
        {
          name: 'pilot_listScripts',
          description: 'List scripts',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_runScript',
          description: 'Run script',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_createScript',
          description: 'Create script',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_readScript',
          description: 'Read script',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        // Context Tools (2)
        {
          name: 'pilot_getContext',
          description: 'Get VS Code context',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
        {
          name: 'pilot_execute',
          description: 'Execute code',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        },
      ];

      const count = registry.registerTools(allTools);

      expect(count).toBe(12);
      expect(registry.registeredCount()).toBe(12);
      expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('12/12'));

      // Verify each tool was registered
      for (const tool of allTools) {
        expect(mockVSCode._registeredTools.has(tool.name)).toBe(true);
      }
    });
  });
});
