# AGENTS.md

This repo is the **Sipa framework source + its CLI tool** (npm package `sipa`), not a Sipa app.
Do not confuse framework-internal code with the app-scaffolding templates it ships.

## Layout

- `src/sipa/` — framework source. Split into `core/` (incl. `SipaComponent` and `SipaElement`) and `tools/` (incl. `SipaHmr`). This is what gets bundled.
- `bin/cli/` — the `sipa`/`simpartic` CLI (Node, CommonJS). Task modules live in `bin/cli/tasks/`.
- `bin/build.mjs`, `bin/doc.mjs` — release build and doc generation (ESM).
- `lib/templates/project/{desktop,mobile}/` — project scaffolding templates copied into new user apps (incl. bundled `eta` and `morphdom` libs).
  - `desktop` = default build (`plain`); `mobile` = Ionic v8 build (legacy OnsenUI APIs remain bundled as deprecated).
- `lib/templates/presets/desktop/{bootstrap,pico,tailwind}/` — optional desktop CSS preset overlays applied via `sipa new --type=desktop --preset=...`.
- `spec/` — Vitest specs: `spec/sipa/` runs in Chromium via Vitest Browser Mode (Playwright), `spec/cli/` runs in Node. `spec/_test_data/` holds test views/fixtures and `spec/setup/vitest-setup.js` loads framework scripts and vendor libs.
- `doc/`, `docs/` — contributor/user docs (incl. migration guide), generated API docs (`doc/jsdoc/`), and internal architecture specs (`docs/specs/`).

Package manager is **yarn** (`yarn.lock`). Use yarn, not npm, for installs.

## Commands

- Install: `yarn install`
- Test (browser + CLI, single run): `yarn test` (`vitest run`)
- Test in watch mode: `yarn test:watch` (`vitest`)
- Test in visible browser for debugging: `yarn test_browser`, or `yarn test_browser_keep` to keep it open
- Build framework bundles: `yarn build` (`node bin/build.mjs`)
- Generate docs: `yarn doc`
- Link local dev CLI globally: `yarn link_dev` / undo with `yarn unlink_dev` (both use sudo)

Browser tests require **Chromium or Chrome installed** on the machine (configured via Playwright in `vitest.config.mjs`).
There is no lint/typecheck/format step — none configured.

## Build behavior (important gotchas)

`yarn build` is not a pure build — it has side effects. Running it:
- **Auto-bumps the patch version** in both `package.json` and `src/sipa/sipa.js` (`Sipa._version`).
- Updates the `date` field in `package.json`.
- Concatenates `src/sipa/*` files (order defined in `bin/build.mjs`) into
  `lib/templates/project/{desktop,mobile}/app/assets/lib/sipa/sipa.js`, then copies vendored deps (including `eta@4.4.0` and `morphdom`).

Do **not** run `yarn build` just to check things compile — it will dirty version files and generated bundles. Use `node bin/build.mjs --no-bump` when rebuilding template bundles without bumping the version. The version lives in two places (`package.json` and `sipa.js`); keep them in sync if editing manually.
Note: `eta` must stay pinned exact at `4.4.0` because `4.4.1+` dropped `dist/core.umd.js`.

## Architecture philosophy (Pages vs. Elements)

- **Pages (`app/views/pages/*`, `SipaBasicView`) are unique landscapes and top-level coordinators — NOT components.** Unlike React/Angular/Vue where even entire screens are forced into monolithic component trees, a Sipa page is unique by nature: plain HTML + scoped SCSS + a static JS controller that orchestrates data, events, and optional widgets (comparable to a classic C++/desktop screen where you place and use class instances as needed).
- **Elements (`app/assets/elements/*`, `SipaElement`) are optional, independent, reusable UI building blocks.** Create a `SipaElement` when a widget is self-contained and reusable (or benefits from encapsulated local state and `morphdom` patching) — do not wrap an entire unique page into a single giant component.
- **Layouts (`app/views/layouts/*`)** wrap persistent app chrome (navigation, sidebars/menus, theme controls) around `#page-container` / `<ion-nav>`.

## Source conventions

- Framework files use **no ES modules** by design (browser-first, "code you write is code you run").
  Classes are global static classes. Runtime dep loading is wrapped in `//<!-- MODULE -->//` … `//<!-- /MODULE -->//`
  markers — those blocks are **stripped out during build** (they exist only for the Node/spec environment).
  Do not remove or rename these markers.
- `SipaElement` (native Custom Elements + Light DOM + Eta v4 + morphdom) coexists with legacy `SipaComponent` (leave `sipa-component.js` untouched for backwards compatibility).
- `SipaHmr` provides Hot Live Reload for `SipaElement` when served via `sipa-live-server`.
- To add a new framework source file, register it in the `builds` arrays in `bin/build.mjs`,
  the `SCRIPTS` list in `spec/setup/vitest-setup.js`, `src/playground.html` (if used in playground), and (if documented) `bin/doc.mjs`.

## Test wiring

- `vitest.config.mjs` defines two projects:
  - `browser`: runs `spec/sipa/**/*-spec.js` in headless Chromium via `@vitest/browser-playwright`, loading framework source from `src/` and vendor libs from `lib/templates/project/{desktop,mobile}/` via `spec/setup/vitest-setup.js`. Test views are served from `spec/_test_data/views/`.
  - `cli`: runs `spec/cli/**/*-spec.js` in the Node environment.
- Two pre-existing legacy `SipaComponent` parent sync bugs in `spec/sipa/core/sipa-component-parent-spec.js` are marked with `it.fails(...)`.

## Docs / contributing

Contributor setup details: `doc/contributors.md`. User-facing docs: https://sipa-js.github.io.
