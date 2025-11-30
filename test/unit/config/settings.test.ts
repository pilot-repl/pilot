import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import {
  getPilotSettings,
  getSetting,
  onSettingsChanged,
  wasSettingAffected,
} from '../../../src/config/settings';
import { DEFAULT_SETTINGS } from '../../../src/types/config';

/**
 * Creates a mock VS Code workspace configuration
 */
const createMockConfiguration = (settings: Record<string, unknown> = {}) => {
  return {
    get: vi.fn(<T>(key: string, defaultValue: T): T => {
      return (settings[key] ?? defaultValue) as T;
    }),
    has: vi.fn((key: string) => key in settings),
    inspect: vi.fn(),
    update: vi.fn(),
  };
};

/**
 * Creates a mock VS Code API for testing settings functions
 */
const createMockVSCode = (settings: Record<string, unknown> = {}) => {
  const mockConfig = createMockConfiguration(settings);
  const listeners: Array<(e: vscode.ConfigurationChangeEvent) => void> = [];

  return {
    workspace: {
      getConfiguration: vi.fn(() => mockConfig),
      onDidChangeConfiguration: vi.fn((listener) => {
        listeners.push(listener);
        return {
          dispose: vi.fn(() => {
            const index = listeners.indexOf(listener);
            if (index > -1) {
              listeners.splice(index, 1);
            }
          }),
        };
      }),
    },
    _mockConfig: mockConfig,
    _listeners: listeners,
    _triggerConfigChange: (affectedSections: string[]) => {
      const event: vscode.ConfigurationChangeEvent = {
        affectsConfiguration: vi.fn((section: string) =>
          affectedSections.some(
            (s) => s === section || s.startsWith(`${section}.`) || section.startsWith(`${s}.`),
          ),
        ),
      };
      for (const listener of listeners) {
        listener(event);
      }
      return event;
    },
  } as unknown as typeof vscode & {
    _mockConfig: ReturnType<typeof createMockConfiguration>;
    _listeners: Array<(e: vscode.ConfigurationChangeEvent) => void>;
    _triggerConfigChange: (affectedSections: string[]) => vscode.ConfigurationChangeEvent;
  };
};

describe('getSetting', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return default value when setting is not configured', () => {
    const result = getSetting(mockVSCode, 'logLevel', 'info');

    expect(result).toBe('info');
    expect(mockVSCode.workspace.getConfiguration).toHaveBeenCalledWith('pilot');
  });

  it('should return configured value when setting exists', () => {
    mockVSCode = createMockVSCode({ logLevel: 'debug' });

    const result = getSetting(mockVSCode, 'logLevel', 'info');

    expect(result).toBe('debug');
  });

  it('should work with nested setting keys', () => {
    mockVSCode = createMockVSCode({ 'console.fontSize': 16 });

    const result = getSetting(mockVSCode, 'console.fontSize', 14);

    expect(result).toBe(16);
  });

  it('should work with boolean settings', () => {
    mockVSCode = createMockVSCode({ enableActivationScripts: false });

    const result = getSetting(mockVSCode, 'enableActivationScripts', true);

    expect(result).toBe(false);
  });

  it('should work with string settings', () => {
    mockVSCode = createMockVSCode({ globalScriptsPath: '/custom/path' });

    const result = getSetting(mockVSCode, 'globalScriptsPath', '');

    expect(result).toBe('/custom/path');
  });
});

describe('getPilotSettings', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should return all default settings when nothing is configured', () => {
    const settings = getPilotSettings(mockVSCode);

    expect(settings.globalScriptsPath).toBe(DEFAULT_SETTINGS.globalScriptsPath);
    expect(settings.enableActivationScripts).toBe(DEFAULT_SETTINGS.enableActivationScripts);
    expect(settings.showWelcomeOnStartup).toBe(DEFAULT_SETTINGS.showWelcomeOnStartup);
    expect(settings.logLevel).toBe(DEFAULT_SETTINGS.logLevel);
    expect(settings['typescript.enabled']).toBe(DEFAULT_SETTINGS['typescript.enabled']);
    expect(settings['console.fontSize']).toBe(DEFAULT_SETTINGS['console.fontSize']);
    expect(settings['console.historySize']).toBe(DEFAULT_SETTINGS['console.historySize']);
    expect(settings['console.persistSession']).toBe(DEFAULT_SETTINGS['console.persistSession']);
    expect(settings['console.showInlineResults']).toBe(
      DEFAULT_SETTINGS['console.showInlineResults'],
    );
    expect(settings['copilot.enableTools']).toBe(DEFAULT_SETTINGS['copilot.enableTools']);
    expect(settings['copilot.logToolCalls']).toBe(DEFAULT_SETTINGS['copilot.logToolCalls']);
    expect(settings['copilot.maxTimeout']).toBe(DEFAULT_SETTINGS['copilot.maxTimeout']);
  });

  it('should return configured values mixed with defaults', () => {
    mockVSCode = createMockVSCode({
      logLevel: 'debug',
      'console.fontSize': 18,
      globalScriptsPath: '/my/scripts',
    });

    const settings = getPilotSettings(mockVSCode);

    expect(settings.logLevel).toBe('debug');
    expect(settings['console.fontSize']).toBe(18);
    expect(settings.globalScriptsPath).toBe('/my/scripts');
    // Defaults for unconfigured
    expect(settings.enableActivationScripts).toBe(true);
    expect(settings.showWelcomeOnStartup).toBe(true);
  });

  it('should return a frozen (immutable) object', () => {
    const settings = getPilotSettings(mockVSCode);

    expect(Object.isFrozen(settings)).toBe(true);
  });

  it('should not allow modification of returned settings', () => {
    const settings = getPilotSettings(mockVSCode);

    expect(() => {
      (settings as { logLevel: string }).logLevel = 'error';
    }).toThrow();
  });

  it('should call getConfiguration with pilot section', () => {
    getPilotSettings(mockVSCode);

    expect(mockVSCode.workspace.getConfiguration).toHaveBeenCalledWith('pilot');
  });

  it('should read all expected settings', () => {
    mockVSCode = createMockVSCode({
      globalScriptsPath: '/global',
      enableActivationScripts: false,
      showWelcomeOnStartup: false,
      logLevel: 'warn',
      'typescript.enabled': false,
      'typescript.compilerOptions': { strict: true },
      'console.fontSize': 12,
      'console.historySize': 50,
      'console.persistSession': false,
      'console.showInlineResults': false,
      'copilot.enableTools': false,
      'copilot.logToolCalls': true,
      'copilot.maxTimeout': 30000,
    });

    const settings = getPilotSettings(mockVSCode);

    expect(settings.globalScriptsPath).toBe('/global');
    expect(settings.enableActivationScripts).toBe(false);
    expect(settings.showWelcomeOnStartup).toBe(false);
    expect(settings.logLevel).toBe('warn');
    expect(settings['typescript.enabled']).toBe(false);
    expect(settings['typescript.compilerOptions']).toEqual({ strict: true });
    expect(settings['console.fontSize']).toBe(12);
    expect(settings['console.historySize']).toBe(50);
    expect(settings['console.persistSession']).toBe(false);
    expect(settings['console.showInlineResults']).toBe(false);
    expect(settings['copilot.enableTools']).toBe(false);
    expect(settings['copilot.logToolCalls']).toBe(true);
    expect(settings['copilot.maxTimeout']).toBe(30000);
  });
});

describe('onSettingsChanged', () => {
  let mockVSCode: ReturnType<typeof createMockVSCode>;

  beforeEach(() => {
    mockVSCode = createMockVSCode();
  });

  it('should register a configuration change listener', () => {
    const callback = vi.fn();

    onSettingsChanged(mockVSCode, callback);

    expect(mockVSCode.workspace.onDidChangeConfiguration).toHaveBeenCalled();
  });

  it('should return a disposable', () => {
    const callback = vi.fn();

    const disposable = onSettingsChanged(mockVSCode, callback);

    expect(disposable).toBeDefined();
    expect(typeof disposable.dispose).toBe('function');
  });

  it('should call callback when pilot settings change', () => {
    const callback = vi.fn();
    onSettingsChanged(mockVSCode, callback);

    mockVSCode._triggerConfigChange(['pilot.logLevel']);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should pass current settings to callback', () => {
    mockVSCode = createMockVSCode({ logLevel: 'error' });
    const callback = vi.fn();
    onSettingsChanged(mockVSCode, callback);

    mockVSCode._triggerConfigChange(['pilot.logLevel']);

    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({
        logLevel: 'error',
      }),
    );
  });

  it('should not call callback for non-pilot settings', () => {
    const callback = vi.fn();
    onSettingsChanged(mockVSCode, callback);

    mockVSCode._triggerConfigChange(['editor.fontSize']);

    expect(callback).not.toHaveBeenCalled();
  });

  it('should stop calling callback after dispose', () => {
    const callback = vi.fn();
    const disposable = onSettingsChanged(mockVSCode, callback);

    mockVSCode._triggerConfigChange(['pilot.logLevel']);
    expect(callback).toHaveBeenCalledTimes(1);

    disposable.dispose();
    mockVSCode._triggerConfigChange(['pilot.logLevel']);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should handle multiple callbacks', () => {
    const callback1 = vi.fn();
    const callback2 = vi.fn();

    onSettingsChanged(mockVSCode, callback1);
    onSettingsChanged(mockVSCode, callback2);

    mockVSCode._triggerConfigChange(['pilot']);

    expect(callback1).toHaveBeenCalledTimes(1);
    expect(callback2).toHaveBeenCalledTimes(1);
  });
});

describe('wasSettingAffected', () => {
  it('should return true when specific setting was affected', () => {
    const event: vscode.ConfigurationChangeEvent = {
      affectsConfiguration: vi.fn((section: string) => section === 'pilot.logLevel'),
    };

    const result = wasSettingAffected(event, 'logLevel');

    expect(result).toBe(true);
    expect(event.affectsConfiguration).toHaveBeenCalledWith('pilot.logLevel');
  });

  it('should return false when setting was not affected', () => {
    const event: vscode.ConfigurationChangeEvent = {
      affectsConfiguration: vi.fn((section: string) => section === 'pilot.logLevel'),
    };

    const result = wasSettingAffected(event, 'enableActivationScripts');

    expect(result).toBe(false);
    expect(event.affectsConfiguration).toHaveBeenCalledWith('pilot.enableActivationScripts');
  });

  it('should work with nested setting keys', () => {
    const event: vscode.ConfigurationChangeEvent = {
      affectsConfiguration: vi.fn((section: string) => section === 'pilot.console.fontSize'),
    };

    const result = wasSettingAffected(event, 'console.fontSize');

    expect(result).toBe(true);
    expect(event.affectsConfiguration).toHaveBeenCalledWith('pilot.console.fontSize');
  });

  it('should work with typescript settings', () => {
    const event: vscode.ConfigurationChangeEvent = {
      affectsConfiguration: vi.fn((section: string) => section === 'pilot.typescript.enabled'),
    };

    const result = wasSettingAffected(event, 'typescript.enabled');

    expect(result).toBe(true);
  });
});

describe('settings integration', () => {
  it('should provide consistent settings between getSetting and getPilotSettings', () => {
    const mockVSCode = createMockVSCode({
      logLevel: 'debug',
      'console.fontSize': 20,
    });

    const allSettings = getPilotSettings(mockVSCode);
    const singleLogLevel = getSetting(mockVSCode, 'logLevel', 'info');
    const singleFontSize = getSetting(mockVSCode, 'console.fontSize', 14);

    expect(allSettings.logLevel).toBe(singleLogLevel);
    expect(allSettings['console.fontSize']).toBe(singleFontSize);
  });

  it('should return readonly settings that match PilotSettings type', () => {
    const mockVSCode = createMockVSCode();

    const settings = getPilotSettings(mockVSCode);

    // Type check - these should all be valid accesses
    const _globalPath: string = settings.globalScriptsPath;
    const _activation: boolean = settings.enableActivationScripts;
    const _welcome: boolean = settings.showWelcomeOnStartup;
    const _logLevel: string = settings.logLevel;
    const _tsEnabled: boolean = settings['typescript.enabled'];
    const _fontSize: number = settings['console.fontSize'];
    const _historySize: number = settings['console.historySize'];
    const _persist: boolean = settings['console.persistSession'];
    const _inline: boolean = settings['console.showInlineResults'];
    const _copilotEnabled: boolean = settings['copilot.enableTools'];
    const _copilotLog: boolean = settings['copilot.logToolCalls'];
    const _copilotTimeout: number = settings['copilot.maxTimeout'];

    // Suppress unused variable warnings
    expect(_globalPath).toBeDefined();
    expect(_activation).toBeDefined();
    expect(_welcome).toBeDefined();
    expect(_logLevel).toBeDefined();
    expect(_tsEnabled).toBeDefined();
    expect(_fontSize).toBeDefined();
    expect(_historySize).toBeDefined();
    expect(_persist).toBeDefined();
    expect(_inline).toBeDefined();
    expect(_copilotEnabled).toBeDefined();
    expect(_copilotLog).toBeDefined();
    expect(_copilotTimeout).toBeDefined();
  });
});
