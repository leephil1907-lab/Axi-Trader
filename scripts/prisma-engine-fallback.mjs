#!/usr/bin/env node
/**
 * Offline fallback for `prisma generate`.
 *
 * Prisma Client is produced by the `prisma` CLI, which needs a native query
 * engine binary downloaded from binaries.prisma.sh. On machines where that host
 * is unreachable (locked-down sandboxes, registry-only CI) the CLI fails and
 * `@prisma/client` would stay uninitialised: the app then cannot import
 * `PrismaClient` and the build dies.
 *
 * This script runs only when `prisma generate` fails (`postinstall` is
 * `prisma generate || node scripts/prisma-engine-fallback.mjs`). It writes a
 * compatible *type surface* into node_modules/.prisma/client so the project
 * still type-checks and builds. At runtime `src/lib/prisma.ts` notices the shim
 * and swaps in the `pg`-backed development data layer
 * (scripts/dev-pg-prisma.mjs) so the whole app remains functional.
 *
 * Nothing here is used in a normal install: when the engine download works,
 * `prisma generate` succeeds and this file never executes.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));

function tryGenerate() {
  try {
    execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), "generate"], {
      cwd: root,
      stdio: "inherit",
      timeout: 180_000,
    });
    return true;
  } catch {
    return false;
  }
}

if (tryGenerate()) {
  process.exit(0);
}

const outDir = join(root, "node_modules", ".prisma", "client");
const typesDir = join(root, "node_modules", "@prisma", "client");
mkdirSync(outDir, { recursive: true });

const MARKER = "axi-prisma-offline-shim";

const shimRuntime = `// ${MARKER}: prisma generate could not download its engines.
"use strict";
class PrismaClientNotGenerated extends Error {
  constructor() {
    super('Prisma Client was not generated (engine download unavailable). Run "npx prisma generate" with network access.');
    this.name = "PrismaClientInitializationError";
  }
}
class KnownRequestError extends Error {
  constructor(message, { code = "P2002", meta } = {}) {
    super(message);
    this.name = "PrismaClientKnownRequestError";
    this.code = code;
    this.meta = meta;
    this.clientVersion = "${MARKER}";
  }
}
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "PrismaClientValidationError";
    this.clientVersion = "${MARKER}";
  }
}
class PrismaClient {
  constructor() {
    throw new PrismaClientNotGenerated();
  }
}
const Prisma = {
  PrismaClientKnownRequestError: KnownRequestError,
  PrismaClientValidationError: ValidationError,
  PrismaClientInitializationError: PrismaClientNotGenerated,
  PrismaClientUnknownRequestError: class extends Error {},
  JsonNull: null,
  DbNull: null,
  AnyNull: null,
  Null: null,
  defineExtension: (ext) => ext,
  getExtensionContext: (ctx) => ctx,
  prismaVersion: { client: "${MARKER}", engine: "${MARKER}" },
};
module.exports = { PrismaClient, Prisma, PrismaClientKnownRequestError: KnownRequestError, PrismaClientValidationError: ValidationError, default: { PrismaClient, Prisma } };
`;

const shimTypes = `// ${MARKER}: permissive Prisma Client types.
// The real generator emits fully typed models; without the engines we expose a
// structurally compatible surface so the project type-checks and builds.

export type PrismaPromise<T> = Promise<T>;

export declare namespace Prisma {
  type TransactionClient = any;
  type PrismaClient = any;
  type InputJsonValue = unknown;
  type JsonValue = unknown;
  type NullableJsonNullValueInput = null;
  type JsonNullValueInput = null;
  type Decimal = number;
  type User = any;
}

export declare const Prisma: any;
export declare const PrismaClient: any;
export declare const PrismaClientKnownRequestError: any;
export declare const PrismaClientValidationError: any;
export declare const PrismaClientInitializationError: any;
export declare const PrismaClientUnknownRequestError: any;

declare const _default: { Prisma: any; PrismaClient: any };
export default _default;
`;

writeFileSync(join(outDir, "index.js"), shimRuntime);
writeFileSync(join(outDir, "default.js"), `${shimRuntime}\nmodule.exports = require("./index.js");\n`);
writeFileSync(join(outDir, "index.d.ts"), shimTypes);
writeFileSync(join(outDir, "default.d.ts"), `${shimTypes}\nexport * from "./index";\n`);
writeFileSync(join(outDir, "package.json"), JSON.stringify({ name: ".prisma/client", version: "0.0.0-offline-shim", main: "index.js", types: "index.d.ts" }, null, 2));
writeFileSync(join(outDir, "shim-marker.json"), JSON.stringify({ shim: MARKER, provider: readProvider() }, null, 2));

// Point @prisma/client at the shim so TS and Node both resolve it.
const clientEntry = `// ${MARKER}
"use strict";
module.exports = require("${outDir.replace(/\\/g, "/").replace(/"/g, '\\"')}");
`;
writeFileSync(join(typesDir, "default.js"), clientEntry);
writeFileSync(join(typesDir, "index.js"), `${clientEntry}module.exports = require("./default.js");\n`);
writeFileSync(join(typesDir, "default.d.ts"), shimTypes);
writeFileSync(join(typesDir, "index.d.ts"), `export * from "./default";\nexport { default } from "./default";\n`);
writeFileSync(join(outDir, "default.d.ts"), shimTypes);
writeFileSync(join(outDir, "index.d.ts"), `export * from "./default";\nexport { default } from "./default";\n`);

function readProvider() {
  try {
    const schema = readFileSync(join(root, "prisma", "schema.prisma"), "utf8");
    const match = /datasource\s+\w+\s*{[^}]*provider\s*=\s*"([^"]+)"/s.exec(schema);
    return match ? match[1] : "postgresql";
  } catch {
    return "postgresql";
  }
}

console.warn(
  [
    "",
    "[prisma-engine-fallback] `prisma generate` could not download the Prisma engines.",
    "  Wrote an offline client shim to node_modules/.prisma/client.",
    "  - TypeScript: the project still type-checks and builds.",
    "  - Runtime: src/lib/prisma.ts uses the pg-backed development data layer",
    "    (scripts/dev-pg-prisma.mjs) so the app stays functional.",
    "  Run `npx prisma generate` on a machine with access to binaries.prisma.sh",
    "  to get the real, fully-typed client.",
    "",
  ].join("\n"),
);
