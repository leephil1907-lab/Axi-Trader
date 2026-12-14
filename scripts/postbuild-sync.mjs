// Copies static assets into the Next.js standalone output.
// Runs as `postbuild` locally (real Node) and on Deno Deploy (Node shim),
// so it must live in a file: `node -e "<inline code>"` is not supported by
// the Deno shim (it treats the code string as a file path and fails).
import fs from "node:fs";

for (const [from, to] of [
  ["public", ".next/standalone/public"],
  [".next/static", ".next/standalone/.next/static"],
  // src/lib/prisma.ts falls back to scripts/dev-pg-prisma.mjs with a path
  // relative to src/lib. In the standalone bundle that file is not traced, so a
  // preview build that cannot download Prisma engines would boot without a data
  // layer. Copy the scripts directory alongside the server output.
  ["scripts", ".next/standalone/scripts"],
]) {
  try {
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(from, to, { recursive: true });
    console.log(`standalone asset synced: ${from} -> ${to}`);
  } catch (e) {
    console.warn(`postbuild sync skipped for ${from}: ${e.message}`);
  }
}
// Local preview parity: the standalone server resolves env files from its own
// directory, so a preview run would otherwise lose DB/JWT settings. Only files
// that are already git-ignored are copied; nothing is created.
for (const file of [".env", ".env.local"]) {
  try {
    if (fs.existsSync(file)) {
      fs.copyFileSync(file, `.next/standalone/${file}`);
      console.log(`standalone env synced: ${file}`);
    }
  } catch (e) {
    console.warn(`standalone env sync skipped for ${file}: ${e.message}`);
  }
}
console.log("standalone assets synced");
