import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createToolLogger } from '../../../src/copilot/logging';
import type { CopilotToolName } from '../../../src/copilot/types';
import type { OutputChannel } from '../../../src/utils/logger';
import { createLoggerWithContext } from '../../../src/utils/logger';

/**
 * Create a mock output channel for testing
 */
const createMockOutputChannel = (): OutputChannel & { lines: string[] } => {
  const lines: string[] = [];
  return {
    lines,
    appendLine: vi.fn((value: string) => {
      lines.push(value);
    }),
  };
};

describe('Copilot Tool Logger', () => {
  describe('createToolLogger', () => {
    let mockChannel: OutputChannel & { lines: string[] };

    beforeEach(() => {
      mockChannel = createMockOutputChannel();
    });

    describe('when enabled', () => {
      it('should log tool calls with input', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolCall('pilot_repl_evaluate', { code: 'const x = 1' });

        expect(mockChannel.lines.length).toBe(1);
        expect(mockChannel.lines[0]).toContain('[INFO]');
        expect(mockChannel.lines[0]).toContain('[Copilot]');
        expect(mockChannel.lines[0]).toContain('pilot_repl_evaluate called with:');
        expect(mockChannel.lines[0]).toContain('"code":"const x = 1"');
      });

      it('should log tool results with duration', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolResult('pilot_listScripts', { success: true, count: 5 }, 15);

        expect(mockChannel.lines.length).toBe(1);
        expect(mockChannel.lines[0]).toContain('[INFO]');
        expect(mockChannel.lines[0]).toContain('[Copilot]');
        expect(mockChannel.lines[0]).toContain('pilot_listScripts completed in 15ms');
        expect(mockChannel.lines[0]).toContain('"success":true');
      });

      it('should log tool errors', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolError('pilot_runScript', new Error('Script not found'));

        expect(mockChannel.lines.length).toBe(1);
        expect(mockChannel.lines[0]).toContain('[ERROR]');
        expect(mockChannel.lines[0]).toContain('[Copilot]');
        expect(mockChannel.lines[0]).toContain('pilot_runScript failed: Script not found');
      });

      it('should format sub-millisecond durations', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolResult('pilot_repl_clear', { success: true }, 0.5);

        expect(mockChannel.lines[0]).toContain('completed in <1ms');
      });

      it('should format durations over 1 second', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolResult('pilot_execute', { success: true }, 2500);

        expect(mockChannel.lines[0]).toContain('completed in 2.50s');
      });

      it('should handle undefined input', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolCall('pilot_repl_open', undefined);

        expect(mockChannel.lines[0]).toContain('called with: undefined');
      });

      it('should handle null input', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolCall('pilot_repl_close', null);

        expect(mockChannel.lines[0]).toContain('called with: null');
      });

      it('should handle string error messages', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolError('pilot_deleteScript', 'Permission denied');

        expect(mockChannel.lines[0]).toContain('pilot_deleteScript failed: Permission denied');
      });

      it('should truncate very long strings in input', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        const longCode = 'x'.repeat(500);
        toolLogger.logToolCall('pilot_repl_evaluate', { code: longCode });

        // Should be truncated to 200 chars with ...
        expect(mockChannel.lines[0]).toContain('...');
        expect(mockChannel.lines[0].length).toBeLessThan(1000);
      });

      it('should truncate very long objects in output', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        const largeOutput = { data: 'x'.repeat(1000) };
        toolLogger.logToolResult('pilot_execute', largeOutput, 10);

        // Should be truncated
        expect(mockChannel.lines[0]).toContain('...');
      });
    });

    describe('when disabled', () => {
      it('should not log tool calls', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, false);

        toolLogger.logToolCall('pilot_repl_evaluate', { code: 'const x = 1' });

        expect(mockChannel.lines.length).toBe(0);
      });

      it('should not log tool results', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, false);

        toolLogger.logToolResult('pilot_listScripts', { success: true }, 15);

        expect(mockChannel.lines.length).toBe(0);
      });

      it('should not log tool errors', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, false);

        toolLogger.logToolError('pilot_runScript', new Error('Script not found'));

        expect(mockChannel.lines.length).toBe(0);
      });
    });

    describe('all tool names', () => {
      const toolNames: CopilotToolName[] = [
        'pilot_repl_open',
        'pilot_repl_close',
        'pilot_repl_evaluate',
        'pilot_repl_getState',
        'pilot_repl_clear',
        'pilot_repl_reset',
        'pilot_repl_saveSession',
        'pilot_repl_loadScript',
        'pilot_listScripts',
        'pilot_runScript',
        'pilot_createScript',
        'pilot_readScript',
        'pilot_modifyScript',
        'pilot_deleteScript',
        'pilot_getContext',
        'pilot_execute',
      ];

      it.each(toolNames)('should log %s tool call', (toolName) => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        toolLogger.logToolCall(toolName, {});

        expect(mockChannel.lines[0]).toContain(toolName);
      });
    });

    describe('immutability', () => {
      it('should return a frozen object', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, true);

        expect(Object.isFrozen(toolLogger)).toBe(true);
      });

      it('should return a frozen no-op object when disabled', () => {
        const logger = createLoggerWithContext(mockChannel);
        const toolLogger = createToolLogger(logger, false);

        expect(Object.isFrozen(toolLogger)).toBe(true);
      });
    });
  });
});
