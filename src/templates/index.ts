/**
 * Script Templates Module
 *
 * Provides template content and metadata for creating new pilot scripts.
 * Templates are stored as real TypeScript files and read at runtime.
 *
 * @packageDocumentation
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Available template identifiers
 */
export type TemplateId =
  | 'blank'
  | 'quick-action'
  | 'file-operations'
  | 'editor-enhancement'
  | 'terminal-command'
  | 'workspace-manager';

/**
 * Metadata for a template
 */
export interface TemplateMetadata {
  /** Unique template identifier */
  readonly id: TemplateId;
  /** Display name for the template */
  readonly label: string;
  /** Short description for quick pick */
  readonly description: string;
  /** Detailed explanation */
  readonly detail: string;
  /** Icon codicon */
  readonly icon: string;
}

/**
 * Map of template IDs to their file names
 */
const TEMPLATE_FILES: Readonly<Record<TemplateId, string>> = {
  blank: 'blank.ts',
  'quick-action': 'quick-action.ts',
  'file-operations': 'file-operations.ts',
  'editor-enhancement': 'editor-enhancement.ts',
  'terminal-command': 'terminal-command.ts',
  'workspace-manager': 'workspace-manager.ts',
};

/**
 * Cache for loaded template content
 */
const templateCache = new Map<TemplateId, string>();

/**
 * Get the directory containing the template script files
 */
const getTemplatesDir = (): string => {
  // In bundled extension, __dirname points to dist/
  // Template files are copied to dist/templates/scripts/
  return join(__dirname, 'templates', 'scripts');
};

/**
 * Read template content from file
 */
const readTemplateFile = (templateId: TemplateId): string | undefined => {
  // Check cache first
  const cached = templateCache.get(templateId);
  if (cached !== undefined) {
    return cached;
  }

  const filename = TEMPLATE_FILES[templateId];
  if (!filename) {
    return undefined;
  }

  try {
    const templatesDir = getTemplatesDir();
    const filePath = join(templatesDir, filename);
    const content = readFileSync(filePath, 'utf-8');
    templateCache.set(templateId, content);
    return content;
  } catch {
    // Template file not found or unreadable
    return undefined;
  }
};

/**
 * All template metadata
 */
const TEMPLATE_METADATA: readonly TemplateMetadata[] = [
  {
    id: 'blank',
    label: 'Blank',
    description: 'Empty script with basic structure',
    detail: 'A minimal script with just the essentials to get started',
    icon: '$(file)',
  },
  {
    id: 'quick-action',
    label: 'Quick Action',
    description: 'Shows input, performs action, shows result',
    detail: 'Prompts for user input, processes it, and displays the result',
    icon: '$(zap)',
  },
  {
    id: 'file-operations',
    label: 'File Operations',
    description: 'Example of file manipulation',
    detail: 'Demonstrates reading, writing, and manipulating files in the workspace',
    icon: '$(files)',
  },
  {
    id: 'editor-enhancement',
    label: 'Editor Enhancement',
    description: 'Example of editor commands',
    detail: 'Shows how to interact with the active editor, selections, and text',
    icon: '$(edit)',
  },
  {
    id: 'terminal-command',
    label: 'Terminal Command',
    description: 'Example of running terminal commands',
    detail: 'Demonstrates creating terminals and executing shell commands',
    icon: '$(terminal)',
  },
  {
    id: 'workspace-manager',
    label: 'Workspace Manager',
    description: 'Workspace and settings manipulation',
    detail: 'Shows how to work with workspace folders, settings, and configuration',
    icon: '$(folder-library)',
  },
];

/**
 * Get template content by ID
 *
 * Returns the template content for the given template ID.
 * Reads from template files on first access and caches the result.
 *
 * @param templateId - The template identifier
 * @returns Template content string, or undefined if not found
 *
 * @example
 * ```typescript
 * const content = getTemplate('quick-action');
 * if (content) {
 *   await writeFile(scriptPath, content);
 * }
 * ```
 */
export const getTemplate = (templateId: TemplateId): string | undefined => {
  return readTemplateFile(templateId);
};

/**
 * Get all template metadata
 *
 * Returns an array of metadata for all available templates.
 * Useful for building template selection UIs.
 *
 * @returns Array of template metadata objects
 *
 * @example
 * ```typescript
 * const templates = getAllTemplates();
 * const selected = await vscode.window.showQuickPick(
 *   templates.map(t => ({ label: t.label, description: t.description }))
 * );
 * ```
 */
export const getAllTemplates = (): readonly TemplateMetadata[] => {
  return TEMPLATE_METADATA;
};

/**
 * Generate script content with customized header
 *
 * Creates a complete script by replacing the {{name}} placeholder with
 * the actual script name and adding a creation date comment.
 *
 * @param name - Script name for the header
 * @param templateId - Template to use for content
 * @returns Complete script content with header, or undefined if template not found
 *
 * @example
 * ```typescript
 * const content = generateScript('my-helper', 'quick-action');
 * if (content) {
 *   await fs.writeFile(path, content);
 * }
 * ```
 */
export const generateScript = (name: string, templateId: TemplateId): string | undefined => {
  const template = getTemplate(templateId);
  if (!template) {
    return undefined;
  }

  // Replace {{name}} placeholder with actual script name
  return template.replace(/\{\{name\}\}/g, name);
};

/**
 * Check if a template ID is valid
 *
 * @param id - The ID to check
 * @returns True if the ID is a valid template ID
 */
export const isValidTemplateId = (id: string): id is TemplateId => {
  return id in TEMPLATE_FILES;
};
