/**
 * Settings reader utility for Pilot VS Code extension
 *
 * Provides functions to read Pilot configuration from VS Code settings
 * with type-safe access and change notifications.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { LogLevel, PilotSettings } from '../types/config';
import { DEFAULT_SETTINGS } from '../types/config';

/**
 * Configuration section name for Pilot settings
 */
const PILOT_SECTION = 'pilot';

/**
 * Settings keys matching package.json configuration
 */
export type PilotSettingKey = keyof PilotSettings;

/**
 * Type-safe setting key to value mapping
 */
export type SettingValue<K extends PilotSettingKey> = PilotSettings[K];

/**
 * Callback type for settings change notifications
 */
export type SettingsChangeCallback = (settings: Readonly<PilotSettings>) => void;

/**
 * Gets a single Pilot setting with a default value
 *
 * @param vsCodeApi - The VS Code API object
 * @param key - The setting key (without 'pilot.' prefix)
 * @param defaultValue - Default value if setting is not found
 * @returns The setting value or default
 *
 * @example
 * ```typescript
 * const logLevel = getSetting(vscode, 'logLevel', 'info');
 * const fontSize = getSetting(vscode, 'console.fontSize', 14);
 * ```
 */
export const getSetting = <K extends PilotSettingKey>(
  vsCodeApi: typeof vscode,
  key: K,
  defaultValue: SettingValue<K>,
): SettingValue<K> => {
  const config = vsCodeApi.workspace.getConfiguration(PILOT_SECTION);
  return config.get<SettingValue<K>>(key, defaultValue);
};

/**
 * Reads all Pilot settings from VS Code configuration
 *
 * This function is pure - given the same VS Code API state,
 * it will always return the same settings object.
 *
 * @param vsCodeApi - The VS Code API object
 * @returns A readonly object containing all Pilot settings
 *
 * @example
 * ```typescript
 * const settings = getPilotSettings(vscode);
 * console.log(settings.logLevel);
 * console.log(settings['console.fontSize']);
 * ```
 */
export const getPilotSettings = (vsCodeApi: typeof vscode): Readonly<PilotSettings> => {
  const config = vsCodeApi.workspace.getConfiguration(PILOT_SECTION);

  const settings: PilotSettings = {
    globalScriptsPath: config.get<string>('globalScriptsPath', DEFAULT_SETTINGS.globalScriptsPath),
    enableActivationScripts: config.get<boolean>(
      'enableActivationScripts',
      DEFAULT_SETTINGS.enableActivationScripts,
    ),
    showWelcomeOnStartup: config.get<boolean>(
      'showWelcomeOnStartup',
      DEFAULT_SETTINGS.showWelcomeOnStartup,
    ),
    logLevel: config.get<LogLevel>('logLevel', DEFAULT_SETTINGS.logLevel),
    'typescript.enabled': config.get<boolean>(
      'typescript.enabled',
      DEFAULT_SETTINGS['typescript.enabled'],
    ),
    'typescript.compilerOptions': config.get<Readonly<Record<string, unknown>>>(
      'typescript.compilerOptions',
      DEFAULT_SETTINGS['typescript.compilerOptions'],
    ),
    'console.fontSize': config.get<number>(
      'console.fontSize',
      DEFAULT_SETTINGS['console.fontSize'],
    ),
    'console.historySize': config.get<number>(
      'console.historySize',
      DEFAULT_SETTINGS['console.historySize'],
    ),
    'console.persistSession': config.get<boolean>(
      'console.persistSession',
      DEFAULT_SETTINGS['console.persistSession'],
    ),
    'console.showInlineResults': config.get<boolean>(
      'console.showInlineResults',
      DEFAULT_SETTINGS['console.showInlineResults'],
    ),
    'copilot.enableTools': config.get<boolean>(
      'copilot.enableTools',
      DEFAULT_SETTINGS['copilot.enableTools'],
    ),
    'copilot.logToolCalls': config.get<boolean>(
      'copilot.logToolCalls',
      DEFAULT_SETTINGS['copilot.logToolCalls'],
    ),
    'copilot.maxTimeout': config.get<number>(
      'copilot.maxTimeout',
      DEFAULT_SETTINGS['copilot.maxTimeout'],
    ),
  };

  return Object.freeze(settings);
};

/**
 * Registers a callback for settings change notifications
 *
 * The callback will be invoked whenever any Pilot setting changes.
 * Returns a disposable that can be used to unregister the callback.
 *
 * @param vsCodeApi - The VS Code API object
 * @param callback - Function to call when settings change
 * @returns A disposable to unregister the callback
 *
 * @example
 * ```typescript
 * const disposable = onSettingsChanged(vscode, (settings) => {
 *   console.log('Settings changed:', settings);
 * });
 *
 * // Later, to stop listening:
 * disposable.dispose();
 * ```
 */
export const onSettingsChanged = (
  vsCodeApi: typeof vscode,
  callback: SettingsChangeCallback,
): vscode.Disposable => {
  return vsCodeApi.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration(PILOT_SECTION)) {
      const newSettings = getPilotSettings(vsCodeApi);
      callback(newSettings);
    }
  });
};

/**
 * Checks if a specific setting was affected by a configuration change
 *
 * @param event - The configuration change event
 * @param key - The setting key to check
 * @returns True if the setting was affected
 *
 * @example
 * ```typescript
 * onSettingsChanged(vscode, (settings) => {
 *   // Called for any pilot setting change
 * });
 *
 * // Or use event directly:
 * vscode.workspace.onDidChangeConfiguration((event) => {
 *   if (wasSettingAffected(event, 'logLevel')) {
 *     console.log('Log level changed');
 *   }
 * });
 * ```
 */
export const wasSettingAffected = (
  event: vscode.ConfigurationChangeEvent,
  key: PilotSettingKey,
): boolean => {
  return event.affectsConfiguration(`${PILOT_SECTION}.${key}`);
};
