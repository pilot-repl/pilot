/**
 * Log levels for Pilot extension
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Per-script metadata in configuration
 */
export interface ScriptMetadata {
  /** Path to the script file (relative to scripts folder) */
  readonly path: string;
  /** Human-readable description */
  readonly description?: string;
  /** Custom keybinding for this script */
  readonly keybinding?: string;
  /** Whether the script is enabled */
  readonly enabled?: boolean;
  /** Tags for organization */
  readonly tags?: readonly string[];
}

/**
 * Scripts configuration section
 */
export interface ScriptsConfig {
  /** Named script definitions */
  readonly [scriptName: string]: ScriptMetadata;
}

/**
 * Activation script settings
 */
export interface ActivationConfig {
  /** Scripts to run on extension activation */
  readonly scripts: readonly string[];
  /** Whether to run activation scripts in parallel */
  readonly parallel?: boolean;
  /** Timeout for each activation script (ms) */
  readonly timeout?: number;
}

/**
 * Shortcut/keybinding configuration
 */
export interface ShortcutConfig {
  /** Script name or path */
  readonly script: string;
  /** Keybinding string (e.g., "ctrl+shift+r") */
  readonly key: string;
  /** Optional when clause for keybinding */
  readonly when?: string;
}

/**
 * TypeScript configuration for scripts
 */
export interface TypeScriptConfig {
  /** Whether TypeScript is enabled */
  readonly enabled: boolean;
  /** Additional compiler options */
  readonly compilerOptions?: Readonly<Record<string, unknown>>;
}

/**
 * Complete Pilot configuration file schema (pilot.config.json)
 */
export interface PilotConfig {
  /** JSON Schema reference */
  readonly $schema?: string;
  /** Script definitions */
  readonly scripts?: ScriptsConfig;
  /** Activation configuration */
  readonly activation?: ActivationConfig;
  /** Custom shortcuts */
  readonly shortcuts?: readonly ShortcutConfig[];
  /** TypeScript settings */
  readonly typescript?: TypeScriptConfig;
  /** Custom variables available to scripts */
  readonly variables?: Readonly<Record<string, unknown>>;
}

/**
 * Console settings for the Pilot REPL
 */
export interface ConsoleSettings {
  /** Font size in the Pilot Console */
  readonly fontSize: number;
  /** Maximum number of commands to keep in history */
  readonly historySize: number;
  /** Persist REPL session variables when console is closed */
  readonly persistSession: boolean;
  /** Show inline evaluation results in editor */
  readonly showInlineResults: boolean;
}

/**
 * VS Code extension settings (from contributes.configuration)
 */
export interface PilotSettings {
  /** Path to global scripts folder */
  readonly globalScriptsPath: string;
  /** Whether to run activation scripts */
  readonly enableActivationScripts: boolean;
  /** Whether to show welcome message */
  readonly showWelcomeOnStartup: boolean;
  /** Log level */
  readonly logLevel: LogLevel;
  /** TypeScript enabled */
  readonly 'typescript.enabled': boolean;
  /** TypeScript compiler options */
  readonly 'typescript.compilerOptions': Readonly<Record<string, unknown>>;
  /** Console settings */
  readonly 'console.fontSize': number;
  /** Console history size */
  readonly 'console.historySize': number;
  /** Persist console session */
  readonly 'console.persistSession': boolean;
  /** Show inline results */
  readonly 'console.showInlineResults': boolean;
  /** Enable Copilot agent tools */
  readonly 'copilot.enableTools': boolean;
  /** Log Copilot tool invocations */
  readonly 'copilot.logToolCalls': boolean;
  /** Maximum timeout for Copilot tools (ms) */
  readonly 'copilot.maxTimeout': number;
}

/**
 * Default values for Pilot settings
 */
export const DEFAULT_SETTINGS: PilotSettings = {
  globalScriptsPath: '',
  enableActivationScripts: true,
  showWelcomeOnStartup: true,
  logLevel: 'info',
  'typescript.enabled': true,
  'typescript.compilerOptions': {},
  'console.fontSize': 14,
  'console.historySize': 100,
  'console.persistSession': true,
  'console.showInlineResults': true,
  'copilot.enableTools': true,
  'copilot.logToolCalls': false,
  'copilot.maxTimeout': 60000,
} as const;
