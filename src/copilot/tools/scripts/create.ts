/**
 * Copilot Tool: pilot_create_script
 *
 * Creates a new Pilot script file with provided content.
 * This is a thin wrapper that handles script creation in global or workspace locations.
 *
 * @packageDocumentation
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'pathe';
import type * as vscode from 'vscode';
import type { ScriptLocation } from '../../../types/script';
import { getGlobalScriptsDir, getWorkspaceScriptsDir, joinPath } from '../../../utils/paths';
import type { ToolDefinition } from '../../registration';
import type { ToolErrorResponse } from '../../types';
import type { ScriptToolDependencies } from '../dependencies';

/**
 * Input for pilot_create_script tool
 */
export interface PilotCreateScriptInput {
  /** Script name (required, without extension) */
  readonly name: string;
  /** Script content (required) */
  readonly content: string;
  /** Where to create the script: 'global' or 'workspace' (required) */
  readonly location: ScriptLocation;
  /** Optional description (added to frontmatter) */
  readonly description?: string;
  /** Optional icon for frontmatter */
  readonly icon?: string;
  /** Optional category for frontmatter */
  readonly category?: string;
  /** Open file after creation (default: true) */
  readonly openAfterCreate?: boolean;
}

/**
 * Output for pilot_create_script tool
 */
export interface PilotCreateScriptOutput {
  readonly success: true;
  /** Created file path */
  readonly path: string;
  /** Script name */
  readonly name: string;
  /** Script location */
  readonly location: ScriptLocation;
}

/**
 * JSON Schema for pilot_create_script input
 */
const inputSchema = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Script name without extension (e.g., "my-script").',
    },
    content: {
      type: 'string',
      description: 'The script content to write to the file.',
    },
    location: {
      type: 'string',
      enum: ['global', 'workspace'],
      description:
        'Where to create the script. "global" for ~/.pilot/scripts, "workspace" for .pilot/scripts in the current workspace.',
    },
    description: {
      type: 'string',
      description: 'Optional description to add to the script frontmatter.',
    },
    openAfterCreate: {
      type: 'boolean',
      description: 'Whether to open the file in the editor after creation. Defaults to true.',
    },
    icon: {
      type: 'string',
      description: 'Optional icon to add to the script frontmatter.',
    },
    category: {
      type: 'string',
      description: 'Optional category to add to the script frontmatter.',
    },
  },
  required: ['name', 'content', 'location'],
  additionalProperties: false,
} as const;

/**
 * Tool description for the language model
 */
const description = `Creates a new Pilot script file.

Creates a script in either:
- Global: ~/.pilot/scripts (available everywhere)
- Workspace: <workspace>/.pilot/scripts (project-specific)

The script is created as a .ts file. If a description is provided, it's added as @pilot frontmatter.

By default, opens the created file in the editor.`;

/**
 * Tool tags for discovery
 */
const tags = ['scripts', 'create', 'new', 'pilot'] as const;

/**
 * Get workspace root from VS Code
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  return folders?.[0]?.uri.fsPath;
};

/**
 * Frontmatter field values
 */
interface FrontmatterFields {
  readonly name?: string;
  readonly description?: string;
  readonly icon?: string;
  readonly category?: string;
  readonly author?: string;
}

/**
 * Generate a new frontmatter comment block
 */
const generateFrontmatter = (fields: FrontmatterFields): string => {
  const lines = ['/**', ' * @pilot'];

  if (fields.name) {
    lines.push(` * @name ${fields.name}`);
  }
  if (fields.description) {
    lines.push(` * @description ${fields.description}`);
  }
  if (fields.icon) {
    lines.push(` * @icon ${fields.icon}`);
  }
  if (fields.category) {
    lines.push(` * @category ${fields.category}`);
  }
  if (fields.author) {
    lines.push(` * @author ${fields.author}`);
  }

  lines.push(' */');
  return `${lines.join('\n')}\n\n`;
};

/**
 * Parse existing frontmatter from content
 * Returns the parsed fields and the content after frontmatter
 */
const parseFrontmatter = (
  content: string,
): { fields: FrontmatterFields; restContent: string } | null => {
  const trimmed = content.trimStart();

  // Check if starts with JSDoc comment
  if (!trimmed.startsWith('/**')) {
    return null;
  }

  // Find the end of the JSDoc comment
  const endIndex = trimmed.indexOf('*/');
  if (endIndex === -1) {
    return null;
  }

  const commentBlock = trimmed.slice(0, endIndex + 2);

  // Check if it contains @pilot
  if (!commentBlock.includes('@pilot')) {
    return null;
  }

  // Parse the fields from the comment
  const fields: FrontmatterFields = {};

  const nameMatch = commentBlock.match(/@name\s+(.+?)(?:\n|\*\/)/);
  if (nameMatch?.[1]) {
    (fields as { name?: string }).name = nameMatch[1].trim();
  }

  const descMatch = commentBlock.match(/@description\s+(.+?)(?:\n|\*\/)/);
  if (descMatch?.[1]) {
    (fields as { description?: string }).description = descMatch[1].trim();
  }

  const iconMatch = commentBlock.match(/@icon\s+(.+?)(?:\n|\*\/)/);
  if (iconMatch?.[1]) {
    (fields as { icon?: string }).icon = iconMatch[1].trim();
  }

  const categoryMatch = commentBlock.match(/@category\s+(.+?)(?:\n|\*\/)/);
  if (categoryMatch?.[1]) {
    (fields as { category?: string }).category = categoryMatch[1].trim();
  }

  const authorMatch = commentBlock.match(/@author\s+(.+?)(?:\n|\*\/)/);
  if (authorMatch?.[1]) {
    (fields as { author?: string }).author = authorMatch[1].trim();
  }

  // Get content after the comment block
  const restContent = trimmed.slice(endIndex + 2).replace(/^\s*\n/, '');

  return { fields, restContent };
};

/**
 * Update or add frontmatter to content
 * If content has existing frontmatter, merge with provided fields
 * Otherwise, add new frontmatter
 */
const updateOrAddFrontmatter = (
  content: string,
  name: string,
  newFields: Omit<FrontmatterFields, 'name'>,
): string => {
  const parsed = parseFrontmatter(content);

  if (parsed) {
    // Merge existing fields with new fields (new fields take precedence if provided)
    const mergedFields: FrontmatterFields = {
      name, // Always use the provided name
      description: newFields.description ?? parsed.fields.description,
      icon: newFields.icon ?? parsed.fields.icon,
      category: newFields.category ?? parsed.fields.category,
      author: newFields.author ?? parsed.fields.author ?? 'Auto-generated by Copilot',
    };

    return generateFrontmatter(mergedFields) + parsed.restContent;
  }

  // No existing frontmatter, check if we need to add one
  if (newFields.description || newFields.icon || newFields.category) {
    const fields: FrontmatterFields = {
      name,
      description: newFields.description,
      icon: newFields.icon,
      category: newFields.category,
      author: 'Auto-generated by Copilot',
    };
    return generateFrontmatter(fields) + content;
  }

  // No frontmatter needed
  return content;
};

/**
 * Normalize script name (remove .ts/.js extension if present)
 */
const normalizeScriptName = (name: string): string => {
  if (name.endsWith('.ts') || name.endsWith('.js')) {
    return name.slice(0, -3);
  }
  return name;
};

/**
 * Ensure directory exists
 */
const ensureDir = async (dirPath: string): Promise<void> => {
  await mkdir(dirPath, { recursive: true });
};

/**
 * Handler for pilot_create_script
 *
 * Creates a new script file with the provided content.
 */
const createHandler = (
  deps: ScriptToolDependencies,
): ((
  input: PilotCreateScriptInput,
  token: vscode.CancellationToken,
) => Promise<PilotCreateScriptOutput | ToolErrorResponse>) => {
  const { vscode: vscodeApi, logger } = deps;

  return async (
    input: PilotCreateScriptInput,
    _token: vscode.CancellationToken,
  ): Promise<PilotCreateScriptOutput | ToolErrorResponse> => {
    try {
      logger.debug('pilot_create_script called', input);

      const {
        name: rawName,
        content,
        location,
        description: scriptDescription,
        openAfterCreate = true,
      } = input;

      // Normalize script name
      const name = normalizeScriptName(rawName);

      // Determine scripts directory
      let scriptsDir: string;
      if (location === 'global') {
        scriptsDir = getGlobalScriptsDir();
      } else {
        const workspaceRoot = getWorkspaceRoot(vscodeApi);
        if (!workspaceRoot) {
          return {
            success: false,
            error: 'No workspace folder open. Cannot create workspace script.',
          };
        }
        scriptsDir = getWorkspaceScriptsDir(workspaceRoot);
      }

      // Build file path
      const filePath = joinPath(scriptsDir, `${name}.ts`);

      // Prepare content with frontmatter - update existing or add new
      const finalContent = updateOrAddFrontmatter(content, name, {
        description: scriptDescription,
        icon: input.icon,
        category: input.category,
      });

      // Ensure directory exists
      await ensureDir(dirname(filePath));

      // Write the file
      await writeFile(filePath, finalContent, 'utf-8');
      logger.info('Script created', { path: filePath, location });

      // Open file if requested
      if (openAfterCreate) {
        const uri = vscodeApi.Uri.file(filePath);
        const doc = await vscodeApi.workspace.openTextDocument(uri);
        await vscodeApi.window.showTextDocument(doc);
        logger.debug('Opened script in editor');
      }

      return {
        success: true,
        path: filePath,
        name,
        location,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('pilot_create_script failed', errorMessage);

      return {
        success: false,
        error: `Failed to create script: ${errorMessage}`,
      };
    }
  };
};

/**
 * Create the pilot_create_script tool definition
 *
 * @param deps - Script tool dependencies
 * @returns Tool definition for registration
 *
 * @example
 * ```typescript
 * const tool = createCreateScriptTool({
 *   vscode,
 *   logger,
 *   extensionContext,
 * });
 *
 * registry.registerTool(tool);
 * ```
 */
export const createCreateScriptTool = (
  deps: ScriptToolDependencies,
): ToolDefinition<PilotCreateScriptInput, PilotCreateScriptOutput> => {
  return {
    name: 'pilot_createScript',
    description,
    inputSchema,
    tags,
    handler: createHandler(deps),
  };
};
