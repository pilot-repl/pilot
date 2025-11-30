import { describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { createLifecycleManager } from '../../../src/api/lifecycle';

/**
 * Creates a mock disposable for testing
 */
const createMockDisposable = (): vscode.Disposable => ({
  dispose: vi.fn(),
});

describe('createLifecycleManager', () => {
  it('should create a new lifecycle manager', () => {
    const lifecycle = createLifecycleManager();

    expect(lifecycle).toBeDefined();
    expect(lifecycle.register).toBeTypeOf('function');
    expect(lifecycle.onCleanup).toBeTypeOf('function');
    expect(lifecycle.dispose).toBeTypeOf('function');
    expect(lifecycle.getDisposables).toBeTypeOf('function');
  });

  it('should create independent instances', () => {
    const lifecycle1 = createLifecycleManager();
    const lifecycle2 = createLifecycleManager();

    const disposable = createMockDisposable();
    lifecycle1.register(disposable);

    expect(lifecycle1.getDisposables()).toHaveLength(1);
    expect(lifecycle2.getDisposables()).toHaveLength(0);
  });
});

describe('register', () => {
  it('should track registered disposables', () => {
    const lifecycle = createLifecycleManager();
    const disposable1 = createMockDisposable();
    const disposable2 = createMockDisposable();

    lifecycle.register(disposable1);
    lifecycle.register(disposable2);

    const disposables = lifecycle.getDisposables();
    expect(disposables).toHaveLength(2);
    expect(disposables).toContain(disposable1);
    expect(disposables).toContain(disposable2);
  });

  it('should return a copy of disposables array', () => {
    const lifecycle = createLifecycleManager();
    const disposable = createMockDisposable();

    lifecycle.register(disposable);

    const disposables1 = lifecycle.getDisposables();
    const disposables2 = lifecycle.getDisposables();

    expect(disposables1).not.toBe(disposables2);
    expect(disposables1).toEqual(disposables2);
  });

  it('should dispose immediately if already disposed', async () => {
    const lifecycle = createLifecycleManager();
    await lifecycle.dispose();

    const disposable = createMockDisposable();
    lifecycle.register(disposable);

    expect(disposable.dispose).toHaveBeenCalled();
    expect(lifecycle.getDisposables()).toHaveLength(0);
  });
});

describe('onCleanup', () => {
  it('should track cleanup callbacks', async () => {
    const lifecycle = createLifecycleManager();
    const callback1 = vi.fn();
    const callback2 = vi.fn();

    lifecycle.onCleanup(callback1);
    lifecycle.onCleanup(callback2);

    // Callbacks not called yet
    expect(callback1).not.toHaveBeenCalled();
    expect(callback2).not.toHaveBeenCalled();

    await lifecycle.dispose();

    expect(callback1).toHaveBeenCalled();
    expect(callback2).toHaveBeenCalled();
  });

  it('should call cleanup callback immediately if already disposed', async () => {
    const lifecycle = createLifecycleManager();
    await lifecycle.dispose();

    const callback = vi.fn();
    lifecycle.onCleanup(callback);

    // Wait for microtask
    await Promise.resolve();

    expect(callback).toHaveBeenCalled();
  });
});

describe('dispose', () => {
  it('should dispose all registered disposables', async () => {
    const lifecycle = createLifecycleManager();
    const disposable1 = createMockDisposable();
    const disposable2 = createMockDisposable();
    const disposable3 = createMockDisposable();

    lifecycle.register(disposable1);
    lifecycle.register(disposable2);
    lifecycle.register(disposable3);

    await lifecycle.dispose();

    expect(disposable1.dispose).toHaveBeenCalled();
    expect(disposable2.dispose).toHaveBeenCalled();
    expect(disposable3.dispose).toHaveBeenCalled();
  });

  it('should call all cleanup callbacks', async () => {
    const lifecycle = createLifecycleManager();
    const callback1 = vi.fn();
    const callback2 = vi.fn();

    lifecycle.onCleanup(callback1);
    lifecycle.onCleanup(callback2);

    await lifecycle.dispose();

    expect(callback1).toHaveBeenCalled();
    expect(callback2).toHaveBeenCalled();
  });

  it('should call cleanup callbacks in registration order', async () => {
    const lifecycle = createLifecycleManager();
    const order: number[] = [];

    lifecycle.onCleanup(() => {
      order.push(1);
    });
    lifecycle.onCleanup(() => {
      order.push(2);
    });
    lifecycle.onCleanup(() => {
      order.push(3);
    });

    await lifecycle.dispose();

    expect(order).toEqual([1, 2, 3]);
  });

  it('should call cleanup callbacks before disposing disposables', async () => {
    const lifecycle = createLifecycleManager();
    const events: string[] = [];

    const disposable = {
      dispose: vi.fn(() => {
        events.push('disposed');
      }),
    };

    lifecycle.register(disposable);
    lifecycle.onCleanup(() => {
      events.push('cleanup');
    });

    await lifecycle.dispose();

    expect(events).toEqual(['cleanup', 'disposed']);
  });

  it('should handle async cleanup callbacks', async () => {
    const lifecycle = createLifecycleManager();
    const events: string[] = [];

    lifecycle.onCleanup(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      events.push('async1');
    });

    lifecycle.onCleanup(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      events.push('async2');
    });

    await lifecycle.dispose();

    // Both should complete in order
    expect(events).toEqual(['async1', 'async2']);
  });

  it('should be idempotent (safe to call multiple times)', async () => {
    const lifecycle = createLifecycleManager();
    const disposable = createMockDisposable();
    const callback = vi.fn();

    lifecycle.register(disposable);
    lifecycle.onCleanup(callback);

    await lifecycle.dispose();
    await lifecycle.dispose();
    await lifecycle.dispose();

    expect(disposable.dispose).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should continue disposing even if one disposable throws', async () => {
    const lifecycle = createLifecycleManager();

    const disposable1 = createMockDisposable();
    const disposable2 = {
      dispose: vi.fn(() => {
        throw new Error('Dispose error');
      }),
    };
    const disposable3 = createMockDisposable();

    lifecycle.register(disposable1);
    lifecycle.register(disposable2);
    lifecycle.register(disposable3);

    await lifecycle.dispose();

    expect(disposable1.dispose).toHaveBeenCalled();
    expect(disposable2.dispose).toHaveBeenCalled();
    expect(disposable3.dispose).toHaveBeenCalled();
  });

  it('should continue cleanup even if one callback throws', async () => {
    const lifecycle = createLifecycleManager();
    const callback1 = vi.fn();
    const callback2 = vi.fn(() => {
      throw new Error('Cleanup error');
    });
    const callback3 = vi.fn();

    lifecycle.onCleanup(callback1);
    lifecycle.onCleanup(callback2);
    lifecycle.onCleanup(callback3);

    await lifecycle.dispose();

    expect(callback1).toHaveBeenCalled();
    expect(callback2).toHaveBeenCalled();
    expect(callback3).toHaveBeenCalled();
  });

  it('should clear disposables and callbacks after dispose', async () => {
    const lifecycle = createLifecycleManager();
    const disposable = createMockDisposable();
    const callback = vi.fn();

    lifecycle.register(disposable);
    lifecycle.onCleanup(callback);

    expect(lifecycle.getDisposables()).toHaveLength(1);

    await lifecycle.dispose();

    expect(lifecycle.getDisposables()).toHaveLength(0);
  });
});
