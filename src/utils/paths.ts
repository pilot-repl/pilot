/**
 * Path utilities for cross-platform path handling
 *
 * Uses pathe for consistent path handling across platforms.
 * All functions are pure - no file system access.
 *
 * @packageDocumentation
 */

import { homedir } from 'node:os';
import { basename, dirname, extname, join, normalize, resolve } from 'pathe';

/**
 * Pilot directory name used in workspace and global locations
 */
export const PILOT_DIR = '.pilot';

/**
 * Scripts directory name within pilot directory
 */
export const SCRIPTS_DIR = 'scripts';

/**
 * Library directory name within pilot directory
 */
export const LIB_DIR = 'lib';

/**
 * Config file name
 */
export const CONFIG_FILE = 'pilot.config.json';

/**
 * Gets the user's home directory
 *
 * @returns Absolute path to home directory
 */
export const getHomeDir = (): string => {
  return homedir();
};

/**
 * Expands `~` at the start of a path to the home directory
 *
 * @param path - Path that may start with ~
 * @returns Path with ~ expanded to home directory
 *
 * @example
 * ```ts
 * expandHome('~/scripts'); // '/home/user/scripts' on Linux
 * expandHome('/absolute/path'); // '/absolute/path' (unchanged)
 * ```
 */
export const expandHome = (path: string): string => {
  if (path === '~') {
    return getHomeDir();
  }
  if (path.startsWith('~/')) {
    return join(getHomeDir(), path.slice(2));
  }
  return path;
};

/**
 * Gets the global Pilot directory path
 *
 * @returns Absolute path to ~/.pilot
 */
export const getGlobalPilotDir = (): string => {
  return join(getHomeDir(), PILOT_DIR);
};

/**
 * Gets the global scripts directory path
 *
 * @returns Absolute path to ~/.pilot/scripts
 */
export const getGlobalScriptsDir = (): string => {
  return join(getGlobalPilotDir(), SCRIPTS_DIR);
};

/**
 * Gets the global library directory path
 *
 * @returns Absolute path to ~/.pilot/lib
 */
export const getGlobalLibDir = (): string => {
  return join(getGlobalPilotDir(), LIB_DIR);
};

/**
 * Gets the global config file path
 *
 * @returns Absolute path to ~/.pilot/pilot.config.json
 */
export const getGlobalConfigPath = (): string => {
  return join(getGlobalPilotDir(), CONFIG_FILE);
};

/**
 * Gets the workspace Pilot directory path
 *
 * @param workspaceRoot - Absolute path to workspace root
 * @returns Absolute path to <workspace>/.pilot
 */
export const getWorkspacePilotDir = (workspaceRoot: string): string => {
  return join(workspaceRoot, PILOT_DIR);
};

/**
 * Gets the workspace scripts directory path
 *
 * @param workspaceRoot - Absolute path to workspace root
 * @returns Absolute path to <workspace>/.pilot/scripts
 */
export const getWorkspaceScriptsDir = (workspaceRoot: string): string => {
  return join(getWorkspacePilotDir(workspaceRoot), SCRIPTS_DIR);
};

/**
 * Gets the workspace library directory path
 *
 * @param workspaceRoot - Absolute path to workspace root
 * @returns Absolute path to <workspace>/.pilot/lib
 */
export const getWorkspaceLibDir = (workspaceRoot: string): string => {
  return join(getWorkspacePilotDir(workspaceRoot), LIB_DIR);
};

/**
 * Gets the workspace config file path
 *
 * @param workspaceRoot - Absolute path to workspace root
 * @returns Absolute path to <workspace>/.pilot/pilot.config.json
 */
export const getWorkspaceConfigPath = (workspaceRoot: string): string => {
  return join(getWorkspacePilotDir(workspaceRoot), CONFIG_FILE);
};

/**
 * Checks if a file path has a TypeScript extension
 *
 * @param filePath - Path to check
 * @returns True if file has .ts or .mts extension
 */
export const isTypeScriptFile = (filePath: string): boolean => {
  const ext = extname(filePath).toLowerCase();
  return ext === '.ts' || ext === '.mts';
};

/**
 * Checks if a file path has a JavaScript extension
 *
 * @param filePath - Path to check
 * @returns True if file has .js or .mjs extension
 */
export const isJavaScriptFile = (filePath: string): boolean => {
  const ext = extname(filePath).toLowerCase();
  return ext === '.js' || ext === '.mjs';
};

/**
 * Checks if a file is a script file (TypeScript or JavaScript)
 *
 * @param filePath - Path to check
 * @returns True if file has .ts, .mts, .js, or .mjs extension
 */
export const isScriptFile = (filePath: string): boolean => {
  return isTypeScriptFile(filePath) || isJavaScriptFile(filePath);
};

/**
 * Gets the script name from a file path (filename without extension)
 *
 * @param filePath - Path to script file
 * @returns Script name without extension
 *
 * @example
 * ```ts
 * getScriptName('/path/to/my-script.ts'); // 'my-script'
 * ```
 */
export const getScriptName = (filePath: string): string => {
  const base = basename(filePath);
  const ext = extname(filePath);
  return ext.length > 0 ? base.slice(0, -ext.length) : base;
};

/**
 * Gets the directory containing a file
 *
 * @param filePath - Path to file
 * @returns Directory path
 */
export const getDir = (filePath: string): string => {
  return dirname(filePath);
};

/**
 * Normalizes a path (resolves . and .., normalizes slashes)
 *
 * @param path - Path to normalize
 * @returns Normalized path
 */
export const normalizePath = (path: string): string => {
  return normalize(path);
};

/**
 * Resolves path segments to an absolute path
 *
 * @param segments - Path segments to resolve
 * @returns Absolute resolved path
 */
export const resolvePath = (...segments: readonly string[]): string => {
  return resolve(...segments);
};

/**
 * Joins path segments
 *
 * @param segments - Path segments to join
 * @returns Joined path
 */
export const joinPath = (...segments: readonly string[]): string => {
  return join(...segments);
};

/**
 * Gets the file extension including the dot
 *
 * @param filePath - Path to file
 * @returns Extension including dot (e.g., '.ts')
 */
export const getExtension = (filePath: string): string => {
  return extname(filePath);
};

/**
 * Gets the filename from a path
 *
 * @param filePath - Path to file
 * @returns Filename with extension
 */
export const getFilename = (filePath: string): string => {
  return basename(filePath);
};
