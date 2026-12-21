// Prepends the "use client" directive to the built component modules.
//
// tsup/esbuild's `banner` option can't be used for this: esbuild treats an
// injected banner starting with a string literal as a directive prologue and
// silently drops it once dts generation forces an intermediate re-bundle
// pass ("Module level directives cause errors when bundled"). Every
// component in this package is assumed to run inside a client boundary in
// consuming Next.js App Router apps, so every module holding one needs the
// directive rather than each source file individually.
//
// The ESM barrel `dist/index.js` deliberately does NOT get it: a "use client"
// barrel is a single client boundary, so a page importing one component would
// ship all of them. Without it, each re-export resolves to its own client
// module and the consumer's bundler drops the ones a page does not use.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIRECTIVE = '"use client";\n';
const ESM_BARREL = join("dist", "index.js");

const listJsFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listJsFiles(path);
    return /\.c?js$/.test(entry.name) ? [path] : [];
  });

for (const file of listJsFiles("dist")) {
  if (file === ESM_BARREL) continue;
  const content = readFileSync(file, "utf8");
  if (!content.startsWith(DIRECTIVE)) {
    writeFileSync(file, DIRECTIVE + content);
  }
}
