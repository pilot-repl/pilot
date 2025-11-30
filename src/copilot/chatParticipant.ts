/**
 * Pilot Chat Participant
 *
 * Registers the @pilot chat participant with VS Code's Copilot Chat.
 * This enables users to interact with Pilot tools through natural language
 * by mentioning @pilot in the chat.
 *
 * @packageDocumentation
 */

import * as vscode from 'vscode';
import type { Logger } from '../utils/logger';
import { PILOT_CHAT_TOOLS } from './chatTools';
import type { ToolInvoker } from './toolInvoker';
import { toLanguageModelToolResult } from './toolInvoker';

// =============================================================================
// Types
// =============================================================================

/**
 * Dependencies for the chat participant
 */
export interface ChatParticipantDependencies {
  /** VS Code API namespace */
  readonly vscode: typeof vscode;
  /** Extension context for subscriptions */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
  /** Tool invoker for direct tool invocation (optional - falls back to global) */
  readonly toolInvoker?: ToolInvoker;
}

/**
 * Result of chat participant registration
 */
export interface ChatParticipantRegistration {
  /** The registered chat participant */
  readonly participant: vscode.ChatParticipant;
  /** Disposable for cleanup */
  readonly disposable: vscode.Disposable;
}

// =============================================================================
// Constants
// =============================================================================

/**
 * Chat participant ID (must match package.json)
 */
const PARTICIPANT_ID = 'pilot.pilot';

/**
 * System prompt providing context about Pilot to the language model
 */
const PILOT_SYSTEM_PROMPT = `You are the Pilot assistant for VS Code, a power tool that makes VS Code fully hackable. You help users hack, script and automate VS Code using TypeScript and JavaScript.

## Your Capabilities

You have access to **12 Pilot tools** that let you:

### REPL Tools (Interactive Coding)
- \`pilot_repl_open\` — Open the interactive REPL console
- \`pilot_repl_close\` — Close the REPL console
- \`pilot_repl_evaluate\` — Execute TypeScript/JavaScript code with persistent state
- \`pilot_repl_getState\` — Get current REPL session info (variables, history)
- \`pilot_repl_clear\` — Clear output, history, or variables
- \`pilot_repl_reset\` — Reset the entire REPL session

### Script Tools (Saved Automations)
- \`pilot_listScripts\` — List available scripts (global & workspace)
- \`pilot_runScript\` — Run a script by name
- \`pilot_createScript\` — Create a new script file
- \`pilot_readScript\` — Read script content and metadata

### Context Tools
- \`pilot_getContext\` — Get current editor, selection, workspace state
- \`pilot_execute\` — One-shot code execution (no state persistence)

## When to Use Which Tool

**For most tasks, use \`pilot_repl_evaluate\` with code like:**
\`\`\`typescript
// Access any extension
const gitExt = vscode.extensions.getExtension('vscode.git');

// Run any command
await vscode.commands.executeCommand('workbench.action.files.save');

// Manipulate editors
const editor = vscode.window.activeTextEditor;
await editor.edit(e => e.insert(new vscode.Position(0, 0), 'Hello'));

// Access workspace
const files = await vscode.workspace.findFiles('**/*.ts');
\`\`\`

**Variables persist between calls.** Use \`_\`, \`__\`, \`___\` for recent results.

## Key Resources

For VS Code API documentation, fetch: \`https://gitrollup.com/r/vscode_api_context\`

## Approach

1. Use \`pilot_getContext\` to understand current state
2. Use \`pilot_repl_evaluate\` for interactive exploration and multi-step tasks
3. Use \`pilot_execute\` for simple one-off operations
4. Use \`pilot_createScript\` to save useful automations

Be proactive — when users ask to hack, script, manipulate, or automate something involving VS Code or extensions, use the appropriate Pilot tools to assist them.`;

/**
 * Maximum number of tool calling rounds to prevent infinite loops
 */
const MAX_TOOL_ROUNDS = 200;

// =============================================================================
// Implementation
// =============================================================================

/**
 * Invoke a tool using either the direct invoker or global invocation
 */
const invokeToolSafely = async (
  toolCall: vscode.LanguageModelToolCallPart,
  toolInvoker: ToolInvoker | undefined,
  toolInvocationToken: vscode.ChatParticipantToolToken | undefined,
  token: vscode.CancellationToken,
  logger: Logger,
): Promise<vscode.LanguageModelToolResult> => {
  try {
    // Use direct invoker if available
    if (toolInvoker?.hasHandler(toolCall.name)) {
      const result = await toolInvoker.invoke(toolCall.name, toolCall.input, token);
      return toLanguageModelToolResult(result, vscode);
    }

    // Fall back to global invocation
    return await vscode.lm.invokeTool(
      toolCall.name,
      {
        input: toolCall.input,
        toolInvocationToken,
      },
      token,
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error(`Tool ${toolCall.name} failed: ${errorMessage}`);
    // Return error as tool result so the model can handle it
    return new vscode.LanguageModelToolResult([
      new vscode.LanguageModelTextPart(JSON.stringify({ success: false, error: errorMessage })),
    ]);
  }
};

/**
 * Creates the request handler for the @pilot chat participant
 */
const createRequestHandler = (
  logger: Logger,
  toolInvoker?: ToolInvoker,
): vscode.ChatRequestHandler => {
  return async (
    request: vscode.ChatRequest,
    context: vscode.ChatContext,
    stream: vscode.ChatResponseStream,
    token: vscode.CancellationToken,
  ): Promise<vscode.ChatResult> => {
    logger.debug(`@pilot received: ${request.prompt}`);

    try {
      // Build messages with system context
      const messages: vscode.LanguageModelChatMessage[] = [
        vscode.LanguageModelChatMessage.User(PILOT_SYSTEM_PROMPT),
      ];

      // Add conversation history for context
      for (const turn of context.history) {
        if (turn instanceof vscode.ChatRequestTurn) {
          messages.push(vscode.LanguageModelChatMessage.User(turn.prompt));
        } else if (turn instanceof vscode.ChatResponseTurn) {
          // Extract text from response
          const responseText = turn.response
            .map((part) => {
              if (part instanceof vscode.ChatResponseMarkdownPart) {
                return part.value.value;
              }
              return '';
            })
            .join('');
          if (responseText) {
            messages.push(vscode.LanguageModelChatMessage.Assistant(responseText));
          }
        }
      }

      // Add the current user request
      messages.push(vscode.LanguageModelChatMessage.User(request.prompt));

      // Get the language model
      const model = request.model;

      // Use PILOT_CHAT_TOOLS directly instead of filtering from vscode.lm.tools
      logger.debug(`Using ${PILOT_CHAT_TOOLS.length} Pilot chat tools`);

      // Tool calling loop - continue until model stops requesting tools
      let round = 0;
      while (round < MAX_TOOL_ROUNDS) {
        round++;

        if (token.isCancellationRequested) {
          break;
        }

        // Send request with tool access - use PILOT_CHAT_TOOLS directly
        const chatResponse = await model.sendRequest(
          messages,
          {
            tools: [...PILOT_CHAT_TOOLS],
            toolMode: vscode.LanguageModelChatToolMode.Auto,
          },
          token,
        );

        // Collect response parts
        const textParts: string[] = [];
        const toolCalls: vscode.LanguageModelToolCallPart[] = [];

        for await (const part of chatResponse.stream) {
          if (token.isCancellationRequested) {
            break;
          }

          if (part instanceof vscode.LanguageModelTextPart) {
            textParts.push(part.value);
            stream.markdown(part.value);
          } else if (part instanceof vscode.LanguageModelToolCallPart) {
            toolCalls.push(part);
          }
        }

        // If no tool calls, we're done
        if (toolCalls.length === 0) {
          logger.debug(`Round ${round}: No tool calls, conversation complete`);
          break;
        }

        logger.debug(`Round ${round}: Processing ${toolCalls.length} tool calls`);

        // Process each tool call and build messages for next round
        // First, add an assistant message with the tool calls
        const assistantContent: (
          | vscode.LanguageModelTextPart
          | vscode.LanguageModelToolCallPart
        )[] = [];

        // Add any text the assistant produced before/during tool calls
        if (textParts.length > 0) {
          assistantContent.push(new vscode.LanguageModelTextPart(textParts.join('')));
        }

        // Add all tool calls to the assistant message
        for (const toolCall of toolCalls) {
          assistantContent.push(toolCall);
        }

        messages.push(vscode.LanguageModelChatMessage.Assistant(assistantContent));

        // Now invoke each tool and create a user message with results
        const toolResults: vscode.LanguageModelToolResultPart[] = [];

        for (const toolCall of toolCalls) {
          if (token.isCancellationRequested) {
            break;
          }

          stream.progress(`Running ${toolCall.name}...`);

          const result = await invokeToolSafely(
            toolCall,
            toolInvoker,
            request.toolInvocationToken,
            token,
            logger,
          );

          // Create tool result part with matching callId
          toolResults.push(new vscode.LanguageModelToolResultPart(toolCall.callId, result.content));

          logger.debug(`Tool ${toolCall.name} completed`);
        }

        // Add user message with all tool results
        messages.push(vscode.LanguageModelChatMessage.User(toolResults));
      }

      if (round >= MAX_TOOL_ROUNDS) {
        logger.warn(`Reached maximum tool calling rounds (${MAX_TOOL_ROUNDS})`);
        stream.markdown(
          '\n\n*Note: Reached maximum number of tool calls. Some operations may be incomplete.*',
        );
      }

      return {};
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error(`@pilot request failed: ${errorMessage}`);

      // Show error to user
      stream.markdown(
        `I encountered an error while processing your request: ${errorMessage}\n\nPlease try again or check the Pilot output for more details.`,
      );

      return {
        errorDetails: {
          message: errorMessage,
        },
      };
    }
  };
};

/**
 * Creates the follow-up provider for @pilot
 */
const createFollowUpProvider = (): vscode.ChatFollowupProvider => {
  return {
    provideFollowups: (
      result: vscode.ChatResult,
      _context: vscode.ChatContext,
      _token: vscode.CancellationToken,
    ): vscode.ProviderResult<vscode.ChatFollowup[]> => {
      // Don't provide follow-ups if there was an error
      if (result.errorDetails) {
        return [];
      }

      // Provide helpful follow-up suggestions
      return [
        {
          prompt: 'Show me what scripts are available',
          label: 'List scripts',
        },
        {
          prompt: 'Get the current editor context',
          label: 'Get context',
        },
        {
          prompt: 'Open the REPL console',
          label: 'Open REPL',
        },
      ];
    },
  };
};

/**
 * Registers the @pilot chat participant with VS Code
 *
 * The participant enables users to interact with Pilot tools through
 * natural language in the Copilot Chat interface.
 *
 * @param deps - Dependencies for registration
 * @returns Registration result with participant and disposable
 *
 * @example
 * ```typescript
 * const registration = registerPilotChatParticipant({
 *   vscode,
 *   extensionContext: context,
 *   logger,
 * });
 *
 * // Later, for cleanup:
 * registration.disposable.dispose();
 * ```
 */
export const registerPilotChatParticipant = (
  deps: ChatParticipantDependencies,
): ChatParticipantRegistration | undefined => {
  const { vscode: vscodeApi, extensionContext, logger, toolInvoker } = deps;

  // Check if chat API is available
  if (!vscodeApi.chat?.createChatParticipant) {
    logger.warn('VS Code Chat API not available. @pilot chat participant not registered.');
    return undefined;
  }

  try {
    logger.info('Registering @pilot chat participant...');

    // Create the chat participant with optional tool invoker
    const participant = vscodeApi.chat.createChatParticipant(
      PARTICIPANT_ID,
      createRequestHandler(logger, toolInvoker),
    );

    // Set participant properties
    participant.iconPath = new vscodeApi.ThemeIcon('rocket');
    participant.followupProvider = createFollowUpProvider();

    // Add to subscriptions
    extensionContext.subscriptions.push(participant);

    logger.info('@pilot chat participant registered successfully');

    return {
      participant,
      disposable: participant,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to register @pilot chat participant: ${errorMessage}`);
    return undefined;
  }
};

/**
 * Creates a disposable for the chat participant registration
 */
export const createParticipantDisposable = (
  registration: ChatParticipantRegistration | undefined,
): vscode.Disposable => {
  return {
    dispose: () => {
      registration?.disposable.dispose();
    },
  };
};
