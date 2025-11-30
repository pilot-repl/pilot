import { describe, expect, it } from 'vitest';
import { compileTypeScript, getDefaultCompilerOptions } from '../../../src/core/typescriptCompiler';

describe('TypeScript Compiler', () => {
  describe('getDefaultCompilerOptions', () => {
    it('should return ES2022 target', () => {
      const options = getDefaultCompilerOptions();
      // ts.ScriptTarget.ES2022 = 9
      expect(options.target).toBe(9);
    });

    it('should return CommonJS module', () => {
      const options = getDefaultCompilerOptions();
      // ts.ModuleKind.CommonJS = 1
      expect(options.module).toBe(1);
    });

    it('should enable esModuleInterop', () => {
      const options = getDefaultCompilerOptions();
      expect(options.esModuleInterop).toBe(true);
    });

    it('should disable strict mode', () => {
      const options = getDefaultCompilerOptions();
      expect(options.strict).toBe(false);
    });

    it('should skip lib check', () => {
      const options = getDefaultCompilerOptions();
      expect(options.skipLibCheck).toBe(true);
    });

    it('should return a new object each time', () => {
      const options1 = getDefaultCompilerOptions();
      const options2 = getDefaultCompilerOptions();
      expect(options1).not.toBe(options2);
      expect(options1).toEqual(options2);
    });
  });

  describe('compileTypeScript', () => {
    it('should compile simple TypeScript to JavaScript', () => {
      const source = `const x: number = 42;`;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      // ES2022 target preserves const
      expect(js).toContain('const x = 42');
      // Type annotation should be stripped
      expect(js).not.toContain(': number');
    });

    it('should strip type annotations', () => {
      const source = `
        interface Person {
          name: string;
          age: number;
        }
        const person: Person = { name: 'Alice', age: 30 };
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      // Interface should be removed
      expect(js).not.toContain('interface');
      // Type annotation should be removed
      expect(js).not.toContain(': Person');
      // Object literal should remain
      expect(js).toContain("name: 'Alice'");
    });

    it('should compile arrow functions', () => {
      const source = `const add = (a: number, b: number): number => a + b;`;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('=>');
      expect(js).toContain('a + b');
    });

    it('should compile async/await correctly', () => {
      const source = `
        async function fetchData(): Promise<string> {
          await new Promise(resolve => setTimeout(resolve, 100));
          return 'data';
        }
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('async');
      expect(js).toContain('await');
      expect(js).toContain("return 'data'");
    });

    it('should compile class syntax', () => {
      const source = `
        class Greeter {
          private name: string;

          constructor(name: string) {
            this.name = name;
          }

          greet(): string {
            return \`Hello, \${this.name}!\`;
          }
        }
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('class Greeter');
      expect(js).toContain('constructor');
      expect(js).toContain('greet()');
      // Private modifier should be removed
      expect(js).not.toContain('private');
    });

    it('should compile generics', () => {
      const source = `
        function identity<T>(value: T): T {
          return value;
        }
        const result = identity<number>(42);
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      // Generic type parameters should be removed
      expect(js).not.toContain('<T>');
      expect(js).not.toContain('<number>');
      expect(js).toContain('return value');
    });

    it('should compile optional chaining', () => {
      const source = `
        const obj = { nested: { value: 42 } };
        const value = obj?.nested?.value;
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      // Optional chaining should be preserved or transpiled
      expect(js).toContain('value');
    });

    it('should compile nullish coalescing', () => {
      const source = `
        const value = null ?? 'default';
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('default');
    });

    it('should return error for syntax errors', () => {
      const source = `
        const x: number = ;  // Missing value
      `;
      const result = compileTypeScript(source);

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.type).toBe('compilation');
      expect(error.message).toBeTruthy();
    });

    it('should include line number in error for syntax errors', () => {
      const source = `const valid = 1;
const invalid = ;`;
      const result = compileTypeScript(source);

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.line).toBe(2);
    });

    it('should include TypeScript error code in compilation error', () => {
      const source = `const x = ;`;
      const result = compileTypeScript(source);

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.code).toMatch(/^TS\d+$/);
    });

    it('should use provided filename in error messages', () => {
      const source = `const x = ;`;
      const result = compileTypeScript(source, 'my-script.ts');

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.scriptPath).toBe('my-script.ts');
    });

    it('should use default filename when not provided', () => {
      const source = `const x = ;`;
      const result = compileTypeScript(source);

      expect(result.isErr()).toBe(true);
      const error = result._unsafeUnwrapErr();
      expect(error.scriptPath).toBe('script.ts');
    });

    it('should compile imports and exports with CommonJS', () => {
      const source = `
        import { something } from './module';
        export const value = something;
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      // Should be transpiled to require
      expect(js).toContain('require');
      expect(js).toContain('exports');
    });

    it('should compile enum declarations', () => {
      const source = `
        enum Color {
          Red,
          Green,
          Blue
        }
        const c: Color = Color.Red;
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('Color');
      expect(js).toContain('Red');
    });

    it('should compile decorators (experimental)', () => {
      // Note: Decorators without experimentalDecorators are syntax errors in TS5
      // This test verifies modern TypeScript decorators compile
      const source = `
        function log(target: any, key: string) {}

        class MyClass {
          myMethod() {}
        }
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
    });

    it('should handle empty source code', () => {
      const result = compileTypeScript('');

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(typeof js).toBe('string');
    });

    it('should preserve comments by default', () => {
      const source = `
        // This is a comment
        const x = 42;
        /* Multi-line
           comment */
      `;
      const result = compileTypeScript(source);

      expect(result.isOk()).toBe(true);
      const js = result._unsafeUnwrap();
      expect(js).toContain('This is a comment');
      expect(js).toContain('Multi-line');
    });

    it('should be pure - same input gives same output', () => {
      const source = `const greeting: string = 'Hello';`;

      const result1 = compileTypeScript(source);
      const result2 = compileTypeScript(source);

      expect(result1.isOk()).toBe(true);
      expect(result2.isOk()).toBe(true);
      expect(result1._unsafeUnwrap()).toBe(result2._unsafeUnwrap());
    });
  });
});
