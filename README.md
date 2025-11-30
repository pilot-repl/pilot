<p align="center">
  <img src="https://raw.githubusercontent.com/pilot-repl/pilot/refs/heads/main/assets/images/icon.ico" alt="Pilot VS Code Extension Icon" width="128">
</p>

<p align="center">
  <strong><em>Because every CoPilot needs a Pilot.</em></strong>
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=zigbook.pilot-repl"><img src="https://img.shields.io/visual-studio-marketplace/v/zigbook.pilot-repl?style=flat&color=007acc" alt="Version"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=zigbook.pilot-repl"><img src="https://img.shields.io/visual-studio-marketplace/i/zigbook.pilot-repl?style=flat&color=success" alt="Installs"></a>
  <a href="https://github.com/pilot-repl/pilot"><img src="https://img.shields.io/github/stars/pilot-repl/pilot?style=flat&logo=github" alt="GitHub Stars"></a>
</p>

<br>

<p><strong><a href="https://pilot.repl.ing">Visit Pilot's Homepage🔗</a></strong> </p>

<p>
Pilot is a powerful tool allowing low level scripting and hacking of Visual Studio Code. It provides a live TypeScript/JavaScript runtime that gives you—and GitHub CoPilot—direct, unrestricted access to the FULL VS Code API and the state of your workspace.
</p>

<p>
Bridge the gap between manual editing and full extension development. With Pilot, you can inspect, automate, hack and manipulate your editor, workspace, UI, or extensions in real-time without the complexity of scaffolding, compiling, or reloading a dedicated extension.
</p>

<p><strong>Think Tampermoneky but for VS Code, and integrated directly with GitHub CoPilot.</strong></p>

<br>

<h2>Features</h2>

<ul>
  <li><strong>Live REPL Console</strong>: An interactive TypeScript REPL running directly inside VS Code.</li>
  <li><strong>CoPilot Native</strong>: Deep integration via <code>#</code> tools gives CoPilot the tools to interactively, in real-time inspect, automate, hack and manipulate your editor, workspace, UI, or extensions.</li>
  <li><strong>Unlimited Access</strong>: Full access to the <code>vscode</code> namespace, Node.js runtime (<code>fs</code>, <code>child_process</code>), and <strong>direct control over any installed extension</strong>.</li>
  <li><strong>Zero Boilerplate</strong>: Write scripts and automations immediately. No <code>package.json</code>, no build steps.</li>
</ul>

<br>

<h2>Installation</h2>

<p>Install directly from the VS Code Marketplace:</p>

<pre><code>ext install zigbook.pilot-repl</code></pre>

<br>

<h2>Core Capabilities</h2>

<h3>1. The Interactive REPL</h3>

<p>
Pilot provides a persistent Read-Eval-Print Loop (REPL) for immediate code execution. It is the fastest way to query editor state or inspect, evaluate, and test API calls.
</p>

<br>

<p align="center">
  <img src="https://raw.githubusercontent.com/pilot-repl/pilot/refs/heads/main/assets/images/pilot-repl.png" alt="Pilot REPL Console" width="700">
</p>

<br>

<p><strong>Open the Pilot REPL Console:</strong> <code>Ctrl+Alt+P C</code></p>

> [!TIP]
> Ask CoPilot to open the Pilot REPL Console for you! Just tell CoPilot to use the `#pilot_repl_open` tool, then sit back and watch the magic happen.

> [!IMPORTANT]
> If you want to watch the REPL output while CoPilot is using it, just ask CoPilot to `#pilot_repl_open` before asking it to `#pilot_repl_evaluate`. As long as the REPL panel is open, it will continue to update and you will be able to see the output of all evaluations in real-time that CoPilot performs.

<p><strong>Here are some very basic examples:</strong> Type the following TypeScript/JavaScript code into the REPL input and press <code>Enter</code> to execute.</p>

<pre><code class="language-typescript">// Query the editor state
vscode.window.activeTextEditor.document.languageId

// Inspect active extensions
vscode.extensions.all.filter(e => e.isActive).length

// Access the clipboard
await vscode.env.clipboard.readText()
</code></pre>

> [!TIP]
> The REPL maintains state between evaluations. Use `help()` to see available commands and REPL utilities.

<h3>2. CoPilot Integration</h3>

<br>

<p align="center">
  <img src="https://raw.githubusercontent.com/pilot-repl/pilot/refs/heads/main/assets/images/pilot-tools.png" alt="Pilot Tools for CoPilot" width="700">
</p>

<br>

<p><strong>Pilot gives CoPilot low-level access like never before.</strong></p>

<p>
Pilot enhances GitHub CoPilot by exposing powerful new capabilities via a Language Model Tool that gives CoPilot access to the same REPL environment you use so that you can ask it to, in real-time inspect, automate, hack and manipulate your editor, workspace, UI, or extensions.
</p>

> [!WARNING]
> Pilot gives your GitHub CoPilot full low-level access to the VS Code API and extension environment. You are responsible for the code that is executed by your CoPilot agents. If you don't want CoPilot to have any access to the Pilot tools, simply disable the language model tools in your settings `pilot.copilot.enableTools`.

<p><strong>The Power of <code>#</code> Tools</strong></p>

<p>
Pilot exposes a suite of tools directly to CoPilot's context. By using <code>#</code> commands, you grant CoPilot permission to run arbitrary code within VS Code directly.
</p>

<br>

<p align="center">
  <img src="https://raw.githubusercontent.com/pilot-repl/pilot/refs/heads/main/assets/images/pilot-lm-cmds.png" alt="Pilot # Commands" width="700">
</p>

<br>

<p><strong>Basic examples of using the <code>#pilot_repl_evaluate</code> Tool:</strong></p>

<blockquote>
"Use <strong>#pilot_repl_evaluate</strong> to find the active Git branch and create a new one based on the current ticket number."
</blockquote>

<br>

<blockquote>
"Use <strong>#pilot_getContext</strong> to read the error in the terminal, then <strong>#pilot_repl_evaluate</strong> to fix the configuration file automatically."
</blockquote>

<br>

<p><strong>Using the @pilot Participant:</strong></p>

<p>For a conversational experience, mention <code>@pilot</code> to discuss editor state or request automations:</p>

<blockquote>
"@pilot What are the currently active debug sessions?"
</blockquote>

<h3>3. Scripting &amp; Automation</h3>

<p>
Turn frequent tasks into reusable scripts. Pilot scripts are standard TypeScript files stored in your global or workspace configuration.
</p>

<p><strong>Create a Script:</strong> <code>Ctrl+Alt+P N</code></p>

> [!TIP]
> Ask CoPilot to help you write Pilot scripts! Just describe what you want the script to do and tell CoPilot to use the `#pilot_createScript` tool, and let CoPilot generate the script for you.

<p>
Pilot includes a creation wizard with templates for common use cases (Editor Enhancement, File Operations, etc.).
</p>

<h4>Example: Format All Open Editors</h4>

<pre><code class="language-typescript">/**
 * @pilot
 * name: format-all
 * description: Format all visible text editors
 * icon: paintbrush
 * category: Editor Management
 * author: Auto-Generated by Pilot
 * hidden: false
 */

for (const editor of vscode.window.visibleTextEditors) {
    if (editor.document.uri.scheme === 'file') {
        await vscode.commands.executeCommand('editor.action.formatDocument', editor.document.uri);
    }
}
</code></pre>

<p><strong>Run a Script:</strong> <code>Ctrl+Alt+P R</code></p>

> [!TIP]
> Ask CoPilot to run user scripts for you! Just provide the name of the script and tell CoPilot to use the `#pilot_runScript` tool, then sit back and watch the magic happen.

<br>

<h2>Real-World Use Cases</h2>

<p>Pilot allows you to build workflows that would typically require a dedicated extension.</p>

<h3>Manipulate Other Extensions</h3>

<p>
Discover hidden commands or inspect the exports of other extensions to understand how they work. Your extensions are no longer black boxes. Pilot lets you import any active extension, inspect its API, and call its internal functions programmatically.
</p>

<pre><code class="language-typescript">// Find all commands related to 'debug' in CoPilot
const cmds = await vscode.commands.getCommands();
cmds.filter(c => c.includes('copilot') && c.includes('debug'));
</code></pre>

<h3>System Integration</h3>

<p>Break out of the sandbox. Use the Node.js runtime to interact directly with your operating system.</p>

<pre><code class="language-typescript">// Run a shell command and capture output
const cp = require('child_process');
const result = cp.execSync('git status --short', { encoding: 'utf8' });
vscode.window.showInformationMessage(`Git Status:\n${result}`);
</code></pre>

<h3>Custom UI &amp; Status Items</h3>

<p>Create transient UI elements to track specific metrics or expose quick actions.</p>

<pre><code class="language-typescript">// Create a status bar item for word count
const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right);
const update = () => {
    const text = vscode.window.activeTextEditor?.document.getText() ?? '';
    item.text = `$(book) ${text.split(/\s+/).length} words`;
    item.show();
};
vscode.window.onDidChangeActiveTextEditor(update);
update();
</code></pre>

<h3>Advanced Workspace Management</h3>

<p>Perform complex operations across your entire workspace.</p>

<pre><code class="language-typescript">// Close all editors that are not part of the current project
const currentRoot = vscode.workspace.workspaceFolders?.[0].uri.toString();
for (const group of vscode.window.tabGroups.all) {
    for (const tab of group.tabs) {
        if (tab.input instanceof vscode.TabInputText && !tab.input.uri.toString().startsWith(currentRoot)) {
            await vscode.window.tabGroups.close(tab);
        }
    }
}
</code></pre>

<br>

<h2>Command Reference</h2>

<h3>Language Model Tool Commands for CoPilot</h3>

<table>
  <thead>
    <tr>
      <th align="left">Command</th>
      <th align="left">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>#pilot_repl_open</code></td>
      <td>Opens the Pilot REPL Console — a live interactive TypeScript/JavaScript REPL console with unrestricted access to VS Code and all extension APIs.</td>
    </tr>
    <tr>
      <td><code>#pilot_repl_close</code></td>
      <td>Closes the Pilot REPL console panel, optionally preserving the session state.</td>
    </tr>
    <tr>
      <td><code>#pilot_repl_evaluate</code></td>
      <td>Evaluates TypeScript/JavaScript code in the Pilot REPL Console with full API access and persistent state.</td>
    </tr>
    <tr>
      <td><code>#pilot_repl_getState</code></td>
      <td>Gets the current Pilot REPL session state including variables and command history.</td>
    </tr>
    <tr>
      <td><code>#pilot_repl_clear</code></td>
      <td>Clears Pilot REPL output, history, variables, or all of them.</td>
    </tr>
    <tr>
      <td><code>#pilot_repl_reset</code></td>
      <td>Fully resets the Pilot REPL session, creating a fresh Pilot REPL environment.</td>
    </tr>
    <tr>
      <td><code>#pilot_listScripts</code></td>
      <td>Lists all available Pilot user scripts from global and workspace locations.</td>
    </tr>
    <tr>
      <td><code>#pilot_runScript</code></td>
      <td>Runs a Pilot user script by name or path.</td>
    </tr>
    <tr>
      <td><code>#pilot_createScript</code></td>
      <td>Creates a new Pilot script file with the provided content.</td>
    </tr>
    <tr>
      <td><code>#pilot_readScript</code></td>
      <td>Reads a Pilot script file and returns its contents with metadata.</td>
    </tr>
    <tr>
      <td><code>#pilot_getContext</code></td>
      <td>Gets comprehensive context about the current VS Code state (editor, selection, workspace, etc.).</td>
    </tr>
    <tr>
      <td><code>#pilot_execute</code></td>
      <td>Executes TypeScript/JavaScript code in a fresh, isolated context with VS Code API access.</td>
    </tr>
  </tbody>
</table>

<br>

<h3>Keyboard Shortcuts</h3>

<table>
  <thead>
    <tr>
      <th align="left">Shortcut</th>
      <th align="left">Command</th>
      <th align="left">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>Ctrl+Alt+P C</code></td>
      <td><strong>Open REPL</strong></td>
      <td>Opens the interactive console.</td>
    </tr>
    <tr>
      <td><code>Ctrl+Alt+P N</code></td>
      <td><strong>Create Script</strong></td>
      <td>Opens the script creation wizard.</td>
    </tr>
    <tr>
      <td><code>Ctrl+Alt+P R</code></td>
      <td><strong>Run Script</strong></td>
      <td>Opens the script picker to execute a saved script.</td>
    </tr>
    <tr>
      <td><code>Ctrl+Alt+P E</code></td>
      <td><strong>Evaluate Selection</strong></td>
      <td>Executes the currently selected text in the REPL.</td>
    </tr>
    <tr>
      <td><code>Ctrl+Alt+P L</code></td>
      <td><strong>Evaluate Line</strong></td>
      <td>Executes the current line in the REPL.</td>
    </tr>
  </tbody>
</table>

<br>

<p align="center">
  Built with ❤️ by <a href="https://github.com/pilot-repl">@pilot-repl</a>
</p>
