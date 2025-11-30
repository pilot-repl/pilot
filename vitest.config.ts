import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Test file patterns
    include: ['test/unit/**/*.test.ts', 'test/integration/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'test/e2e/**'],

    // Environment
    environment: 'node',

    // Setup files
    setupFiles: ['./test/setup.ts'],

    // TypeScript
    typecheck: {
      enabled: true,
      tsconfig: './tsconfig.test.json',
    },

    // Coverage
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: ['src/extension.ts', 'src/**/*.d.ts', 'src/**/*.test.ts'],
      thresholds: {
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },

    // Globals (describe, it, expect without imports)
    globals: true,

    // Timeouts
    testTimeout: 10000,
    hookTimeout: 10000,

    // Parallelization
    pool: 'threads',
  },
});
