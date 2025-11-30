import { describe, expect, it } from 'vitest';
import {
  DEFAULT_METADATA,
  getMetadataValue,
  hasMetadataMarker,
  parseScriptMetadata,
} from '../../../src/core/scriptMetadata';

describe('Script Metadata Parser', () => {
  describe('parseScriptMetadata', () => {
    it('should return empty object for source without @pilot marker', () => {
      const source = `
        // Just a regular script
        vscode.window.showInformationMessage('Hello!');
      `;

      const metadata = parseScriptMetadata(source);

      expect(metadata).toEqual(DEFAULT_METADATA);
    });

    it('should parse single-line style @pilot block with key on next line', () => {
      const source = `/** @pilot
 * name: My Script
 */
vscode.window.showInformationMessage('Hello!');`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('My Script');
    });

    it('should parse multi-line @pilot block', () => {
      const source = `/**
 * @pilot
 * name: My Awesome Script
 * description: Does something really useful
 * icon: rocket
 * category: productivity
 */

vscode.window.showInformationMessage('Hello!');`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('My Awesome Script');
      expect(metadata.description).toBe('Does something really useful');
      expect(metadata.icon).toBe('rocket');
      expect(metadata.category).toBe('productivity');
    });

    it('should parse all supported metadata fields', () => {
      const source = `/**
 * @pilot
 * name: Complete Script
 * description: Has all fields
 * icon: star
 * category: utilities
 * author: Test Author
 * version: 1.2.3
 * hidden: true
 */

console.log('hello');`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Complete Script');
      expect(metadata.description).toBe('Has all fields');
      expect(metadata.icon).toBe('star');
      expect(metadata.category).toBe('utilities');
      expect(metadata.author).toBe('Test Author');
      expect(metadata.version).toBe('1.2.3');
      expect(metadata.hidden).toBe(true);
    });

    it('should parse hidden: false', () => {
      const source = `/**
 * @pilot
 * hidden: false
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.hidden).toBe(false);
    });

    it('should parse boolean values in various formats', () => {
      const testCases = [
        { value: 'true', expected: true },
        { value: 'TRUE', expected: true },
        { value: 'yes', expected: true },
        { value: 'YES', expected: true },
        { value: '1', expected: true },
        { value: 'false', expected: false },
        { value: 'FALSE', expected: false },
        { value: 'no', expected: false },
        { value: 'NO', expected: false },
        { value: '0', expected: false },
      ];

      for (const { value, expected } of testCases) {
        const source = `/** @pilot\n * hidden: ${value}\n */`;
        const metadata = parseScriptMetadata(source);
        expect(metadata.hidden).toBe(expected);
      }
    });

    it('should handle quoted string values', () => {
      const source = `/**
 * @pilot
 * name: "Quoted Name"
 * description: 'Single quoted'
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Quoted Name');
      expect(metadata.description).toBe('Single quoted');
    });

    it('should handle values with colons', () => {
      const source = `/**
 * @pilot
 * description: Time: 12:30 PM
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.description).toBe('Time: 12:30 PM');
    });

    it('should ignore unknown keys', () => {
      const source = `/**
 * @pilot
 * name: Known Script
 * unknownKey: some value
 * anotherUnknown: another value
 * description: Valid description
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Known Script');
      expect(metadata.description).toBe('Valid description');
      expect(Object.keys(metadata)).not.toContain('unknownKey');
      expect(Object.keys(metadata)).not.toContain('anotherUnknown');
    });

    it('should handle @pilot at different positions in comment', () => {
      const source = `/**
 * This is a script
 * @pilot
 * name: Delayed Marker
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Delayed Marker');
    });

    it('should handle empty @pilot block', () => {
      const source = `/** @pilot */

vscode.window.showInformationMessage('Hello!');`;

      const metadata = parseScriptMetadata(source);

      expect(metadata).toEqual(DEFAULT_METADATA);
    });

    it('should handle @pilot with no key-value pairs', () => {
      const source = `/**
 * @pilot
 * Just some text without key-value format
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata).toEqual(DEFAULT_METADATA);
    });

    it('should only parse first @pilot block', () => {
      const source = `/**
 * @pilot
 * name: First Script
 */

/**
 * @pilot
 * name: Second Script
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('First Script');
    });

    it('should handle script with regular JSDoc before @pilot', () => {
      const source = `/**
 * Regular JSDoc comment
 * @param foo Some parameter
 */

/**
 * @pilot
 * name: Documented Script
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Documented Script');
    });

    it('should handle whitespace variations', () => {
      const source = `/**
 *@pilot
 *   name:   Spacey Name
 * description:    Lots of spaces
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Spacey Name');
      expect(metadata.description).toBe('Lots of spaces');
    });

    it('should be case-insensitive for keys', () => {
      const source = `/**
 * @pilot
 * NAME: Uppercase Key
 * Description: Mixed Case
 * HIDDEN: true
 */`;

      const metadata = parseScriptMetadata(source);

      expect(metadata.name).toBe('Uppercase Key');
      expect(metadata.description).toBe('Mixed Case');
      expect(metadata.hidden).toBe(true);
    });
  });

  describe('hasMetadataMarker', () => {
    it('should return true for source with @pilot marker', () => {
      const source = `/** @pilot */ console.log('test');`;

      expect(hasMetadataMarker(source)).toBe(true);
    });

    it('should return false for source without @pilot marker', () => {
      const source = `console.log('test');`;

      expect(hasMetadataMarker(source)).toBe(false);
    });

    it('should return false for @pilot outside block comment', () => {
      const source = `// @pilot
console.log('test');`;

      expect(hasMetadataMarker(source)).toBe(false);
    });

    it('should detect @pilot in multi-line comment', () => {
      const source = `/**
 * Script description
 * @pilot
 * name: Test
 */`;

      expect(hasMetadataMarker(source)).toBe(true);
    });
  });

  describe('getMetadataValue', () => {
    it('should return value when present', () => {
      const metadata = { name: 'Test Script', description: 'A test' };

      expect(getMetadataValue(metadata, 'name', 'Default')).toBe('Test Script');
      expect(getMetadataValue(metadata, 'description', 'No description')).toBe('A test');
    });

    it('should return default when value is undefined', () => {
      const metadata = { name: 'Test Script' };

      expect(getMetadataValue(metadata, 'description', 'No description')).toBe('No description');
      expect(getMetadataValue(metadata, 'icon', 'file')).toBe('file');
    });

    it('should return value even if falsy (for boolean)', () => {
      const metadata = { hidden: false };

      expect(getMetadataValue(metadata, 'hidden', true)).toBe(false);
    });
  });

  describe('DEFAULT_METADATA', () => {
    it('should be an empty frozen object', () => {
      expect(DEFAULT_METADATA).toEqual({});
      expect(Object.isFrozen(DEFAULT_METADATA)).toBe(true);
    });
  });
});
