import { describe, expect, it } from 'vitest';

// Sample test to verify test infrastructure works
describe('Test Infrastructure', () => {
  it('should run basic assertions', () => {
    expect(1 + 1).toBe(2);
  });

  it('should handle async tests', async () => {
    const result = await Promise.resolve('success');
    expect(result).toBe('success');
  });

  it('should support array matchers', () => {
    const items = [1, 2, 3];
    expect(items).toHaveLength(3);
    expect(items).toContain(2);
  });

  it('should support object matchers', () => {
    const obj = { name: 'pilot', version: '0.0.1' };
    expect(obj).toMatchObject({ name: 'pilot' });
    expect(obj).toHaveProperty('version');
  });
});
