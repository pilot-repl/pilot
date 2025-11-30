/**
 * TypeScript compiler module for on-the-fly transpilation
 *
 * Provides fast transpilation of TypeScript to JavaScript without type checking.
 *
 * @packageDocumentation
 */

import ts from 'typescript';
import type { CompilationError } from '../types/errors';
import { createCompilationError } from '../types/errors';
import type { Result } from '../utils/result';
import { err, ok } from '../utils/result';

/**
 * Default compiler options for script transpilation
 */
const DEFAULT_COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  esModuleInterop: true,
  strict: false,
  skipLibCheck: true,
  // Additional options for cleaner output
  removeComments: false,
  preserveConstEnums: true,
  declaration: false,
  sourceMap: false,
};

/**
 * Get the default TypeScript compiler options used for transpilation
 *
 * @returns A copy of the default compiler options
 *
 * @example
 * ```typescript
 * const options = getDefaultCompilerOptions();
 * console.log(options.target); // ES2022
 * console.log(options.module); // CommonJS
 * ```
 */
export const getDefaultCompilerOptions = (): ts.CompilerOptions => ({
  ...DEFAULT_COMPILER_OPTIONS,
});

/**
 * Compile TypeScript source code to JavaScript
 *
 * Uses TypeScript's `transpileModule` API for fast transpilation without type checking.
 * This is ideal for scripts where speed matters more than strict type safety.
 *
 * @param sourceCode - The TypeScript source code to compile
 * @param filename - Optional filename for error messages (defaults to 'script.ts')
 * @returns Result containing compiled JavaScript or CompilationError
 *
 * @example
 * ```typescript
 * const result = compileTypeScript(`
 *   const greet = (name: string): string => \`Hello, \${name}!\`;
 *   console.log(greet('World'));
 * `);
 *
 * result.match(
 *   (js) => console.log('Compiled:', js),
 *   (error) => console.error('Compilation failed:', error.message)
 * );
 * ```
 */
export const compileTypeScript = (
  sourceCode: string,
  filename = 'script.ts',
): Result<string, CompilationError> => {
  try {
    const result = ts.transpileModule(sourceCode, {
      compilerOptions: DEFAULT_COMPILER_OPTIONS,
      fileName: filename,
      reportDiagnostics: true,
    });

    // Check for diagnostics (errors)
    if (result.diagnostics && result.diagnostics.length > 0) {
      const firstDiagnostic = result.diagnostics[0];
      if (firstDiagnostic) {
        const message = ts.flattenDiagnosticMessageText(firstDiagnostic.messageText, '\n');

        // Build details object with only defined values
        const details: { line?: number; column?: number; code?: string } = {};

        if (firstDiagnostic.file && firstDiagnostic.start !== undefined) {
          const position = firstDiagnostic.file.getLineAndCharacterOfPosition(
            firstDiagnostic.start,
          );
          details.line = position.line + 1; // Convert to 1-indexed
          details.column = position.character + 1;
        }

        if (firstDiagnostic.code !== undefined) {
          details.code = `TS${firstDiagnostic.code}`;
        }

        return err(createCompilationError(filename, message, details));
      }
    }

    return ok(result.outputText);
  } catch (error) {
    // Handle unexpected errors during compilation
    const message = error instanceof Error ? error.message : String(error);
    return err(
      createCompilationError(
        filename,
        `TypeScript compiler crashed: ${message}. This may indicate a syntax error in your script.`,
      ),
    );
  }
};
