import { beforeEach, describe, expect, it } from 'vitest';
import { type CommandHistory, createCommandHistory } from '../../../src/repl/history';

describe('Command History', () => {
  describe('createCommandHistory', () => {
    it('should create a history with default options', () => {
      const history = createCommandHistory();

      expect(history.size()).toBe(0);
      expect(history.getAll()).toEqual([]);
    });

    it('should create a history with initial history', () => {
      const history = createCommandHistory({
        initialHistory: ['cmd1', 'cmd2', 'cmd3'],
      });

      expect(history.size()).toBe(3);
      expect(history.getAll()).toEqual(['cmd1', 'cmd2', 'cmd3']);
    });

    it('should truncate initial history to maxSize', () => {
      const history = createCommandHistory({
        maxSize: 2,
        initialHistory: ['cmd1', 'cmd2', 'cmd3', 'cmd4'],
      });

      expect(history.size()).toBe(2);
      expect(history.getAll()).toEqual(['cmd1', 'cmd2']);
    });
  });

  describe('add', () => {
    let history: CommandHistory;

    beforeEach(() => {
      history = createCommandHistory();
    });

    it('should add commands to history', () => {
      history.add('first command');
      history.add('second command');

      expect(history.size()).toBe(2);
    });

    it('should store most recent command at index 0', () => {
      history.add('first');
      history.add('second');
      history.add('third');

      expect(history.get(0)).toBe('third');
      expect(history.get(1)).toBe('second');
      expect(history.get(2)).toBe('first');
    });

    it('should not add empty commands', () => {
      history.add('');
      history.add('   ');
      history.add('\n\t');

      expect(history.size()).toBe(0);
    });

    it('should trim whitespace from commands', () => {
      history.add('  trimmed  ');

      expect(history.get(0)).toBe('trimmed');
    });

    it('should not add duplicate consecutive commands', () => {
      history.add('same command');
      history.add('same command');
      history.add('same command');

      expect(history.size()).toBe(1);
      expect(history.get(0)).toBe('same command');
    });

    it('should add non-consecutive duplicates', () => {
      history.add('command A');
      history.add('command B');
      history.add('command A');

      expect(history.size()).toBe(3);
      expect(history.getAll()).toEqual(['command A', 'command B', 'command A']);
    });

    it('should treat whitespace-trimmed duplicates as consecutive', () => {
      history.add('  command  ');
      history.add('command');

      expect(history.size()).toBe(1);
    });

    it('should respect maxSize limit', () => {
      const smallHistory = createCommandHistory({ maxSize: 3 });

      smallHistory.add('cmd1');
      smallHistory.add('cmd2');
      smallHistory.add('cmd3');
      smallHistory.add('cmd4');
      smallHistory.add('cmd5');

      expect(smallHistory.size()).toBe(3);
      expect(smallHistory.getAll()).toEqual(['cmd5', 'cmd4', 'cmd3']);
    });

    it('should remove oldest commands when exceeding max size', () => {
      const smallHistory = createCommandHistory({ maxSize: 2 });

      smallHistory.add('oldest');
      smallHistory.add('middle');
      smallHistory.add('newest');

      expect(smallHistory.size()).toBe(2);
      expect(smallHistory.get(0)).toBe('newest');
      expect(smallHistory.get(1)).toBe('middle');
      expect(smallHistory.get(2)).toBeUndefined();
    });
  });

  describe('get', () => {
    let history: CommandHistory;

    beforeEach(() => {
      history = createCommandHistory();
      history.add('first');
      history.add('second');
      history.add('third');
    });

    it('should return command at valid index', () => {
      expect(history.get(0)).toBe('third');
      expect(history.get(1)).toBe('second');
      expect(history.get(2)).toBe('first');
    });

    it('should return undefined for negative index', () => {
      expect(history.get(-1)).toBeUndefined();
      expect(history.get(-100)).toBeUndefined();
    });

    it('should return undefined for index beyond size', () => {
      expect(history.get(3)).toBeUndefined();
      expect(history.get(100)).toBeUndefined();
    });

    it('should return undefined for empty history', () => {
      const emptyHistory = createCommandHistory();
      expect(emptyHistory.get(0)).toBeUndefined();
    });
  });

  describe('getAll', () => {
    it('should return empty array for empty history', () => {
      const history = createCommandHistory();
      expect(history.getAll()).toEqual([]);
    });

    it('should return all commands in order (most recent first)', () => {
      const history = createCommandHistory();
      history.add('first');
      history.add('second');
      history.add('third');

      expect(history.getAll()).toEqual(['third', 'second', 'first']);
    });

    it('should return a readonly copy', () => {
      const history = createCommandHistory();
      history.add('command');

      const all1 = history.getAll();
      const all2 = history.getAll();

      // Should be different array instances
      expect(all1).not.toBe(all2);
      // But same content
      expect(all1).toEqual(all2);
    });

    it('should not allow external mutation of history', () => {
      const history = createCommandHistory();
      history.add('command');

      const all = history.getAll() as string[];
      all.push('external');
      all[0] = 'modified';

      // Original history should be unchanged
      expect(history.getAll()).toEqual(['command']);
      expect(history.size()).toBe(1);
    });
  });

  describe('clear', () => {
    it('should remove all commands', () => {
      const history = createCommandHistory();
      history.add('cmd1');
      history.add('cmd2');
      history.add('cmd3');

      history.clear();

      expect(history.size()).toBe(0);
      expect(history.getAll()).toEqual([]);
      expect(history.get(0)).toBeUndefined();
    });

    it('should allow adding new commands after clear', () => {
      const history = createCommandHistory();
      history.add('old');
      history.clear();
      history.add('new');

      expect(history.size()).toBe(1);
      expect(history.get(0)).toBe('new');
    });

    it('should be idempotent on empty history', () => {
      const history = createCommandHistory();
      history.clear();
      history.clear();

      expect(history.size()).toBe(0);
    });
  });

  describe('size', () => {
    it('should return 0 for empty history', () => {
      const history = createCommandHistory();
      expect(history.size()).toBe(0);
    });

    it('should return correct count after additions', () => {
      const history = createCommandHistory();

      history.add('cmd1');
      expect(history.size()).toBe(1);

      history.add('cmd2');
      expect(history.size()).toBe(2);

      history.add('cmd3');
      expect(history.size()).toBe(3);
    });

    it('should not count duplicates', () => {
      const history = createCommandHistory();

      history.add('same');
      history.add('same');
      history.add('same');

      expect(history.size()).toBe(1);
    });

    it('should reflect size after clear', () => {
      const history = createCommandHistory();
      history.add('cmd1');
      history.add('cmd2');
      history.clear();

      expect(history.size()).toBe(0);
    });
  });

  describe('search', () => {
    let history: CommandHistory;

    beforeEach(() => {
      history = createCommandHistory();
      history.add('const x = 1');
      history.add('let y = 2');
      history.add('const z = 3');
      history.add('console.log(x)');
      history.add('function test() {}');
    });

    it('should return all commands for empty query', () => {
      const results = history.search('');

      expect(results).toHaveLength(5);
    });

    it('should find commands containing query (case-insensitive)', () => {
      const results = history.search('const');

      expect(results).toHaveLength(2);
      expect(results).toContain('const z = 3');
      expect(results).toContain('const x = 1');
    });

    it('should be case-insensitive', () => {
      const results1 = history.search('CONST');
      const results2 = history.search('const');
      const results3 = history.search('Const');

      expect(results1).toEqual(results2);
      expect(results2).toEqual(results3);
    });

    it('should return empty array when no matches', () => {
      const results = history.search('nonexistent');

      expect(results).toEqual([]);
    });

    it('should match partial strings', () => {
      const results = history.search('con');

      expect(results).toHaveLength(3);
      expect(results).toContain('const z = 3');
      expect(results).toContain('console.log(x)');
      expect(results).toContain('const x = 1');
    });

    it('should return matches in order (most recent first)', () => {
      const results = history.search('const');

      expect(results[0]).toBe('const z = 3'); // More recent
      expect(results[1]).toBe('const x = 1'); // Older
    });

    it('should return readonly array', () => {
      const results = history.search('const') as string[];
      results.push('modified');

      // Original history should be unchanged
      expect(history.search('const')).toHaveLength(2);
    });
  });

  describe('edge cases', () => {
    it('should handle maxSize of 1', () => {
      const history = createCommandHistory({ maxSize: 1 });

      history.add('first');
      history.add('second');
      history.add('third');

      expect(history.size()).toBe(1);
      expect(history.get(0)).toBe('third');
    });

    it('should handle very large commands', () => {
      const history = createCommandHistory();
      const largeCommand = 'x'.repeat(10000);

      history.add(largeCommand);

      expect(history.get(0)).toBe(largeCommand);
      expect(history.size()).toBe(1);
    });

    it('should handle commands with special characters', () => {
      const history = createCommandHistory();

      history.add('const regex = /\\d+/g');
      history.add("const str = 'hello\\nworld'");
      history.add('const obj = { "key": "value" }');

      expect(history.size()).toBe(3);
      expect(history.get(0)).toBe('const obj = { "key": "value" }');
    });

    it('should handle multi-line commands', () => {
      const history = createCommandHistory();
      const multiLine = `function test() {
        return 1;
      }`;

      history.add(multiLine);

      expect(history.get(0)).toBe(multiLine);
    });

    it('should preserve order with many operations', () => {
      const history = createCommandHistory({ maxSize: 100 });

      for (let i = 0; i < 50; i++) {
        history.add(`command ${i}`);
      }

      expect(history.size()).toBe(50);
      expect(history.get(0)).toBe('command 49');
      expect(history.get(49)).toBe('command 0');
    });
  });

  describe('independence', () => {
    it('should maintain independent state between instances', () => {
      const history1 = createCommandHistory();
      const history2 = createCommandHistory();

      history1.add('in history 1');
      history2.add('in history 2');

      expect(history1.getAll()).toEqual(['in history 1']);
      expect(history2.getAll()).toEqual(['in history 2']);
    });

    it('should not share state with initial history array', () => {
      const initial = ['cmd1', 'cmd2'];
      const history = createCommandHistory({ initialHistory: initial });

      history.add('cmd3');
      history.clear();

      // Original array should be unchanged
      expect(initial).toEqual(['cmd1', 'cmd2']);
    });
  });
});
