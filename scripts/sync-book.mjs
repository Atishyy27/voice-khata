// The browser needs public/*.mjs as modules; Vercel's server loader only accepts CommonJS. This writes the server
// copies. Run after editing either file: node scripts/sync-book.mjs (book.test.ts fails if you forget).
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
for (const name of ["book", "paisa"]) {
  const { outputText } = ts.transpileModule(readFileSync(`public/${name}.mjs`, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  writeFileSync(`api/_lib/${name}.js`, `// Generated from public/${name}.mjs by scripts/sync-book.mjs. Do not edit.\n` + outputText.replace(/\r\n/g, "\n"));
}
