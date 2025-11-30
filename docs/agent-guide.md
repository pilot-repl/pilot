# Pilot Agent Guide

You have **full, unrestricted access** to the VS Code API, and all installed extension's APIs through the Pilot extension. You can automate any VS Code functionality, manipulate files, control the editor, run terminal commands, execute arbitrary API calls, manipulate extension APIs, manipulate VS Code internals & user interfaces, find unlisted commands, execute unlisted commands, execute arbitrary code, and much more. The Pilot extension makes VS Code fully scriptable / hackable. Think Tampermonkey but for VS Code.

---

## VERY IMPORTANT CONTEXT: VS Code API Reference

For complete VS Code API type definitions and documentation, fetch the content at:

**`https://gitrollup.com/r/vscode_api_context`**

---

## Available Tools

Pilot provides **12 tools** organized into three categories:

### REPL Tools (6 tools)

Interactive TypeScript/JavaScript execution environment with persistent state.

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `pilot_repl_open` | Opens the REPL console panel | `focus?: boolean`, `preserveSession?: boolean` |
| `pilot_repl_close` | Closes the REPL console panel | `saveSession?: boolean` |
| `pilot_repl_evaluate` | Evaluates code in REPL context | `code: string` (required), `addToHistory?: boolean`, `timeout?: number` |
| `pilot_repl_getState` | Gets current REPL session state | `includeHistory?: boolean`, `historyLimit?: number` |
| `pilot_repl_clear` | Clears REPL output/history/variables | `target?: 'output' \| 'history' \| 'variables' \| 'all'` |
| `pilot_repl_reset` | Fully resets the REPL session | `keepOpen?: boolean` |

### Script Tools (4 tools)

Manage and execute Pilot scripts stored in `~/.pilot/scripts` (global) or `.pilot/scripts` (workspace).

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `pilot_listScripts` | Lists all available scripts | `location?: 'global' \| 'workspace' \| 'all'`, `includeContent?: boolean` |
| `pilot_runScript` | Runs a script by name or path | `script: string` (required), `location?: 'global' \| 'workspace'`, `timeout?: number` |
| `pilot_createScript` | Creates a new script file | `name: string`, `content: string`, `location: 'global' \| 'workspace'` (all required), `description?: string`, `icon?: string`, `category?: string`, `openAfterCreate?: boolean` |
| `pilot_readScript` | Reads script content and metadata | `script: string` (required), `location?: 'global' \| 'workspace'` |

### Context Tools (2 tools)

Query VS Code state and execute one-shot code.

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `pilot_getContext` | Gets VS Code state information | `include: ContextType[]` (required) — array of: `'activeEditor'`, `'selection'`, `'workspaceFolders'`, `'openEditors'`, `'terminals'`, `'repl'` |
| `pilot_execute` | One-shot code execution (no state) | `code: string` (required), `awaitResult?: boolean`, `timeout?: number` |

---

## REPL vs Execute: When to Use Which

### Use `pilot_repl_evaluate` when

- **Building up state** — Variables persist across evaluations
- **Interactive exploration** — Result history available via `_`, `__`, `___`
- **Complex multi-step operations** — State carries forward
- **Debugging and inspection** — View intermediate values
- **Access to REPL utilities** — `$.inspect()`, `$.clear()`, `$.history()`, `$.session`

**REPL Context provides:**

```typescript
vscode    // Full VS Code API namespace
pilot     // Pilot API (notifications, input, state, etc.)
$         // REPL utilities:
          //   $.inspect(obj, depth?) - Pretty-print objects
          //   $.clear() - Clear console output
          //   $.history() - Get command history array
          //   $.session - Session info (id, startedAt, evaluationCount, variables)
_         // Last evaluation result
__        // Second-to-last result
___       // Third-to-last result
```

### Use `pilot_execute` when

- **Quick one-off operations** — No setup needed
- **Isolated execution** — Fresh context each time
- **Simple queries** — Get information without side effects
- **Faster execution** — No session overhead

**Execute Context provides:**

```typescript
vscode    // Full VS Code API namespace
console   // Scoped console for logging
require   // Node.js require function
```

---

## Pilot API Reference

The `pilot` object is available in REPL evaluations and scripts. It provides simplified access to VS Code functionality.

### UI Interactions

```typescript
// Quick pick selection (single item)
pilot.pick<T>(items: readonly T[], options?: {
  title?: string;
  placeholder?: string;
  matchOnDescription?: boolean;
  matchOnDetail?: boolean;
  getLabel?: (item: T) => string;
  getDescription?: (item: T) => string | undefined;
  getDetail?: (item: T) => string | undefined;
}): Promise<T | undefined>

// Quick pick with multiple selection
pilot.pickMany<T>(items: readonly T[], options?: PickOptions<T>): Promise<readonly T[] | undefined>

// Input box
pilot.input(options?: {
  title?: string;
  prompt?: string;
  placeholder?: string;
  value?: string;
  password?: boolean;
  validateInput?: (value: string) => string | undefined | null | Promise<...>;
}): Promise<string | undefined>

// Confirmation dialog
pilot.confirm(message: string, options?: {
  title?: string;
  yesLabel?: string;
  noLabel?: string;
}): Promise<boolean | undefined>
```

### Notifications

```typescript
// Show notification (info, warn, or error)
pilot.notify(message: string, type?: 'info' | 'warn' | 'error'): Thenable<string | undefined>

// Show progress notification
pilot.progress<T>(title: string, task: (report: {
  message?: string;
  increment?: number;
}) => Promise<T>): Thenable<T>
```

### State Management

```typescript
// Workspace-scoped state (persists in workspace)
pilot.state.get<T>(key: string, defaultValue?: T): T | undefined
pilot.state.set<T>(key: string, value: T): Promise<void>
pilot.state.delete(key: string): Promise<void>
pilot.state.keys(): readonly string[]

// Global state (persists across workspaces)
pilot.globalState.get<T>(key: string, defaultValue?: T): T | undefined
pilot.globalState.set<T>(key: string, value: T): Promise<void>
pilot.globalState.delete(key: string): Promise<void>
pilot.globalState.keys(): readonly string[]
pilot.globalState.setKeysForSync(keys: readonly string[]): void
```

### Lifecycle (Scripts only)

```typescript
// Register a disposable for cleanup when script ends
pilot.register(disposable: { dispose(): unknown }): void

// Register a cleanup callback
pilot.onCleanup(callback: () => void | Promise<void>): void
```

### Logging

```typescript
pilot.log.debug(message: string): void
pilot.log.info(message: string): void
pilot.log.warn(message: string): void
pilot.log.error(message: string): void
```

### Script Context

```typescript
pilot.script: {
  path: string;           // Absolute path to script file
  name: string;           // Filename without extension
  displayName: string;    // Display name for UI
  location: 'global' | 'workspace';
  extension: '.ts' | '.js';
  description?: string;   // From script metadata block
}

pilot.scriptsFolder: string;                    // Path to scripts folder
pilot.workspaceFolder: WorkspaceFolder | undefined;  // Current workspace
pilot.vscode: typeof vscode;                    // Direct VS Code API access
```

---

## THE FOLLOWING EXAMPLES ARE JUST THAT, EXAMPLES. THEY ARE NOT COMPREHENSIVE. USE THEM AS A STARTING POINT FOR YOUR OWN SCRIPTS, AUTOMATIONS, AND REPL EXPLORATIONS. THERE IS SO MUCH MORE YOU CAN DO. Common VS Code API USAGE EXAMPLES

### Get Active Editor Information

```typescript
const editor = vscode.window.activeTextEditor;
if (editor) {
  const document = editor.document;
  const selection = editor.selection;
  const text = document.getText(selection);
  const filePath = document.uri.fsPath;
  const languageId = document.languageId;
}
```

### Modify Editor Content

```typescript
const editor = vscode.window.activeTextEditor;
if (editor) {
  await editor.edit(editBuilder => {
    // Insert at cursor
    editBuilder.insert(editor.selection.active, 'inserted text');

    // Replace selection
    editBuilder.replace(editor.selection, 'replacement');

    // Delete range
    editBuilder.delete(new vscode.Range(0, 0, 0, 10));
  });
}
```

### File Operations

```typescript
// Read file
const uri = vscode.Uri.file('/path/to/file.txt');
const content = await vscode.workspace.fs.readFile(uri);
const text = new TextDecoder().decode(content);

// Write file
const data = new TextEncoder().encode('content');
await vscode.workspace.fs.writeFile(uri, data);

// Open file in editor
const doc = await vscode.workspace.openTextDocument(uri);
await vscode.window.showTextDocument(doc);
```

### Run Terminal Commands

```typescript
// Create and use terminal
const terminal = vscode.window.createTerminal('My Terminal');
terminal.show();
terminal.sendText('npm install');

// Or use existing terminal
const terminals = vscode.window.terminals;
if (terminals.length > 0) {
  terminals[0].sendText('ls -la');
}
```

### Show Quick Pick with Objects

```typescript
const items = [
  { label: 'Option A', description: 'First option', value: 1 },
  { label: 'Option B', description: 'Second option', value: 2 },
];
const selected = await vscode.window.showQuickPick(items);
if (selected) {
  console.log(selected.value);
}
```

### Execute Commands

```typescript
// Execute any VS Code command
await vscode.commands.executeCommand('workbench.action.files.save');
await vscode.commands.executeCommand('editor.action.formatDocument');
await vscode.commands.executeCommand('workbench.action.terminal.toggleTerminal');

// Execute with arguments
await vscode.commands.executeCommand('vscode.open', vscode.Uri.file('/path/to/file'));
```

### Workspace Configuration

```typescript
// Read configuration
const config = vscode.workspace.getConfiguration('editor');
const fontSize = config.get<number>('fontSize');

// Update configuration
await config.update('fontSize', 16, vscode.ConfigurationTarget.Workspace);
```

### Show Progress

```typescript
await vscode.window.withProgress({
  location: vscode.ProgressLocation.Notification,
  title: 'Processing...',
  cancellable: true
}, async (progress, token) => {
  for (let i = 0; i < 100; i++) {
    if (token.isCancellationRequested) break;
    progress.report({ increment: 1, message: `Step ${i + 1}` });
    await new Promise(r => setTimeout(r, 50));
  }
});
```

---

## Script Locations

Scripts are discovered from two locations:

| Location | Path | Scope |
|----------|------|-------|
| Global | `~/.pilot/scripts/` | Available in all workspaces |
| Workspace | `<workspace>/.pilot/scripts/` | Project-specific scripts |

Workspace scripts take precedence when names conflict.

### Script Metadata

Scripts can include metadata in a JSDoc comment with `@pilot` marker and `key: value` pairs:

```typescript
/**
 * @pilot
 * name: my-script
 * description: Does something useful
 * icon: rocket
 * category: utilities
 * author: Your Name
 * hidden: false
 */

// Script code here...
const editor = vscode.window.activeTextEditor;
```

**Supported metadata keys:** `name`, `description`, `icon`, `category`, `author`, `version`, `hidden`

---

## Tips for Effective Usage

1. **Start with `pilot_getContext`** to understand the current editor state before making changes

2. **Use REPL for exploration**, then create scripts for reusable functionality

3. **Prefer `pilot_execute` for simple queries** — it's faster and doesn't pollute REPL state

4. **Chain REPL evaluations** when building complex automations — state persists

5. **Use `pilot.notify`** to provide feedback to users during long operations

6. **Clean up resources** with `pilot.register()` and `pilot.onCleanup()` in scripts

7. **Check for undefined** — many VS Code APIs return `undefined` when no editor is open
