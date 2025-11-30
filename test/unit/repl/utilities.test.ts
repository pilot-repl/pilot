import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type CommandHistory, createCommandHistory } from '../../../src/repl/history';
import { createReplSession, type ReplSessionState } from '../../../src/repl/session';
import {
  createReplUtilities,
  type ReplUtilities,
  type SessionInfo,
} from '../../../src/repl/utilities';
import type { Logger } from '../../../src/utils/logger';

/**
 * Create a mock logger for testing
 */
const createMockLogger = (): Logger & { messages: Array<{ level: string; message: string }> } => {
  const messages: Array<{ level: string; message: string }> = [];
  return {
    messages,
    debug: vi.fn((message: string) => messages.push({ level: 'debug', message })),
    info: vi.fn((message: string) => messages.push({ level: 'info', message })),
    warn: vi.fn((message: string) => messages.push({ level: 'warn', message })),
    error: vi.fn((message: string) => messages.push({ level: 'error', message })),
  };
};

describe('REPL Utilities', () => {
  let session: ReplSessionState;
  let history: CommandHistory;
  let logger: ReturnType<typeof createMockLogger>;
  let $: ReplUtilities;

  beforeEach(() => {
    session = createReplSession({ id: 'test-session' });
    history = createCommandHistory();
    logger = createMockLogger();
    $ = createReplUtilities({ session, history, logger });
  });

  describe('createReplUtilities', () => {
    it('should create a utilities object with all methods', () => {
      expect($.inspect).toBeDefined();
      expect(typeof $.inspect).toBe('function');

      expect($.clear).toBeDefined();
      expect(typeof $.clear).toBe('function');

      expect($.history).toBeDefined();
      expect(typeof $.history).toBe('function');

      expect($.session).toBeDefined();
      expect(typeof $.session).toBe('object');
    });

    it('should return a frozen object', () => {
      expect(Object.isFrozen($)).toBe(true);
    });
  });

  describe('$.inspect', () => {
    it('should format primitive values', () => {
      expect($.inspect(42)).toContain('42');
      expect($.inspect('hello')).toContain('hello');
      expect($.inspect(true)).toContain('true');
      expect($.inspect(null)).toContain('null');
      expect($.inspect(undefined)).toContain('undefined');
    });

    it('should format objects', () => {
      const result = $.inspect({ a: 1, b: 2 });

      expect(result).toContain('a');
      expect(result).toContain('1');
      expect(result).toContain('b');
      expect(result).toContain('2');
    });

    it('should format arrays', () => {
      const result = $.inspect([1, 2, 3]);

      expect(result).toContain('1');
      expect(result).toContain('2');
      expect(result).toContain('3');
    });

    it('should format nested objects with default depth', () => {
      const nested = {
        level1: {
          level2: {
            level3: {
              level4: 'deep',
            },
          },
        },
      };

      const result = $.inspect(nested);

      // Default depth is 2, so level3 should be visible but level4 collapsed
      expect(result).toContain('level1');
      expect(result).toContain('level2');
      expect(result).toContain('level3');
    });

    it('should respect custom depth parameter', () => {
      const nested = {
        l1: {
          l2: {
            l3: {
              l4: {
                l5: 'very deep',
              },
            },
          },
        },
      };

      const shallow = $.inspect(nested, 1);
      const deep = $.inspect(nested, 5);

      // Shallow should not show deep levels
      expect(shallow).toContain('l1');
      expect(shallow).toContain('l2');

      // Deep should show all levels
      expect(deep).toContain('very deep');
    });

    it('should log the formatted output', () => {
      $.inspect({ test: 'value' });

      expect(logger.info).toHaveBeenCalled();
      expect(logger.messages.length).toBeGreaterThan(0);
      expect(logger.messages[0].message).toContain('test');
    });

    it('should return the formatted string', () => {
      const result = $.inspect({ key: 'value' });

      expect(typeof result).toBe('string');
      expect(result).toContain('key');
      expect(result).toContain('value');
    });

    it('should handle functions', () => {
      const fn = function testFunc() {
        return 1;
      };
      const result = $.inspect(fn);

      expect(result).toContain('Function');
    });

    it('should handle circular references', () => {
      const obj: Record<string, unknown> = { a: 1 };
      obj.self = obj;

      // Should not throw
      const result = $.inspect(obj);
      expect(result).toContain('Circular');
    });

    it('should handle symbols', () => {
      const sym = Symbol('test');
      const result = $.inspect(sym);

      expect(result).toContain('Symbol');
      expect(result).toContain('test');
    });

    it('should handle dates', () => {
      const date = new Date('2024-01-01T00:00:00Z');
      const result = $.inspect(date);

      expect(result).toContain('2024');
    });

    it('should handle maps and sets', () => {
      const map = new Map([
        ['a', 1],
        ['b', 2],
      ]);
      const set = new Set([1, 2, 3]);

      expect($.inspect(map)).toContain('Map');
      expect($.inspect(set)).toContain('Set');
    });
  });

  describe('$.clear', () => {
    it('should log a clear message', () => {
      $.clear();

      expect(logger.info).toHaveBeenCalled();
      expect(logger.messages.some((m) => m.message.includes('Clear'))).toBe(true);
    });

    it('should be idempotent', () => {
      $.clear();
      $.clear();
      $.clear();

      // Should have logged 3 clear messages
      const clearMessages = logger.messages.filter((m) => m.message.includes('Clear'));
      expect(clearMessages.length).toBe(3);
    });
  });

  describe('$.history', () => {
    it('should return empty array when no history', () => {
      const result = $.history();

      expect(result).toEqual([]);
    });

    it('should return command history', () => {
      history.add('command 1');
      history.add('command 2');
      history.add('command 3');

      const result = $.history();

      expect(result).toHaveLength(3);
      expect(result).toContain('command 1');
      expect(result).toContain('command 2');
      expect(result).toContain('command 3');
    });

    it('should return most recent first', () => {
      history.add('first');
      history.add('second');
      history.add('third');

      const result = $.history();

      expect(result[0]).toBe('third');
      expect(result[1]).toBe('second');
      expect(result[2]).toBe('first');
    });

    it('should return readonly array', () => {
      history.add('command');

      const result1 = $.history();
      const result2 = $.history();

      // Should be different array instances
      expect(result1).not.toBe(result2);
    });

    it('should reflect current history state', () => {
      expect($.history()).toHaveLength(0);

      history.add('new command');
      expect($.history()).toHaveLength(1);

      history.clear();
      expect($.history()).toHaveLength(0);
    });
  });

  describe('$.session', () => {
    it('should return session id', () => {
      expect($.session.id).toBe('test-session');
    });

    it('should return session start time', () => {
      expect($.session.startedAt).toBeDefined();
      expect(typeof $.session.startedAt).toBe('number');
      expect($.session.startedAt).toBeGreaterThan(0);
    });

    it('should return evaluation count', () => {
      expect($.session.evaluationCount).toBe(0);

      session.incrementEvaluationCount();
      expect($.session.evaluationCount).toBe(1);

      session.incrementEvaluationCount();
      expect($.session.evaluationCount).toBe(2);
    });

    it('should return variable names', () => {
      expect($.session.variables).toEqual([]);

      session.setVariable('x', 1);
      session.setVariable('y', 2);

      expect($.session.variables).toContain('x');
      expect($.session.variables).toContain('y');
      expect($.session.variables).toHaveLength(2);
    });

    it('should return fresh snapshot each access', () => {
      session.setVariable('a', 1);
      const info1 = $.session;

      session.setVariable('b', 2);
      const info2 = $.session;

      expect(info1.variables).toHaveLength(1);
      expect(info2.variables).toHaveLength(2);
    });

    it('should have correct SessionInfo shape', () => {
      const info: SessionInfo = $.session;

      expect(info).toHaveProperty('id');
      expect(info).toHaveProperty('startedAt');
      expect(info).toHaveProperty('evaluationCount');
      expect(info).toHaveProperty('variables');
    });

    it('should reflect session reset', () => {
      session.setVariable('x', 1);
      session.incrementEvaluationCount();

      expect($.session.variables).toContain('x');
      expect($.session.evaluationCount).toBe(1);

      session.reset();

      expect($.session.variables).toEqual([]);
      expect($.session.evaluationCount).toBe(0);
    });
  });

  describe('immutability', () => {
    it('should not allow modifying $.session directly', () => {
      const sessionInfo = $.session;

      // TypeScript prevents this, but verify at runtime
      expect(() => {
        (sessionInfo as unknown as Record<string, unknown>).id = 'modified';
      }).not.toThrow(); // Object itself isn't frozen

      // But changes don't affect the source
      expect($.session.id).toBe('test-session');
    });

    it('should not allow modifying $.session.variables', () => {
      session.setVariable('original', 1);

      const vars = $.session.variables as string[];
      vars.push('injected');

      // Original should be unchanged
      expect($.session.variables).not.toContain('injected');
      expect($.session.variables).toHaveLength(1);
    });

    it('should not allow modifying history result', () => {
      history.add('original');

      const historyResult = $.history() as string[];
      historyResult.push('injected');

      // Original should be unchanged
      expect($.history()).not.toContain('injected');
      expect($.history()).toHaveLength(1);
    });
  });

  describe('edge cases', () => {
    it('should handle empty session', () => {
      expect($.session.evaluationCount).toBe(0);
      expect($.session.variables).toEqual([]);
    });

    it('should handle inspect with depth 0', () => {
      const nested = { a: { b: { c: 1 } } };
      const result = $.inspect(nested, 0);

      expect(result).toContain('[Object]');
    });

    it('should handle inspect with very large depth', () => {
      const nested = { a: { b: { c: { d: { e: 'deep' } } } } };
      const result = $.inspect(nested, 100);

      expect(result).toContain('deep');
    });

    it('should handle undefined and null in inspect', () => {
      expect($.inspect(undefined)).toContain('undefined');
      expect($.inspect(null)).toContain('null');
    });

    it('should work with fresh session and history', () => {
      const freshSession = createReplSession();
      const freshHistory = createCommandHistory();
      const freshLogger = createMockLogger();

      const fresh$ = createReplUtilities({
        session: freshSession,
        history: freshHistory,
        logger: freshLogger,
      });

      expect(fresh$.history()).toEqual([]);
      expect(fresh$.session.evaluationCount).toBe(0);
    });
  });

  describe('independence', () => {
    it('should maintain separate state between instances', () => {
      const session1 = createReplSession({ id: 'session-1' });
      const session2 = createReplSession({ id: 'session-2' });
      const history1 = createCommandHistory();
      const history2 = createCommandHistory();

      const $1 = createReplUtilities({ session: session1, history: history1, logger });
      const $2 = createReplUtilities({ session: session2, history: history2, logger });

      session1.setVariable('x', 1);
      history1.add('cmd1');

      session2.setVariable('y', 2);
      history2.add('cmd2');

      expect($1.session.id).toBe('session-1');
      expect($2.session.id).toBe('session-2');
      expect($1.session.variables).toContain('x');
      expect($2.session.variables).toContain('y');
      expect($1.history()).toContain('cmd1');
      expect($2.history()).toContain('cmd2');
    });
  });
});
