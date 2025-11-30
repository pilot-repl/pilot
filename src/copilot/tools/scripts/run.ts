/**
 * Copilot Tool: pilot_run_script
 *
 * Runs a Pilot script by name or path using the existing script runner.
 * This is a thin wrapper around the existing scriptRunner infrastructure.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import { discoverAllScripts } from '../../../core/scriptDiscovery';
import { type RunScriptOptions, runScript } from '../../../core/scriptRunner';
import type { ScriptInfo, ScriptLocation } from '../../../types/script';
import { getGlobalScriptsDir, getWorkspaceScriptsDir } from '../../../utils/paths';
import type { ToolDefinition } from '../../registration';
import { serializeValue } from '../../serializer';
import type { ToolErrorResponse } from '../../types';
import type { ScriptToolDependencies } from '../dependencies';

/**
 * Input for pilot_run_script tool
 */
export interface PilotRunScriptInput {
  /** Script name or path (required) */
  readonly script: string;
  /** Location hint: 'global' or 'workspace' */
  readonly location?: ScriptLocation;
  /** Execution timeout in milliseconds */
  readonly timeout?: number;
}

/**
 * Output for pilot_run_script tool
 */
export interface PilotRunScriptOutput {
  readonly success: true;
  /** Script that was executed */
  readonly scriptInfo: {
    readonly name: string;
    readonly path: string;
    readonly location: ScriptLocation;
  };
  /** Serialized return value (if any) */
  readonly result?: string;
  /** Result type */
  readonly resultType?: string;
  /** Execution duration in milliseconds */
  readonly durationMs: number;
}

/**
 * JSON Schema for pilot_run_script input
 */
const inputSchema = {
  type: 'object',
  properties: {
    script: {
      type: 'string',
      description:
        'The script name or path to run. Can be just the name (e.g., "my-script") or a full path.',
    },
    location: {
      type: 'string',
      enum: ['global', 'workspace'],
      description:
        'Location hint to prefer when multiple scripts have the same name. "global" for ~/.pilot/scripts, "workspace" for .pilot/scripts.',
    },
    timeout: {
      type: 'number',
      description: 'Execution timeout in milliseconds. If not specified, no timeout is applied.',
    },
  },
  required: ['script'],
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Runs a Pilot script by name or path.

Scripts can be specified by:
- Name only: "my-script" (will search in both locations)
- Full path: "/path/to/script.ts"

Use the location hint to prefer global or workspace scripts when both exist with the same name.

Returns the script execution result, including any return value and execution duration.`;

/**
 * Tool tags for discovery
 */
const tags = ['scripts', 'run', 'execute', 'pilot'] as const;

/**
 * Get workspace root from VS Code
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0]?.uri.fsPath;
};

/**
 * Get workspace folder from VS Code
 */
const getWorkspaceFolder = (vscodeApi: typeof vscode): vscode.WorkspaceFolder | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0];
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
 * Handler for pilot_run_script
 *
 * Runs a script using the existing script runner infrastructure.
 */
const createHandler = (
  deps: ScriptToolDependencies,
): ((
  input: PilotRunScriptInput,
  token: vscode.CancellationToken,
) => Promise<PilotRunScriptOutput | ToolErrorResponse>) => {
  const { vscode: vscodeApi, logger, extensionContext } = deps;

  return async (
    input: PilotRunScriptInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotRunScriptOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_run_script called', input);

      const { script: scriptNameOrPath, location: locationHint, timeout } = input;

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

      // Prepare run options
      const runOptions: RunScriptOptions = {
        vscodeApi,
        extensionContext,
        logger,
        workspaceFolder: getWorkspaceFolder(vscodeApi),
        timeout,
      };

      // Run the script
      const result = await runScript(scriptInfo, runOptions);

      if (result.isErr()) {
        return {
          success: false,
          error: `Script execution failed: ${result.error.message}`,
        };
      }

      const executionResult = result.value;

      if (executionResult.type === 'failure') {
        return {
          success: false,
          error: `Script failed: ${executionResult.message}`,
        };
      }

      // Serialize the return value
      const serialized = serializeValue(executionResult.returnValue);

      logger.info('Script executed successfully', {
        script: scriptInfo.name,
        durationMs: executionResult.durationMs,
      });

      return {
        success: true,
        scriptInfo: {
          name: scriptInfo.name,
          path: scriptInfo.path,
          location: scriptInfo.location,
        },
        result: serialized.formatted,
        resultType: serialized.type,
        durationMs: executionResult.durationMs,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_run_script failed', errorMessage);

      return {
        success: false,
        error: `Failed to run script: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_run_script tool definition
 *
 * @param deps - Script tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createRunScriptTool({
 *   vscode,
 *   logger,
 *   extensionContext,
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createRunScriptTool = (
  deps: ScriptToolDependencies,
): ToolDefinition<PilotRunScriptInput, PilotRunScriptOutput> => {
  return {
    name: 'pilot_runScript',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
