import { defineConfig } from "tsup";

import pkg from "./package.json";

// Every runtime dependency is left external (resolved from the consumer's
// node_modules) rather than bundled in, so this package's own output stays
// small and consumers dedupe on their own copy of React/Radix.
const external = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];

const shared = {
  sourcemap: true,
  treeshake: true,
  minify: false,
  external,
};

// NOTE: tsup/esbuild's `banner` option cannot be used to add "use client"
// here — esbuild treats an injected banner starting with a string literal
// as a directive prologue and silently drops it ("Module level directives
// cause errors when bundled") once dts/treeshake forces an intermediate
// re-bundle pass. The directive is prepended post-build instead, see
// scripts/prepend-use-client.mjs and the "build" script in package.json.
export default defineConfig([
  {
    ...shared,
    // One entry per component with code splitting, so `dist/index.js` is a
    // plain re-export barrel over per-component modules. A consumer's bundler
    // can then keep only the components it imports; a single bundled file
    // would pull every component (and its Radix/cmdk/react-day-picker
    // dependency) into every page that imports any one of them.
    entry: ["src/index.ts", "src/components/*.tsx"],
    format: ["esm"],
    splitting: true,
    dts: { entry: "src/index.ts" },
    clean: true,
  },
  {
    ...shared,
    // CommonJS has no code splitting in esbuild: it stays one bundled file.
    entry: ["src/index.ts"],
    format: ["cjs"],
    splitting: false,
    dts: true,
  },
]);
