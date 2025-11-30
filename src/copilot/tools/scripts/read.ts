/**
 * Copilot Tool: pilot_read_script
 *
 * Reads Pilot script file contents with metadata.
 * This is a thin wrapper around file reading with metadata parsing.
 *
 * @packageDocumentation
 */

import { readFile, stat } from 'node:fs/promises';
import type * as vscode from 'vscode';
import { discoverAllScripts } from '../../../core/scriptDiscovery';
import { parseScriptMetadata, type ScriptMetadata } from '../../../core/scriptMetadata';
import type { ScriptInfo, ScriptLocation } from '../../../types/script';
import { getGlobalScriptsDir, getWorkspaceScriptsDir } from '../../../utils/paths';
import type { ToolDefinition } from '../../registration';
import type { ToolErrorResponse } from '../../types';
import type { ScriptToolDependencies } from '../dependencies';

/**
 * Input for pilot_read_script tool
 */
export interface PilotReadScriptInput {
  /** Script name or path (required) */
  readonly script: string;
  /** Location hint: 'global' or 'workspace' */
  readonly location?: ScriptLocation;
}

/**
 * Output for pilot_read_script tool
 */
export interface PilotReadScriptOutput {
  readonly success: true;
  /** Full file contents */
  readonly content: string;
  /** Resolved file path */
  readonly path: string;
  /** Script name */
  readonly name: string;
  /** Script location */
  readonly location: ScriptLocation;
  /** Parsed frontmatter metadata */
  readonly metadata: ScriptMetadata;
  /** File size in bytes */
  readonly size: number;
  /** Last modified timestamp (ISO string) */
  readonly lastModified: string;
}

/**
 * JSON Schema for pilot_read_script input
 */
const inputSchema = {
  type: 'object',
  properties: {
    script: {
      type: 'string',
      description:
        'The script name or path to read. Can be just the name (e.g., "my-script") or a full path.',
    },
    location: {
      type: 'string',
      enum: ['global', 'workspace'],
      description:
        'Location hint to prefer when multiple scripts have the same name. "global" for ~/.pilot/scripts, "workspace" for .pilot/scripts.',
    },
  },
  required: ['script'],
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Reads a Pilot script file and returns its contents with metadata.

Scripts can be specified by:
- Name only: "my-script" (will search in both locations)
- Full path: "/path/to/script.ts"

Returns the full file content, parsed metadata (name, description, icon, category, author, version),
file size, and last modified timestamp.`;

/**
 * Tool tags for discovery
 */
const tags = ['scripts', 'read', 'content', 'pilot'] as const;

/**
 * Get workspace root from VS Code
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0]?.uri.fsPath;
};

/**
 * Find a script by name or path
 */
const findScript = async (
  scriptNameOrPath: string,
  locationHint: ScriptLocation | undefined,
  globalScriptsDir: string,
  workspaceScriptsDir: string | undefined,
): Promise<ScriptInfo | undefined> => {
  // If it looks like a path (contains / or \), try to find by exact path
  const isPath = scriptNameOrPath.includes('/') || scriptNameOrPath.includes('\\');

  // Discover all scripts
  const result = await discoverAllScripts(globalScriptsDir, workspaceScriptsDir);
  if (result.isErr()) {
    return undefined;
  }

  const scripts = result.value;

  if (isPath) {
    // Find by path (exact or ends with)
    return scripts.find((s) => s.path === scriptNameOrPath || s.path.endsWith(scriptNameOrPath));
  }

  // Find by name
  const matchingScripts = scripts.filter((s) => s.name === scriptNameOrPath);

  if (matchingScripts.length === 0) {
    return undefined;
  }

  if (matchingScripts.length === 1) {
    return matchingScripts[0];
  }

  // Multiple matches - use location hint or prefer workspace
  if (locationHint) {
    const hintMatch = matchingScripts.find((s) => s.location === locationHint);
    if (hintMatch) {
      return hintMatch;
    }
  }

  // Default: prefer workspace scripts (they appear first in discovery)
  return matchingScripts[0];
};

/**
 * Handler for pilot_read_script
 *
 * Reads script file contents and returns with parsed metadata.
 */
const createHandler = (
  deps: ScriptToolDependencies,
): ((
  input: PilotReadScriptInput,
  token: vscode.CancellationToken,
) => Promise<PilotReadScriptOutput | ToolErrorResponse>) => {
  const { vscode: vscodeApi, logger } = deps;

  return async (
    input: PilotReadScriptInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotReadScriptOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_read_script called', input);

      const { script: scriptNameOrPath, location: locationHint } = input;

      // Get paths
      const globalScriptsDir = getGlobalScriptsDir();
      const workspaceRoot = getWorkspaceRoot(vscodeApi);
      const workspaceScriptsDir = workspaceRoot ? getWorkspaceScriptsDir(workspaceRoot) : undefined;

      // Find the script
      const scriptInfo = await findScript(
        scriptNameOrPath,
        locationHint,
        globalScriptsDir,
        workspaceScriptsDir,
      );

      if (!scriptInfo) {
        return {
          success: false,
          error: `Script not found: ${scriptNameOrPath}`,
        };
      }

      // Read file contents
      const content = await readFile(scriptInfo.path, 'utf-8');

      // Get file stats
      const stats = await stat(scriptInfo.path);

      // Parse metadata from content
      const metadata = parseScriptMetadata(content);

      logger.info('Script read successfully', {
        script: scriptInfo.name,
        size: stats.size,
      });

      return {
        success: true,
        content,
        path: scriptInfo.path,
        name: scriptInfo.name,
        location: scriptInfo.location,
        metadata,
        size: stats.size,
        lastModified: stats.mtime.toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_read_script failed', errorMessage);

      return {
        success: false,
        error: `Failed to read script: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_read_script tool definition
 *
 * @param deps - Script tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createReadScriptTool({
 *   vscode,
 *   logger,
 *   extensionContext,
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createReadScriptTool = (
  deps: ScriptToolDependencies,
): ToolDefinition<PilotReadScriptInput, PilotReadScriptOutput> => {
  return {
    name: 'pilot_readScript',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
