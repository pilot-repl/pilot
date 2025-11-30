/**
 * Pilot Chat Tools
 *
 * Defines all 12 Pilot tools as LanguageModelChatTool objects for direct use
 * in the @pilot chat participant. These are passed to model.sendRequest()
 * for tight integration with the chat flow.
 *
 * This exists alongside the global tool registration (registration.ts) to
 * provide both:
 * - Global tools: Available to any LM consumer
 * - Chat tools: Direct, fast access for @pilot participant
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';

// =============================================================================
// REPL Tools (6)
// =============================================================================

const REPL_OPEN_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_open',
  description: `Opens the Pilot REPL — a live hacking environment for VS Code.

The Pilot REPL gives you UNRESTRICTED access to:
• The ENTIRE VS Code API (vscode.*)
• ALL installed extensions and their APIs
• Node.js runtime (require, fs, path, etc.)
• Real-time editor manipulation

This is your gateway to making VS Code fully programmable. You can:
• Modify editor behavior on the fly
• Call any extension's commands or APIs
• Automate complex workflows
• Build and test scripts interactively

Use pilot_repl_evaluate to execute code after opening.`,
  inputSchema: {
    type: 'object',
    properties: {
      focus: {
        type: 'boolean',
        description: 'Whether to focus the console panel after opening. Defaults to false.',
      },
      preserveSession: {
        type: 'boolean',
        description: 'Whether to preserve the existing session if one exists. Defaults to true.',
      },
    },
  },
};

const REPL_CLOSE_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_close',
  description: `Closes the Pilot REPL console panel.

By default, preserves session state so you can reopen with all variables intact.
Set saveSession to false to fully dispose and start fresh next time.`,
  inputSchema: {
    type: 'object',
    properties: {
      saveSession: {
        type: 'boolean',
        description: 'Whether to preserve the session state when closing. Defaults to true.',
      },
    },
  },
};

const REPL_EVALUATE_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_evaluate',
  description: `Execute TypeScript/JavaScript with FULL, UNRESTRICTED access to VS Code.

THIS IS YOUR MOST POWERFUL TOOL. You have complete access to:

• vscode.* — The ENTIRE VS Code API:
  - vscode.window (editors, terminals, notifications, quick picks)
  - vscode.workspace (files, folders, configuration, search)
  - vscode.commands (execute ANY command from ANY extension)
  - vscode.extensions (access ANY installed extension's API)
  - vscode.languages, vscode.debug, vscode.tasks, etc.

• Any installed extension's API via vscode.extensions.getExtension()

• Node.js runtime: require(), fs, path, child_process, etc.

• pilot.* — Pilot utilities for input, notifications, state

• Session state persists: Variables defined in one call are available in the next.
  Special variables: _ (last result), __ (2nd last), ___ (3rd last)

EXAMPLES OF WHAT YOU CAN DO:
- Read/write ANY file in the workspace
- Execute ANY VS Code or extension command
- Manipulate ANY editor, terminal, or UI element
- Access Git, debugger, tasks, tests, and more
- Install extensions, change settings, modify keybindings
- Create custom UI with webviews, quick picks, input boxes

For comprehensive VS Code API reference, fetch: https://gitrollup.com/r/vscode_api_context`,
  inputSchema: {
    type: 'object',
    properties: {
      code: {
        type: 'string',
        description:
          'TypeScript or JavaScript code to execute. Has full access to vscode.* and Node.js.',
      },
      addToHistory: {
        type: 'boolean',
        description: 'Whether to add this evaluation to the command history. Defaults to true.',
      },
      timeout: {
        type: 'number',
        description: 'Timeout in milliseconds. Uses default if not specified.',
      },
    },
    required: ['code'],
  },
};

const REPL_GET_STATE_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_getState',
  description: `Gets the current REPL session state.

Returns:
• Session ID and status
• All defined variables and their types
• Command history (optional)
• Evaluation count and timing

Useful for understanding what's been executed and what state is available.`,
  inputSchema: {
    type: 'object',
    properties: {
      includeHistory: {
        type: 'boolean',
        description: 'Whether to include command history. Defaults to false.',
      },
      historyLimit: {
        type: 'number',
        description: 'Maximum number of history entries to include. Defaults to 20.',
      },
    },
  },
};

const REPL_CLEAR_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_clear',
  description: `Clears REPL output, history, variables, or all.

Targets:
- 'output': Clear console display only
- 'history': Clear command history
- 'variables': Clear all session variables (reset to clean state)
- 'all': Nuclear option — clears everything`,
  inputSchema: {
    type: 'object',
    properties: {
      target: {
        type: 'string',
        enum: ['output', 'history', 'variables', 'all'],
        description:
          "What to clear: 'output', 'history', 'variables', or 'all'. Defaults to 'output'.",
      },
    },
  },
};

const REPL_RESET_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_repl_reset',
  description: `Completely resets the REPL session.

Creates a fresh session with:
• New session ID
• All variables cleared
• History cleared
• Result history (_, __, ___) cleared

Use when you need a clean slate.`,
  inputSchema: {
    type: 'object',
    properties: {
      keepOpen: {
        type: 'boolean',
        description: 'Whether to keep the console panel open after reset. Defaults to true.',
      },
    },
  },
};

// =============================================================================
// Script Tools (4)
// =============================================================================

const LIST_SCRIPTS_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_listScripts',
  description: `Lists all saved Pilot automation scripts.

Scripts are reusable automations that persist across sessions:
• Global scripts (~/.pilot/scripts): Available in all workspaces
• Workspace scripts (.pilot/scripts): Project-specific automations

Each script has:
• Full VS Code API access (same power as the REPL)
• Optional metadata (description, icon, category, author)
• Can be run via command palette, keybindings, or this tool

Returns script metadata. Use includeContent to see the actual code.`,
  inputSchema: {
    type: 'object',
    properties: {
      location: {
        type: 'string',
        enum: ['global', 'workspace', 'all'],
        description: "Filter by location: 'global', 'workspace', or 'all'. Defaults to 'all'.",
      },
      includeContent: {
        type: 'boolean',
        description: 'Include script source code in the response. Defaults to false.',
      },
    },
  },
};

const RUN_SCRIPT_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_runScript',
  description: `Executes a saved Pilot script.

Scripts have the same UNRESTRICTED access as the REPL:
• Complete VS Code API
• All extension APIs
• Node.js runtime
• File system access

Specify scripts by name (without .ts extension) or full path.
Returns the script's result and execution time.`,
  inputSchema: {
    type: 'object',
    properties: {
      script: {
        type: 'string',
        description: "Script name (e.g., 'format-all') or full path.",
      },
      location: {
        type: 'string',
        enum: ['global', 'workspace'],
        description: 'Prefer this location if multiple scripts have the same name.',
      },
      timeout: {
        type: 'number',
        description: 'Execution timeout in milliseconds.',
      },
    },
    required: ['script'],
  },
};

const CREATE_SCRIPT_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_createScript',
  description: `Creates a new Pilot automation script.

Creates a TypeScript file that can:
• Be run via command palette (Pilot: Run Script)
• Be assigned keyboard shortcuts
• Access the ENTIRE VS Code API
• Use any installed extension's functionality
• Persist and be version controlled

Scripts can include metadata via frontmatter comments.

The script will be saved and immediately available to run.`,
  inputSchema: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        description: "Script name without extension (e.g., 'auto-format', 'deploy-staging').",
      },
      content: {
        type: 'string',
        description: 'The TypeScript/JavaScript code for the script.',
      },
      location: {
        type: 'string',
        enum: ['global', 'workspace'],
        description: "'global' for all workspaces, 'workspace' for this project only.",
      },
      description: {
        type: 'string',
        description: 'Optional description for the script metadata.',
      },
      icon: {
        type: 'string',
        description: 'Optional VS Code icon name (e.g., rocket, file-code, gear).',
      },
      category: {
        type: 'string',
        description: 'Optional category for grouping (e.g., productivity, git, testing).',
      },
      openAfterCreate: {
        type: 'boolean',
        description: 'Open the script in the editor after creation. Defaults to true.',
      },
    },
    required: ['name', 'content', 'location'],
  },
};

const READ_SCRIPT_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_readScript',
  description: `Reads a Pilot script's source code and metadata.

Returns:
• Full script content
• Parsed metadata (name, description, icon, category, author)
• File stats (size, last modified)

Useful for understanding, modifying, or learning from existing scripts.`,
  inputSchema: {
    type: 'object',
    properties: {
      script: {
        type: 'string',
        description: 'Script name or full path to read.',
      },
      location: {
        type: 'string',
        enum: ['global', 'workspace'],
        description: 'Prefer this location if multiple scripts have the same name.',
      },
    },
    required: ['script'],
  },
};

// =============================================================================
// Context Tools (2)
// =============================================================================

const GET_CONTEXT_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_getContext',
  description: `Gets comprehensive information about the current VS Code state.

Returns detailed context about:
• activeEditor: Current file path, language, cursor position, visible ranges
• selection: Selected text, selection range, multi-cursor positions
• workspaceFolders: All open workspace folders and their paths
• openEditors: All open tabs with their file paths and states
• terminals: All terminals, their names, and shell integration info
• repl: Current REPL session state, variables, history

This is your eyes into VS Code. Use it to understand the current state
before performing operations.

For complete VS Code API documentation, fetch: https://gitrollup.com/r/vscode_api_context`,
  inputSchema: {
    type: 'object',
    properties: {
      include: {
        type: 'array',
        items: {
          type: 'string',
          enum: [
            'activeEditor',
            'selection',
            'workspaceFolders',
            'openEditors',
            'terminals',
            'repl',
          ],
        },
        description: "Context types to include. Example: ['activeEditor', 'selection']",
      },
    },
    required: ['include'],
  },
};

const EXECUTE_TOOL: vscode.LanguageModelChatTool = {
  name: 'pilot_execute',
  description: `Execute code with FULL VS Code access — one-shot, no state persistence.

Like pilot_repl_evaluate but:
• Fresh context each time (no variable persistence)
• Slightly faster for simple operations
• No REPL UI required

You have COMPLETE, UNRESTRICTED access to:
• vscode.* — Every VS Code API
• vscode.commands.executeCommand() — Run ANY command
• vscode.extensions.getExtension() — Access ANY extension
• require() — Use any Node.js module
• File system, child processes, network, etc.

This makes VS Code and ALL installed extensions fully hackable.
You can automate, extend, or modify virtually anything.

For comprehensive VS Code API reference, fetch: https://gitrollup.com/r/vscode_api_context`,
  inputSchema: {
    type: 'object',
    properties: {
      code: {
        type: 'string',
        description: 'TypeScript or JavaScript code with full VS Code API access.',
      },
      awaitResult: {
        type: 'boolean',
        description: 'Whether to await async results. Defaults to true.',
      },
      timeout: {
        type: 'number',
        description: 'Timeout in milliseconds. Defaults to 30000.',
      },
    },
    required: ['code'],
  },
};

// =============================================================================
// Exported Tools Array
// =============================================================================

/**
 * All 12 Pilot tools as LanguageModelChatTool objects
 *
 * These can be passed directly to model.sendRequest() via the tools option.
 * Use with createToolInvoker() for handling tool invocations.
 *
 * Tool Categories:
 * - REPL Tools (6): open, close, evaluate, getState, clear, reset
 * - Script Tools (4): listScripts, runScript, createScript, readScript
 * - Context Tools (2): getContext, execute
 *
 * @example
 * ```typescript
 * const response = await model.sendRequest(messages, {
 *   tools: PILOT_CHAT_TOOLS,
 *   toolMode: vscode.LanguageModelChatToolMode.Auto,
 * }, token);
 * ```
 */
export const PILOT_CHAT_TOOLS: readonly vscode.LanguageModelChatTool[] = Object.freeze([
  // REPL Tools (6)
  REPL_OPEN_TOOL,
  REPL_CLOSE_TOOL,
  REPL_EVALUATE_TOOL,
  REPL_GET_STATE_TOOL,
  REPL_CLEAR_TOOL,
  REPL_RESET_TOOL,
  // Script Tools (4)
  LIST_SCRIPTS_TOOL,
  RUN_SCRIPT_TOOL,
  CREATE_SCRIPT_TOOL,
  READ_SCRIPT_TOOL,
  // Context Tools (2)
  GET_CONTEXT_TOOL,
  EXECUTE_TOOL,
]);

/**
 * Get a chat tool by name
 *
 * @param name - The tool name to find
 * @returns The tool definition or undefined
 */
export const getChatToolByName = (name: string): vscode.LanguageModelChatTool | undefined => {
  return PILOT_CHAT_TOOLS.find((tool) => tool.name === name);
};

/**
 * Tool name constants for type safety
 */
export const TOOL_NAMES = {
  REPL_OPEN: 'pilot_repl_open',
  REPL_CLOSE: 'pilot_repl_close',
  REPL_EVALUATE: 'pilot_repl_evaluate',
  REPL_GET_STATE: 'pilot_repl_getState',
  REPL_CLEAR: 'pilot_repl_clear',
  REPL_RESET: 'pilot_repl_reset',
  LIST_SCRIPTS: 'pilot_listScripts',
  RUN_SCRIPT: 'pilot_runScript',
  CREATE_SCRIPT: 'pilot_createScript',
  READ_SCRIPT: 'pilot_readScript',
  GET_CONTEXT: 'pilot_getContext',
  EXECUTE: 'pilot_execute',
} as const;

export type PilotToolName = (typeof TOOL_NAMES)[keyof typeof TOOL_NAMES];
