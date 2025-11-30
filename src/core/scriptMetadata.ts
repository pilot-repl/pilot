/**
 * Script Metadata Parser Module
 *
 * Parses frontmatter-style metadata from script source code.
 * Metadata is defined in a block comment with the @pilot marker.
 *
 * @packageDocumentation
 */

/**
 * Script metadata extracted from frontmatter
 */
export interface ScriptMetadata {
  /** Display name for the script (defaults to filename) */
  readonly name?: string;
  /** Description of what the script does */
  readonly description?: string;
  /** VS Code codicon name (without $() wrapper) */
  readonly icon?: string;
  /** Category for grouping in picker */
  readonly category?: string;
  /** Script author */
  readonly author?: string;
  /** Script version */
  readonly version?: string;
  /** If true, don't show in script picker */
  readonly hidden?: boolean;
}

/**
 * Default metadata values
 */
export const DEFAULT_METADATA: ScriptMetadata = Object.freeze({});

/**
 * Regular expression to match the @pilot metadata block
 *
 * Matches:
 * - Block comments starting with @pilot
 * - Single line: /** @pilot ... *​/
 * - Multi-line: /** @pilot\n * key: value\n *​/
 */
const PILOT_BLOCK_REGEX = /\/\*\*[\s\S]*?@pilot[\s\S]*?\*\//;

/**
 * Regular expression to extract key-value pairs
 *
 * Matches lines like:
 * - * name: My Script
 * - * description: Does something useful
 * - name: My Script (without leading asterisk)
 */
const KEY_VALUE_REGEX = /^\s*\*?\s*(\w+)\s*:\s*(.+?)\s*$/gm;

/**
 * Parse a string value, handling quoted strings
 */
const parseStringValue = (value: string): string => {
  const trimmed = value.trim();
  // Remove surrounding quotes if present
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

/**
 * Parse a boolean value from string
 */
const parseBooleanValue = (value: string): boolean | undefined => {
  const lower = value.toLowerCase().trim();
  if (lower === 'true' || lower === 'yes' || lower === '1') {
    return true;
  }
  if (lower === 'false' || lower === 'no' || lower === '0') {
    return false;
  }
  return undefined;
};

/**
 * Known metadata keys that should be parsed
 */
const KNOWN_KEYS = new Set([
  'name',
  'description',
  'icon',
  'category',
  'author',
  'version',
  'hidden',
]);

/**
 * Parse metadata from key-value pairs
 */
const parseMetadataFromPairs = (
  pairs: ReadonlyArray<readonly [string, string]>,
): ScriptMetadata => {
  const metadata: Partial<Record<keyof ScriptMetadata, string | boolean>> = {};

  for (const [key, value] of pairs) {
    const lowerKey = key.toLowerCase();

    if (!KNOWN_KEYS.has(lowerKey)) {
      continue;
    }

    if (lowerKey === 'hidden') {
      const boolValue = parseBooleanValue(value);
      if (boolValue !== undefined) {
        metadata.hidden = boolValue;
      }
    } else {
      metadata[lowerKey as keyof ScriptMetadata] = parseStringValue(value);
    }
  }

  return metadata as ScriptMetadata;
};

/**
 * Extract key-value pairs from a metadata block
 */
const extractKeyValuePairs = (block: string): ReadonlyArray<readonly [string, string]> => {
  const pairs: Array<readonly [string, string]> = [];
  let match: RegExpExecArray | null;

  // Reset regex state
  KEY_VALUE_REGEX.lastIndex = 0;

  // biome-ignore lint/suspicious/noAssignInExpressions: biome-ignore
  while ((match = KEY_VALUE_REGEX.exec(block)) !== null) {
    const key = match[1];
    const value = match[2];
    if (key && value) {
      pairs.push([key, value] as const);
    }
  }

  return pairs;
};

/**
 * Parse script metadata from source code
 *
 * Extracts metadata from a frontmatter-style block comment that
 * contains the @pilot marker. Returns default empty metadata if
 * no marker is found.
 *
 * @param source - The script source code
 * @returns Parsed metadata object (empty object if no metadata found)
 *
 * @example
 * ```typescript
 * const source = `
 * /**
 *  * @pilot
 *  * name: My Script
 *  * description: Does something useful
 *  * icon: rocket
 *  * category: productivity
 *  *​/
 *
 * vscode.window.showInformationMessage('Hello!');
 * `;
 *
 * const metadata = parseScriptMetadata(source);
 * // {
 * //   name: 'My Script',
 * //   description: 'Does something useful',
 * //   icon: 'rocket',
 * //   category: 'productivity'
 * // }
 * ```
 *
 * @example
 * ```typescript
 * // Script without metadata returns empty object
 * const source = `vscode.window.showInformationMessage('Hello!');`;
 * const metadata = parseScriptMetadata(source);
 * // {}
 * ```
 */
export const parseScriptMetadata = (source: string): ScriptMetadata => {
  // Find the @pilot block
  const match = PILOT_BLOCK_REGEX.exec(source);

  if (!match) {
    return DEFAULT_METADATA;
  }

  const block = match[0];

  // Extract key-value pairs
  const pairs = extractKeyValuePairs(block);

  if (pairs.length === 0) {
    return DEFAULT_METADATA;
  }

  // Parse pairs into metadata object
  return parseMetadataFromPairs(pairs);
};

/**
 * Check if source contains a @pilot metadata marker
 *
 * @param source - The script source code
 * @returns True if source contains @pilot marker
 */
export const hasMetadataMarker = (source: string): boolean => {
  return PILOT_BLOCK_REGEX.test(source);
};

/**
 * Get a metadata value with a fallback default
 *
 * @param metadata - The metadata object
 * @param key - The key to get
 * @param defaultValue - Default value if key is missing
 * @returns The value or default
 */
export const getMetadataValue = <K extends keyof ScriptMetadata>(
  metadata: ScriptMetadata,
  key: K,
  defaultValue: NonNullable<ScriptMetadata[K]>,
): NonNullable<ScriptMetadata[K]> => {
  const value = metadata[key];
  return value !== undefined ? (value as NonNullable<ScriptMetadata[K]>) : defaultValue;
};
