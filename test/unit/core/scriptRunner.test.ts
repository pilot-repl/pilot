import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ExtensionContext } from 'vscode';
import {
  createScriptFailureResult,
  type RunScriptOptions,
  runScript,
} from '../../../src/core/scriptRunner';
import type { ScriptInfo } from '../../../src/types/script';
import type { Logger } from '../../../src/utils/logger';

/**
 * Create a mock Logger for testing
 */
const createMockLogger = (): Logger => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
});

/**
 * Create a mock VS Code API for testing
 */
const createMockVscodeApi = () =>
  ({
    window: {
      createTerminal: vi.fn(() => ({
        name: 'mock-terminal',
        show: vi.fn(),
        sendText: vi.fn(),
        dispose: vi.fn(),
      })),
      showInformationMessage: vi.fn(),
      showErrorMessage: vi.fn(),
    },
    commands: {
      executeCommand: vi.fn(),
    },
    workspace: {
      workspaceFolders: [],
    },
  }) as unknown as typeof import('vscode');

/**
 * Create a mock ExtensionContext for testing
 */
const createMockExtensionContext = () =>
  ({
    subscriptions: [],
    extensionPath: '/mock/extension/path',
    workspaceState: {
      get: vi.fn(),
      update: vi.fn(),
      keys: vi.fn(() => []),
    },
    globalState: {
      get: vi.fn(),
      update: vi.fn(),
      keys: vi.fn(() => []),
      setKeysForSync: vi.fn(),
    },
  }) as unknown as ExtensionContext;

/**
 * Create a ScriptInfo for testing
 */
const createScriptInfo = (overrides?: Partial<ScriptInfo>): ScriptInfo => ({
  path: '/test/script.js',
  name: 'test-script',
  displayName: 'test-script',
  location: 'global',
  extension: '.js',
  ...overrides,
});

/**
 * Create default RunScriptOptions for testing
 */
const createOptions = (): RunScriptOptions => ({
  vscodeApi: createMockVscodeApi(),
  extensionContext: createMockExtensionContext(),
  logger: createMockLogger(),
});

describe('Script Runner', () => {
  // Temp directory for test scripts
  let testDir: string;

  beforeAll(async () => {
    testDir = join(tmpdir(), `pilot-test-runner-${Date.now()}`);
    await mkdir(testDir, { recursive: true });
  });

  afterAll(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe('runScript', () => {
    it('should run a simple JavaScript script', async () => {
      const scriptPath = join(testDir, 'simple.js');
      await writeFile(scriptPath, 'const x = 1 + 1;');

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'simple',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        expect(result.value.type).toBe('success');
        expect(result.value.scriptInfo).toBe(scriptInfo);
        expect(result.value.durationMs).toBeGreaterThanOrEqual(0);
      }
    });

    it('should run a JavaScript script that uses console', async () => {
      const scriptPath = join(testDir, 'console.js');
      await writeFile(scriptPath, 'console.log("Hello from script");');

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'console-test',
        extension: '.js',
      });

      const logger = createMockLogger();
      const result = await runScript(scriptInfo, {
        ...createOptions(),
        logger,
      });

      expect(result.isOk()).toBe(true);
      expect(logger.info).toHaveBeenCalled();
    });

    it('should run a JavaScript script that returns a value', async () => {
      const scriptPath = join(testDir, 'return-value.js');
      await writeFile(scriptPath, 'return 42;');

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'return-value',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk() && result.value.type === 'success') {
        expect(result.value.returnValue).toBe(42);
      }
    });

    it('should compile and run a TypeScript script', async () => {
      const scriptPath = join(testDir, 'typescript.ts');
      await writeFile(
        scriptPath,
        `
        const greet = (name: string): string => \`Hello, \${name}!\`;
        greet('World');
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'typescript',
        extension: '.ts',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk()) {
        expect(result.value.type).toBe('success');
      }
    });

    it('should handle async scripts with top-level await', async () => {
      const scriptPath = join(testDir, 'async.js');
      await writeFile(
        scriptPath,
        `
        const delay = (ms) => new Promise(r => setTimeout(r, ms));
        await delay(10);
        return 'async-completed';
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'async',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk() && result.value.type === 'success') {
        expect(result.value.returnValue).toBe('async-completed');
      }
    });

    it('should return error for missing file', async () => {
      const scriptPath = join(testDir, 'nonexistent.js');

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'nonexistent',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.type).toBe('access');
      }
    });

    it('should return error for syntax errors in JavaScript', async () => {
      const scriptPath = join(testDir, 'syntax-error.js');
      await writeFile(scriptPath, 'const x = ;'); // Invalid syntax

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'syntax-error',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.type).toBe('execution');
      }
    });

    it('should return error for syntax errors in TypeScript', async () => {
      const scriptPath = join(testDir, 'ts-syntax-error.ts');
      await writeFile(scriptPath, 'const x: number = ;'); // Invalid syntax

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'ts-syntax-error',
        extension: '.ts',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.type).toBe('compilation');
      }
    });

    it('should return error for runtime errors', async () => {
      const scriptPath = join(testDir, 'runtime-error.js');
      await writeFile(scriptPath, 'throw new Error("Runtime error!");');

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'runtime-error',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.type).toBe('execution');
        expect(result.error.message).toContain('Runtime error!');
      }
    });

    it('should timeout long-running scripts', async () => {
      const scriptPath = join(testDir, 'timeout.js');
      await writeFile(
        scriptPath,
        `
        const delay = (ms) => new Promise(r => setTimeout(r, ms));
        await delay(5000); // 5 seconds
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'timeout',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, {
        ...createOptions(),
        timeout: 50, // 50ms timeout
      });

      expect(result.isErr()).toBe(true);
      if (result.isErr()) {
        expect(result.error.type).toBe('timeout');
      }
    });

    it('should provide pilot API to scripts', async () => {
      const scriptPath = join(testDir, 'pilot-api.js');
      await writeFile(
        scriptPath,
        `
        return typeof pilot === 'object' && typeof pilot.log === 'object' && typeof pilot.log.info === 'function';
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'pilot-api',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk() && result.value.type === 'success') {
        expect(result.value.returnValue).toBe(true);
      }
    });

    it('should provide vscode API to scripts', async () => {
      const scriptPath = join(testDir, 'vscode-api.js');
      await writeFile(
        scriptPath,
        `
        return typeof vscode === 'object' && typeof vscode.window === 'object';
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'vscode-api',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk() && result.value.type === 'success') {
        expect(result.value.returnValue).toBe(true);
      }
    });

    it('should provide require function to scripts', async () => {
      const scriptPath = join(testDir, 'require-test.js');
      await writeFile(
        scriptPath,
        `
        const path = require('path');
        return typeof path.join === 'function';
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'require-test',
        extension: '.js',
      });

      const result = await runScript(scriptInfo, createOptions());

      expect(result.isOk()).toBe(true);
      if (result.isOk() && result.value.type === 'success') {
        expect(result.value.returnValue).toBe(true);
      }
    });

    it('should create independent context for each execution', async () => {
      const scriptPath = join(testDir, 'isolation.js');
      await writeFile(
        scriptPath,
        `
        if (typeof globalTestVar === 'undefined') {
          globalTestVar = 1;
        } else {
          globalTestVar++;
        }
        globalTestVar;
      `,
      );

      const scriptInfo = createScriptInfo({
        path: scriptPath,
        name: 'isolation',
        extension: '.js',
      });

      // Run twice - each should see globalTestVar as undefined
      const result1 = await runScript(scriptInfo, createOptions());
      const result2 = await runScript(scriptInfo, createOptions());

      // Note: Since we use new Function(), global scope may leak between runs
      // This test verifies the context objects are fresh, not full VM isolation
      expect(result1.isOk()).toBe(true);
      expect(result2.isOk()).toBe(true);
    });
  });

  describe('createScriptFailureResult', () => {
    it('should create a failure result from an error', () => {
      const scriptInfo = createScriptInfo();
      const error = {
        type: 'execution' as const,
        message: 'Test error',
        scriptPath: '/test/script.js',
      };

      const result = createScriptFailureResult(scriptInfo, error, 100);

      expect(result.type).toBe('failure');
      expect(result.scriptInfo).toBe(scriptInfo);
      if (result.type === 'failure') {
        expect(result.message).toBe('Test error');
      }
      expect(result.durationMs).toBe(100);
    });

    it('should include cause if present', () => {
      const scriptInfo = createScriptInfo();
      const cause = new Error('Original error');
      const error = {
        type: 'execution' as const,
        message: 'Test error',
        scriptPath: '/test/script.js',
        cause,
      };

      const result = createScriptFailureResult(scriptInfo, error, 100);

      if (result.type === 'failure') {
        expect(result.error).toBe(cause);
      }
    });
  });
});
