/**
 * Configuration module for Pilot VS Code extension
 *
 * @packageDocumentation
 */

export type {
  PilotSettingKey,
  SettingsChangeCallback,
  SettingValue,
} from './settings';
export {
  getPilotSettings,
  getSetting,
  onSettingsChanged,
  wasSettingAffected,
} from './settings';
