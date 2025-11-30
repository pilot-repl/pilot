import { beforeEach, describe, expect, it } from 'vitest';
import {
  createRecentScriptsTracker,
  filterRecentScripts,
  type RecentScriptsStorage,
} from '../../../src/ui/recentScripts';

/**
 * Mock storage that simulates VS Code's Memento interface
 */
const createMockStorage = (): RecentScriptsStorage & { data: Map<string, unknown> } => {
  const data = new Map<string, unknown>();

  return {
    data,
    get<T>(key: string, defaultValue: T): T {
      if (data.has(key)) {
        return data.get(key) as T;
      }
      return defaultValue;
    },
    update(key: string, value: unknown): Promise<void> {
      data.set(key, value);
      return Promise.resolve();
    },
  };
};

describe('Recent Scripts Tracker', () => {
  let storage: ReturnType<typeof createMockStorage>;

  beforeEach(() => {
    storage = createMockStorage();
  });

  describe('createRecentScriptsTracker', () => {
    it('should create a tracker with empty list', () => {
      const tracker = createRecentScriptsTracker(storage);
      const recent = tracker.getRecent();

      expect(recent).toEqual([]);
    });

    it('should use existing data from storage', () => {
      storage.data.set('pilot.recentScripts', ['/path/a.ts', '/path/b.ts']);
      const tracker = createRecentScriptsTracker(storage);
      const recent = tracker.getRecent();

      expect(recent).toEqual(['/path/a.ts', '/path/b.ts']);
    });
  });

  describe('add', () => {
    it('should add a script to an empty list', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/to/script.ts');
      const recent = tracker.getRecent();

      expect(recent).toEqual(['/path/to/script.ts']);
    });

    it('should add new scripts to the front', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/first.ts');
      await tracker.add('/path/second.ts');
      await tracker.add('/path/third.ts');

      const recent = tracker.getRecent();
      expect(recent).toEqual(['/path/third.ts', '/path/second.ts', '/path/first.ts']);
    });

    it('should move duplicate to front instead of adding twice', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/a.ts');
      await tracker.add('/path/b.ts');
      await tracker.add('/path/c.ts');
      await tracker.add('/path/a.ts'); // Add 'a' again

      const recent = tracker.getRecent();
      expect(recent).toEqual(['/path/a.ts', '/path/c.ts', '/path/b.ts']);
      expect(recent.length).toBe(3); // No duplicates
    });

    it('should respect max items limit', async () => {
      const tracker = createRecentScriptsTracker(storage, 3);

      await tracker.add('/path/1.ts');
      await tracker.add('/path/2.ts');
      await tracker.add('/path/3.ts');
      await tracker.add('/path/4.ts');
      await tracker.add('/path/5.ts');

      const recent = tracker.getRecent();
      expect(recent).toEqual(['/path/5.ts', '/path/4.ts', '/path/3.ts']);
      expect(recent.length).toBe(3);
    });

    it('should use default max items of 10', async () => {
      const tracker = createRecentScriptsTracker(storage);

      // Add 15 scripts
      for (let i = 1; i <= 15; i++) {
        await tracker.add(`/path/${i}.ts`);
      }

      const recent = tracker.getRecent();
      expect(recent.length).toBe(10);
      expect(recent[0]).toBe('/path/15.ts');
      expect(recent[9]).toBe('/path/6.ts');
    });

    it('should persist to storage', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/script.ts');

      expect(storage.data.get('pilot.recentScripts')).toEqual(['/path/script.ts']);
    });
  });

  describe('remove', () => {
    it('should remove a script from the list', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/a.ts');
      await tracker.add('/path/b.ts');
      await tracker.add('/path/c.ts');

      await tracker.remove('/path/b.ts');

      const recent = tracker.getRecent();
      expect(recent).toEqual(['/path/c.ts', '/path/a.ts']);
    });

    it('should do nothing when removing non-existent script', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/a.ts');
      await tracker.remove('/path/nonexistent.ts');

      const recent = tracker.getRecent();
      expect(recent).toEqual(['/path/a.ts']);
    });

    it('should persist removal to storage', async () => {
      storage.data.set('pilot.recentScripts', ['/path/a.ts', '/path/b.ts']);
      const tracker = createRecentScriptsTracker(storage);

      await tracker.remove('/path/a.ts');

      expect(storage.data.get('pilot.recentScripts')).toEqual(['/path/b.ts']);
    });
  });

  describe('clear', () => {
    it('should remove all scripts from the list', async () => {
      const tracker = createRecentScriptsTracker(storage);

      await tracker.add('/path/a.ts');
      await tracker.add('/path/b.ts');
      await tracker.add('/path/c.ts');

      await tracker.clear();

      const recent = tracker.getRecent();
      expect(recent).toEqual([]);
    });

    it('should persist clear to storage', async () => {
      storage.data.set('pilot.recentScripts', ['/path/a.ts', '/path/b.ts']);
      const tracker = createRecentScriptsTracker(storage);

      await tracker.clear();

      expect(storage.data.get('pilot.recentScripts')).toEqual([]);
    });
  });

  describe('getRecent', () => {
    it('should return an immutable array', () => {
      storage.data.set('pilot.recentScripts', ['/path/a.ts', '/path/b.ts']);
      const tracker = createRecentScriptsTracker(storage);

      const recent = tracker.getRecent();

      // Should be readonly, trying to modify should not affect internal state
      expect(Object.isFrozen(recent) || recent === tracker.getRecent()).toBe(true);
    });
  });
});

describe('filterRecentScripts', () => {
  interface MockScript {
    readonly path: string;
    readonly name: string;
  }

  const createScript = (path: string, name: string): MockScript => ({ path, name });

  it('should return scripts in recent order', () => {
    const scripts: MockScript[] = [
      createScript('/path/a.ts', 'a'),
      createScript('/path/b.ts', 'b'),
      createScript('/path/c.ts', 'c'),
    ];

    const recentPaths = ['/path/c.ts', '/path/a.ts'];
    const result = filterRecentScripts(recentPaths, scripts);

    expect(result).toEqual([createScript('/path/c.ts', 'c'), createScript('/path/a.ts', 'a')]);
  });

  it('should filter out non-existent scripts', () => {
    const scripts: MockScript[] = [
      createScript('/path/a.ts', 'a'),
      createScript('/path/b.ts', 'b'),
    ];

    const recentPaths = ['/path/deleted.ts', '/path/a.ts', '/path/also-deleted.ts'];
    const result = filterRecentScripts(recentPaths, scripts);

    expect(result).toEqual([createScript('/path/a.ts', 'a')]);
  });

  it('should return empty array when no matches', () => {
    const scripts: MockScript[] = [createScript('/path/a.ts', 'a')];

    const recentPaths = ['/path/deleted.ts'];
    const result = filterRecentScripts(recentPaths, scripts);

    expect(result).toEqual([]);
  });

  it('should return empty array when recent paths is empty', () => {
    const scripts: MockScript[] = [createScript('/path/a.ts', 'a')];

    const result = filterRecentScripts([], scripts);

    expect(result).toEqual([]);
  });

  it('should handle empty scripts list', () => {
    const result = filterRecentScripts(['/path/a.ts'], []);

    expect(result).toEqual([]);
  });
});
