/**
 * Copilot Integration Module for Pilot VS Code Extension
 *
 * Provides comprehensive Copilot agent tools for full access to Pilot functionality.
 * This module exports all 12 Copilot tools organized by category:
 * - REPL Tools (6): open, close, evaluate, getState, clear, reset
 * - Script Tools (4): list, run, create, read
 * - Context Tools (2): getContext, execute
 *
 * @packageDocumentation
 */

// =============================================================================
// Type Exports (from types.ts)
// =============================================================================

export type {
  ConsoleOutputEntry,
  ContextToolName,
  CopilotToolInputMap,
  CopilotToolName,
  CopilotToolOutputMap,
  EditorContextInfo,
  PilotCreateScriptInput,
  PilotCreateScriptOutput,
  PilotDeleteScriptInput,
  PilotDeleteScriptOutput,
  PilotExecuteInput,
  PilotExecuteOutput,
  PilotGetContextInput,
  PilotGetContextOutput,
  PilotListScriptsInput,
  PilotListScriptsOutput,
  PilotModifyScriptInput,
  PilotModifyScriptOutput,
  PilotReadScriptInput,
  PilotReadScriptOutput,
  PilotReplClearInput,
  PilotReplClearOutput,
  PilotReplCloseInput,
  PilotReplCloseOutput,
  PilotReplEvaluateInput,
  PilotReplEvaluateOutput,
  PilotReplGetStateInput,
  PilotReplGetStateOutput,
  PilotReplLoadScriptInput,
  PilotReplLoadScriptOutput,
  PilotReplOpenInput,
  PilotReplOpenOutput,
  PilotReplResetInput,
  PilotReplResetOutput,
  PilotReplSaveSessionInput,
  PilotReplSaveSessionOutput,
  PilotRunScriptInput,
  PilotRunScriptOutput,
  ReplToolName,
  ScriptMetadataInfo,
  ScriptTemplate,
  ScriptToolName,
  ToolErrorResponse,
  ToolInput,
  ToolOutput,
  ToolResponse,
  ToolSuccessResponse,
  WorkspaceContextInfo,
} from './types';

// =============================================================================
// Serializer Exports
// =============================================================================

export type { SerializedResult, SerializedValue } from './serializer';
export {
  cleanStackTrace,
  formatError,
  formatFunction,
  formatObject,
  formatPrimitive,
  formatValue,
  getValueType,
  serializeForAgent,
  serializeResult,
  serializeValue,
} from './serializer';

// =============================================================================
// Logging Exports
// =============================================================================

export type { ToolLogger } from './logging';
export { createToolLogger } from './logging';

// =============================================================================
// Registration Exports
// =============================================================================

export type { ToolDefinition, ToolRegistry, ToolRegistryOptions } from './registration';
export { createRegistryDisposable, createToolRegistry } from './registration';

// =============================================================================
// Chat Participant Exports
// =============================================================================

export type { ChatParticipantDependencies, ChatParticipantRegistration } from './chatParticipant';
export { createParticipantDisposable, registerPilotChatParticipant } from './chatParticipant';

// =============================================================================
// Chat Tools Exports
// =============================================================================

export type { PilotToolName } from './chatTools';
export { getChatToolByName, PILOT_CHAT_TOOLS, TOOL_NAMES } from './chatTools';

// =============================================================================
// Tool Invoker Exports
// =============================================================================

export type { ToolInvocationResult, ToolInvoker, ToolInvokerDependencies } from './toolInvoker';
export { createToolInvoker, toLanguageModelToolResult } from './toolInvoker';

// =============================================================================
// Tool Dependencies
// =============================================================================

export type {
  AllContextToolDependencies,
  AllPilotToolDependencies,
  BaseToolDependencies,
  ConsolePanelProvider,
  ContextToolDependencies,
  ExecuteToolDependencies,
  ReplInfrastructure,
  ReplInfrastructureProvider,
  ReplToolDependencies,
  ScriptToolDependencies,
} from './tools';

// =============================================================================
// Tool Type Exports
// =============================================================================

// REPL tool types
// Script tool types
// Context tool types
export type {
  ActiveEditorContext,
  ClearTarget,
  ContextType,
  OpenEditorInfo,
  PilotCreateScriptInput as CreateScriptInput,
  PilotCreateScriptOutput as CreateScriptOutput,
  PilotExecuteErrorOutput,
  PilotExecuteInput as ExecuteInput,
  PilotExecuteOutput as ExecuteOutput,
  PilotGetContextInput as GetContextInput,
  PilotGetContextOutput as GetContextOutput,
  PilotListScriptsInput as ListScriptsInput,
  PilotListScriptsOutput as ListScriptsOutput,
  PilotReadScriptInput as ReadScriptInput,
  PilotReadScriptOutput as ReadScriptOutput,
  PilotReplClearInput as ReplClearInput,
  PilotReplClearOutput as ReplClearOutput,
  PilotReplResetInput as ReplResetInput,
  PilotReplResetOutput as ReplResetOutput,
  PilotRunScriptInput as RunScriptInput,
  PilotRunScriptOutput as RunScriptOutput,
  PreviousSessionStats,
  ReplStateContext,
  ScriptInfoWithContent,
  SelectionContext,
  TerminalInfo,
  WorkspaceFolderInfo,
} from './tools';

// =============================================================================
// Tool Factory Exports
// =============================================================================

// Master factory (creates all 12 tools)
// Group factories
// Individual REPL tool factories (6)
// Individual Script tool factories (4)
// Individual Context tool factories (2)
export {
  createAllContextTools,
  createAllPilotTools,
  createAllReplTools,
  createAllScriptTools,
  createCreateScriptTool,
  createExecuteTool,
  createGetContextTool,
  createListScriptsTool,
  createReadScriptTool,
  createReplClearTool,
  createReplCloseTool,
  createReplEvaluateTool,
  createReplGetStateTool,
  createReplOpenTool,
  createReplResetTool,
  createRunScriptTool,
} from './tools';
