/**
 * Create Script Command Implementation
 *
 * Guides users through creating a new script file with name prompt,
 * location selection, and template generation using the creation wizard.
 *
 * @module commands/createScript
 */

import { copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import type * as vscode from 'vscode';
import { generateTemplateContent, showCreationWizard } from '../ui/creationWizard';
import type { Logger } from '../utils/logger';
import { getGlobalScriptsDir, getWorkspaceScriptsDir, joinPath } from '../utils/paths';

/**
 * Options for creating the create script command
 */
export interface CreateScriptCommandOptions {
  /** The VS Code API namespace */
  readonly vscodeApi: typeof vscode;
  /** Extension context to get extension path */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Checks if a file exists
 */
const fileExists = async (filePath: string): Promise<boolean> => {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
};

/**
 * Ensures a directory exists, creating it if necessary
 */
const ensureDirectory = async (dirPath: string): Promise<void> => {
  try {
    await mkdir(dirPath, { recursive: true });
  } catch {
    // Directory might already exist, which is fine
  }
};

/**
 * Ensures type definitions exist in scripts folder
 * Copies the pilot.d.ts, vscode types, and tsconfig from the extension's types folder
 */
const ensureTypeDefinitions = async (
  scriptsDir: string,
  extensionPath: string,
  logger: Logger,
): Promise<void> => {
  const pilotDtsPath = joinPath(scriptsDir, 'pilot.d.ts');

  // If pilot.d.ts exists, assume types are already set up
  if (await fileExists(pilotDtsPath)) {
    return;
  }

  const sourceTypesDir = joinPath(extensionPath, 'types');

  try {
    // Copy pilot.d.ts
    await copyFile(joinPath(sourceTypesDir, 'pilot.d.ts'), pilotDtsPath);
    logger.debug(`Copied pilot.d.ts to: ${scriptsDir}`);

    // Copy tsconfig.scripts.json as tsconfig.json
    const tsconfigSource = joinPath(sourceTypesDir, 'tsconfig.scripts.json');
    const tsconfigTarget = joinPath(scriptsDir, 'tsconfig.json');
    if (!(await fileExists(tsconfigTarget))) {
      await copyFile(tsconfigSource, tsconfigTarget);
      logger.debug(`Copied tsconfig.json to: ${scriptsDir}`);
    }

    // Copy vscode types folder
    const vscodeTypesSource = joinPath(sourceTypesDir, 'vscode');
    const vscodeTypesTarget = joinPath(scriptsDir, 'vscode');
    await ensureDirectory(vscodeTypesTarget);

    const vscodeFiles = await readdir(vscodeTypesSource);
    for (const file of vscodeFiles) {
      await copyFile(joinPath(vscodeTypesSource, file), joinPath(vscodeTypesTarget, file));
    }
    logger.debug(`Copied vscode types to: ${vscodeTypesTarget}`);

    logger.info('Type definitions set up for IntelliSense');
  } catch (error) {
    // Non-fatal - script will still work, just without full IntelliSense
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`Could not set up type definitions: ${message}`);
  }
};

/**
 * Gets the workspace root if available
 */
const getWorkspaceRoot = (vscodeApi: typeof vscode): string | undefined => {
  const folders = vscodeApi.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }
  const firstFolder = folders[0];
  return firstFolder?.uri.fsPath;
};

/**
 * Creates the create script command handler
 *
 * @param options - Command options including VS Code API and logger
 * @returns The command handler function
 *
 * @example
 * ```ts
 * const handler = createCreateScriptCommand({
 *   vscodeApi: vscode,
 *   logger,
 * });
 *
 * vscode.commands.registerCommand('pilot.createScript', handler);
 * ```
 */
export const createCreateScriptCommand = (
  options: CreateScriptCommandOptions,
): (() => Promise<void>) => {
  const { vscodeApi, extensionContext, logger } = options;

  return async (): Promise<void> => {
    logger.info('Running pilot.createScript command');

    // Get workspace root to determine if workspace option is available
    const workspaceRoot = getWorkspaceRoot(vscodeApi);

    // Show the creation wizard
    const wizardResult = await showCreationWizard({
      vscodeApi,
      hasWorkspace: workspaceRoot !== undefined,
    });

    // User cancelled
    if (wizardResult === undefined) {
      logger.debug('Creation wizard cancelled');
      return;
    }

    const { scriptName, location, template } = wizardResult;
    logger.debug(
      `Wizard completed: name=${scriptName}, location=${location}, template=${template}`,
    );

    // Determine the scripts directory
    const scriptsDir =
      location === 'workspace' && workspaceRoot !== undefined
        ? getWorkspaceScriptsDir(workspaceRoot)
        : getGlobalScriptsDir();

    // Build the full file path
    const fileName = `${scriptName}.ts`;
    const filePath = joinPath(scriptsDir, fileName);

    // Check if file already exists
    if (await fileExists(filePath)) {
      logger.warn(`Script file already exists: ${filePath}`);
      const overwrite = await vscodeApi.window.showWarningMessage(
        `Script "${scriptName}" already exists. Do you want to overwrite it?`,
        { modal: true },
        'Overwrite',
      );

      if (overwrite !== 'Overwrite') {
        logger.debug('User chose not to overwrite existing file');
        return;
      }
    }

    // Ensure the scripts directory exists
    await ensureDirectory(scriptsDir);
    logger.debug(`Ensured scripts directory exists: ${scriptsDir}`);

    // Ensure type definitions exist for IntelliSense
    await ensureTypeDefinitions(scriptsDir, extensionContext.extensionPath, logger);

    // Generate script content from template
    const content = generateTemplateContent(scriptName, template);

    // Write the file
    try {
      await writeFile(filePath, content, 'utf-8');
      logger.info(`Created script file: ${filePath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to create script file: ${message}`);
      await vscodeApi.window.showErrorMessage(`Pilot: Failed to create script: ${message}`);
      return;
    }

    // Open the file in the editor
    try {
      const uri = vscodeApi.Uri.file(filePath);
      const document = await vscodeApi.workspace.openTextDocument(uri);
      await vscodeApi.window.showTextDocument(document);
      logger.info(`Opened script file in editor: ${filePath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to open script file: ${message}`);
      // File was created successfully, just couldn't open it
      await vscodeApi.window.showWarningMessage(
        `Pilot: Script created but could not open in editor: ${message}`,
      );
      return;
    }

    // Show success message
    await vscodeApi.window.showInformationMessage(
      `Pilot: Created script "${scriptName}" in ${location} location using ${template} template`,
    );
  };
};
