import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CancellationToken, Disposable } from 'vscode';
import type { ToolLogger } from '../../../src/copilot/logging';
import type {
  ToolDefinition,
  ToolRegistry,
  ToolRegistryOptions,
} from '../../../src/copilot/registration';
import { createRegistryDisposable, createToolRegistry } from '../../../src/copilot/registration';
import type { Logger } from '../../../src/utils/logger';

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
 * Create a mock tool logger
 */
const createMockToolLogger = (): ToolLogger => ({
  logToolCall: vi.fn(),
  logToolResult: vi.fn(),
  logToolError: vi.fn(),
});

/**
 * Create a mock cancellation token
 */
const createMockToken = (): CancellationToken => ({
  isCancellationRequested: false,
  onCancellationRequested: vi.fn() as unknown as CancellationToken['onCancellationRequested'],
});

/**
 * Mock LanguageModelToolResult class
 */
class MockLanguageModelToolResult {
  parts: unknown[];
  constructor(parts: unknown[]) {
    this.parts = parts;
  }
}

/**
 * Mock LanguageModelTextPart class
 */
class MockLanguageModelTextPart {
  type = 'text';
  value: string;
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
    _registeredTools: registeredTools,
    _disposables: disposables,
  };
};

/**
 * Create a mock VS Code API without LM support
 */
const createMockVSCodeWithoutLm = () => ({
  // No lm namespace
});

describe('Copilot Tool Registration', () => {
  describe('createToolRegistry', () => {
    describe('when LM API is available', () => {
      let mockVSCode: ReturnType<typeof createMockVSCodeWithLm>;
      let mockLogger: Logger;
      let mockToolLogger: ToolLogger;
      let registry: ToolRegistry;

      beforeEach(() => {
        mockVSCode = createMockVSCodeWithLm();
        mockLogger = createMockLogger();
        mockToolLogger = createMockToolLogger();

        // Set up global mocks for VS Code classes
        (global as Record<string, unknown>).vscode = mockVSCode;

        registry = createToolRegistry({
          vscode: mockVSCode as unknown as ToolRegistryOptions['vscode'],
          logger: mockLogger,
          toolLogger: mockToolLogger,
        });
      });

      it('should report LM API as available', () => {
        expect(registry.isAvailable()).toBe(true);
      });

      it('should log initialization message', () => {
        expect(mockLogger.info).toHaveBeenCalledWith(
          expect.stringContaining('LM API is available'),
        );
      });

      it('should start with zero registered tools', () => {
        expect(registry.registeredCount()).toBe(0);
      });

      describe('registerTool', () => {
        const testDefinition: ToolDefinition = {
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code in the REPL',
          inputSchema: {
            type: 'object',
            properties: {
              code: { type: 'string' },
            },
            required: ['code'],
          },
          handler: vi.fn().mockResolvedValue({ success: true, result: 42 }),
        };

        it('should register a tool successfully', () => {
          const result = registry.registerTool(testDefinition);

          expect(result).toBe(true);
          expect(mockVSCode.lm.registerTool).toHaveBeenCalledWith(
            'pilot_repl_evaluate',
            expect.any(Object),
          );
        });

        it('should increment registered count', () => {
          registry.registerTool(testDefinition);
          expect(registry.registeredCount()).toBe(1);
        });

        it('should log debug message on successful registration', () => {
          registry.registerTool(testDefinition);
          expect(mockLogger.debug).toHaveBeenCalledWith(
            expect.stringContaining('pilot_repl_evaluate'),
          );
        });

        it('should handle registration errors gracefully', () => {
          mockVSCode.lm.registerTool.mockImplementationOnce(() => {
            throw new Error('Registration failed');
          });

          const result = registry.registerTool(testDefinition);

          expect(result).toBe(false);
          expect(mockLogger.error).toHaveBeenCalledWith(
            expect.stringContaining('Failed to register tool'),
          );
        });
      });

      describe('registerTools', () => {
        const definitions: ToolDefinition[] = [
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
            name: 'pilot_listScripts',
            description: 'List scripts',
            inputSchema: {},
            handler: vi.fn().mockResolvedValue({ success: true, scripts: [] }),
          },
        ];

        it('should register multiple tools', () => {
          const count = registry.registerTools(definitions);

          expect(count).toBe(3);
          expect(registry.registeredCount()).toBe(3);
        });

        it('should log summary message', () => {
          registry.registerTools(definitions);

          expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('3/3'));
        });

        it('should continue registering if one fails', () => {
          mockVSCode.lm.registerTool.mockImplementationOnce(() => {
            throw new Error('First failed');
          });

          const count = registry.registerTools(definitions);

          expect(count).toBe(2);
          expect(registry.registeredCount()).toBe(2);
        });
      });

      describe('dispose', () => {
        it('should dispose all registered tools', () => {
          registry.registerTool({
            name: 'pilot_repl_evaluate',
            description: 'Evaluate code',
            inputSchema: {},
            handler: vi.fn().mockResolvedValue({ success: true }),
          });

          registry.registerTool({
            name: 'pilot_repl_clear',
            description: 'Clear REPL',
            inputSchema: {},
            handler: vi.fn().mockResolvedValue({ success: true }),
          });

          registry.dispose();

          expect(registry.registeredCount()).toBe(0);
          for (const disposable of mockVSCode._disposables) {
            expect(disposable.dispose).toHaveBeenCalled();
          }
        });

        it('should log disposal message', () => {
          registry.dispose();
          expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('Disposed'));
        });
      });

      describe('tool invocation', () => {
        it('should call handler and log tool call', async () => {
          const handler = vi.fn().mockResolvedValue({ success: true, value: 42 });
          const definition: ToolDefinition = {
            name: 'pilot_execute',
            description: 'Execute code',
            inputSchema: {},
            handler,
          };

          registry.registerTool(definition);

          // Get the registered tool
          const registeredTool = mockVSCode._registeredTools.get('pilot_execute') as {
            invoke: (options: { input: unknown }, token: CancellationToken) => Promise<unknown>;
          };

          const token = createMockToken();
          await registeredTool.invoke({ input: { code: 'test' } }, token);

          expect(handler).toHaveBeenCalledWith({ code: 'test' }, token);
          expect(mockToolLogger.logToolCall).toHaveBeenCalledWith('pilot_execute', {
            code: 'test',
          });
          expect(mockToolLogger.logToolResult).toHaveBeenCalled();
        });

        it('should log tool error on handler failure', async () => {
          const handler = vi.fn().mockRejectedValue(new Error('Handler failed'));
          const definition: ToolDefinition = {
            name: 'pilot_runScript',
            description: 'Run script',
            inputSchema: {},
            handler,
          };

          registry.registerTool(definition);

          const registeredTool = mockVSCode._registeredTools.get('pilot_runScript') as {
            invoke: (options: { input: unknown }, token: CancellationToken) => Promise<unknown>;
          };

          const token = createMockToken();
          await registeredTool.invoke({ input: {} }, token);

          expect(mockToolLogger.logToolError).toHaveBeenCalledWith(
            'pilot_runScript',
            expect.any(Error),
          );
        });

        it('should handle error response from handler', async () => {
          const handler = vi.fn().mockResolvedValue({ success: false, error: 'Script not found' });
          const definition: ToolDefinition = {
            name: 'pilot_readScript',
            description: 'Read script',
            inputSchema: {},
            handler,
          };

          registry.registerTool(definition);

          const registeredTool = mockVSCode._registeredTools.get('pilot_readScript') as {
            invoke: (options: { input: unknown }, token: CancellationToken) => Promise<unknown>;
          };

          const token = createMockToken();
          await registeredTool.invoke({ input: {} }, token);

          expect(mockToolLogger.logToolError).toHaveBeenCalledWith(
            'pilot_readScript',
            'Script not found',
          );
        });
      });
    });

    describe('when LM API is not available', () => {
      let mockVSCode: ReturnType<typeof createMockVSCodeWithoutLm>;
      let mockLogger: Logger;
      let mockToolLogger: ToolLogger;
      let registry: ToolRegistry;

      beforeEach(() => {
        mockVSCode = createMockVSCodeWithoutLm();
        mockLogger = createMockLogger();
        mockToolLogger = createMockToolLogger();

        registry = createToolRegistry({
          vscode: mockVSCode as unknown as ToolRegistryOptions['vscode'],
          logger: mockLogger,
          toolLogger: mockToolLogger,
        });
      });

      it('should report LM API as not available', () => {
        expect(registry.isAvailable()).toBe(false);
      });

      it('should log warning message', () => {
        expect(mockLogger.warn).toHaveBeenCalledWith(expect.stringContaining('not available'));
      });

      it('should return false for registerTool', () => {
        const result = registry.registerTool({
          name: 'pilot_repl_evaluate',
          description: 'Evaluate code',
          inputSchema: {},
          handler: vi.fn().mockResolvedValue({ success: true }),
        });

        expect(result).toBe(false);
      });

      it('should return 0 for registerTools', () => {
        const count = registry.registerTools([
          {
            name: 'pilot_repl_open',
            description: 'Open REPL',
            inputSchema: {},
            handler: vi.fn().mockResolvedValue({ success: true }),
          },
        ]);

        expect(count).toBe(0);
      });

      it('should always return 0 for registeredCount', () => {
        expect(registry.registeredCount()).toBe(0);
      });

      it('should not throw on dispose', () => {
        expect(() => registry.dispose()).not.toThrow();
      });
    });

    describe('edge cases', () => {
      it('should handle undefined vscode object', () => {
        const mockLogger = createMockLogger();
        const mockToolLogger = createMockToolLogger();

        const registry = createToolRegistry({
          vscode: undefined as unknown as ToolRegistryOptions['vscode'],
          logger: mockLogger,
          toolLogger: mockToolLogger,
        });

        expect(registry.isAvailable()).toBe(false);
      });

      it('should handle null lm namespace', () => {
        const mockLogger = createMockLogger();
        const mockToolLogger = createMockToolLogger();

        const registry = createToolRegistry({
          vscode: { lm: null } as unknown as ToolRegistryOptions['vscode'],
          logger: mockLogger,
          toolLogger: mockToolLogger,
        });

        expect(registry.isAvailable()).toBe(false);
      });

      it('should handle lm without registerTool', () => {
        const mockLogger = createMockLogger();
        const mockToolLogger = createMockToolLogger();

        const registry = createToolRegistry({
          vscode: { lm: {} } as unknown as ToolRegistryOptions['vscode'],
          logger: mockLogger,
          toolLogger: mockToolLogger,
        });

        expect(registry.isAvailable()).toBe(false);
      });
    });
  });

  describe('createRegistryDisposable', () => {
    it('should create a disposable that calls registry.dispose', () => {
      const mockRegistry: ToolRegistry = {
        registerTool: vi.fn(),
        registerTools: vi.fn(),
        isAvailable: vi.fn(),
        registeredCount: vi.fn(),
        dispose: vi.fn(),
      };

      const disposable = createRegistryDisposable(mockRegistry);
      disposable.dispose();

      expect(mockRegistry.dispose).toHaveBeenCalled();
    });
  });

  describe('ToolRegistry immutability', () => {
    it('should return a frozen object', () => {
      const mockVSCode = createMockVSCodeWithLm();
      const mockLogger = createMockLogger();
      const mockToolLogger = createMockToolLogger();

      const registry = createToolRegistry({
        vscode: mockVSCode as unknown as ToolRegistryOptions['vscode'],
        logger: mockLogger,
        toolLogger: mockToolLogger,
      });

      expect(Object.isFrozen(registry)).toBe(true);
    });

    it('should return a frozen no-op registry', () => {
      const mockLogger = createMockLogger();
      const mockToolLogger = createMockToolLogger();

      const registry = createToolRegistry({
        vscode: {} as unknown as ToolRegistryOptions['vscode'],
        logger: mockLogger,
        toolLogger: mockToolLogger,
      });

      expect(Object.isFrozen(registry)).toBe(true);
    });
  });
});
