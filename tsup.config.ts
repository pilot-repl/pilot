import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/extension.ts'],
  format: ['cjs'], // VS Code extensions require CommonJS
  target: 'node20',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  dts: false, // We generate declarations separately if needed
  splitting: false, // Single bundle for extension
  treeshake: true,
  minify: false, // Keep readable for debugging; enable for production
  // Only vscode should be external - everything else gets bundled
  external: [
    'vscode', // Provided by VS Code runtime
  ],
  // Explicitly mark our dependencies as NOT external (bundle them)
  noExternal: [
    'pathe',
    'globby',
    'neverthrow',
    'zod',
    'unicorn-magic',
    'fast-glob',
    'merge2',
    '@nodelib/fs.walk',
    '@nodelib/fs.stat',
    '@nodelib/fs.scandir',
    'fastq',
    'reusify',
    'picomatch',
    'run-parallel',
    'queue-microtask',
    'ignore',
    'path-type',
    'slash',
  ],
  esbuildOptions(options) {
    options.bundle = true;
    options.platform = 'node';
    options.mainFields = ['module', 'main'];
  },
  // Banner for extension metadata
  banner: {
    js: '// Pilot - Script Your VS Code\n// https://github.com/pilot-repl/pilot\n',
  },
  // Copy template script files to dist
  onSuccess: async () => {
    const srcDir = join('src', 'templates', 'scripts');
    const destDir = join('dist', 'templates', 'scripts');
    mkdirSync(destDir, { recursive: true });
    cpSync(srcDir, destDir, { recursive: true });
    console.log('✓ Copied template scripts to dist/templates/scripts');
  },
});
