/**
 * Copilot Tool: pilot_list_scripts
 *
 * Lists all available Pilot scripts using existing script discovery.
 * This is a thin wrapper around the existing scriptDiscovery infrastructure.
 *
 * @packageDocumentation
 */

import { readFile } from 'node:fs/promises';
import type * as vscode from 'vscode';
import { discoverAllScripts, discoverScriptsInDir } from '../../../core/scriptDiscovery';
import type { ScriptInfo } from '../../../types/script';
import { getGlobalScriptsDir, getWorkspaceScriptsDir } from '../../../utils/paths';
import type { ToolDefinition } from '../../registration';
import type { ToolErrorResponse } from '../../types';
import type { ScriptToolDependencies } from '../dependencies';

/**
 * Extended script info with optional content
 */
export interface ScriptInfoWithContent extends ScriptInfo {
  /** File contents (only included if includeContent is true) */
  readonly content?: string;
}

/**
 * Input for pilot_list_scripts tool
 */
export interface PilotListScriptsInput {
  /** Filter by location: 'global', 'workspace', or 'all' (default: 'all') */
  readonly location?: 'global' | 'workspace' | 'all';
  /** Include file contents in the response (default: false) */
  readonly includeContent?: boolean;
}

/**
 * Output for pilot_list_scripts tool
 */
export interface PilotListScriptsOutput {
  readonly success: true;
  /** List of discovered scripts with metadata */
  readonly scripts: readonly ScriptInfoWithContent[];
  /** Total count of scripts */
  readonly count: number;
  /** Breakdown by location */
  readonly breakdown: {
    readonly global: number;
    readonly workspace: number;
  };
}

/**
 * JSON Schema for pilot_list_scripts input
 */
const inputSchema = {
  type: 'object',
  properties: {
    location: {
      type: 'string',
      enum: ['global', 'workspace', 'all'],
      description:
        'Filter scripts by location. "global" for ~/.pilot/scripts, "workspace" for .pilot/scripts in the workspace, "all" for both. Defaults to "all".',
    },
    includeContent: {
      type: 'boolean',
      description:
        'Include file contents in the response. Useful for inspecting script code. Defaults to false.',
    },
  },
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Lists all available Pilot scripts.

Discovers scripts from:
- Global scripts: ~/.pilot/scripts
- Workspace scripts: <workspace>/.pilot/scripts

Returns script metadata including name, path, description, category, icon, and author.
Optionally includes file contents for inspection.`;

/**
 * Tool tags for discovery
 */
const tags = ['scripts', 'list', 'discover', 'pilot'] as const;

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
 * Add content to scripts if requested
 */
const addContentToScripts = async (
  scripts: readonly ScriptInfo[],
  includeContent: boolean,
): Promise<readonly ScriptInfoWithContent[]> => {
  if (!includeContent) {
    return scripts;
  }

  return Promise.all(
    scripts.map(async (script): Promise<ScriptInfoWithContent> => {
      const content = await readFileContents(script.path);
      return content !== undefined ? { ...script, content } : script;
    }),
  );
};

/**
 * Get workspace root from VS Code
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0]?.uri.fsPath;
};

/**
 * Handler for pilot_list_scripts
 *
 * Discovers scripts using existing infrastructure and returns them with metadata.
 */
const createHandler = (
  deps: ScriptToolDependencies,
): ((
  input: PilotListScriptsInput,
  token: vscode.CancellationToken,
) => Promise<PilotListScriptsOutput | ToolErrorResponse>) => {
  const { vscode: vscodeApi, logger } = deps;

  return async (
    input: PilotListScriptsInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotListScriptsOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_list_scripts called', input);

      const location = input.location ?? 'all';
      const includeContent = input.includeContent ?? false;

      const globalScriptsDir = getGlobalScriptsDir();
      const workspaceRoot = getWorkspaceRoot(vscodeApi);
      const workspaceScriptsDir = workspaceRoot ? getWorkspaceScriptsDir(workspaceRoot) : undefined;

      let scripts: readonly ScriptInfo[];

      if (location === 'global') {
        // Only global scripts
        const result = await discoverScriptsInDir(globalScriptsDir, 'global');
        if (result.isErr()) {
          return {
            success: false,
            error: `Failed to discover global scripts: ${result.error.message}`,
          };
        }
        scripts = result.value;
      } else if (location === 'workspace') {
        // Only workspace scripts
        if (!workspaceScriptsDir) {
          return {
            success: true,
            scripts: [],
            count: 0,
            breakdown: { global: 0, workspace: 0 },
          };
        }
        const result = await discoverScriptsInDir(workspaceScriptsDir, 'workspace');
        if (result.isErr()) {
          return {
            success: false,
            error: `Failed to discover workspace scripts: ${result.error.message}`,
          };
        }
        scripts = result.value;
      } else {
        // All scripts
        const result = await discoverAllScripts(globalScriptsDir, workspaceScriptsDir);
        if (result.isErr()) {
          return {
            success: false,
            error: `Failed to discover scripts: ${result.error.message}`,
          };
        }
        scripts = result.value;
      }

      // Add content if requested
      const scriptsWithContent = await addContentToScripts(scripts, includeContent);

      // Calculate breakdown
      const globalCount = scripts.filter((s) => s.location === 'global').length;
      const workspaceCount = scripts.filter((s) => s.location === 'workspace').length;

      logger.info('Scripts listed', {
        total: scripts.length,
        global: globalCount,
        workspace: workspaceCount,
        includeContent,
      });

      return {
        success: true,
        scripts: scriptsWithContent,
        count: scriptsWithContent.length,
        breakdown: {
          global: globalCount,
          workspace: workspaceCount,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_list_scripts failed', errorMessage);

      return {
        success: false,
        error: `Failed to list scripts: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_list_scripts tool definition
 *
 * @param deps - Script tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createListScriptsTool({
 *   vscode,
 *   logger,
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createListScriptsTool = (
  deps: ScriptToolDependencies,
): ToolDefinition<PilotListScriptsInput, PilotListScriptsOutput> => {
  return {
    name: 'pilot_listScripts',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
