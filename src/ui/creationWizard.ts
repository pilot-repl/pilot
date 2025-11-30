/**
 * Creation Wizard Module
 *
 * Provides a multi-step wizard for creating new scripts with
 * template selection, location choice, and name input.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import { input, pick } from '../api/ui';
import {
  generateScript,
  getAllTemplates,
  type TemplateId,
  type TemplateMetadata,
} from '../templates';
import type { ScriptLocation } from '../types/script';

/**
 * Re-export template types for convenience
 */
export type ScriptTemplate = TemplateId;
export type TemplateDefinition = TemplateMetadata;

/**
 * Result from the creation wizard
 */
export interface CreationWizardResult {
  /** The script name entered by the user */
  readonly scriptName: string;
  /** Where the script should be created */
  readonly location: ScriptLocation;
  /** Which template to use */
  readonly template: TemplateId;
}

/**
 * Options for the creation wizard
 */
export interface CreationWizardOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Whether a workspace is currently open */
  readonly hasWorkspace: boolean;
  /** Optional default script name */
  readonly defaultName?: string;
  /** Optional default location */
  readonly defaultLocation?: ScriptLocation;
  /** Optional default template */
  readonly defaultTemplate?: TemplateId;
}

/**
 * Get all available templates from the templates module
 */
export const SCRIPT_TEMPLATES: readonly TemplateMetadata[] = getAllTemplates();

/**
 * Location option for the picker
 */
interface LocationOption {
  readonly label: string;
  readonly value: ScriptLocation;
  readonly description: string;
  readonly icon: string;
}

/**
 * Build location options based on workspace availability
 */
const buildLocationOptions = (hasWorkspace: boolean): readonly LocationOption[] => {
  const options: LocationOption[] = [
    {
      label: 'Global',
      value: 'global',
      description: '~/.pilot/scripts - Available in all workspaces',
      icon: '$(globe)',
    },
  ];

  if (hasWorkspace) {
    options.unshift({
      label: 'Workspace',
      value: 'workspace',
      description: '.pilot/scripts - Only in this workspace',
      icon: '$(folder)',
    });
  }

  return options;
};

/**
 * Validates a script name
 *
 * @param name - The name to validate
 * @returns Error message if invalid, undefined if valid
 */
const validateScriptName = (name: string): string | undefined => {
  if (!name || name.trim().length === 0) {
    return 'Script name cannot be empty';
  }

  const validPattern = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
  if (!validPattern.test(name)) {
    return 'Script name must start with a letter and contain only letters, numbers, hyphens, and underscores';
  }

  if (name.length > 64) {
    return 'Script name must be 64 characters or less';
  }

  return undefined;
};

/**
 * Step 1: Prompt for script name
 *
 * @param options - Wizard options
 * @returns Script name or undefined if cancelled
 */
const promptScriptName = async (options: CreationWizardOptions): Promise<string | undefined> => {
  const { vscodeApi, defaultName } = options;

  // Build input options, conditionally including value
  return input(vscodeApi, {
    title: 'Create New Script (1/3)',
    prompt: 'Enter a name for the new script',
    placeholder: 'my-script',
    validateInput: validateScriptName,
    ...(defaultName !== undefined ? { value: defaultName } : {}),
  });
};

/**
 * Step 2: Select script location
 *
 * @param options - Wizard options
 * @param scriptName - The script name from step 1
 * @returns Selected location or undefined if cancelled
 */
const promptLocation = async (
  options: CreationWizardOptions,
  scriptName: string,
): Promise<ScriptLocation | undefined> => {
  const { vscodeApi, hasWorkspace } = options;

  const locationOptions = buildLocationOptions(hasWorkspace);

  const selected = await pick(vscodeApi, locationOptions, {
    title: `Create New Script (2/3): ${scriptName}`,
    placeholder: 'Where should the script be created?',
    getLabel: (opt) => `${opt.icon} ${opt.label}`,
    getDescription: (opt) => opt.description,
  });

  if (selected === undefined) {
    return undefined;
  }

  return selected.value;
};

/**
 * Step 3: Select script template
 *
 * @param options - Wizard options
 * @param scriptName - The script name from step 1
 * @param location - The location from step 2
 * @returns Selected template or undefined if cancelled
 */
const promptTemplate = async (
  options: CreationWizardOptions,
  scriptName: string,
  location: ScriptLocation,
): Promise<TemplateId | undefined> => {
  const { vscodeApi } = options;

  const locationLabel = location === 'workspace' ? 'workspace' : 'global';

  const selected = await pick(vscodeApi, SCRIPT_TEMPLATES, {
    title: `Create New Script (3/3): ${scriptName} (${locationLabel})`,
    placeholder: 'Select a template for your script',
    getLabel: (t) => `${t.icon} ${t.label}`,
    getDescription: (t) => t.description,
    getDetail: (t) => t.detail,
  });

  if (selected === undefined) {
    return undefined;
  }

  return selected.id;
};

/**
 * Generate script content from a template
 *
 * Delegates to the templates module for content generation.
 *
 * @param name - Script name
 * @param template - Template to use
 * @returns Generated script content
 */
export const generateTemplateContent = (name: string, template: TemplateId): string => {
  const content = generateScript(name, template);
  if (content === undefined) {
    // Fallback for unknown templates
    const date = new Date().toISOString().split('T')[0];
    return `// Script: ${name}\n// Created: ${date}\n\nvscode.window.showInformationMessage('Hello from ${name}!');`;
  }
  return content;
};

/**
 * Show the creation wizard
 *
 * Guides the user through a multi-step process to create a new script:
 * 1. Enter script name
 * 2. Select location (workspace/global)
 * 3. Select template
 *
 * @param options - Wizard configuration options
 * @returns Wizard result with all selections, or undefined if cancelled
 *
 * @example
 * ```typescript
 * const result = await showCreationWizard({
 *   vscodeApi: vscode,
 *   hasWorkspace: true,
 * });
 *
 * if (result) {
 *   const content = generateTemplateContent(result.scriptName, result.template);
 *   // Create the script file...
 * }
 * ```
 */
export const showCreationWizard = async (
  options: CreationWizardOptions,
): Promise<CreationWizardResult | undefined> => {
  // Step 1: Get script name
  const scriptName = await promptScriptName(options);
  if (scriptName === undefined) {
    return undefined;
  }

  // Step 2: Get location
  const location = await promptLocation(options, scriptName);
  if (location === undefined) {
    return undefined;
  }

  // Step 3: Get template
  const template = await promptTemplate(options, scriptName, location);
  if (template === undefined) {
    return undefined;
  }

  return {
    scriptName,
    location,
    template,
  };
};
