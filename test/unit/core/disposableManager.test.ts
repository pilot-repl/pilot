import { describe, expect, it, vi } from 'vitest';
import type { Disposable } from 'vscode';
import { createDisposableManager } from '../../../src/core/disposableManager';

/**
 * Create a mock disposable for testing
 */
const createMockDisposable = (): Disposable & { disposed: boolean } => {
  const mock = {
    disposed: false,
    dispose: vi.fn(() => {
      mock.disposed = true;
    }),
  };
  return mock;
};

describe('DisposableManager', () => {
  describe('createDisposableManager', () => {
    it('should create a manager with all required methods', () => {
      const manager = createDisposableManager();

      expect(typeof manager.add).toBe('function');
      expect(typeof manager.addMany).toBe('function');
      expect(typeof manager.remove).toBe('function');
      expect(typeof manager.disposeAll).toBe('function');
      expect(typeof manager.toDisposable).toBe('function');
      expect(typeof manager.count).toBe('function');
    });

    it('should return a frozen object', () => {
      const manager = createDisposableManager();

      expect(Object.isFrozen(manager)).toBe(true);
    });
  });

  describe('add', () => {
    it('should track a disposable', () => {
      const manager = createDisposableManager();
      const disposable = createMockDisposable();

      manager.add(disposable);

      expect(manager.count()).toBe(1);
    });

    it('should return the same disposable for chaining', () => {
      const manager = createDisposableManager();
      const disposable = createMockDisposable();

      const result = manager.add(disposable);

      expect(result).toBe(disposable);
    });

    it('should track multiple disposables', () => {
      const manager = createDisposableManager();

      manager.add(createMockDisposable());
      manager.add(createMockDisposable());
      manager.add(createMockDisposable());

      expect(manager.count()).toBe(3);
    });
  });

  describe('addMany', () => {
    it('should add multiple disposables at once', () => {
      const manager = createDisposableManager();
      const disposables = [createMockDisposable(), createMockDisposable(), createMockDisposable()];

      manager.addMany(disposables);

      expect(manager.count()).toBe(3);
    });

    it('should handle empty array', () => {
      const manager = createDisposableManager();

      manager.addMany([]);

      expect(manager.count()).toBe(0);
    });
  });

  describe('remove', () => {
    it('should remove a disposable without disposing it', () => {
      const manager = createDisposableManager();
      const disposable = createMockDisposable();

      manager.add(disposable);
      const removed = manager.remove(disposable);

      expect(removed).toBe(true);
      expect(manager.count()).toBe(0);
      expect(disposable.disposed).toBe(false);
      expect(disposable.dispose).not.toHaveBeenCalled();
    });

    it('should return false when disposable not found', () => {
      const manager = createDisposableManager();
      const disposable = createMockDisposable();

      const removed = manager.remove(disposable);

      expect(removed).toBe(false);
    });

    it('should only remove the specific disposable', () => {
      const manager = createDisposableManager();
      const d1 = createMockDisposable();
      const d2 = createMockDisposable();
      const d3 = createMockDisposable();

      manager.addMany([d1, d2, d3]);
      manager.remove(d2);

      expect(manager.count()).toBe(2);
    });
  });

  describe('disposeAll', () => {
    it('should call dispose on all tracked items', () => {
      const manager = createDisposableManager();
      const d1 = createMockDisposable();
      const d2 = createMockDisposable();
      const d3 = createMockDisposable();

      manager.addMany([d1, d2, d3]);
      manager.disposeAll();

      expect(d1.dispose).toHaveBeenCalledTimes(1);
      expect(d2.dispose).toHaveBeenCalledTimes(1);
      expect(d3.dispose).toHaveBeenCalledTimes(1);
    });

    it('should clear the list after disposing', () => {
      const manager = createDisposableManager();

      manager.addMany([createMockDisposable(), createMockDisposable()]);
      manager.disposeAll();

      expect(manager.count()).toBe(0);
    });

    it('should handle empty list', () => {
      const manager = createDisposableManager();

      expect(() => manager.disposeAll()).not.toThrow();
    });

    it('should continue disposing even if one throws', () => {
      const manager = createDisposableManager();
      const d1 = createMockDisposable();
      const throwingDisposable = {
        dispose: vi.fn(() => {
          throw new Error('Disposal error');
        }),
      };
      const d2 = createMockDisposable();

      manager.add(d1);
      manager.add(throwingDisposable);
      manager.add(d2);

      expect(() => manager.disposeAll()).not.toThrow();
      expect(d1.dispose).toHaveBeenCalled();
      expect(throwingDisposable.dispose).toHaveBeenCalled();
      expect(d2.dispose).toHaveBeenCalled();
    });

    it('should dispose in reverse order (LIFO)', () => {
      const manager = createDisposableManager();
      const order: number[] = [];

      const d1 = { dispose: () => order.push(1) };
      const d2 = { dispose: () => order.push(2) };
      const d3 = { dispose: () => order.push(3) };

      manager.addMany([d1, d2, d3]);
      manager.disposeAll();

      expect(order).toEqual([3, 2, 1]);
    });
  });

  describe('toDisposable', () => {
    it('should return a Disposable object', () => {
      const manager = createDisposableManager();
      const disposable = manager.toDisposable();

      expect(typeof disposable.dispose).toBe('function');
    });

    it('should dispose all items when dispose is called', () => {
      const manager = createDisposableManager();
      const d1 = createMockDisposable();
      const d2 = createMockDisposable();

      manager.addMany([d1, d2]);
      const containerDisposable = manager.toDisposable();

      containerDisposable.dispose();

      expect(d1.disposed).toBe(true);
      expect(d2.disposed).toBe(true);
      expect(manager.count()).toBe(0);
    });

    it('should integrate with VS Code subscriptions pattern', () => {
      const manager = createDisposableManager();
      const mockDisposable = createMockDisposable();

      manager.add(mockDisposable);

      // Simulate VS Code extension context subscriptions
      const subscriptions: Disposable[] = [];
      subscriptions.push(manager.toDisposable());

      // Simulate extension deactivation
      for (const sub of subscriptions) {
        sub.dispose();
      }

      expect(mockDisposable.disposed).toBe(true);
    });
  });

  describe('count', () => {
    it('should return 0 for empty manager', () => {
      const manager = createDisposableManager();

      expect(manager.count()).toBe(0);
    });

    it('should return correct count after additions', () => {
      const manager = createDisposableManager();

      manager.add(createMockDisposable());
      expect(manager.count()).toBe(1);

      manager.add(createMockDisposable());
      expect(manager.count()).toBe(2);
    });

    it('should return correct count after removals', () => {
      const manager = createDisposableManager();
      const d1 = createMockDisposable();

      manager.add(d1);
      manager.add(createMockDisposable());
      manager.remove(d1);

      expect(manager.count()).toBe(1);
    });
  });

  describe('isolation', () => {
    it('should not share state between manager instances', () => {
      const manager1 = createDisposableManager();
      const manager2 = createDisposableManager();

      manager1.add(createMockDisposable());
      manager1.add(createMockDisposable());

      expect(manager1.count()).toBe(2);
      expect(manager2.count()).toBe(0);
    });

    it('should allow disposing one manager without affecting another', () => {
      const manager1 = createDisposableManager();
      const manager2 = createDisposableManager();

      const d1 = createMockDisposable();
      const d2 = createMockDisposable();

      manager1.add(d1);
      manager2.add(d2);

      manager1.disposeAll();

      expect(d1.disposed).toBe(true);
      expect(d2.disposed).toBe(false);
      expect(manager2.count()).toBe(1);
    });
  });
});
