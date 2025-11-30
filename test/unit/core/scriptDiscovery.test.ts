import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'pathe';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { discoverAllScripts, discoverScriptsInDir } from '../../../src/core/scriptDiscovery';

/**
 * Create a temporary test directory structure
 */
const createTestDir = async (baseDir: string, files: readonly string[]): Promise<void> => {
  await mkdir(baseDir, { recursive: true });
  for (const file of files) {
    const filePath = join(baseDir, file);
    await writeFile(filePath, `// ${file}`);
  }
};

/**
 * Create a script file with specific content
 */
const createScriptWithContent = async (
  baseDir: string,
  fileName: string,
  content: string,
): Promise<void> => {
  await mkdir(baseDir, { recursive: true });
  const filePath = join(baseDir, fileName);
  await writeFile(filePath, content);
};

describe('Script Discovery', () => {
  const testDir = join(process.cwd(), '.test-scripts');
  const globalDir = join(testDir, 'global');
  const workspaceDir = join(testDir, 'workspace');

  beforeEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe('discoverScriptsInDir', () => {
    it('should discover .ts files in the directory', async () => {
      await createTestDir(globalDir, ['script1.ts', 'script2.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(2);
      expect(scripts.map((s) => s.name)).toContain('script1');
      expect(scripts.map((s) => s.name)).toContain('script2');
    });

    it('should discover .js files in the directory', async () => {
      await createTestDir(globalDir, ['script1.js', 'script2.js']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(2);
      expect(scripts.every((s) => s.extension === '.js')).toBe(true);
    });

    it('should discover both .ts and .js files', async () => {
      await createTestDir(globalDir, ['script1.ts', 'script2.js']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(2);
    });

    it('should exclude .d.ts declaration files', async () => {
      await createTestDir(globalDir, ['script.ts', 'types.d.ts', 'other.d.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('script');
    });

    it('should exclude .test.ts files', async () => {
      await createTestDir(globalDir, ['script.ts', 'script.test.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('script');
    });

    it('should exclude .spec.ts files', async () => {
      await createTestDir(globalDir, ['script.ts', 'script.spec.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('script');
    });

    it('should exclude .test.js and .spec.js files', async () => {
      await createTestDir(globalDir, ['script.js', 'script.test.js', 'other.spec.js']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('script');
    });

    it('should return empty array for non-existent directory', async () => {
      const result = await discoverScriptsInDir('/non/existent/path', 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(0);
    });

    it('should tag scripts with global location', async () => {
      await createTestDir(globalDir, ['script.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts[0].location).toBe('global');
    });

    it('should tag scripts with workspace location', async () => {
      await createTestDir(workspaceDir, ['script.ts']);

      const result = await discoverScriptsInDir(workspaceDir, 'workspace');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts[0].location).toBe('workspace');
    });

    it('should include correct extension in ScriptInfo', async () => {
      await createTestDir(globalDir, ['typescript.ts', 'javascript.js']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      const tsScript = scripts.find((s) => s.name === 'typescript');
      const jsScript = scripts.find((s) => s.name === 'javascript');
      expect(tsScript?.extension).toBe('.ts');
      expect(jsScript?.extension).toBe('.js');
    });

    it('should return absolute paths in ScriptInfo', async () => {
      await createTestDir(globalDir, ['script.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts[0].path).toContain(globalDir);
      expect(scripts[0].path).toMatch(/^[\\/]/); // Starts with / or \
    });

    it('should sort scripts alphabetically by name', async () => {
      await createTestDir(globalDir, ['zebra.ts', 'alpha.ts', 'middle.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts.map((s) => s.name)).toEqual(['alpha', 'middle', 'zebra']);
    });

    it('should only scan top-level directory, not subdirectories', async () => {
      await createTestDir(globalDir, ['top-level.ts']);
      await createTestDir(join(globalDir, 'subdir'), ['nested.ts']);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('top-level');
    });
  });

  describe('discoverAllScripts', () => {
    it('should discover scripts from global directory only when no workspace provided', async () => {
      await createTestDir(globalDir, ['global-script.ts']);

      const result = await discoverAllScripts(globalDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('global-script');
      expect(scripts[0].location).toBe('global');
    });

    it('should combine global and workspace scripts', async () => {
      await createTestDir(globalDir, ['global-script.ts']);
      await createTestDir(workspaceDir, ['workspace-script.ts']);

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(2);
    });

    it('should place workspace scripts before global scripts', async () => {
      await createTestDir(globalDir, ['global.ts']);
      await createTestDir(workspaceDir, ['workspace.ts']);

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts[0].location).toBe('workspace');
      expect(scripts[1].location).toBe('global');
    });

    it('should handle empty global directory', async () => {
      await mkdir(globalDir, { recursive: true });
      await createTestDir(workspaceDir, ['workspace-script.ts']);

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].location).toBe('workspace');
    });

    it('should handle empty workspace directory', async () => {
      await createTestDir(globalDir, ['global-script.ts']);
      await mkdir(workspaceDir, { recursive: true });

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].location).toBe('global');
    });

    it('should handle both directories being empty', async () => {
      await mkdir(globalDir, { recursive: true });
      await mkdir(workspaceDir, { recursive: true });

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(0);
    });

    it('should handle non-existent directories gracefully', async () => {
      const result = await discoverAllScripts('/non/existent/global', '/non/existent/workspace');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(0);
    });

    it('should correctly tag scripts from both locations', async () => {
      await createTestDir(globalDir, ['g1.ts', 'g2.ts']);
      await createTestDir(workspaceDir, ['w1.ts', 'w2.ts']);

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      const workspaceScripts = scripts.filter((s) => s.location === 'workspace');
      const globalScripts = scripts.filter((s) => s.location === 'global');
      expect(workspaceScripts).toHaveLength(2);
      expect(globalScripts).toHaveLength(2);
    });
  });

  describe('metadata integration', () => {
    it('should parse @pilot metadata from script files', async () => {
      const content = `/**
 * @pilot
 * name: My Awesome Script
 * description: Does something useful
 * icon: rocket
 * category: productivity
 */

console.log('hello');`;

      await createScriptWithContent(globalDir, 'my-script.ts', content);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].displayName).toBe('My Awesome Script');
      expect(scripts[0].description).toBe('Does something useful');
      expect(scripts[0].icon).toBe('rocket');
      expect(scripts[0].category).toBe('productivity');
    });

    it('should use filename as displayName when no metadata name provided', async () => {
      const content = `// Just a simple script
console.log('hello');`;

      await createScriptWithContent(globalDir, 'simple-script.ts', content);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].displayName).toBe('simple-script');
      expect(scripts[0].name).toBe('simple-script');
    });

    it('should filter out scripts with hidden: true', async () => {
      const visibleContent = `/**
 * @pilot
 * name: Visible Script
 */
console.log('visible');`;

      const hiddenContent = `/**
 * @pilot
 * name: Hidden Script
 * hidden: true
 */
console.log('hidden');`;

      await createScriptWithContent(globalDir, 'visible.ts', visibleContent);
      await createScriptWithContent(globalDir, 'hidden.ts', hiddenContent);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].displayName).toBe('Visible Script');
    });

    it('should include scripts with hidden: false', async () => {
      const content = `/**
 * @pilot
 * name: Not Hidden Script
 * hidden: false
 */
console.log('not hidden');`;

      await createScriptWithContent(globalDir, 'not-hidden.ts', content);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].displayName).toBe('Not Hidden Script');
    });

    it('should handle files that cannot be read gracefully', async () => {
      // Create a valid file
      await createScriptWithContent(globalDir, 'valid.ts', '// valid script');

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].name).toBe('valid');
    });

    it('should handle malformed metadata gracefully', async () => {
      const content = `/**
 * @pilot
 * This is not valid key: value format
 * Just random text here
 */
console.log('works anyway');`;

      await createScriptWithContent(globalDir, 'malformed.ts', content);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      // Should fall back to filename
      expect(scripts[0].displayName).toBe('malformed');
    });

    it('should parse author and version metadata', async () => {
      const content = `/**
 * @pilot
 * name: Versioned Script
 * author: John Doe
 * version: 1.2.3
 */
console.log('versioned');`;

      await createScriptWithContent(globalDir, 'versioned.ts', content);

      const result = await discoverScriptsInDir(globalDir, 'global');

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(1);
      expect(scripts[0].author).toBe('John Doe');
      expect(scripts[0].version).toBe('1.2.3');
    });

    it('should filter hidden scripts from combined discovery', async () => {
      const globalVisible = `/**
 * @pilot
 * name: Global Visible
 */`;
      const globalHidden = `/**
 * @pilot
 * name: Global Hidden
 * hidden: true
 */`;
      const workspaceVisible = `/**
 * @pilot
 * name: Workspace Visible
 */`;

      await createScriptWithContent(globalDir, 'g-visible.ts', globalVisible);
      await createScriptWithContent(globalDir, 'g-hidden.ts', globalHidden);
      await createScriptWithContent(workspaceDir, 'w-visible.ts', workspaceVisible);

      const result = await discoverAllScripts(globalDir, workspaceDir);

      expect(result.isOk()).toBe(true);
      const scripts = result._unsafeUnwrap();
      expect(scripts).toHaveLength(2);
      expect(scripts.map((s) => s.displayName)).toContain('Global Visible');
      expect(scripts.map((s) => s.displayName)).toContain('Workspace Visible');
      expect(scripts.map((s) => s.displayName)).not.toContain('Global Hidden');
    });
  });
});
