# CLAUDE.md

Guidance for AI coding agents working in this repository.

## What this is

`@watchborne/electrons` — a standalone React component library
(`@watchborne/electrons`), published to GitHub Packages, holding the UI
primitives and design tokens shared across watchborne front-end apps. It is
not a Next.js app: it has no routes, no pages, and no server — it only
exports React components, a Tailwind preset, and a CSS tokens file for other
apps (currently `charge-points-frontend`) to consume.

Stack: React 18/19 (peer dependency, works with either), TypeScript (strict),
Tailwind utility classes (no Tailwind dependency itself — consumers bring
their own Tailwind build), Radix UI primitives, `class-variance-authority`,
`classnames`. Built with `tsup` (ESM + CJS + `.d.ts`). Tests: Vitest +
Testing Library.

## Layout

```
src/
  components/          # one component (or a small related family) per file,
                        #   kebab-case filenames, mirrors the source layout
                        #   in charge-points-frontend's components/ui/*
    __tests__/          # vitest + Testing Library, excluded from tsconfig build
  styles/
    tokens.css          # design tokens (CSS variables), copied verbatim from
                        #   charge-points-frontend's app/design-system/tokens.css
  index.ts              # the package's public API — every exported symbol
                        #   must be re-exported from here
tailwind-preset.js       # Tailwind `theme.extend` consumers plug in via
                        #   `presets: [require("@watchborne/electrons/tailwind-preset")]`
tsup.config.ts           # build config — ESM: one entry per src/components/*.tsx
                        #   with code splitting, so dist/index.js is a re-export
                        #   barrel; CJS: one bundled dist/index.cjs (see below)
scripts/prepend-use-client.mjs  # post-build: adds "use client" to every dist
                        #   module except the ESM barrel (see below)
```

## Core patterns — follow these

### Adding a component

1. Create `src/components/<kebab-case-name>.tsx`. Keep components
   self-contained: no imports from an app's `@/lib`, `@/types`, or
   `next-intl` — this package must stay consumable by any watchborne app,
   not just `charge-points-frontend`. If a component needs copy/text, take it
   as props (do not bake in translations).
2. Style with Tailwind utility classes referencing the tokens in
   `src/styles/tokens.css` / `tailwind-preset.js` (e.g. `bg-primary`,
   `text-muted-foreground`) — never hardcode raw colors.
3. Re-export it from `src/index.ts`.
4. Add a smoke test in `src/components/__tests__/<name>.test.tsx`.
5. Only promote a component here once it's genuinely basic and already reused
   across multiple places in the consuming app(s) — this package is meant to
   stay small and load-bearing, not a dumping ground for one-off feature
   components.

### Deprecating a component

`status-pill.tsx` is the worked example. `ColorPill` (`COLOR_NAMES` /
`ColorName`) is the current primitive for the tinted-pill-with-a-dot
pattern; `StatusPill` (`STATUS_TONES` / `StatusTone`) is kept only as a
backward-compatibility alias over it for gradual migration — new code should
reach for `ColorPill` directly. `charge-points-frontend` has already
finished that migration: both its status badges (`StatusBadge`,
`GenericStatusBadge`) call `ColorPill`, and neither imports `StatusPill`
anymore. Keep a deprecated export like this working (its own test file
labels the block `"StatusPill (backward compatibility)"`) rather than
removing it outright, until nothing depends on it.

### "use client"

Every component in this package is assumed to run inside a client boundary in
consuming Next.js App Router apps (several wrap interactive Radix
primitives). Rather than annotating each source file,
`scripts/prepend-use-client.mjs` adds `"use client"` after the build to
every module in `dist/` (component entries, shared chunks, `index.cjs`) —
do not add per-file `"use client"` directives, they would be redundant.

The ESM barrel `dist/index.js` deliberately does **not** get the directive.
A `"use client"` barrel is a single client boundary: a page importing
`Button` alone would ship every component and its Radix, `cmdk` and
`react-day-picker` dependencies. As a plain re-export barrel over
per-component modules, it lets the consumer's bundler keep only what a page
imports. That is also why each component lives in its own
`src/components/<name>.tsx` file: tsup makes every file there an entry.
`tsup.banner` cannot be used for the directive (esbuild drops it, see the
note in `tsup.config.ts`).

### Publishing

The package is scoped `@watchborne/electrons` and installs from GitHub
Packages (`@watchborne:registry=https://npm.pkg.github.com` in `.npmrc`,
same as `charge-points-frontend`'s `@watchborne/charge-points-types`
dependency).

## Commands

```bash
export NPM_TOKEN=<token>   # required to install/publish @watchborne/* on the GH registry
npm install
npm run build       # tsup -> dist/ (ESM + CJS + .d.ts) + copies tokens.css
npm run dev         # tsup --watch
npm run lint         # eslint . (lint:fix to autofix)
npm run typecheck   # tsc --noEmit
npm test            # vitest run (test:watch to iterate)
npm run test:ci      # vitest run
npm run format       # prettier --write . (format:check to verify only)
npm run all-checks  # scripts/all-checks.sh - runs the full CI suite locally
```

CI (`.github/workflows/build-test-pull-request.yml`) runs lint/format,
typecheck, build, and unit tests — keep them green. They share a single
`checks` job: GitHub Actions bills per job rounded up to the whole minute,
and each check here is only seconds of real work behind the same `npm ci`,
so splitting them back into separate jobs would bill several minutes for
well under one minute of compute — the same reasoning already applied in
`charge-points-server`'s and `charge-points-frontend`'s own workflows. A
Husky pre-commit hook runs `lint-staged`, which applies Prettier to staged
files and, for staged `.ts/.tsx/.js/.jsx` files, ESLint (`--fix`) followed by
`vitest related --run` (only the tests affected by the staged files, not the
full suite).

## Coding conventions

### React

- Prefer arrow function components, like:

```typescript
export const MyComponent = () => {
  // ...
};
```

- Exception: components using `React.forwardRef` (most of the Radix-wrapped
  primitives) follow the existing `React.forwardRef<Ref, Props>(...)` pattern
  already used throughout `src/components/`.

### Tests

- Tests live in `__tests__/` folders (vitest + Testing Library) and are
  excluded from the tsconfig build.
- Prefer readable syntax with it SHOULD ... WHEN ..., like:

```typescript
describe("...", () => {
  it("SHOULD ... WHEN ...", () => {
    // ...
  });
});
```

### TypeScript

- TypeScript strict; path alias `@/*` maps to `./src/*`.
- Every exported component's public props type should also be exported (see
  `ButtonProps`, `BadgeProps`) so consumers can extend/type them.
