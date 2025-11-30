import { beforeEach, describe, expect, it } from 'vitest';
import { createReplSession, type ReplSessionState } from '../../../src/repl/session';

describe('REPL Session', () => {
  describe('createReplSession', () => {
    it('should create a session with unique ID', () => {
      const session = createReplSession();

      expect(session.id).toBeDefined();
      expect(typeof session.id).toBe('string');
      expect(session.id.startsWith('pilot-repl-')).toBe(true);
    });

    it('should create different IDs for different sessions', () => {
      const session1 = createReplSession();
      const session2 = createReplSession();

      expect(session1.id).not.toBe(session2.id);
    });

    it('should use provided ID when specified', () => {
      const session = createReplSession({ id: 'custom-session-id' });

      expect(session.id).toBe('custom-session-id');
    });

    it('should set start time to current time', () => {
      const before = Date.now();
      const session = createReplSession();
      const after = Date.now();

      expect(session.startTime).toBeGreaterThanOrEqual(before);
      expect(session.startTime).toBeLessThanOrEqual(after);
    });

    it('should initialize evaluation count to 0', () => {
      const session = createReplSession();

      expect(session.evaluationCount).toBe(0);
    });

    it('should initialize with provided initial variables', () => {
      const session = createReplSession({
        initialVariables: {
          x: 42,
          name: 'test',
        },
      });

      expect(session.getVariable('x')).toBe(42);
      expect(session.getVariable('name')).toBe('test');
      expect(session.listVariables()).toEqual(['x', 'name']);
    });
  });

  describe('variable management', () => {
    let session: ReplSessionState;

    beforeEach(() => {
      session = createReplSession();
    });

    describe('getVariable', () => {
      it('should return undefined for non-existent variable', () => {
        expect(session.getVariable('nonexistent')).toBeUndefined();
      });

      it('should return stored value for existing variable', () => {
        session.setVariable('x', 42);
        expect(session.getVariable('x')).toBe(42);
      });
    });

    describe('setVariable', () => {
      it('should store primitive values', () => {
        session.setVariable('num', 123);
        session.setVariable('str', 'hello');
        session.setVariable('bool', true);
        session.setVariable('nil', null);

        expect(session.getVariable('num')).toBe(123);
        expect(session.getVariable('str')).toBe('hello');
        expect(session.getVariable('bool')).toBe(true);
        expect(session.getVariable('nil')).toBe(null);
      });

      it('should store objects and arrays', () => {
        const obj = { a: 1, b: 2 };
        const arr = [1, 2, 3];

        session.setVariable('obj', obj);
        session.setVariable('arr', arr);

        expect(session.getVariable('obj')).toEqual({ a: 1, b: 2 });
        expect(session.getVariable('arr')).toEqual([1, 2, 3]);
      });

      it('should store functions', () => {
        const fn = () => 42;
        session.setVariable('fn', fn);

        const stored = session.getVariable('fn') as () => number;
        expect(typeof stored).toBe('function');
        expect(stored()).toBe(42);
      });

      it('should overwrite existing variables', () => {
        session.setVariable('x', 1);
        session.setVariable('x', 2);

        expect(session.getVariable('x')).toBe(2);
      });

      it('should persist across multiple method calls', () => {
        session.setVariable('a', 1);
        session.setVariable('b', 2);
        session.setVariable('c', 3);

        expect(session.getVariable('a')).toBe(1);
        expect(session.getVariable('b')).toBe(2);
        expect(session.getVariable('c')).toBe(3);
      });
    });

    describe('listVariables', () => {
      it('should return empty array when no variables', () => {
        expect(session.listVariables()).toEqual([]);
      });

      it('should return all variable names', () => {
        session.setVariable('alpha', 1);
        session.setVariable('beta', 2);
        session.setVariable('gamma', 3);

        const vars = session.listVariables();
        expect(vars).toContain('alpha');
        expect(vars).toContain('beta');
        expect(vars).toContain('gamma');
        expect(vars).toHaveLength(3);
      });

      it('should return readonly array', () => {
        session.setVariable('x', 1);
        const vars = session.listVariables();

        // Readonly at type level - the returned array shouldn't modify internal state
        expect(Array.isArray(vars)).toBe(true);
      });
    });

    describe('hasVariable', () => {
      it('should return false for non-existent variable', () => {
        expect(session.hasVariable('nonexistent')).toBe(false);
      });

      it('should return true for existing variable', () => {
        session.setVariable('x', 42);
        expect(session.hasVariable('x')).toBe(true);
      });

      it('should return true even for undefined values', () => {
        session.setVariable('undef', undefined);
        expect(session.hasVariable('undef')).toBe(true);
      });
    });

    describe('deleteVariable', () => {
      it('should return false when deleting non-existent variable', () => {
        expect(session.deleteVariable('nonexistent')).toBe(false);
      });

      it('should return true and remove existing variable', () => {
        session.setVariable('x', 42);
        expect(session.deleteVariable('x')).toBe(true);
        expect(session.hasVariable('x')).toBe(false);
        expect(session.getVariable('x')).toBeUndefined();
      });

      it('should not affect other variables', () => {
        session.setVariable('a', 1);
        session.setVariable('b', 2);
        session.setVariable('c', 3);

        session.deleteVariable('b');

        expect(session.getVariable('a')).toBe(1);
        expect(session.getVariable('c')).toBe(3);
        expect(session.listVariables()).toEqual(['a', 'c']);
      });
    });
  });

  describe('result history', () => {
    let session: ReplSessionState;

    beforeEach(() => {
      session = createReplSession();
    });

    describe('getResultHistory', () => {
      it('should return empty history initially', () => {
        const history = session.getResultHistory();

        expect(history._).toBeUndefined();
        expect(history.__).toBeUndefined();
        expect(history.___).toBeUndefined();
      });
    });

    describe('pushResult', () => {
      it('should set _ to the pushed value', () => {
        session.pushResult(42);

        const history = session.getResultHistory();
        expect(history._).toBe(42);
      });

      it('should shift previous _ to __', () => {
        session.pushResult(1);
        session.pushResult(2);

        const history = session.getResultHistory();
        expect(history._).toBe(2);
        expect(history.__).toBe(1);
      });

      it('should shift __ to ___', () => {
        session.pushResult(1);
        session.pushResult(2);
        session.pushResult(3);

        const history = session.getResultHistory();
        expect(history._).toBe(3);
        expect(history.__).toBe(2);
        expect(history.___).toBe(1);
      });

      it('should discard values beyond ___', () => {
        session.pushResult(1);
        session.pushResult(2);
        session.pushResult(3);
        session.pushResult(4);

        const history = session.getResultHistory();
        expect(history._).toBe(4);
        expect(history.__).toBe(3);
        expect(history.___).toBe(2);
        // 1 is discarded
      });

      it('should track last 3 results correctly', () => {
        for (let i = 1; i <= 10; i++) {
          session.pushResult(i);
        }

        const history = session.getResultHistory();
        expect(history._).toBe(10);
        expect(history.__).toBe(9);
        expect(history.___).toBe(8);
      });

      it('should handle various types', () => {
        session.pushResult({ type: 'object' });
        session.pushResult([1, 2, 3]);
        session.pushResult('string');

        const history = session.getResultHistory();
        expect(history._).toBe('string');
        expect(history.__).toEqual([1, 2, 3]);
        expect(history.___).toEqual({ type: 'object' });
      });

      it('should handle null and undefined', () => {
        session.pushResult(null);
        session.pushResult(undefined);
        session.pushResult(0);

        const history = session.getResultHistory();
        expect(history._).toBe(0);
        expect(history.__).toBeUndefined();
        expect(history.___).toBeNull();
      });
    });
  });

  describe('evaluation count', () => {
    let session: ReplSessionState;

    beforeEach(() => {
      session = createReplSession();
    });

    it('should start at 0', () => {
      expect(session.evaluationCount).toBe(0);
    });

    describe('incrementEvaluationCount', () => {
      it('should increment count by 1', () => {
        session.incrementEvaluationCount();
        expect(session.evaluationCount).toBe(1);
      });

      it('should accumulate across multiple calls', () => {
        session.incrementEvaluationCount();
        session.incrementEvaluationCount();
        session.incrementEvaluationCount();

        expect(session.evaluationCount).toBe(3);
      });
    });
  });

  describe('reset', () => {
    let session: ReplSessionState;

    beforeEach(() => {
      session = createReplSession();
    });

    it('should clear all variables', () => {
      session.setVariable('x', 1);
      session.setVariable('y', 2);

      session.reset();

      expect(session.listVariables()).toEqual([]);
      expect(session.getVariable('x')).toBeUndefined();
      expect(session.getVariable('y')).toBeUndefined();
    });

    it('should clear result history', () => {
      session.pushResult(1);
      session.pushResult(2);
      session.pushResult(3);

      session.reset();

      const history = session.getResultHistory();
      expect(history._).toBeUndefined();
      expect(history.__).toBeUndefined();
      expect(history.___).toBeUndefined();
    });

    it('should reset evaluation count to 0', () => {
      session.incrementEvaluationCount();
      session.incrementEvaluationCount();

      session.reset();

      expect(session.evaluationCount).toBe(0);
    });

    it('should preserve session ID and start time', () => {
      const id = session.id;
      const startTime = session.startTime;

      session.reset();

      expect(session.id).toBe(id);
      expect(session.startTime).toBe(startTime);
    });

    it('should allow normal operation after reset', () => {
      session.setVariable('x', 1);
      session.pushResult(42);
      session.incrementEvaluationCount();

      session.reset();

      // Can use session normally again
      session.setVariable('y', 2);
      session.pushResult(100);
      session.incrementEvaluationCount();

      expect(session.getVariable('y')).toBe(2);
      expect(session.getResultHistory()._).toBe(100);
      expect(session.evaluationCount).toBe(1);
    });
  });

  describe('getSnapshot', () => {
    it('should return current state', () => {
      const session = createReplSession({ id: 'test-snapshot' });

      session.setVariable('x', 42);
      session.setVariable('y', 'hello');
      session.pushResult(1);
      session.pushResult(2);
      session.incrementEvaluationCount();
      session.incrementEvaluationCount();

      const snapshot = session.getSnapshot();

      expect(snapshot.id).toBe('test-snapshot');
      expect(snapshot.startTime).toBe(session.startTime);
      expect(snapshot.evaluationCount).toBe(2);
      expect(snapshot.variables).toEqual({ x: 42, y: 'hello' });
      expect(snapshot.resultHistory._).toBe(2);
      expect(snapshot.resultHistory.__).toBe(1);
      expect(snapshot.resultHistory.___).toBeUndefined();
    });

    it('should return a copy of variables (not reference)', () => {
      const session = createReplSession();
      session.setVariable('x', 1);

      const snapshot1 = session.getSnapshot();

      session.setVariable('x', 2);

      const snapshot2 = session.getSnapshot();

      expect(snapshot1.variables.x).toBe(1);
      expect(snapshot2.variables.x).toBe(2);
    });

    it('should return a copy of result history (not reference)', () => {
      const session = createReplSession();
      session.pushResult(1);

      const snapshot1 = session.getSnapshot();

      session.pushResult(2);

      const snapshot2 = session.getSnapshot();

      expect(snapshot1.resultHistory._).toBe(1);
      expect(snapshot2.resultHistory._).toBe(2);
    });
  });

  describe('session isolation', () => {
    it('should maintain independent state between sessions', () => {
      const session1 = createReplSession();
      const session2 = createReplSession();

      session1.setVariable('x', 'session1');
      session2.setVariable('x', 'session2');

      session1.pushResult(1);
      session2.pushResult(2);

      expect(session1.getVariable('x')).toBe('session1');
      expect(session2.getVariable('x')).toBe('session2');

      expect(session1.getResultHistory()._).toBe(1);
      expect(session2.getResultHistory()._).toBe(2);
    });

    it('should not share state when initial variables are modified', () => {
      const initialVars = { x: 1 };
      const session = createReplSession({ initialVariables: initialVars });

      // Modifying session shouldn't affect original
      session.setVariable('x', 2);
      expect(initialVars.x).toBe(1);

      // Modifying original shouldn't affect session
      initialVars.x = 3;
      expect(session.getVariable('x')).toBe(2);
    });
  });
});
