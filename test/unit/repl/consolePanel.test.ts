import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionContext, WebviewPanel } from 'vscode';
import {
  type CreateConsolePanelOptions,
  type CreateIntegratedConsolePanelOptions,
  createConsolePanel,
  createIntegratedConsolePanel,
  createMessageHandler,
  type ExtensionToWebviewMessage,
  generateWebviewHtml,
  type WebviewToExtensionMessage,
} from '../../../src/repl/consolePanel';
import type { ReplEvaluator } from '../../../src/repl/evaluator';
import type { CommandHistory } from '../../../src/repl/history';
import type { EvalSuccess, EvalError as ReplEvalError } from '../../../src/types/repl';
import type { Logger } from '../../../src/utils/logger';
import { errAsync, okAsync } from '../../../src/utils/result';

/**
 * Create a mock webview
 */
const createMockWebview = () => ({
  html: '',
  options: {},
  onDidReceiveMessage: vi.fn((callback) => {
    // Store callback for later invocation in tests
    (
      createMockWebview as unknown as { _messageCallback?: (msg: unknown) => void }
    )._messageCallback = callback;
    return { dispose: vi.fn() };
  }),
  postMessage: vi.fn().mockResolvedValue(true),
  asWebviewUri: vi.fn((uri) => uri),
  cspSource: 'mock-csp-source',
});

/**
 * Create a mock webview panel
 */
const createMockWebviewPanel = (webview = createMockWebview()): WebviewPanel =>
  ({
    viewType: 'pilotConsole',
    title: 'Pilot Console',
    webview,
    options: { retainContextWhenHidden: true },
    viewColumn: 2,
    active: true,
    visible: true,
    onDidChangeViewState: vi.fn(() => ({ dispose: vi.fn() })),
    onDidDispose: vi.fn((callback) => {
      (createMockWebviewPanel as unknown as { _disposeCallback?: () => void })._disposeCallback =
        callback;
      return { dispose: vi.fn() };
    }),
    reveal: vi.fn(),
    dispose: vi.fn(),
  }) as unknown as WebviewPanel;

/**
 * Create a mock VS Code API
 */
const createMockVscodeApi = (mockPanel?: WebviewPanel) => ({
  window: {
    createWebviewPanel: vi.fn(() => mockPanel ?? createMockWebviewPanel()),
  },
  ViewColumn: {
    One: 1,
    Two: 2,
    Three: 3,
  },
  Uri: {
    file: vi.fn((path: string) => ({ fsPath: path, scheme: 'file' })),
    parse: vi.fn((str: string) => ({ fsPath: str, scheme: 'file' })),
  },
});

/**
 * Create a mock extension context
 */
const createMockExtensionContext = (): ExtensionContext =>
  ({
    subscriptions: [],
    extensionUri: { fsPath: '/mock/extension/path', scheme: 'file' },
    extensionPath: '/mock/extension/path',
  }) as unknown as ExtensionContext;

/**
 * Create a mock logger
 */
const createMockLogger = (): Logger => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
});

describe('Console Panel', () => {
  describe('generateWebviewHtml', () => {
    it('should generate valid HTML with required elements', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="en">');
      expect(html).toContain('</html>');
    });

    it('should include Pilot Console title', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('<title>Pilot Console</title>');
    });

    it('should include Content Security Policy', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('Content-Security-Policy');
      expect(html).toContain("default-src 'none'");
    });

    it('should include nonce in script tag', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      // Should have nonce attribute in script tag
      expect(html).toMatch(/<script nonce="[A-Za-z0-9]+">/);
    });

    it('should include input element for code entry', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('id="input"');
      expect(html).toContain('<textarea');
    });

    it('should include output container', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('id="output"');
    });

    it('should include welcome message', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('Welcome to Pilot Console');
    });

    it('should include VS Code CSS variables for theming', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain('--vscode-editor-background');
      expect(html).toContain('--vscode-editor-foreground');
    });

    it('should include keyboard event handlers in script', () => {
      const mockWebview = createMockWebview();
      const extensionUri = { fsPath: '/mock/path', scheme: 'file' };

      const html = generateWebviewHtml(
        mockWebview as unknown as Parameters<typeof generateWebviewHtml>[0],
        extensionUri as unknown as Parameters<typeof generateWebviewHtml>[1],
      );

      expect(html).toContain("e.key === 'Enter'");
      expect(html).toContain("e.key === 'ArrowUp'");
      expect(html).toContain("e.key === 'ArrowDown'");
    });
  });

  describe('createConsolePanel', () => {
    let mockVscodeApi: ReturnType<typeof createMockVscodeApi>;
    let mockContext: ExtensionContext;
    let mockLogger: Logger;
    let options: CreateConsolePanelOptions;

    beforeEach(() => {
      mockVscodeApi = createMockVscodeApi();
      mockContext = createMockExtensionContext();
      mockLogger = createMockLogger();
      options = {
        vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        extensionContext: mockContext,
        logger: mockLogger,
      };
    });

    it('should create a console panel manager', () => {
      const panel = createConsolePanel(options);

      expect(panel).toBeDefined();
      expect(typeof panel.show).toBe('function');
      expect(typeof panel.hide).toBe('function');
      expect(typeof panel.isVisible).toBe('function');
      expect(typeof panel.exists).toBe('function');
      expect(typeof panel.postMessage).toBe('function');
      expect(typeof panel.onMessage).toBe('function');
      expect(typeof panel.dispose).toBe('function');
    });

    describe('show', () => {
      it('should create webview panel when called first time', () => {
        const panel = createConsolePanel(options);

        panel.show();

        expect(mockVscodeApi.window.createWebviewPanel).toHaveBeenCalledTimes(1);
        expect(mockVscodeApi.window.createWebviewPanel).toHaveBeenCalledWith(
          'pilotConsole',
          'Pilot Console',
          2, // ViewColumn.Two
          expect.objectContaining({
            enableScripts: true,
            retainContextWhenHidden: true,
          }),
        );
      });

      it('should reveal existing panel on subsequent calls', () => {
        const mockPanel = createMockWebviewPanel();
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);

        panel.show();
        panel.show();

        expect(mockVscodeApi.window.createWebviewPanel).toHaveBeenCalledTimes(1);
        expect(mockPanel.reveal).toHaveBeenCalledTimes(1);
      });

      it('should set webview HTML content', () => {
        const mockWebview = createMockWebview();
        const mockPanel = createMockWebviewPanel(mockWebview);
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        panel.show();

        expect(mockWebview.html).toContain('<!DOCTYPE html>');
        expect(mockWebview.html).toContain('Pilot Console');
      });

      it('should log info message when panel created', () => {
        const panel = createConsolePanel(options);
        panel.show();

        expect(mockLogger.info).toHaveBeenCalledWith('Console panel created', {
          preserveFocus: false,
        });
      });
    });

    describe('hide', () => {
      it('should dispose the panel', () => {
        const mockPanel = createMockWebviewPanel();
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        panel.show();
        panel.hide();

        expect(mockPanel.dispose).toHaveBeenCalled();
      });

      it('should do nothing if panel does not exist', () => {
        const panel = createConsolePanel(options);

        // Should not throw
        expect(() => panel.hide()).not.toThrow();
      });
    });

    describe('isVisible', () => {
      it('should return false when panel does not exist', () => {
        const panel = createConsolePanel(options);

        expect(panel.isVisible()).toBe(false);
      });

      it('should return true when panel is visible', () => {
        const mockPanel = createMockWebviewPanel();
        (mockPanel as unknown as { visible: boolean }).visible = true;
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        panel.show();

        expect(panel.isVisible()).toBe(true);
      });
    });

    describe('exists', () => {
      it('should return false when panel not created', () => {
        const panel = createConsolePanel(options);

        expect(panel.exists()).toBe(false);
      });

      it('should return true after show is called', () => {
        const panel = createConsolePanel(options);
        panel.show();

        expect(panel.exists()).toBe(true);
      });

      it('should return false after dispose is called', () => {
        const panel = createConsolePanel(options);
        panel.show();
        panel.dispose();

        expect(panel.exists()).toBe(false);
      });
    });

    describe('postMessage', () => {
      it('should return false when panel does not exist', async () => {
        const panel = createConsolePanel(options);

        const result = await panel.postMessage({ type: 'clear' });

        expect(result).toBe(false);
      });

      it('should post message to webview when panel exists', async () => {
        const mockWebview = createMockWebview();
        const mockPanel = createMockWebviewPanel(mockWebview);
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        panel.show();

        const message: ExtensionToWebviewMessage = { type: 'clear' };
        const result = await panel.postMessage(message);

        expect(result).toBe(true);
        expect(mockWebview.postMessage).toHaveBeenCalledWith(message);
      });

      it('should log warning when panel does not exist', async () => {
        const panel = createConsolePanel(options);

        await panel.postMessage({ type: 'clear' });

        expect(mockLogger.warn).toHaveBeenCalledWith('Cannot post message: panel does not exist');
      });
    });

    describe('onMessage', () => {
      it('should set message handler', () => {
        const panel = createConsolePanel(options);
        const handler = vi.fn();

        panel.onMessage(handler);

        // Handler should be stored (we can't directly test this without triggering a message)
        expect(() => panel.onMessage(handler)).not.toThrow();
      });

      it('should call handler when webview sends message', () => {
        const mockWebview = createMockWebview();
        const mockPanel = createMockWebviewPanel(mockWebview);
        let capturedCallback: ((msg: WebviewToExtensionMessage) => void) | undefined;

        mockWebview.onDidReceiveMessage = vi.fn((callback) => {
          capturedCallback = callback;
          return { dispose: vi.fn() };
        });

        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        const handler = vi.fn();
        panel.onMessage(handler);
        panel.show();

        // Simulate message from webview
        const message: WebviewToExtensionMessage = { type: 'evaluate', code: '1 + 1' };
        capturedCallback?.(message);

        expect(handler).toHaveBeenCalledWith(message);
      });
    });

    describe('dispose', () => {
      it('should dispose the panel', () => {
        const mockPanel = createMockWebviewPanel();
        mockVscodeApi = createMockVscodeApi(mockPanel);
        options = {
          ...options,
          vscodeApi: mockVscodeApi as unknown as CreateConsolePanelOptions['vscodeApi'],
        };

        const panel = createConsolePanel(options);
        panel.show();
        panel.dispose();

        expect(mockPanel.dispose).toHaveBeenCalled();
      });

      it('should log info message', () => {
        const panel = createConsolePanel(options);
        panel.show();
        panel.dispose();

        expect(mockLogger.info).toHaveBeenCalledWith('Console panel manager disposed');
      });

      it('should mark panel as not existing', () => {
        const panel = createConsolePanel(options);
        panel.show();
        panel.dispose();

        expect(panel.exists()).toBe(false);
      });
    });
  });

  describe('message protocol', () => {
    it('should support evaluate message type', () => {
      const message: WebviewToExtensionMessage = {
        type: 'evaluate',
        code: 'console.log("hello")',
      };

      expect(message.type).toBe('evaluate');
      expect(message.code).toBe('console.log("hello")');
    });

    it('should support clear message type', () => {
      const message: WebviewToExtensionMessage = { type: 'clear' };

      expect(message.type).toBe('clear');
    });

    it('should support historyRequest message type', () => {
      const message: WebviewToExtensionMessage = { type: 'historyRequest' };

      expect(message.type).toBe('historyRequest');
    });

    it('should support ready message type', () => {
      const message: WebviewToExtensionMessage = { type: 'ready' };

      expect(message.type).toBe('ready');
    });

    it('should support result message type', () => {
      const message: ExtensionToWebviewMessage = {
        type: 'result',
        code: '1 + 1',
        result: {
          type: 'success',
          value: 2,
          valueType: 'number',
          displayValue: '2',
          durationMs: 1.5,
        },
      };

      expect(message.type).toBe('result');
      expect(message.code).toBe('1 + 1');
      expect(message.result.type).toBe('success');
    });

    it('should support history message type', () => {
      const message: ExtensionToWebviewMessage = {
        type: 'history',
        commands: ['1 + 1', 'const x = 5'],
      };

      expect(message.type).toBe('history');
      expect(message.commands).toEqual(['1 + 1', 'const x = 5']);
    });

    it('should support error message type', () => {
      const message: ExtensionToWebviewMessage = {
        type: 'error',
        message: 'Something went wrong',
      };

      expect(message.type).toBe('error');
      expect(message.message).toBe('Something went wrong');
    });
  });

  describe('createMessageHandler', () => {
    let mockEvaluator: ReplEvaluator;
    let mockHistory: CommandHistory;
    let mockPanel: ReturnType<typeof createConsolePanel>;
    let mockLogger: Logger;

    beforeEach(() => {
      mockLogger = createMockLogger();

      mockEvaluator = {
        evaluate: vi.fn(),
        getSession: vi.fn(),
        setActions: vi.fn(),
      };

      mockHistory = {
        add: vi.fn(),
        get: vi.fn(),
        getAll: vi.fn(() => []),
        clear: vi.fn(),
        size: vi.fn(() => 0),
        search: vi.fn(() => []),
      };

      mockPanel = {
        show: vi.fn(),
        hide: vi.fn(),
        isVisible: vi.fn(() => true),
        exists: vi.fn(() => true),
        postMessage: vi.fn().mockResolvedValue(true),
        onMessage: vi.fn(),
        dispose: vi.fn(),
      };
    });

    describe('evaluate message', () => {
      it('should call evaluator with code', async () => {
        const successResult: EvalSuccess = {
          type: 'success',
          value: 2,
          valueType: 'number',
          displayValue: '2',
          durationMs: 1.5,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(
          okAsync(successResult),
        );

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: '1 + 1' });

        // Wait for async handling
        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockEvaluator.evaluate).toHaveBeenCalledWith('1 + 1');
      });

      it('should add code to history on successful evaluation', async () => {
        const successResult: EvalSuccess = {
          type: 'success',
          value: 42,
          valueType: 'number',
          displayValue: '42',
          durationMs: 1.0,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(
          okAsync(successResult),
        );

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: 'const x = 42' });

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockHistory.add).toHaveBeenCalledWith('const x = 42');
      });

      it('should send result message on successful evaluation', async () => {
        const successResult: EvalSuccess = {
          type: 'success',
          value: 'hello',
          valueType: 'string',
          displayValue: '"hello"',
          durationMs: 0.5,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(
          okAsync(successResult),
        );

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: '"hello"' });

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockPanel.postMessage).toHaveBeenCalledWith({
          type: 'result',
          code: '"hello"',
          result: successResult,
        });
      });

      it('should add code to history on failed evaluation', async () => {
        const errorResult: ReplEvalError = {
          type: 'error',
          message: 'ReferenceError: x is not defined',
          durationMs: 0.3,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(errAsync(errorResult));

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: 'x' });

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockHistory.add).toHaveBeenCalledWith('x');
      });

      it('should send error result message on failed evaluation', async () => {
        const errorResult: ReplEvalError = {
          type: 'error',
          message: 'SyntaxError: Unexpected token',
          durationMs: 0.2,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(errAsync(errorResult));

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: '{' });

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockPanel.postMessage).toHaveBeenCalledWith({
          type: 'result',
          code: '{',
          result: errorResult,
        });
      });

      it('should log debug messages during evaluation', async () => {
        const successResult: EvalSuccess = {
          type: 'success',
          value: 1,
          valueType: 'number',
          displayValue: '1',
          durationMs: 0.1,
        };

        (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(
          okAsync(successResult),
        );

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'evaluate', code: '1' });

        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(mockLogger.debug).toHaveBeenCalledWith('Evaluating code', { codeLength: 1 });
        expect(mockLogger.debug).toHaveBeenCalledWith('Evaluation successful', { duration: 0.1 });
      });
    });

    describe('clear message', () => {
      it('should send clear message to panel', () => {
        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'clear' });

        expect(mockPanel.postMessage).toHaveBeenCalledWith({ type: 'clear' });
      });

      it('should log debug message', () => {
        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'clear' });

        expect(mockLogger.debug).toHaveBeenCalledWith('Clearing console');
      });
    });

    describe('historyRequest message', () => {
      it('should send history to panel', () => {
        const commands = ['1 + 1', 'const x = 5', 'x * 2'];
        (mockHistory.getAll as ReturnType<typeof vi.fn>).mockReturnValue(commands);

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'historyRequest' });

        expect(mockPanel.postMessage).toHaveBeenCalledWith({
          type: 'history',
          commands,
        });
      });

      it('should log debug message with history count', () => {
        const commands = ['cmd1', 'cmd2'];
        (mockHistory.getAll as ReturnType<typeof vi.fn>).mockReturnValue(commands);

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'historyRequest' });

        expect(mockLogger.debug).toHaveBeenCalledWith('Sending history', { count: 2 });
      });
    });

    describe('ready message', () => {
      it('should send initial history to panel', () => {
        const commands = ['previous command'];
        (mockHistory.getAll as ReturnType<typeof vi.fn>).mockReturnValue(commands);

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'ready' });

        expect(mockPanel.postMessage).toHaveBeenCalledWith({
          type: 'history',
          commands,
        });
      });

      it('should log debug message', () => {
        (mockHistory.getAll as ReturnType<typeof vi.fn>).mockReturnValue([]);

        const handler = createMessageHandler(mockEvaluator, mockHistory, mockPanel, mockLogger);
        handler({ type: 'ready' });

        expect(mockLogger.debug).toHaveBeenCalledWith('Webview ready, sending history', {
          count: 0,
        });
      });
    });
  });

  describe('createIntegratedConsolePanel', () => {
    let mockVscodeApi: ReturnType<typeof createMockVscodeApi>;
    let mockContext: ExtensionContext;
    let mockLogger: Logger;
    let mockEvaluator: ReplEvaluator;
    let mockHistory: CommandHistory;

    beforeEach(() => {
      mockVscodeApi = createMockVscodeApi();
      mockContext = createMockExtensionContext();
      mockLogger = createMockLogger();

      mockEvaluator = {
        evaluate: vi.fn(),
        getSession: vi.fn(),
        setActions: vi.fn(),
      };

      mockHistory = {
        add: vi.fn(),
        get: vi.fn(),
        getAll: vi.fn(() => []),
        clear: vi.fn(),
        size: vi.fn(() => 0),
        search: vi.fn(() => []),
      };
    });

    it('should create a console panel with message handler wired up', () => {
      const options: CreateIntegratedConsolePanelOptions = {
        vscodeApi: mockVscodeApi as unknown as CreateIntegratedConsolePanelOptions['vscodeApi'],
        extensionContext: mockContext,
        logger: mockLogger,
        evaluator: mockEvaluator,
        history: mockHistory,
      };

      const panel = createIntegratedConsolePanel(options);

      expect(panel).toBeDefined();
      expect(typeof panel.show).toBe('function');
      expect(typeof panel.postMessage).toBe('function');
    });

    it('should handle evaluate messages automatically', async () => {
      const mockWebview = createMockWebview();
      const mockPanel = createMockWebviewPanel(mockWebview);
      let capturedCallback: ((msg: WebviewToExtensionMessage) => void) | undefined;

      mockWebview.onDidReceiveMessage = vi.fn((callback) => {
        capturedCallback = callback;
        return { dispose: vi.fn() };
      });

      mockVscodeApi = createMockVscodeApi(mockPanel);

      const successResult: EvalSuccess = {
        type: 'success',
        value: 42,
        valueType: 'number',
        displayValue: '42',
        durationMs: 1.0,
      };

      (mockEvaluator.evaluate as ReturnType<typeof vi.fn>).mockReturnValue(okAsync(successResult));

      const options: CreateIntegratedConsolePanelOptions = {
        vscodeApi: mockVscodeApi as unknown as CreateIntegratedConsolePanelOptions['vscodeApi'],
        extensionContext: mockContext,
        logger: mockLogger,
        evaluator: mockEvaluator,
        history: mockHistory,
      };

      const panel = createIntegratedConsolePanel(options);
      panel.show();

      // Simulate evaluate message from webview
      capturedCallback?.({ type: 'evaluate', code: '21 * 2' });

      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(mockEvaluator.evaluate).toHaveBeenCalledWith('21 * 2');
      expect(mockHistory.add).toHaveBeenCalledWith('21 * 2');
    });

    it('should handle history request messages automatically', () => {
      const mockWebview = createMockWebview();
      const mockPanel = createMockWebviewPanel(mockWebview);
      let capturedCallback: ((msg: WebviewToExtensionMessage) => void) | undefined;

      mockWebview.onDidReceiveMessage = vi.fn((callback) => {
        capturedCallback = callback;
        return { dispose: vi.fn() };
      });

      mockVscodeApi = createMockVscodeApi(mockPanel);

      const commands = ['cmd1', 'cmd2'];
      (mockHistory.getAll as ReturnType<typeof vi.fn>).mockReturnValue(commands);

      const options: CreateIntegratedConsolePanelOptions = {
        vscodeApi: mockVscodeApi as unknown as CreateIntegratedConsolePanelOptions['vscodeApi'],
        extensionContext: mockContext,
        logger: mockLogger,
        evaluator: mockEvaluator,
        history: mockHistory,
      };

      const panel = createIntegratedConsolePanel(options);
      panel.show();

      // Simulate history request from webview
      capturedCallback?.({ type: 'historyRequest' });

      expect(mockWebview.postMessage).toHaveBeenCalledWith({
        type: 'history',
        commands,
      });
    });
  });
});
