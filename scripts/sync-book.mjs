// The browser needs public/book.mjs as a module; Vercel's server loader only accepts CommonJS. This writes the server
// copy. Run after editing public/book.mjs: node scripts/sync-book.mjs (book.test.ts fails if you forget).
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
const { outputText } = ts.transpileModule(readFileSync("public/book.mjs", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
writeFileSync("api/_lib/book.js", "// Generated from public/book.mjs by scripts/sync-book.mjs. Do not edit.\n" + outputText.replace(/\r\n/g, "\n"));
