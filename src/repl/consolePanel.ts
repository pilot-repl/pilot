/**
 * Console webview panel module for the REPL interface
 *
 * Manages the webview panel that hosts the Pilot Console UI,
 * handling message passing between the webview and extension.
 *
 * @packageDocumentation
 */

import type * as vscode from 'vscode';
import type { EvalResult } from '../types/repl';
import type { Logger } from '../utils/logger';
import type { ReplEvaluator } from './evaluator';
import type { CommandHistory } from './history';

/**
 * Message types sent from webview to extension
 */
export type WebviewToExtensionMessage =
  | { readonly type: 'evaluate'; readonly code: string }
  | { readonly type: 'clear' }
  | { readonly type: 'historyRequest' }
  | { readonly type: 'ready' };

/**
 * Message types sent from extension to webview
 */
export type ExtensionToWebviewMessage =
  | { readonly type: 'result'; readonly result: EvalResult; readonly code: string }
  | { readonly type: 'clear' }
  | { readonly type: 'history'; readonly commands: readonly string[] }
  | { readonly type: 'error'; readonly message: string };

/**
 * Options for creating the console panel
 */
export interface CreateConsolePanelOptions {
  /** VS Code API */
  readonly vscodeApi: typeof vscode;
  /** Extension context for resource URIs */
  readonly extensionContext: vscode.ExtensionContext;
  /** Logger for output */
  readonly logger: Logger;
}

/**
 * Options for creating an integrated console panel with REPL
 */
export interface CreateIntegratedConsolePanelOptions extends CreateConsolePanelOptions {
  /** REPL evaluator for code execution */
  readonly evaluator: ReplEvaluator;
  /** Command history manager */
  readonly history: CommandHistory;
}

/**
 * Message handler for webview messages
 */
export type MessageHandler = (message: WebviewToExtensionMessage) => void;

/**
 * Options for showing the console panel
 */
export interface ShowPanelOptions {
  /** If true, the panel opens but doesn't steal keyboard focus. Defaults to false. */
  readonly preserveFocus?: boolean;
}

/**
 * Console panel manager interface
 */
export interface ConsolePanel {
  /**
   * Show the console panel (creates if not exists)
   * @param options - Optional show options
   */
  readonly show: (options?: ShowPanelOptions) => void;

  /**
   * Hide the console panel
   */
  readonly hide: () => void;

  /**
   * Check if the panel is currently visible
   */
  readonly isVisible: () => boolean;

  /**
   * Check if the panel exists (may be hidden)
   */
  readonly exists: () => boolean;

  /**
   * Send a message to the webview
   * @param message - Message to send
   */
  readonly postMessage: (message: ExtensionToWebviewMessage) => Promise<boolean>;

  /**
   * Set the message handler for webview messages
   * @param handler - Function to handle incoming messages
   */
  readonly onMessage: (handler: MessageHandler) => void;

  /**
   * Dispose the panel and clean up resources
   */
  readonly dispose: () => void;
}

/**
 * Console panel view type identifier
 */
const VIEW_TYPE = 'pilotConsole';

/**
 * Console panel title
 */
const PANEL_TITLE = 'Pilot Console';

/**
 * Generate the HTML content for the webview
 *
 * @param webview - The webview to generate HTML for
 * @param extensionUri - The extension's URI for loading resources
 * @returns HTML string for the webview
 */
export const generateWebviewHtml = (webview: vscode.Webview, extensionUri: vscode.Uri): string => {
  // Get the webview URI for resources (for future use with bundled assets)
  const _webviewUri = webview.asWebviewUri(extensionUri);

  // Generate a nonce for Content Security Policy
  const nonce = generateNonce();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <title>${PANEL_TITLE}</title>
  <style>
    /* ═══════════════════════════════════════════════════════════════════════
       ENTERPRISE-GRADE DESIGN SYSTEM
       Based on 4px/8px grid with WCAG AA accessibility compliance
       ═══════════════════════════════════════════════════════════════════════ */

    :root {
      /* ─── Spacing Scale (4px base) ─── */
      --space-1: 4px;
      --space-2: 8px;
      --space-3: 12px;
      --space-4: 16px;
      --space-5: 20px;
      --space-6: 24px;
      --space-8: 32px;
      --space-10: 40px;
      --space-12: 48px;

      /* ─── Typography Scale ─── */
      --font-size-xs: 11px;
      --font-size-sm: 12px;
      --font-size-base: 13px;
      --font-size-md: 14px;
      --font-size-lg: 16px;
      --font-weight-normal: 400;
      --font-weight-medium: 500;
      --font-weight-semibold: 600;
      --line-height-tight: 1.3;
      --line-height-normal: 1.5;
      --line-height-relaxed: 1.7;

      /* ─── Core Colors (VS Code theme-aware) ─── */
      --background: var(--vscode-editor-background);
      --foreground: var(--vscode-editor-foreground);
      --input-background: var(--vscode-input-background);
      --input-border: var(--vscode-input-border, var(--vscode-panel-border));
      --input-foreground: var(--vscode-input-foreground);
      --button-background: var(--vscode-button-background);
      --button-foreground: var(--vscode-button-foreground);
      --button-hover-background: var(--vscode-button-hoverBackground);
      --button-secondary-background: var(--vscode-button-secondaryBackground);
      --button-secondary-foreground: var(--vscode-button-secondaryForeground);
      --focus-border: var(--vscode-focusBorder);

      /* ─── Semantic Colors ─── */
      --success-foreground: var(--vscode-terminal-ansiGreen);
      --success-background: rgba(40, 167, 69, 0.1);
      --error-foreground: var(--vscode-terminal-ansiRed);
      --error-background: rgba(220, 53, 69, 0.1);
      --warning-foreground: var(--vscode-terminal-ansiYellow);
      --warning-background: rgba(255, 193, 7, 0.1);
      --info-foreground: var(--vscode-terminal-ansiBlue);
      --info-background: rgba(0, 123, 255, 0.08);
      --muted-foreground: var(--vscode-descriptionForeground);

      /* ─── Surface Colors ─── */
      --header-background: var(--vscode-sideBarSectionHeader-background);
      --border-color: var(--vscode-panel-border);
      --highlight-background: var(--vscode-editor-lineHighlightBackground);
      --hover-background: var(--vscode-list-hoverBackground);
      --active-background: var(--vscode-list-activeSelectionBackground);

      /* ─── Shadows & Depth ─── */
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
      --shadow-md: 0 2px 4px rgba(0, 0, 0, 0.1);
      --shadow-lg: 0 4px 8px rgba(0, 0, 0, 0.15);
      --shadow-focus: 0 0 0 2px var(--focus-border);

      /* ─── Border Radius ─── */
      --radius-sm: 3px;
      --radius-md: 4px;
      --radius-lg: 6px;
      --radius-full: 9999px;

      /* ─── Transitions ─── */
      --transition-fast: 100ms ease-out;
      --transition-normal: 150ms ease-out;
      --transition-slow: 250ms ease-out;
      --transition-bounce: 200ms cubic-bezier(0.68, -0.55, 0.265, 1.55);

      /* ─── Z-Index Scale ─── */
      --z-dropdown: 100;
      --z-sticky: 200;
      --z-modal: 300;
      --z-tooltip: 400;

      /* ─── Status Indicator Colors ─── */
      --status-ready: var(--success-foreground);
      --status-processing: var(--warning-foreground);
      --status-error: var(--error-foreground);
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: var(--vscode-editor-font-family, 'Consolas', 'Courier New', monospace);
      font-size: var(--font-size-md);
      line-height: var(--line-height-normal);
      background-color: var(--background);
      color: var(--foreground);
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    /* Smooth focus outline for accessibility */
    :focus {
      outline: none;
    }

    :focus-visible {
      outline: 2px solid var(--focus-border);
      outline-offset: 2px;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       HEADER SECTION - With animated logo and status indicator
       ═══════════════════════════════════════════════════════════════════════ */
    #header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--space-2) var(--space-4);
      background-color: var(--header-background);
      border-bottom: 1px solid var(--border-color);
      flex-shrink: 0;
      min-height: 44px;
      gap: var(--space-3);
    }

    #header-left {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    #header h1 {
      font-size: var(--font-size-base);
      font-weight: var(--font-weight-semibold);
      color: var(--foreground);
      display: flex;
      align-items: center;
      gap: var(--space-2);
      letter-spacing: 0.02em;
    }

    /* ─── Animated Logo SVG ─── */
    .logo-icon {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }

    .logo-icon .logo-triangle {
      fill: var(--success-foreground);
      transform-origin: center;
      animation: logo-pulse 3s ease-in-out infinite;
    }

    @keyframes logo-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.7; transform: scale(0.95); }
    }

    /* ─── Status Indicator with Glow Animation ─── */
    #status-container {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .status-indicator {
      width: 10px;
      height: 10px;
      border-radius: var(--radius-full);
      position: relative;
      transition: background-color var(--transition-normal);
    }

    .status-indicator::after {
      content: '';
      position: absolute;
      inset: -2px;
      border-radius: var(--radius-full);
      opacity: 0;
      transition: opacity var(--transition-normal);
    }

    .status-indicator.ready {
      background-color: var(--status-ready);
      box-shadow: 0 0 6px var(--status-ready);
    }

    .status-indicator.ready::after {
      background-color: var(--status-ready);
      animation: status-glow-green 2s ease-in-out infinite;
    }

    .status-indicator.processing {
      background-color: var(--status-processing);
      box-shadow: 0 0 6px var(--status-processing);
      animation: status-blink 0.6s ease-in-out infinite;
    }

    .status-indicator.error {
      background-color: var(--status-error);
      box-shadow: 0 0 6px var(--status-error);
      animation: status-shake 0.4s ease-in-out;
    }

    @keyframes status-glow-green {
      0%, 100% { opacity: 0.3; transform: scale(1); }
      50% { opacity: 0; transform: scale(1.5); }
    }

    @keyframes status-blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }

    @keyframes status-shake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-2px); }
      40%, 80% { transform: translateX(2px); }
    }

    #status {
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
      font-weight: var(--font-weight-medium);
      transition: color var(--transition-normal);
    }

    /* ─── Toolbar ─── */
    #toolbar {
      display: flex;
      align-items: center;
      gap: var(--space-1);
    }

    .toolbar-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: var(--muted-foreground);
      border-radius: var(--radius-md);
      cursor: pointer;
      position: relative;
      transition: all var(--transition-fast);
    }

    .toolbar-btn:hover {
      background-color: var(--hover-background);
      color: var(--foreground);
      transform: scale(1.05);
    }

    .toolbar-btn:active {
      transform: scale(0.95);
    }

    .toolbar-btn:focus-visible {
      box-shadow: var(--shadow-focus);
    }

    .toolbar-btn svg {
      width: 16px;
      height: 16px;
      pointer-events: none;
    }

    /* ─── Tooltip ─── */
    .tooltip {
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%) translateY(4px);
      background-color: var(--vscode-editorWidget-background, #333);
      color: var(--vscode-editorWidget-foreground, #fff);
      padding: var(--space-1) var(--space-2);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
      white-space: nowrap;
      opacity: 0;
      visibility: hidden;
      transition: all var(--transition-fast);
      z-index: var(--z-tooltip);
      box-shadow: var(--shadow-md);
      pointer-events: none;
    }

    .tooltip .kbd {
      display: inline-block;
      padding: 1px 4px;
      margin-left: var(--space-1);
      background: rgba(255,255,255,0.1);
      border-radius: 2px;
      font-family: inherit;
      font-size: 10px;
    }

    .toolbar-btn:hover .tooltip {
      opacity: 1;
      visibility: visible;
      transform: translateX(-50%) translateY(0);
    }

    .toolbar-divider {
      width: 1px;
      height: 20px;
      background-color: var(--border-color);
      margin: 0 var(--space-1);
    }

    /* ═══════════════════════════════════════════════════════════════════════
       OUTPUT AREA - With virtual scrolling container
       ═══════════════════════════════════════════════════════════════════════ */
    #output {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: var(--space-3) var(--space-4);
      font-family: inherit;
      scroll-behavior: smooth;
    }

    /* ─── Welcome Message ─── */
    .welcome {
      color: var(--muted-foreground);
      padding: var(--space-2) 0 var(--space-4) 0;
      border-bottom: 1px solid var(--border-color);
      margin-bottom: var(--space-3);
      animation: fade-in 0.3s ease-out;
    }

    @keyframes fade-in {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .welcome-title {
      color: var(--foreground);
      font-weight: var(--font-weight-semibold);
      font-size: var(--font-size-base);
      margin-bottom: var(--space-2);
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .welcome-title svg {
      width: 16px;
      height: 16px;
      color: var(--success-foreground);
    }

    .welcome-hint {
      font-size: var(--font-size-sm);
      line-height: var(--line-height-relaxed);
    }

    .welcome-hint kbd {
      display: inline-block;
      padding: 2px 6px;
      font-size: var(--font-size-xs);
      font-family: inherit;
      background-color: var(--highlight-background);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      margin: 0 2px;
      box-shadow: var(--shadow-sm);
      transition: all var(--transition-fast);
    }

    .welcome-hint kbd:hover {
      background-color: var(--hover-background);
      transform: translateY(-1px);
    }

    /* ─── Entry Styling with Animations ─── */
    .entry {
      margin-bottom: var(--space-4);
      padding: var(--space-3);
      border-radius: var(--radius-lg);
      background-color: transparent;
      border: 1px solid transparent;
      transition: all var(--transition-fast);
      animation: entry-slide-in 0.25s ease-out;
      position: relative;
    }

    @keyframes entry-slide-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .entry:hover {
      background-color: var(--hover-background);
      border-color: var(--border-color);
    }

    .entry:last-child {
      margin-bottom: 0;
    }

    /* ─── Entry Header ─── */
    .entry-header {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
      font-size: var(--font-size-xs);
    }

    .entry-number {
      color: var(--muted-foreground);
      font-weight: var(--font-weight-medium);
      min-width: 36px;
    }

    .entry-time {
      color: var(--muted-foreground);
      margin-left: auto;
      opacity: 0.7;
    }

    /* ─── Entry Actions (Copy button) ─── */
    .entry-actions {
      position: absolute;
      top: var(--space-2);
      right: var(--space-2);
      display: flex;
      gap: var(--space-1);
      opacity: 0;
      transition: opacity var(--transition-fast);
    }

    .entry:hover .entry-actions {
      opacity: 1;
    }

    .copy-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border: none;
      background: var(--highlight-background);
      color: var(--muted-foreground);
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .copy-btn:hover {
      background: var(--button-background);
      color: var(--button-foreground);
      transform: scale(1.1);
    }

    .copy-btn:active {
      transform: scale(0.95);
    }

    .copy-btn.copied {
      background: var(--success-background);
      color: var(--success-foreground);
    }

    .copy-btn svg {
      width: 14px;
      height: 14px;
    }

    /* ─── Code Block with Syntax Highlighting ─── */
    .entry-code {
      background-color: var(--highlight-background);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-md);
      margin-bottom: var(--space-2);
      white-space: pre-wrap;
      word-break: break-word;
      color: var(--info-foreground);
      position: relative;
      font-size: var(--font-size-sm);
      border-left: 3px solid var(--info-foreground);
    }

    .entry-code::before {
      content: '›';
      position: absolute;
      left: calc(-1 * var(--space-4) - 3px);
      color: var(--muted-foreground);
      font-weight: var(--font-weight-semibold);
    }

    /* ─── Result Styling with Type Indicators ─── */
    .entry-result {
      padding: var(--space-2) var(--space-3);
      white-space: pre-wrap;
      word-break: break-word;
      border-radius: var(--radius-md);
      font-size: var(--font-size-sm);
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
    }

    .entry-result .result-icon {
      flex-shrink: 0;
      width: 16px;
      height: 16px;
      margin-top: 2px;
    }

    .entry-result .result-content {
      flex: 1;
      min-width: 0;
    }

    /* Success result */
    .entry-result.success {
      color: var(--success-foreground);
      background-color: var(--success-background);
    }

    .entry-result.success .result-icon {
      animation: success-check 0.4s ease-out;
    }

    @keyframes success-check {
      0% { transform: scale(0) rotate(-45deg); opacity: 0; }
      50% { transform: scale(1.2) rotate(0deg); }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }

    /* Error result */
    .entry-result.error {
      color: var(--error-foreground);
      background-color: var(--error-background);
      animation: error-shake 0.4s ease-in-out;
    }

    @keyframes error-shake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-4px); }
      40%, 80% { transform: translateX(4px); }
    }

    /* Warning result */
    .entry-result.warning {
      color: var(--warning-foreground);
      background-color: var(--warning-background);
    }

    /* Log output (console.log) */
    .entry-result.log {
      color: var(--foreground);
      background-color: transparent;
      border-left: 2px solid var(--muted-foreground);
    }

    /* Undefined/null - muted */
    .entry-result.undefined {
      color: var(--muted-foreground);
      background-color: transparent;
      font-style: italic;
    }

    .entry-duration {
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
      margin-top: var(--space-1);
      padding-left: var(--space-3);
      display: flex;
      align-items: center;
      gap: var(--space-1);
    }

    .entry-duration svg {
      width: 12px;
      height: 12px;
    }

    /* ─── Collapsible Objects/Arrays (Tree View) ─── */
    .collapsible {
      cursor: pointer;
      user-select: none;
    }

    .collapsible-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
      margin-right: var(--space-1);
      color: var(--muted-foreground);
      transition: transform var(--transition-fast);
    }

    .collapsible-toggle.expanded {
      transform: rotate(90deg);
    }

    .collapsible-content {
      padding-left: var(--space-4);
      border-left: 1px solid var(--border-color);
      margin-left: var(--space-2);
      margin-top: var(--space-1);
      overflow: hidden;
      max-height: 0;
      opacity: 0;
      transition: all var(--transition-normal);
    }

    .collapsible-content.expanded {
      max-height: 2000px;
      opacity: 1;
    }

    .object-key {
      color: var(--vscode-symbolIcon-propertyForeground, #9cdcfe);
    }

    .object-value-string {
      color: var(--vscode-symbolIcon-stringForeground, #ce9178);
    }

    .object-value-number {
      color: var(--vscode-symbolIcon-numberForeground, #b5cea8);
    }

    .object-value-boolean {
      color: var(--vscode-symbolIcon-booleanForeground, #569cd6);
    }

    .object-value-null {
      color: var(--muted-foreground);
      font-style: italic;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       INPUT AREA - With auto-grow, line numbers, and enhancements
       ═══════════════════════════════════════════════════════════════════════ */
    #input-container {
      padding: var(--space-3) var(--space-4);
      border-top: 1px solid var(--border-color);
      background-color: var(--input-background);
      flex-shrink: 0;
    }

    #input-wrapper {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      position: relative;
    }

    #input-prompt {
      color: var(--info-foreground);
      font-weight: var(--font-weight-semibold);
      padding-top: 7px;
      user-select: none;
      font-size: var(--font-size-md);
      flex-shrink: 0;
    }

    #input-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      position: relative;
    }

    #input {
      width: 100%;
      background: var(--background);
      border: 1px solid var(--input-border);
      border-radius: var(--radius-md);
      color: var(--input-foreground);
      font-family: inherit;
      font-size: var(--font-size-md);
      line-height: var(--line-height-normal);
      padding: var(--space-2) var(--space-8) var(--space-2) var(--space-3);
      outline: none;
      resize: none;
      min-height: 36px;
      max-height: 200px;
      transition: all var(--transition-fast);
      box-shadow: var(--shadow-sm);
    }

    #input:hover {
      border-color: var(--focus-border);
    }

    #input:focus {
      border-color: var(--focus-border);
      box-shadow: var(--shadow-focus), var(--shadow-sm);
    }

    #input::placeholder {
      color: var(--muted-foreground);
      opacity: 0.7;
    }

    /* ─── Clear Input Button ─── */
    #clear-input-btn {
      position: absolute;
      right: var(--space-2);
      top: 50%;
      transform: translateY(-50%);
      display: none;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border: none;
      background: transparent;
      color: var(--muted-foreground);
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: all var(--transition-fast);
      opacity: 0;
    }

    #clear-input-btn.visible {
      display: flex;
      opacity: 0.6;
    }

    #clear-input-btn:hover {
      opacity: 1;
      color: var(--foreground);
      background: var(--hover-background);
    }

    #clear-input-btn svg {
      width: 14px;
      height: 14px;
    }

    /* ─── Input Footer (char count, hints) ─── */
    #input-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: var(--space-1);
      padding: 0 var(--space-1);
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
      opacity: 0;
      transition: opacity var(--transition-fast);
    }

    #input:focus ~ #input-footer,
    #input-area:hover #input-footer {
      opacity: 1;
    }

    #char-count {
      font-variant-numeric: tabular-nums;
    }

    #input-hints {
      display: flex;
      gap: var(--space-3);
    }

    #input-hints span {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    /* ─── Line Numbers (for multi-line mode) ─── */
    #line-numbers {
      position: absolute;
      left: 0;
      top: 0;
      width: 28px;
      padding: var(--space-2) var(--space-1);
      background: var(--highlight-background);
      border-right: 1px solid var(--border-color);
      border-radius: var(--radius-md) 0 0 var(--radius-md);
      font-size: var(--font-size-sm);
      line-height: var(--line-height-normal);
      color: var(--muted-foreground);
      text-align: right;
      user-select: none;
      display: none;
      overflow: hidden;
    }

    #line-numbers.visible {
      display: block;
    }

    #input.multiline {
      padding-left: 36px;
    }

    /* ─── History Navigation Indicator ─── */
    #history-indicator {
      position: absolute;
      right: 0;
      top: -24px;
      background: var(--highlight-background);
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      padding: 2px var(--space-2);
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
      opacity: 0;
      transform: translateY(4px);
      transition: all var(--transition-fast);
      pointer-events: none;
    }

    #history-indicator.visible {
      opacity: 1;
      transform: translateY(0);
    }

    /* ─── Run Button ─── */
    #run-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--space-2) var(--space-3);
      background: var(--button-background);
      color: var(--button-foreground);
      border: none;
      border-radius: var(--radius-md);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
      cursor: pointer;
      gap: var(--space-1);
      transition: all var(--transition-fast);
      flex-shrink: 0;
      min-height: 36px;
    }

    #run-btn:hover:not(:disabled) {
      background: var(--button-hover-background);
      transform: translateY(-1px);
      box-shadow: var(--shadow-md);
    }

    #run-btn:active:not(:disabled) {
      transform: translateY(0);
      box-shadow: none;
    }

    #run-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    #run-btn svg {
      width: 14px;
      height: 14px;
    }

    #run-btn .kbd-badge {
      display: inline-block;
      padding: 1px 4px;
      background: rgba(255,255,255,0.15);
      border-radius: 2px;
      font-size: 10px;
      margin-left: var(--space-1);
    }

    /* ═══════════════════════════════════════════════════════════════════════
       STATUS BAR - With live updates and counters
       ═══════════════════════════════════════════════════════════════════════ */
    #statusbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--space-1) var(--space-4);
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
      background-color: var(--header-background);
      border-top: 1px solid var(--border-color);
      flex-shrink: 0;
      min-height: 26px;
      gap: var(--space-4);
    }

    #statusbar-left {
      display: flex;
      align-items: center;
      gap: var(--space-4);
    }

    #statusbar-right {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    .status-item {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      font-variant-numeric: tabular-nums;
    }

    .status-item svg {
      width: 12px;
      height: 12px;
      opacity: 0.7;
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: var(--radius-full);
      background-color: var(--success-foreground);
      transition: all var(--transition-normal);
    }

    .status-dot.processing {
      background-color: var(--status-processing);
      animation: status-blink 0.6s ease-in-out infinite;
    }

    .status-dot.error {
      background-color: var(--status-error);
    }

    /* ─── Session Timer ─── */
    #session-timer {
      font-variant-numeric: tabular-nums;
    }

    /* ─── Scroll to Bottom Indicator ─── */
    #scroll-indicator {
      position: fixed;
      bottom: 80px;
      right: 24px;
      display: none;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      background: var(--button-background);
      color: var(--button-foreground);
      border: none;
      border-radius: var(--radius-full);
      cursor: pointer;
      box-shadow: var(--shadow-lg);
      transition: all var(--transition-fast);
      z-index: var(--z-sticky);
      opacity: 0;
      transform: translateY(8px);
    }

    #scroll-indicator.visible {
      display: flex;
      opacity: 1;
      transform: translateY(0);
    }

    #scroll-indicator:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-lg);
    }

    #scroll-indicator svg {
      width: 16px;
      height: 16px;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       SCROLLBAR STYLING
       ═══════════════════════════════════════════════════════════════════════ */
    #output::-webkit-scrollbar {
      width: 10px;
    }

    #output::-webkit-scrollbar-track {
      background: transparent;
    }

    #output::-webkit-scrollbar-thumb {
      background-color: var(--vscode-scrollbarSlider-background);
      border-radius: 5px;
      border: 2px solid transparent;
      background-clip: content-box;
    }

    #output::-webkit-scrollbar-thumb:hover {
      background-color: var(--vscode-scrollbarSlider-hoverBackground);
    }

    /* ═══════════════════════════════════════════════════════════════════════
       RIPPLE EFFECT FOR CLICKABLE ELEMENTS
       ═══════════════════════════════════════════════════════════════════════ */
    .ripple-container {
      position: relative;
      overflow: hidden;
    }

    .ripple {
      position: absolute;
      border-radius: var(--radius-full);
      background: currentColor;
      opacity: 0.2;
      transform: scale(0);
      animation: ripple-animation 0.5s ease-out;
      pointer-events: none;
    }

    @keyframes ripple-animation {
      to {
        transform: scale(2.5);
        opacity: 0;
      }
    }

    /* ═══════════════════════════════════════════════════════════════════════
       TYPING/PROCESSING INDICATOR
       ═══════════════════════════════════════════════════════════════════════ */
    .typing-indicator {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: var(--space-2) var(--space-3);
    }

    .typing-indicator span {
      width: 6px;
      height: 6px;
      border-radius: var(--radius-full);
      background-color: var(--muted-foreground);
      animation: typing-bounce 1.4s ease-in-out infinite;
    }

    .typing-indicator span:nth-child(1) { animation-delay: 0s; }
    .typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
    .typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

    @keyframes typing-bounce {
      0%, 60%, 100% { transform: translateY(0); }
      30% { transform: translateY(-6px); }
    }

    /* ═══════════════════════════════════════════════════════════════════════
       RESPONSIVE BEHAVIOR
       ═══════════════════════════════════════════════════════════════════════ */
    @media (max-width: 400px) {
      #header {
        padding: var(--space-2) var(--space-3);
      }

      #toolbar .toolbar-btn:not(:first-child):not(:last-child) {
        display: none;
      }

      #statusbar-left .status-item:not(:first-child) {
        display: none;
      }

      #run-btn .kbd-badge {
        display: none;
      }
    }

    /* ═══════════════════════════════════════════════════════════════════════
       ACCESSIBILITY - HIGH CONTRAST SUPPORT
       ═══════════════════════════════════════════════════════════════════════ */
    @media (prefers-contrast: high) {
      .entry:hover {
        border-color: var(--foreground);
      }

      #input:focus {
        border-width: 2px;
      }

      .toolbar-btn:focus-visible,
      .copy-btn:focus-visible {
        outline-width: 3px;
      }
    }

    /* ═══════════════════════════════════════════════════════════════════════
       REDUCED MOTION SUPPORT
       ═══════════════════════════════════════════════════════════════════════ */
    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
    }
  </style>
</head>
<body>
  <div id="header">
    <div id="header-left">
      <h1>
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 1721.333 1721.333"><path fill="#aab2bd" fill-rule="evenodd" d="M1021.022 693.556h-0.667zm123.689 71.467c-26.044 26.089 -60.622 40.4 -97.422 40.4h-110.133c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h60.356c11.378 -17.911 19.289 -38.222 22.8 -60H996.444c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h162.622c14.311 0 25.956 11.6 25.956 25.956 0 4.756 -0.222 9.467 -0.711 14.133 -3.156 31.511 -16.978 60.667 -39.6 83.333" class="svgShape coloraab2bd-0 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M1375.289 903.244c-1.2 -14.267 9.378 -26.844 23.644 -28.044 24.489 -2.089 147.511 -18.178 164.311 -130.267 8.844 -58.978 -11.733 -119.244 -52.489 -153.422 -92.844 -77.911 -300.222 -207.556 -645.867 -200.8 -12.222 0 -15.733 -0.267 -32.756 -0.267 -330.178 0 -529.467 125.111 -619.956 201.022 -40.711 34.178 -61.289 94.356 -52.489 153.378 16.844 112.533 135.022 128.222 158.489 130.267 14.267 1.2 24.889 13.778 23.644 28.044 -1.2 14.267 -13.822 24.889 -28.044 23.644 -16.8 -1.422 -60.533 -7.289 -103.911 -30.622 -56.889 -30.622 -92 -80.311 -101.467 -143.644 -11.289 -75.511 15.067 -154.311 70.444 -200.8 149.867 -125.733 384.444 -218.711 680 -212.933 9.378 1.511 399.778 -26.4 685.244 212.933 26.8 22.489 47.6 53.289 60.044 89.111 28.178 80.711 17.022 197.733 -94.356 255.556 -44.444 23.067 -89.244 28.978 -106.489 30.444 -12.933 1.6 -26.711 -8.489 -28 -23.6" class="svgShape color000000-1 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M338.4 1100.356c-35.6 -4.978 -61.244 -36.978 -58.444 -72.756l10.178 -128.622c1.156 -14.578 14.044 -25.2 28.444 -23.778 1.689 0.178 169.644 16.622 534.4 22.844h11.156c364.667 -6.222 532.711 -22.667 534.4 -22.844 14.578 -1.467 27.289 9.333 28.444 23.778l10.178 128.622c2.844 35.822 -22.844 67.778 -58.444 72.756 -60.8 8.489 -208.444 23.067 -514.178 25.067 21.867 0.044 -340.8 0.978 -526.133 -25.067m525.911 -26.844c302.667 -1.956 447.733 -16.267 507.244 -24.578 8.444 -1.2 14.578 -8.8 13.911 -17.289l-8.089 -102.533c-187.244 14.844 -475.156 20.844 -524.933 20.844 -285.689 -4.889 -451.911 -16.044 -512.533 -20.844l-8.089 102.578c-0.667 8.489 5.467 16.133 13.911 17.289 173.422 24.4 518.533 24.533 518.578 24.533" class="svgShape color000000-2 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M478.578 1275.067c-102.533 -66.711 -163.822 -145.022 -193.067 -214.8 0 -0.044 -0.089 -0.222 -0.089 -0.267l-0.933 -2.222c-5.956 -14.889 2.133 -30.222 16 -34.667 13.111 -4.267 27.111 2.533 32.133 15.156l0.8 1.911c0 0.044 0 0.044 0.044 0.089 16.889 40.311 61.867 118.667 173.511 191.289 213.644 138.933 489.733 138.933 703.378 0 111.6 -72.578 156.622 -150.933 173.511 -191.333 0 0 0.756 -1.867 0.756 -1.911 5.156 -12.978 19.733 -19.6 32.978 -14.8 13.111 4.756 21.022 19.556 15.022 34.578 -27.244 68.044 -89.378 148.978 -194.044 217.022 -230.8 150.133 -528.044 150.8 -760 -0.044m-193.467 -215.822s0 0.044 0 0c0 0.044 0 0 0 0m1099.2 -20.222s-0.044 0 0 0m0.622 -1.556s0 0.044 0 0q0 0.067 0 0m-523.467 -208.933c-88.756 0 -160.933 -72.178 -160.933 -160.933s72.178 -160.933 160.933 -160.933 160.933 72.178 160.933 160.933 -72.178 160.933 -160.933 160.933m0 -270c-60.133 0 -109.067 48.933 -109.067 109.067s48.933 109.067 109.067 109.067 109.067 -48.933 109.067 -109.067 -48.933 -109.067 -109.067 -109.067" class="svgShape color000000-3 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M1128.356 693.556h-107.333c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h107.333c39.378 0 71.289 -26.178 81.911 -60h-273.2c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h303.067c14.311 0 25.956 11.6 25.956 25.956 0 74.844 -60.311 137.867 -137.733 137.867" class="svgShape color000000-4 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M1047.289 805.378h-110.133c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h110.133c39.378 0 71.289 -26.178 81.867 -60H996.444c-14.311 0 -25.956 -11.6 -25.956 -25.956 0 -14.311 11.6 -25.956 25.956 -25.956h162.622c14.311 0 25.956 11.6 25.956 25.956 0 36.8 -14.311 71.378 -40.356 97.422 -26 26.133 -60.578 40.444 -97.378 40.444m-345.333 -111.822h-107.378c-36.8 0 -71.378 -14.311 -97.422 -40.356s-40.356 -60.622 -40.356 -97.422c0 -14.311 11.6 -25.956 25.956 -25.956H785.778c14.311 0 25.956 11.6 25.956 25.956 0 14.311 -11.6 25.956 -25.956 25.956h-273.2c4.133 12.978 11.289 24.889 21.2 34.8 16.222 16.222 37.778 25.156 60.711 25.156h107.378c14.311 0 25.956 11.6 25.956 25.956 0.044 14.267 -11.556 25.911 -25.867 25.911" class="svgShape color000000-5 selectable" clip-rule="evenodd"/><path fill-rule="evenodd" d="M785.778 805.378h-110.133c-36.8 0 -71.378 -14.311 -97.422 -40.356s-40.356 -60.622 -40.356 -97.422c0 -14.311 11.6 -25.956 25.956 -25.956h162.622c14.311 0 25.956 11.6 25.956 25.956 0 14.311 -11.6 25.956 -25.956 25.956H593.778c10.889 34.444 43.111 60 81.867 60H785.778c14.311 0 25.956 11.6 25.956 25.956 0.044 14.267 -11.556 25.867 -25.956 25.867" class="svgShape color000000-6 selectable" clip-rule="evenodd"/><path fill="#f0f0f0" fill-rule="evenodd" d="M675.644 805.378c-36.8 0 -71.378 -14.311 -97.422 -40.356 -22.667 -22.667 -36.444 -51.867 -39.644 -83.333 -15.244 -6.8 -29.289 -16.4 -41.422 -28.533 -26.044 -26.044 -40.356 -60.622 -40.356 -97.422 0 -14.311 11.6 -25.956 25.956 -25.956h295.556c24.267 -14.711 52.756 -23.2 83.156 -23.2s58.844 8.444 83.111 23.156h295.556c14.311 0 25.956 11.6 25.956 25.956 0 55.422 -33.111 104.356 -81.733 126 -3.2 31.422 -16.978 60.622 -39.644 83.244 -26.044 26.089 -60.622 40.4 -97.422 40.4h-102.711c-24.267 14.711 -52.711 23.156 -83.111 23.156s-58.844 -8.444 -83.111 -23.156h-102.711zm887.6 -60.444c8.844 -58.978 -11.733 -119.244 -52.489 -153.422 -92.844 -77.911 -300.222 -207.556 -645.867 -200.8 -12.222 0 -15.733 -0.267 -32.756 -0.267 -330.178 0 -529.467 125.111 -619.956 201.022 -40.711 34.178 -61.289 94.356 -52.489 153.378 16.844 112.533 135.022 128.222 158.489 130.267 0.4 0.044 0.756 0.089 1.156 0.133 13.067 1.244 181.822 16.756 533.556 22.756h11.156c364.667 -6.222 532.711 -22.667 534.4 -22.844 0.622 -0.044 1.2 -0.089 1.778 -0.133 27.289 -2.489 146.533 -19.911 163.022 -130.089" class="svgShape colorf0f0f0-7 selectable" clip-rule="evenodd"/><path fill="#fcd770" fill-rule="evenodd" d="M852.4 949.956c-285.689 -4.889 -451.911 -16.044 -512.533 -20.844l-8.089 102.578c-0.178 2.489 0.178 4.844 1.022 7.067l0.4 0.933c2.222 4.844 6.844 8.489 12.489 9.289 173.511 24.4 518.622 24.578 518.622 24.578 302.667 -1.956 447.733 -16.267 507.244 -24.578 8.444 -1.2 14.578 -8.8 13.911 -17.289l-8.089 -102.533c-187.289 14.8 -475.2 20.8 -524.978 20.8" class="svgShape colorfcd770-8 selectable" clip-rule="evenodd"/><path fill="#f0f0f0" fill-rule="evenodd" d="M1347.511 1104.267c-74.489 8.444 -220.444 19.467 -483.067 21.2 20.756 0 -302.711 0.844 -494.578 -21.111 27.333 38.178 70.267 83.733 137.111 127.2 213.644 138.933 489.733 138.933 703.378 0 66.844 -43.511 109.822 -89.067 137.156 -127.289" class="svgShape colorf0f0f0-9 selectable" clip-rule="evenodd"/><path fill="#fcd770" fill-rule="evenodd" d="M970.533 667.6c0 -60.133 -48.933 -109.067 -109.067 -109.067s-109.067 48.933 -109.067 109.067v0.044c0.044 60.133 48.933 109.022 109.067 109.022 60.178 0 109.067 -48.933 109.067 -109.067" class="svgShape colorfcd770-10 selectable" clip-rule="evenodd"/><path fill="#aab2bd" fill-rule="evenodd" d="M1128.356 641.644c39.378 0 71.289 -26.178 81.911 -60h-212.711c11.378 17.911 19.289 38.222 22.8 60zm-425.733 0.044c3.556 -21.733 11.422 -42.044 22.8 -60h-212.8c4.133 12.978 11.289 24.889 21.2 34.8 16.222 16.222 37.778 25.156 60.711 25.156h108.089zm0 51.911H593.778c10.889 34.444 43.111 60 81.867 60h49.778c-11.333 -17.956 -19.244 -38.267 -22.8 -60" class="logo-icon" clip-rule="evenodd"/></svg>
        Pilot Console
      </h1>
      <div id="status-container">
        <div class="status-indicator ready" id="status-dot"></div>
        <span id="status">Ready</span>
      </div>
    </div>
    <div id="toolbar">
      <button class="toolbar-btn ripple-container" id="btn-clear" aria-label="Clear console">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
        <span class="tooltip">Clear Console<span class="kbd">Ctrl+L</span></span>
      </button>
      <div class="toolbar-divider"></div>
      <button class="toolbar-btn ripple-container" id="btn-scroll-top" aria-label="Scroll to top">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="18 15 12 9 6 15"></polyline>
        </svg>
        <span class="tooltip">Scroll to Top</span>
      </button>
      <button class="toolbar-btn ripple-container" id="btn-scroll-bottom" aria-label="Scroll to bottom">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
        <span class="tooltip">Scroll to Bottom</span>
      </button>
      <div class="toolbar-divider"></div>
      <button class="toolbar-btn ripple-container" id="btn-export" aria-label="Export history">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        <span class="tooltip">Export History</span>
      </button>
    </div>
  </div>

  <div id="output">
    <div class="welcome">
      <div class="welcome-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M12 16v-4"></path>
          <path d="M12 8h.01"></path>
        </svg>
        Welcome to Pilot Console
      </div>
      <div class="welcome-hint">
        <kbd>Enter</kbd> Evaluate &nbsp;
        <kbd>Shift+Enter</kbd> New line &nbsp;
        <kbd>↑</kbd><kbd>↓</kbd> History &nbsp;
        <kbd>Ctrl+L</kbd> Clear<br>
        Type <code>help()</code> for available commands.
      </div>
    </div>
  </div>

  <button id="scroll-indicator" aria-label="Scroll to bottom">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
  </button>

  <div id="input-container">
    <div id="input-wrapper">
      <span id="input-prompt">&gt;</span>
      <div id="input-area">
        <div id="history-indicator"></div>
        <div id="line-numbers"></div>
        <textarea id="input" rows="1" placeholder="Enter JavaScript or TypeScript to evaluate..." autofocus spellcheck="false" aria-label="Code input"></textarea>
        <button id="clear-input-btn" aria-label="Clear input">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
        <div id="input-footer">
          <span id="char-count">0 chars</span>
          <div id="input-hints">
            <span><kbd>⏎</kbd> Run</span>
            <span><kbd>⇧⏎</kbd> Newline</span>
          </div>
        </div>
      </div>
      <button id="run-btn" aria-label="Run code">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6,4 20,12 6,20" />
        </svg>
        Run
        <span class="kbd-badge">⏎</span>
      </button>
    </div>
  </div>

  <div id="statusbar">
    <div id="statusbar-left">
      <span class="status-item">
        <span class="status-dot" id="statusbar-dot"></span>
        <span id="session-status">Session active</span>
      </span>
      <span class="status-item">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <span id="session-timer">00:00</span>
      </span>
      <span class="status-item" id="eval-count">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        0 evaluations
      </span>
    </div>
    <div id="statusbar-right">
      <span class="status-item" id="history-count">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 8v4l3 3"></path>
          <circle cx="12" cy="12" r="10"></circle>
        </svg>
        History: 0
      </span>
    </div>
  </div>

  <script nonce="${nonce}">
    (function() {
      'use strict';

      // ═══════════════════════════════════════════════════════════════════════
      // VSCODE API & DOM ELEMENTS
      // ═══════════════════════════════════════════════════════════════════════
      const vscode = acquireVsCodeApi();

      // Element references (cached for performance)
      const elements = Object.freeze({
        output: document.getElementById('output'),
        input: document.getElementById('input'),
        inputArea: document.getElementById('input-area'),
        status: document.getElementById('status'),
        statusDot: document.getElementById('status-dot'),
        statusbarDot: document.getElementById('statusbar-dot'),
        evalCountEl: document.getElementById('eval-count'),
        historyCountEl: document.getElementById('history-count'),
        charCount: document.getElementById('char-count'),
        lineNumbers: document.getElementById('line-numbers'),
        historyIndicator: document.getElementById('history-indicator'),
        clearInputBtn: document.getElementById('clear-input-btn'),
        runBtn: document.getElementById('run-btn'),
        scrollIndicator: document.getElementById('scroll-indicator'),
        sessionTimer: document.getElementById('session-timer'),
        btnClear: document.getElementById('btn-clear'),
        btnScrollTop: document.getElementById('btn-scroll-top'),
        btnScrollBottom: document.getElementById('btn-scroll-bottom'),
        btnExport: document.getElementById('btn-export'),
      });

      // ═══════════════════════════════════════════════════════════════════════
      // STATE MANAGEMENT (Immutable-style)
      // ═══════════════════════════════════════════════════════════════════════
      const createState = (initial) => {
        let state = { ...initial };
        const listeners = new Set();
        return {
          get: (key) => state[key],
          set: (key, value) => {
            const oldValue = state[key];
            state = { ...state, [key]: value };
            listeners.forEach(fn => fn(key, value, oldValue));
          },
          subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }
        };
      };

      const state = createState({
        historyIndex: -1,
        commandHistory: [],
        currentInput: '',
        evalCount: 0,
        entryNumber: 0,
        sessionStartTime: Date.now(),
        isProcessing: false,
      });

      // ═══════════════════════════════════════════════════════════════════════
      // UTILITY FUNCTIONS (Pure)
      // ═══════════════════════════════════════════════════════════════════════
      const formatDuration = (ms) => {
        if (ms < 1) return '<1ms';
        if (ms < 1000) return Math.round(ms) + 'ms';
        return (ms / 1000).toFixed(2) + 's';
      };

      const formatTime = (date) => date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });

      const formatSessionTime = (ms) => {
        const seconds = Math.floor(ms / 1000) % 60;
        const minutes = Math.floor(ms / 60000) % 60;
        const hours = Math.floor(ms / 3600000);
        if (hours > 0) {
          return String(hours).padStart(2, '0') + ':' +
                 String(minutes).padStart(2, '0') + ':' +
                 String(seconds).padStart(2, '0');
        }
        return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
      };

      const escapeHtml = (text) => {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      };

      const debounce = (fn, delay) => {
        let timeout;
        return (...args) => {
          clearTimeout(timeout);
          timeout = setTimeout(() => fn(...args), delay);
        };
      };

      // ═══════════════════════════════════════════════════════════════════════
      // RIPPLE EFFECT
      // ═══════════════════════════════════════════════════════════════════════
      const createRipple = (event, element) => {
        const rect = element.getBoundingClientRect();
        const ripple = document.createElement('span');
        ripple.className = 'ripple';
        const size = Math.max(rect.width, rect.height);
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
        ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
        element.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove());
      };

      // Add ripple effect to all ripple containers
      document.querySelectorAll('.ripple-container').forEach(el => {
        el.addEventListener('click', (e) => createRipple(e, el));
      });

      // ═══════════════════════════════════════════════════════════════════════
      // STATUS INDICATOR
      // ═══════════════════════════════════════════════════════════════════════
      const setStatus = (statusType, text) => {
        elements.status.textContent = text;
        elements.statusDot.className = 'status-indicator ' + statusType;
        if (elements.statusbarDot) {
          elements.statusbarDot.className = 'status-dot ' + (statusType === 'ready' ? '' : statusType);
        }
        state.set('isProcessing', statusType === 'processing');

        // Screen reader announcement
        const announcement = document.createElement('div');
        announcement.setAttribute('role', 'status');
        announcement.setAttribute('aria-live', 'polite');
        announcement.className = 'sr-only';
        announcement.textContent = text;
        document.body.appendChild(announcement);
        setTimeout(() => announcement.remove(), 1000);
      };

      // ═══════════════════════════════════════════════════════════════════════
      // AUTO-RESIZE TEXTAREA
      // ═══════════════════════════════════════════════════════════════════════
      const autoResize = () => {
        const input = elements.input;
        input.style.height = 'auto';
        const newHeight = Math.min(input.scrollHeight, 200);
        input.style.height = newHeight + 'px';

        // Update line numbers for multiline
        const lines = input.value.split('\\n');
        const isMultiline = lines.length > 1;
        input.classList.toggle('multiline', isMultiline);
        elements.lineNumbers.classList.toggle('visible', isMultiline);

        if (isMultiline) {
          elements.lineNumbers.innerHTML = lines.map((_, i) => '<div>' + (i + 1) + '</div>').join('');
        }

        // Update char count
        elements.charCount.textContent = input.value.length + ' chars' + (lines.length > 1 ? ', ' + lines.length + ' lines' : '');

        // Show/hide clear button
        elements.clearInputBtn.classList.toggle('visible', input.value.length > 0);
      };

      elements.input.addEventListener('input', autoResize);

      // ═══════════════════════════════════════════════════════════════════════
      // HISTORY NAVIGATION
      // ═══════════════════════════════════════════════════════════════════════
      const updateHistoryIndicator = () => {
        const index = state.get('historyIndex');
        const history = state.get('commandHistory');

        if (index >= 0 && history.length > 0) {
          elements.historyIndicator.textContent = (index + 1) + ' of ' + history.length;
          elements.historyIndicator.classList.add('visible');
        } else {
          elements.historyIndicator.classList.remove('visible');
        }
      };

      const navigateHistory = (direction) => {
        const history = state.get('commandHistory');
        let index = state.get('historyIndex');

        if (direction === 'up') {
          if (index === -1) {
            state.set('currentInput', elements.input.value);
          }
          if (index < history.length - 1) {
            index++;
            state.set('historyIndex', index);
            elements.input.value = history[index] || '';
            autoResize();
            elements.input.selectionStart = elements.input.selectionEnd = elements.input.value.length;
          }
        } else {
          if (index > 0) {
            index--;
            state.set('historyIndex', index);
            elements.input.value = history[index] || '';
            autoResize();
          } else if (index === 0) {
            state.set('historyIndex', -1);
            elements.input.value = state.get('currentInput');
            autoResize();
          }
          elements.input.selectionStart = elements.input.selectionEnd = elements.input.value.length;
        }

        updateHistoryIndicator();
      };

      // ═══════════════════════════════════════════════════════════════════════
      // SCROLL MANAGEMENT
      // ═══════════════════════════════════════════════════════════════════════
      const scrollToBottom = () => {
        elements.output.scrollTo({ top: elements.output.scrollHeight, behavior: 'smooth' });
      };

      const scrollToTop = () => {
        elements.output.scrollTo({ top: 0, behavior: 'smooth' });
      };

      const updateScrollIndicator = debounce(() => {
        const { scrollTop, scrollHeight, clientHeight } = elements.output;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
        elements.scrollIndicator.classList.toggle('visible', !isNearBottom && scrollHeight > clientHeight);
      }, 100);

      elements.output.addEventListener('scroll', updateScrollIndicator);
      elements.scrollIndicator.addEventListener('click', scrollToBottom);

      // ═══════════════════════════════════════════════════════════════════════
      // COPY TO CLIPBOARD
      // ═══════════════════════════════════════════════════════════════════════
      const copyToClipboard = async (text, button) => {
        try {
          await navigator.clipboard.writeText(text);
          button.classList.add('copied');
          const originalSvg = button.innerHTML;
          button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
          setTimeout(() => {
            button.classList.remove('copied');
            button.innerHTML = originalSvg;
          }, 1500);
        } catch (err) {
          console.error('Failed to copy:', err);
        }
      };

      // ═══════════════════════════════════════════════════════════════════════
      // COLLAPSIBLE OBJECTS
      // ═══════════════════════════════════════════════════════════════════════
      const isCollapsible = (value) => {
        if (typeof value !== 'string') return false;
        const trimmed = value.trim();
        return (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
               (trimmed.startsWith('[') && trimmed.endsWith(']'));
      };

      const formatValue = (value, depth = 0) => {
        if (value === null) return '<span class="object-value-null">null</span>';
        if (value === undefined) return '<span class="object-value-null">undefined</span>';
        if (typeof value === 'string') return '<span class="object-value-string">"' + escapeHtml(value) + '"</span>';
        if (typeof value === 'number') return '<span class="object-value-number">' + value + '</span>';
        if (typeof value === 'boolean') return '<span class="object-value-boolean">' + value + '</span>';
        if (Array.isArray(value)) {
          if (value.length === 0) return '[]';
          if (depth > 2) return '[...]';
          return '[' + value.map(v => formatValue(v, depth + 1)).join(', ') + ']';
        }
        if (typeof value === 'object') {
          const keys = Object.keys(value);
          if (keys.length === 0) return '{}';
          if (depth > 2) return '{...}';
          return '{' + keys.map(k => '<span class="object-key">' + escapeHtml(k) + '</span>: ' + formatValue(value[k], depth + 1)).join(', ') + '}';
        }
        return String(value);
      };

      // ═══════════════════════════════════════════════════════════════════════
      // ENTRY CREATION
      // ═══════════════════════════════════════════════════════════════════════
      const createEntryElement = (code, result, num) => {
        const entry = document.createElement('div');
        entry.className = 'entry';
        entry.setAttribute('role', 'article');
        entry.setAttribute('aria-label', 'Evaluation ' + num);

        // Entry actions (copy button)
        const actions = document.createElement('div');
        actions.className = 'entry-actions';

        const copyBtn = document.createElement('button');
        copyBtn.className = 'copy-btn';
        copyBtn.setAttribute('aria-label', 'Copy to clipboard');
        copyBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const textToCopy = code + '\\n// => ' + (result.type === 'success' ? result.displayValue : result.message);
          copyToClipboard(textToCopy, copyBtn);
        });
        actions.appendChild(copyBtn);
        entry.appendChild(actions);

        // Header
        const header = document.createElement('div');
        header.className = 'entry-header';

        const numberSpan = document.createElement('span');
        numberSpan.className = 'entry-number';
        numberSpan.textContent = '[' + num + ']';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'entry-time';
        timeSpan.textContent = formatTime(new Date());

        header.appendChild(numberSpan);
        header.appendChild(timeSpan);

        // Code block
        const codeDiv = document.createElement('div');
        codeDiv.className = 'entry-code';
        codeDiv.textContent = code;

        // Result with icon
        const resultDiv = document.createElement('div');
        const resultType = result.type === 'success' ?
          (result.displayValue === 'undefined' ? 'undefined' : 'success') :
          'error';
        resultDiv.className = 'entry-result ' + resultType;

        // Add icon based on result type
        const iconSvg = document.createElement('span');
        iconSvg.className = 'result-icon';
        if (resultType === 'success') {
          iconSvg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        } else if (resultType === 'error') {
          iconSvg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
        } else {
          iconSvg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="1"></circle></svg>';
        }

        const resultContent = document.createElement('span');
        resultContent.className = 'result-content';
        resultContent.textContent = result.type === 'success' ? result.displayValue : result.message;

        resultDiv.appendChild(iconSvg);
        resultDiv.appendChild(resultContent);

        entry.appendChild(header);
        entry.appendChild(codeDiv);
        entry.appendChild(resultDiv);

        // Duration
        if (result.durationMs !== undefined) {
          const durationDiv = document.createElement('div');
          durationDiv.className = 'entry-duration';
          durationDiv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> ' + formatDuration(result.durationMs);
          entry.appendChild(durationDiv);
        }

        return entry;
      };

      const addEntry = (code, result, num) => {
        const entry = createEntryElement(code, result, num);
        elements.output.appendChild(entry);

        // Use requestAnimationFrame for smooth scrolling
        requestAnimationFrame(() => {
          scrollToBottom();
        });
      };

      const addError = (message) => {
        const entry = document.createElement('div');
        entry.className = 'entry';

        const resultDiv = document.createElement('div');
        resultDiv.className = 'entry-result error';
        resultDiv.innerHTML = '<span class="result-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg></span><span class="result-content">' + escapeHtml(message) + '</span>';

        entry.appendChild(resultDiv);
        elements.output.appendChild(entry);
        scrollToBottom();
      };

      // ═══════════════════════════════════════════════════════════════════════
      // SESSION TIMER
      // ═══════════════════════════════════════════════════════════════════════
      const updateSessionTimer = () => {
        const elapsed = Date.now() - state.get('sessionStartTime');
        elements.sessionTimer.textContent = formatSessionTime(elapsed);
      };

      setInterval(updateSessionTimer, 1000);
      updateSessionTimer();

      // ═══════════════════════════════════════════════════════════════════════
      // EVALUATE CODE
      // ═══════════════════════════════════════════════════════════════════════
      const evaluateCode = () => {
        const code = elements.input.value.trim();
        if (code && !state.get('isProcessing')) {
          setStatus('processing', 'Evaluating...');
          vscode.postMessage({ type: 'evaluate', code });
          elements.input.value = '';
          autoResize();
          state.set('historyIndex', -1);
          state.set('currentInput', '');
          updateHistoryIndicator();
        }
      };

      // ═══════════════════════════════════════════════════════════════════════
      // EXPORT HISTORY
      // ═══════════════════════════════════════════════════════════════════════
      const exportHistory = () => {
        const history = state.get('commandHistory');
        if (history.length === 0) {
          alert('No history to export');
          return;
        }
        const content = '// Pilot Console History\\n// Exported: ' + new Date().toISOString() + '\\n\\n' +
          history.map((cmd, i) => '// [' + (history.length - i) + ']\\n' + cmd).join('\\n\\n');

        const blob = new Blob([content], { type: 'text/javascript' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pilot-console-history-' + Date.now() + '.js';
        a.click();
        URL.revokeObjectURL(url);
      };

      // ═══════════════════════════════════════════════════════════════════════
      // EVENT HANDLERS
      // ═══════════════════════════════════════════════════════════════════════

      // Input keyboard handling
      elements.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          evaluateCode();
        } else if (e.key === 'ArrowUp' && elements.input.selectionStart === 0) {
          e.preventDefault();
          navigateHistory('up');
        } else if (e.key === 'ArrowDown' && elements.input.selectionEnd === elements.input.value.length) {
          e.preventDefault();
          navigateHistory('down');
        } else if (e.key === 'l' && e.ctrlKey) {
          e.preventDefault();
          vscode.postMessage({ type: 'clear' });
        } else if (e.key === 'Escape') {
          state.set('historyIndex', -1);
          elements.input.value = '';
          autoResize();
          updateHistoryIndicator();
        }
      });

      // Run button
      elements.runBtn.addEventListener('click', evaluateCode);

      // Clear input button
      elements.clearInputBtn.addEventListener('click', () => {
        elements.input.value = '';
        autoResize();
        elements.input.focus();
      });

      // Toolbar buttons
      elements.btnClear.addEventListener('click', () => vscode.postMessage({ type: 'clear' }));
      elements.btnScrollTop.addEventListener('click', scrollToTop);
      elements.btnScrollBottom.addEventListener('click', scrollToBottom);
      elements.btnExport.addEventListener('click', exportHistory);

      // Handle messages from extension
      window.addEventListener('message', (event) => {
        const message = event.data;

        switch (message.type) {
          case 'result':
            setStatus('ready', 'Ready');
            state.set('evalCount', state.get('evalCount') + 1);
            state.set('entryNumber', state.get('entryNumber') + 1);
            const evalCount = state.get('evalCount');
            elements.evalCountEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg> ' + evalCount + ' evaluation' + (evalCount !== 1 ? 's' : '');
            addEntry(message.code, message.result, state.get('entryNumber'));

            // Add to local history
            const history = state.get('commandHistory');
            if (history[0] !== message.code) {
              const newHistory = [message.code, ...history].slice(0, 100);
              state.set('commandHistory', newHistory);
              elements.historyCountEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"></path><circle cx="12" cy="12" r="10"></circle></svg> History: ' + newHistory.length;
            }
            break;

          case 'clear':
            elements.output.innerHTML = '<div class="welcome"><div class="welcome-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg> Console cleared</div></div>';
            state.set('entryNumber', 0);
            break;

          case 'history':
            state.set('commandHistory', [...message.commands]);
            elements.historyCountEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3"></path><circle cx="12" cy="12" r="10"></circle></svg> History: ' + message.commands.length;
            break;

          case 'error':
            setStatus('error', 'Error');
            addError(message.message);
            // Reset to ready after error animation
            setTimeout(() => setStatus('ready', 'Ready'), 2000);
            break;
        }
      });

      // Focus input when clicking inside the output area (convenience)
      // Only refocus if clicking within the webview's output area, not on buttons
      elements.output.addEventListener('click', (e) => {
        if (window.getSelection().toString() === '' &&
            !e.target.closest('button') &&
            !e.target.closest('.entry-actions') &&
            !e.target.closest('.copy-btn')) {
          elements.input.focus();
        }
      });

      // Send ready message
      vscode.postMessage({ type: 'ready' });

      // Add screen reader only styles
      const srOnlyStyle = document.createElement('style');
      srOnlyStyle.textContent = '.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }';
      document.head.appendChild(srOnlyStyle);
    })();
  </script>
</body>
</html>`;
};

/**
 * Generate a random nonce for Content Security Policy
 */
const generateNonce = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Default webview options for the console panel
 */
const getWebviewOptions = (extensionUri: vscode.Uri): vscode.WebviewOptions => ({
  enableScripts: true,
  localResourceRoots: [extensionUri],
});

/**
 * Create a console panel manager
 *
 * The panel manager handles creating, showing, hiding, and disposing
 * the webview panel, as well as message passing between the webview
 * and extension.
 *
 * @param options - Panel creation options
 * @returns Console panel manager
 *
 * @example
 * ```typescript
 * const panel = createConsolePanel({
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   logger,
 * });
 *
 * // Show the console
 * panel.show();
 *
 * // Handle messages from webview
 * panel.onMessage((message) => {
 *   if (message.type === 'evaluate') {
 *     const result = await evaluator.evaluate(message.code);
 *     panel.postMessage({ type: 'result', result, code: message.code });
 *   }
 * });
 *
 * // Clean up
 * panel.dispose();
 * ```
 */
export const createConsolePanel = (options: CreateConsolePanelOptions): ConsolePanel => {
  const { vscodeApi, extensionContext, logger } = options;

  // Internal state
  let panel: vscode.WebviewPanel | undefined;
  let messageHandler: MessageHandler | undefined;

  /**
   * Create the webview panel
   */
  const createPanel = (): vscode.WebviewPanel => {
    logger.debug('Creating console panel');

    const newPanel = vscodeApi.window.createWebviewPanel(
      VIEW_TYPE,
      PANEL_TITLE,
      vscodeApi.ViewColumn.Two,
      {
        ...getWebviewOptions(extensionContext.extensionUri),
        retainContextWhenHidden: true,
      },
    );

    // Set the HTML content
    newPanel.webview.html = generateWebviewHtml(newPanel.webview, extensionContext.extensionUri);

    // Handle messages from webview
    newPanel.webview.onDidReceiveMessage(
      (message: WebviewToExtensionMessage) => {
        logger.debug('Received message from webview', { type: message.type });

        if (messageHandler) {
          messageHandler(message);
        }
      },
      undefined,
      extensionContext.subscriptions,
    );

    // Handle panel disposal
    newPanel.onDidDispose(
      () => {
        logger.debug('Console panel disposed');
        panel = undefined;
      },
      undefined,
      extensionContext.subscriptions,
    );

    // Handle visibility changes
    newPanel.onDidChangeViewState(
      (e) => {
        logger.debug('Console panel visibility changed', { visible: e.webviewPanel.visible });
      },
      undefined,
      extensionContext.subscriptions,
    );

    return newPanel;
  };

  const show = (options?: ShowPanelOptions): void => {
    const preserveFocus = options?.preserveFocus ?? false;

    if (panel) {
      // Panel exists, just reveal it (with optional focus preservation)
      panel.reveal(vscodeApi.ViewColumn.Two, preserveFocus);
      logger.info('Console panel revealed', { preserveFocus });
    } else {
      // Create new panel
      panel = createPanel();
      // If preserveFocus is requested, reveal without focus
      if (preserveFocus) {
        panel.reveal(vscodeApi.ViewColumn.Two, true);
      }
      logger.info('Console panel created', { preserveFocus });
    }
  };

  const hide = (): void => {
    // VS Code doesn't have a hide API, so we dispose instead
    // The retainContextWhenHidden option preserves state when the panel loses focus
    if (panel) {
      logger.debug('Hiding console panel (disposing)');
      panel.dispose();
      panel = undefined;
    }
  };

  const isVisible = (): boolean => {
    return panel?.visible ?? false;
  };

  const exists = (): boolean => {
    return panel !== undefined;
  };

  const postMessage = async (message: ExtensionToWebviewMessage): Promise<boolean> => {
    if (!panel) {
      logger.warn('Cannot post message: panel does not exist');
      return false;
    }

    logger.debug('Posting message to webview', { type: message.type });
    return panel.webview.postMessage(message);
  };

  const onMessage = (handler: MessageHandler): void => {
    messageHandler = handler;
  };

  const dispose = (): void => {
    if (panel) {
      panel.dispose();
      panel = undefined;
    }
    messageHandler = undefined;
    logger.info('Console panel manager disposed');
  };

  return {
    show,
    hide,
    isVisible,
    exists,
    postMessage,
    onMessage,
    dispose,
  };
};

/**
 * Create a message handler that integrates with the REPL evaluator and history
 *
 * This is a pure function that creates a handler for processing webview messages.
 * The handler evaluates code, manages history, and sends results back.
 *
 * @param evaluator - REPL evaluator for code execution
 * @param history - Command history manager
 * @param panel - Console panel for sending responses
 * @param logger - Logger for output
 * @returns Message handler function
 */
export const createMessageHandler = (
  evaluator: ReplEvaluator,
  history: CommandHistory,
  panel: ConsolePanel,
  logger: Logger,
): MessageHandler => {
  return (message: WebviewToExtensionMessage): void => {
    switch (message.type) {
      case 'evaluate':
        handleEvaluate(message.code, evaluator, history, panel, logger);
        break;

      case 'clear':
        handleClear(panel, logger);
        break;

      case 'historyRequest':
        handleHistoryRequest(history, panel, logger);
        break;

      case 'ready':
        handleReady(history, panel, logger);
        break;
    }
  };
};

/**
 * Handle an evaluate message from the webview
 *
 * Note: The evaluator's onEvaluationResult callback (set in createIntegratedConsolePanel)
 * handles sending results to the webview. This function only needs to trigger the
 * evaluation and manage history.
 */
const handleEvaluate = (
  code: string,
  evaluator: ReplEvaluator,
  history: CommandHistory,
  _panel: ConsolePanel,
  logger: Logger,
): void => {
  logger.debug('Evaluating code from webview', { codeLength: code.length });

  // Evaluate the code - the onEvaluationResult callback will update the webview
  evaluator
    .evaluate(code)
    .match(
      (success) => {
        // Add to history on success
        history.add(code);
        logger.debug('Evaluation successful', { duration: success.durationMs });
      },
      (error) => {
        // Still add to history on error (user might want to fix and retry)
        history.add(code);
        logger.debug('Evaluation failed', { message: error.message });
      },
    )
    .catch((err) => {
      // Handle unexpected errors - this is a fallback for truly unexpected issues
      logger.error('Unexpected evaluation error', err);
    });
};

/**
 * Handle a clear message from the webview
 */
const handleClear = (panel: ConsolePanel, logger: Logger): void => {
  logger.debug('Clearing console');
  panel.postMessage({ type: 'clear' });
};

/**
 * Handle a history request from the webview
 */
const handleHistoryRequest = (
  history: CommandHistory,
  panel: ConsolePanel,
  logger: Logger,
): void => {
  const commands = history.getAll();
  logger.debug('Sending history', { count: commands.length });
  panel.postMessage({ type: 'history', commands });
};

/**
 * Handle a ready message from the webview
 */
const handleReady = (history: CommandHistory, panel: ConsolePanel, logger: Logger): void => {
  // Send initial history to webview
  const commands = history.getAll();
  logger.debug('Webview ready, sending history', { count: commands.length });
  panel.postMessage({ type: 'history', commands });
};

/**
 * Create an integrated console panel with REPL evaluator and history
 *
 * This is a convenience factory that creates a console panel and wires up
 * the message handler to the evaluator and history automatically.
 *
 * @param options - Integrated panel creation options
 * @returns Console panel manager (already configured)
 *
 * @example
 * ```typescript
 * const panel = createIntegratedConsolePanel({
 *   vscodeApi: vscode,
 *   extensionContext: context,
 *   logger,
 *   evaluator,
 *   history,
 * });
 *
 * // Just show - everything is wired up
 * panel.show();
 * ```
 */
export const createIntegratedConsolePanel = (
  options: CreateIntegratedConsolePanelOptions,
): ConsolePanel => {
  const { evaluator, history, logger, ...panelOptions } = options;

  // Create the base panel
  const panel = createConsolePanel({ ...panelOptions, logger });

  // Wire up the message handler
  const messageHandler = createMessageHandler(evaluator, history, panel, logger);
  panel.onMessage(messageHandler);

  // Wire up REPL actions so $.clear() etc. can communicate with the panel
  // Also wire up onEvaluationResult so evaluations from Copilot tools update the UI
  evaluator.setActions({
    onClear: () => {
      logger.debug('$.clear() called - clearing console');
      panel.postMessage({ type: 'clear' });
    },
    getCommandHistory: (count: number) => {
      return history.getAll().slice(-count);
    },
    onEvaluationResult: (code, result) => {
      // Update the console UI with the result (works for both webview and Copilot tool evaluations)
      logger.debug('Evaluation result - updating console', { resultType: result.type });
      panel.postMessage({
        type: 'result',
        code,
        result,
      });
    },
  });

  return panel;
};
