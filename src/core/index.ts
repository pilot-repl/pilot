/**
 * Core modules for the Pilot extension
 *
 * @packageDocumentation
 */

// Context factory
export {
  addCommandToHistory,
  addResultToHistory,
  type ContextMode,
  createEmptyPersistentState,
  createReplContext,
  createScriptContext,
  type PersistentState,
  type ReplContextOptions,
  type ReplExecutionContext,
  type ScriptContextOptions,
  type ScriptExecutionContext,
} from './contextFactory';

// Disposable manager
export { createDisposableManager, type DisposableManager } from './disposableManager';

// Script discovery
export { discoverAllScripts, discoverScriptsInDir } from './scriptDiscovery';
// Script metadata
export {
  DEFAULT_METADATA,
  getMetadataValue,
  hasMetadataMarker,
  parseScriptMetadata,
  type ScriptMetadata,
} from './scriptMetadata';
// Script runner
export {
  createScriptFailureResult,
  type RunScriptOptions,
  runScript,
} from './scriptRunner';
// TypeScript compiler
export { compileTypeScript, getDefaultCompilerOptions } from './typescriptCompiler';
