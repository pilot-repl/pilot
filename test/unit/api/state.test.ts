import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createGlobalStateManager, createStateManager } from '../../../src/api/state';

/**
 * Creates a mock Memento storage for testing
 */
const createMockMemento = (): vscode.Memento & {
  setKeysForSync: (keys: readonly string[]) => void;
} => {
  const storage = new Map<string, unknown>();

  return {
    get: vi.fn(<T>(key: string, defaultValue?: T): T | undefined => {
      if (storage.has(key)) {
        return storage.get(key) as T;
      }
      return defaultValue;
    }),
    update: vi.fn(async (key: string, value: unknown): Promise<void> => {
      if (value === undefined) {
        storage.delete(key);
      } else {
        storage.set(key, value);
      }
    }),
    keys: vi.fn((): readonly string[] => {
      return Array.from(storage.keys());
    }),
    setKeysForSync: vi.fn(),
  };
};

describe('createStateManager', () => {
  let mockStorage: ReturnType<typeof createMockMemento>;
  const scope = 'test-script';

  beforeEach(() => {
    mockStorage = createMockMemento();
  });

  describe('get', () => {
    it('should return undefined for missing key', () => {
      const state = createStateManager(mockStorage, scope);
      const result = state.get<string>('nonexistent');
      expect(result).toBeUndefined();
    });

    it('should return default value when key is missing and default is provided', () => {
      const state = createStateManager(mockStorage, scope);
      const result = state.get<number>('missing', 42);
      expect(result).toBe(42);
    });

    it('should return stored value instead of default when key exists', async () => {
      const state = createStateManager(mockStorage, scope);
      await state.set('count', 100);
      const result = state.get<number>('count', 42);
      expect(result).toBe(100);
    });

    it('should use namespaced key for storage', () => {
      const state = createStateManager(mockStorage, scope);
      state.get<string>('myKey');
      expect(mockStorage.get).toHaveBeenCalledWith('pilot.state.test-script.myKey', undefined);
    });
  });

  describe('set', () => {
    it('should set value with namespaced key', async () => {
      const state = createStateManager(mockStorage, scope);
      await state.set('myKey', 'myValue');
      expect(mockStorage.update).toHaveBeenCalledWith('pilot.state.test-script.myKey', 'myValue');
    });

    it('should allow setting complex objects', async () => {
      const state = createStateManager(mockStorage, scope);
      const complexValue = { nested: { data: [1, 2, 3] }, flag: true };
      await state.set('config', complexValue);
      expect(mockStorage.update).toHaveBeenCalledWith(
        'pilot.state.test-script.config',
        complexValue,
      );
    });

    it('should round-trip correctly with get', async () => {
      const state = createStateManager(mockStorage, scope);
      const value = { name: 'test', count: 42 };
      await state.set('data', value);
      const result = state.get<typeof value>('data');
      expect(result).toEqual(value);
    });
  });

  describe('delete', () => {
    it('should remove key from storage', async () => {
      const state = createStateManager(mockStorage, scope);
      await state.set('toDelete', 'value');
      expect(state.get<string>('toDelete')).toBe('value');

      await state.delete('toDelete');
      expect(state.get<string>('toDelete')).toBeUndefined();
    });

    it('should use namespaced key for deletion', async () => {
      const state = createStateManager(mockStorage, scope);
      await state.delete('myKey');
      expect(mockStorage.update).toHaveBeenCalledWith('pilot.state.test-script.myKey', undefined);
    });

    it('should not throw when deleting non-existent key', async () => {
      const state = createStateManager(mockStorage, scope);
      await expect(state.delete('nonexistent')).resolves.toBeUndefined();
    });
  });

  describe('keys', () => {
    it('should return empty array when no keys exist', () => {
      const state = createStateManager(mockStorage, scope);
      const result = state.keys();
      expect(result).toEqual([]);
    });

    it('should list only keys in this scope', async () => {
      const state1 = createStateManager(mockStorage, 'scope1');
      const state2 = createStateManager(mockStorage, 'scope2');

      await state1.set('key1', 'value1');
      await state1.set('key2', 'value2');
      await state2.set('key3', 'value3');

      const keys1 = state1.keys();
      const keys2 = state2.keys();

      expect(keys1).toEqual(['key1', 'key2']);
      expect(keys2).toEqual(['key3']);
    });

    it('should return user keys without namespace prefix', async () => {
      const state = createStateManager(mockStorage, scope);
      await state.set('myKey', 'value');
      const keys = state.keys();
      expect(keys).toContain('myKey');
      expect(keys).not.toContain('pilot.state.test-script.myKey');
    });
  });

  describe('clear', () => {
    it('should remove all keys in this scope', async () => {
      const state = createStateManager(mockStorage, scope) as ReturnType<
        typeof createStateManager
      > & {
        clear: () => Promise<void>;
      };
      await state.set('key1', 'value1');
      await state.set('key2', 'value2');
      await state.set('key3', 'value3');

      expect(state.keys().length).toBe(3);

      await state.clear();

      expect(state.keys()).toEqual([]);
    });

    it('should not affect keys in other scopes', async () => {
      const state1 = createStateManager(mockStorage, 'scope1') as ReturnType<
        typeof createStateManager
      > & {
        clear: () => Promise<void>;
      };
      const state2 = createStateManager(mockStorage, 'scope2');

      await state1.set('key1', 'value1');
      await state2.set('key2', 'value2');

      await state1.clear();

      expect(state1.keys()).toEqual([]);
      expect(state2.keys()).toEqual(['key2']);
    });
  });

  describe('scope isolation', () => {
    it('should not collide between different scopes', async () => {
      const state1 = createStateManager(mockStorage, 'script-a');
      const state2 = createStateManager(mockStorage, 'script-b');

      await state1.set('counter', 10);
      await state2.set('counter', 20);

      expect(state1.get<number>('counter')).toBe(10);
      expect(state2.get<number>('counter')).toBe(20);
    });
  });
});

describe('createGlobalStateManager', () => {
  let mockStorage: ReturnType<typeof createMockMemento>;
  const scope = 'test-global';

  beforeEach(() => {
    mockStorage = createMockMemento();
  });

  it('should include all StateManager methods', () => {
    const globalState = createGlobalStateManager(mockStorage, scope);
    expect(globalState.get).toBeDefined();
    expect(globalState.set).toBeDefined();
    expect(globalState.delete).toBeDefined();
    expect(globalState.keys).toBeDefined();
  });

  it('should provide setKeysForSync method', () => {
    const globalState = createGlobalStateManager(mockStorage, scope);
    expect(globalState.setKeysForSync).toBeDefined();
  });

  it('should call storage.setKeysForSync with namespaced keys', () => {
    const globalState = createGlobalStateManager(mockStorage, scope);
    globalState.setKeysForSync(['pref1', 'pref2']);

    expect(mockStorage.setKeysForSync).toHaveBeenCalledWith([
      'pilot.state.test-global.pref1',
      'pilot.state.test-global.pref2',
    ]);
  });

  it('should work correctly for get/set operations', async () => {
    const globalState = createGlobalStateManager(mockStorage, scope);
    await globalState.set('setting', { theme: 'dark' });
    const result = globalState.get<{ theme: string }>('setting');
    expect(result).toEqual({ theme: 'dark' });
  });
});
