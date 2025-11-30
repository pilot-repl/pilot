/**
 * Script discovery module for finding scripts in .pilot/scripts directories
 *
 * Only scans within .pilot/scripts directories, never workspace root.
 *
 * @packageDocumentation
 */

import { access, readFile } from 'node:fs/promises';
import type { PilotError } from '../types/errors';
import { createAccessError } from '../types/errors';
import type { ScriptInfo, ScriptLocation } from '../types/script';
import { getExtension, getScriptName } from '../utils/paths';
import { ResultAsync } from '../utils/result';
import { parseScriptMetadata, type ScriptMetadata } from './scriptMetadata';

/**
 * Pattern for matching script files (TypeScript and JavaScript)
 */
const SCRIPT_PATTERN = '*.{ts,js}';

/**
 * Patterns to exclude from script discovery
 */
const EXCLUDE_PATTERNS = ['*.d.ts', '*.test.ts', '*.spec.ts', '*.test.js', '*.spec.js'];

/**
 * Check if a directory exists and is accessible
 */
const directoryExists = async (dirPath: string): Promise<boolean> => {
  try {
    await access(dirPath);
    return true;
  } catch {
    return false;
  }
};

/**
 * Read file contents safely, returning undefined on error
 */
const readFileContents = async (filePath: string): Promise<string | undefined> => {
  try {
    return await readFile(filePath, 'utf-8');
  } catch {
    return undefined;
  }
};

/**
 * Create a ScriptInfo object from a file path, parsing metadata if available
 */
const createScriptInfo = async (
  filePath: string,
  location: ScriptLocation,
): Promise<ScriptInfo> => {
  const name = getScriptName(filePath);
  const extension = getExtension(filePath) as '.ts' | '.js';

  // Read file and parse metadata
  const contents = await readFileContents(filePath);
  const metadata: ScriptMetadata = contents ? parseScriptMetadata(contents) : {};

  // Build base script info
  const scriptInfo: ScriptInfo = {
    path: filePath,
    name,
    displayName: metadata.name ?? name,
    location,
    extension,
  };

  // Only add optional properties if they have values
  // This satisfies exactOptionalPropertyTypes
  return {
    ...scriptInfo,
    ...(metadata.description !== undefined && { description: metadata.description }),
    ...(metadata.icon !== undefined && { icon: metadata.icon }),
    ...(metadata.category !== undefined && { category: metadata.category }),
    ...(metadata.author !== undefined && { author: metadata.author }),
    ...(metadata.version !== undefined && { version: metadata.version }),
    ...(metadata.hidden !== undefined && { hidden: metadata.hidden }),
  };
};

/**
 * Check if a file should be excluded based on patterns
 */
const isExcludedFile = (filePath: string): boolean => {
  const lowerPath = filePath.toLowerCase();
  return (
    lowerPath.endsWith('.d.ts') ||
    lowerPath.endsWith('.test.ts') ||
    lowerPath.endsWith('.spec.ts') ||
    lowerPath.endsWith('.test.js') ||
    lowerPath.endsWith('.spec.js')
  );
};

/**
 * Discover scripts in a specific .pilot/scripts directory
 *
 * @param scriptsDir - Full path to a .pilot/scripts folder
 * @param location - 'global' or 'workspace' to tag found scripts
 * @returns ResultAsync containing array of ScriptInfo or PilotError
 *
 * @example
 * ```typescript
 * const globalScripts = await discoverScriptsInDir(
 *   '/home/user/.pilot/scripts',
 *   'global'
 * );
 *
 * globalScripts.match(
 *   (scripts) => console.log(`Found ${scripts.length} scripts`),
 *   (error) => console.error(error.message)
 * );
 * ```
 */
export const discoverScriptsInDir = (
  scriptsDir: string,
  location: ScriptLocation,
): ResultAsync<readonly ScriptInfo[], PilotError> => {
  return ResultAsync.fromPromise(
    (async (): Promise<readonly ScriptInfo[]> => {
      // Check if directory exists - return empty array if not (not an error)
      const exists = await directoryExists(scriptsDir);
      if (!exists) {
        return [];
      }

      // Dynamically import globby (ESM-only package)
      const { globby } = await import('globby');

      // Use globby to find script files in the provided directory only
      const files: string[] = await globby(SCRIPT_PATTERN, {
        cwd: scriptsDir,
        absolute: true,
        onlyFiles: true,
        deep: 1, // Only top-level, no recursion into subdirectories
        ignore: EXCLUDE_PATTERNS,
      });

      // Filter out any excluded files (double-check) and create ScriptInfo objects
      const filteredFiles = files.filter((file) => !isExcludedFile(file));

      // Create ScriptInfo for each file (reads metadata from file contents)
      const scripts = await Promise.all(
        filteredFiles.map((file) => createScriptInfo(file, location)),
      );

      // Filter out hidden scripts and sort by name
      return scripts
        .filter((script) => script.hidden !== true)
        .sort((a, b) => a.name.localeCompare(b.name));
    })(),
    (error): PilotError =>
      createAccessError(scriptsDir, 'read', error instanceof Error ? error.message : String(error)),
  );
};

/**
 * Discover scripts from both global and workspace .pilot/scripts directories
 *
 * Workspace scripts appear first (higher priority) when there are duplicates.
 *
 * @param globalScriptsDir - Path to global ~/.pilot/scripts directory
 * @param workspaceScriptsDir - Optional path to workspace .pilot/scripts directory
 * @returns ResultAsync containing combined array of ScriptInfo or PilotError
 *
 * @example
 * ```typescript
 * const allScripts = await discoverAllScripts(
 *   '/home/user/.pilot/scripts',
 *   '/workspace/.pilot/scripts'
 * );
 *
 * allScripts.match(
 *   (scripts) => {
 *     const workspace = scripts.filter(s => s.location === 'workspace');
 *     const global = scripts.filter(s => s.location === 'global');
 *     console.log(`Found ${workspace.length} workspace, ${global.length} global scripts`);
 *   },
 *   (error) => console.error(error.message)
 * );
 * ```
 */
export const discoverAllScripts = (
  globalScriptsDir: string,
  workspaceScriptsDir?: string,
): ResultAsync<readonly ScriptInfo[], PilotError> => {
  // Discover global scripts
  const globalResult = discoverScriptsInDir(globalScriptsDir, 'global');

  // If no workspace directory provided, just return global scripts
  if (workspaceScriptsDir === undefined) {
    return globalResult;
  }

  // Discover workspace scripts
  const workspaceResult = discoverScriptsInDir(workspaceScriptsDir, 'workspace');

  // Combine results: workspace first (higher priority), then global
  return workspaceResult.andThen((workspaceScripts) =>
    globalResult.map((globalScripts) => [...workspaceScripts, ...globalScripts]),
  );
};
