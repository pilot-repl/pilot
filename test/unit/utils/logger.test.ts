import { describe, expect, it } from 'vitest';
import {
  createLogger,
  createLoggerWithContext,
  createScopedLogger,
  type OutputChannel,
} from '../../../src/utils/logger';

/**
 * Create a mock output channel for testing
 */
const createMockOutputChannel = (): OutputChannel & { lines: string[] } => {
  const lines: string[] = [];
  return {
    lines,
    appendLine: (value: string) => {
      lines.push(value);
    },
  };
};

/**
 * Create a fixed timestamp formatter for deterministic tests
 */
const createFixedTimestamp = (timestamp: string) => () => timestamp;

describe('Logger Utilities', () => {
  describe('createLogger', () => {
    it('should create a logger with all log level methods', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel);

      expect(typeof logger.debug).toBe('function');
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.error).toBe('function');
    });

    it('should format messages with timestamp and level', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      logger.info('Test message');

      expect(outputChannel.lines).toHaveLength(1);
      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [INFO] Test message');
    });

    it('should format DEBUG level correctly', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      logger.debug('Debug message');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [DEBUG] Debug message');
    });

    it('should format WARN level correctly', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      logger.warn('Warning message');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [WARN] Warning message');
    });

    it('should format ERROR level correctly', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      logger.error('Error message');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [ERROR] Error message');
    });

    it('should include additional arguments in log output', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      logger.info('User logged in', { userId: 123 }, 'extra info');

      expect(outputChannel.lines[0]).toBe(
        '2024-01-15T10:30:00.000Z [INFO] User logged in {"userId":123} extra info',
      );
    });

    it('should return an immutable logger object', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel);

      expect(Object.isFrozen(logger)).toBe(true);
    });
  });

  describe('Log level filtering', () => {
    it('should log all levels when minLevel is debug', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        minLevel: 'debug',
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');

      expect(outputChannel.lines).toHaveLength(4);
    });

    it('should filter debug when minLevel is info', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        minLevel: 'info',
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');

      expect(outputChannel.lines).toHaveLength(3);
      expect(outputChannel.lines[0]).toContain('[INFO]');
      expect(outputChannel.lines[1]).toContain('[WARN]');
      expect(outputChannel.lines[2]).toContain('[ERROR]');
    });

    it('should filter debug and info when minLevel is warn', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        minLevel: 'warn',
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');

      expect(outputChannel.lines).toHaveLength(2);
      expect(outputChannel.lines[0]).toContain('[WARN]');
      expect(outputChannel.lines[1]).toContain('[ERROR]');
    });

    it('should only log error when minLevel is error', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        minLevel: 'error',
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');

      expect(outputChannel.lines).toHaveLength(1);
      expect(outputChannel.lines[0]).toContain('[ERROR]');
    });

    it('should default to debug level when no minLevel specified', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.debug('Debug message');

      expect(outputChannel.lines).toHaveLength(1);
      expect(outputChannel.lines[0]).toContain('[DEBUG]');
    });
  });

  describe('createScopedLogger', () => {
    it('should prepend scope to messages', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLoggerWithContext(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      const scopedLogger = createScopedLogger(logger, 'Database');
      scopedLogger.info('Connected');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [INFO][Database] Connected');
    });

    it('should create a new immutable logger object', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLoggerWithContext(outputChannel);

      const scopedLogger = createScopedLogger(logger, 'Module');

      expect(scopedLogger).not.toBe(logger);
      expect(Object.isFrozen(scopedLogger)).toBe(true);
    });

    it('should not mutate the parent logger', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLoggerWithContext(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      const scopedLogger = createScopedLogger(logger, 'Scope');

      logger.info('Parent message');
      scopedLogger.info('Scoped message');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [INFO] Parent message');
      expect(outputChannel.lines[1]).toBe('2024-01-15T10:30:00.000Z [INFO][Scope] Scoped message');
    });

    it('should inherit log level filtering from parent', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLoggerWithContext(outputChannel, {
        minLevel: 'warn',
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      const scopedLogger = createScopedLogger(logger, 'Module');

      scopedLogger.debug('Debug');
      scopedLogger.info('Info');
      scopedLogger.warn('Warn');
      scopedLogger.error('Error');

      expect(outputChannel.lines).toHaveLength(2);
      expect(outputChannel.lines[0]).toContain('[WARN]');
      expect(outputChannel.lines[1]).toContain('[ERROR]');
    });

    it('should support nested scopes', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLoggerWithContext(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      const dbLogger = createScopedLogger(logger, 'Database');
      const queryLogger = createScopedLogger(dbLogger, 'Query');

      queryLogger.info('Executing');

      expect(outputChannel.lines[0]).toBe(
        '2024-01-15T10:30:00.000Z [INFO][Database:Query] Executing',
      );
    });

    it('should work with all log levels', () => {
      const outputChannel = createMockOutputChannel();
      const fixedTimestamp = '2024-01-15T10:30:00.000Z';
      const logger = createLoggerWithContext(outputChannel, {
        formatTimestamp: createFixedTimestamp(fixedTimestamp),
      });

      const scopedLogger = createScopedLogger(logger, 'API');

      scopedLogger.debug('Debug');
      scopedLogger.info('Info');
      scopedLogger.warn('Warn');
      scopedLogger.error('Error');

      expect(outputChannel.lines[0]).toContain('[DEBUG][API]');
      expect(outputChannel.lines[1]).toContain('[INFO][API]');
      expect(outputChannel.lines[2]).toContain('[WARN][API]');
      expect(outputChannel.lines[3]).toContain('[ERROR][API]');
    });
  });

  describe('Edge cases', () => {
    it('should handle empty messages', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.info('');

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [INFO] ');
    });

    it('should handle objects that cannot be stringified', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      const circular: { self?: unknown } = {};
      circular.self = circular;

      logger.info('Circular object', circular);

      expect(outputChannel.lines[0]).toContain('[INFO]');
      expect(outputChannel.lines[0]).toContain('Circular object');
    });

    it('should handle undefined and null arguments', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel, {
        formatTimestamp: createFixedTimestamp('2024-01-15T10:30:00.000Z'),
      });

      logger.info('Values:', undefined, null);

      expect(outputChannel.lines[0]).toBe('2024-01-15T10:30:00.000Z [INFO] Values: undefined null');
    });

    it('should use default timestamp formatter when not provided', () => {
      const outputChannel = createMockOutputChannel();
      const logger = createLogger(outputChannel);

      logger.info('Test');

      expect(outputChannel.lines).toHaveLength(1);
      // Should contain ISO date format pattern
      expect(outputChannel.lines[0]).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });
});
