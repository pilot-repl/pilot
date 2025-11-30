import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  CONFIG_FILE,
  expandHome,
  getDir,
  getExtension,
  getFilename,
  getGlobalConfigPath,
  getGlobalLibDir,
  getGlobalPilotDir,
  getGlobalScriptsDir,
  getHomeDir,
  getScriptName,
  getWorkspaceConfigPath,
  getWorkspaceLibDir,
  getWorkspacePilotDir,
  getWorkspaceScriptsDir,
  isJavaScriptFile,
  isScriptFile,
  isTypeScriptFile,
  joinPath,
  LIB_DIR,
  normalizePath,
  PILOT_DIR,
  resolvePath,
  SCRIPTS_DIR,
} from '../../../src/utils/paths';

describe('Path Utilities', () => {
  describe('constants', () => {
    it('should have correct constant values', () => {
      expect(PILOT_DIR).toBe('.pilot');
      expect(SCRIPTS_DIR).toBe('scripts');
      expect(LIB_DIR).toBe('lib');
      expect(CONFIG_FILE).toBe('pilot.config.json');
    });
  });

  describe('getHomeDir', () => {
    it('should return the home directory', () => {
      expect(getHomeDir()).toBe(homedir());
    });
  });

  describe('expandHome', () => {
    it('should expand ~ to home directory', () => {
      const home = homedir();
      expect(expandHome('~')).toBe(home);
    });

    it('should expand ~/ paths', () => {
      const home = homedir();
      expect(expandHome('~/scripts')).toBe(`${home}/scripts`);
      expect(expandHome('~/a/b/c')).toBe(`${home}/a/b/c`);
    });

    it('should not modify paths without ~', () => {
      expect(expandHome('/absolute/path')).toBe('/absolute/path');
      expect(expandHome('relative/path')).toBe('relative/path');
      expect(expandHome('./local')).toBe('./local');
    });

    it('should not expand ~ in middle of path', () => {
      expect(expandHome('/path/~/other')).toBe('/path/~/other');
    });
  });

  describe('global path functions', () => {
    const home = homedir();

    it('should return correct global pilot dir', () => {
      expect(getGlobalPilotDir()).toBe(`${home}/.pilot`);
    });

    it('should return correct global scripts dir', () => {
      expect(getGlobalScriptsDir()).toBe(`${home}/.pilot/scripts`);
    });

    it('should return correct global lib dir', () => {
      expect(getGlobalLibDir()).toBe(`${home}/.pilot/lib`);
    });

    it('should return correct global config path', () => {
      expect(getGlobalConfigPath()).toBe(`${home}/.pilot/pilot.config.json`);
    });
  });

  describe('workspace path functions', () => {
    const workspaceRoot = '/path/to/workspace';

    it('should return correct workspace pilot dir', () => {
      expect(getWorkspacePilotDir(workspaceRoot)).toBe('/path/to/workspace/.pilot');
    });

    it('should return correct workspace scripts dir', () => {
      expect(getWorkspaceScriptsDir(workspaceRoot)).toBe('/path/to/workspace/.pilot/scripts');
    });

    it('should return correct workspace lib dir', () => {
      expect(getWorkspaceLibDir(workspaceRoot)).toBe('/path/to/workspace/.pilot/lib');
    });

    it('should return correct workspace config path', () => {
      expect(getWorkspaceConfigPath(workspaceRoot)).toBe(
        '/path/to/workspace/.pilot/pilot.config.json',
      );
    });

    it('should handle trailing slashes in workspace root', () => {
      expect(getWorkspacePilotDir('/workspace/')).toBe('/workspace/.pilot');
    });
  });

  describe('isTypeScriptFile', () => {
    it('should return true for .ts files', () => {
      expect(isTypeScriptFile('script.ts')).toBe(true);
      expect(isTypeScriptFile('/path/to/script.ts')).toBe(true);
      expect(isTypeScriptFile('script.TS')).toBe(true);
    });

    it('should return true for .mts files', () => {
      expect(isTypeScriptFile('script.mts')).toBe(true);
    });

    it('should return false for non-TypeScript files', () => {
      expect(isTypeScriptFile('script.js')).toBe(false);
      expect(isTypeScriptFile('script.tsx')).toBe(false);
      expect(isTypeScriptFile('script.json')).toBe(false);
      expect(isTypeScriptFile('script')).toBe(false);
    });
  });

  describe('isJavaScriptFile', () => {
    it('should return true for .js files', () => {
      expect(isJavaScriptFile('script.js')).toBe(true);
      expect(isJavaScriptFile('/path/to/script.js')).toBe(true);
      expect(isJavaScriptFile('script.JS')).toBe(true);
    });

    it('should return true for .mjs files', () => {
      expect(isJavaScriptFile('script.mjs')).toBe(true);
    });

    it('should return false for non-JavaScript files', () => {
      expect(isJavaScriptFile('script.ts')).toBe(false);
      expect(isJavaScriptFile('script.jsx')).toBe(false);
      expect(isJavaScriptFile('script.json')).toBe(false);
    });
  });

  describe('isScriptFile', () => {
    it('should return true for TypeScript and JavaScript files', () => {
      expect(isScriptFile('script.ts')).toBe(true);
      expect(isScriptFile('script.js')).toBe(true);
      expect(isScriptFile('script.mts')).toBe(true);
      expect(isScriptFile('script.mjs')).toBe(true);
    });

    it('should return false for other files', () => {
      expect(isScriptFile('script.json')).toBe(false);
      expect(isScriptFile('script.tsx')).toBe(false);
      expect(isScriptFile('script')).toBe(false);
    });
  });

  describe('getScriptName', () => {
    it('should return filename without extension', () => {
      expect(getScriptName('my-script.ts')).toBe('my-script');
      expect(getScriptName('/path/to/my-script.js')).toBe('my-script');
      expect(getScriptName('script.mts')).toBe('script');
    });

    it('should handle files with multiple dots', () => {
      expect(getScriptName('my.script.name.ts')).toBe('my.script.name');
    });

    it('should handle files without extension', () => {
      expect(getScriptName('script')).toBe('script');
    });
  });

  describe('getDir', () => {
    it('should return directory path', () => {
      expect(getDir('/path/to/file.ts')).toBe('/path/to');
      expect(getDir('relative/path/file.js')).toBe('relative/path');
    });
  });

  describe('getExtension', () => {
    it('should return file extension with dot', () => {
      expect(getExtension('file.ts')).toBe('.ts');
      expect(getExtension('file.js')).toBe('.js');
      expect(getExtension('file.config.json')).toBe('.json');
    });

    it('should return empty string for files without extension', () => {
      expect(getExtension('file')).toBe('');
    });
  });

  describe('getFilename', () => {
    it('should return filename with extension', () => {
      expect(getFilename('/path/to/file.ts')).toBe('file.ts');
      expect(getFilename('relative/file.js')).toBe('file.js');
    });
  });

  describe('normalizePath', () => {
    it('should normalize path segments', () => {
      expect(normalizePath('/path/./to/../file')).toBe('/path/file');
      expect(normalizePath('path//to//file')).toBe('path/to/file');
    });
  });

  describe('resolvePath', () => {
    it('should resolve path segments to absolute path', () => {
      const result = resolvePath('/base', 'relative', 'path');
      expect(result).toBe('/base/relative/path');
    });
  });

  describe('joinPath', () => {
    it('should join path segments', () => {
      expect(joinPath('a', 'b', 'c')).toBe('a/b/c');
      expect(joinPath('/root', 'path')).toBe('/root/path');
    });
  });
});
