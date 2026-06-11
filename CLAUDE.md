# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

`will-you-date-me` is a single-page, interactive **date invitation** built for one person to open once. Theme: **"Beneath Our Constellation"** — a twilight night sky (deep plum) that warms to rose-gold when she says "Yes". It walks through one question per screen (the ask → date → time → food → after-dinner activity → a sealed-letter confirmation), with a joyful interstitial after each answer.

Vite + TypeScript, **vanilla / no framework**. Everything is rendered by assigning HTML strings into containers and wiring events imperatively. There are **zero external image or audio assets** — backgrounds, decorations, and music are all generated at runtime (CSS / inline SVG / `<canvas>` / WebAudio). The only network dependency is Google Fonts (with system-font fallbacks).

## Commands

Package manager is **bun** (`bun.lock`).

- `bun install` — install dependencies
- `bun run dev` — Vite dev server with HMR
- `bun run build` — type-check (`tsc`) then build (`tsc && vite build`); **fails on type errors**
- `bun run preview` — serve the production build

No test runner or linter is configured; `bun run build` is the only gate.

## Architecture

A persistent background + a swappable foreground "stage", coordinated by a small state machine.

- **`src/main.ts`** — entry point. Builds the persistent DOM once (`.sky` layers, `#starfield` canvas, `.moon`, `.fx-layer`, `.music-toggle`, `.stage`, `.ribbon`), instantiates the engines, owns `go(id)` (screen transitions via the Web Animations API + focus management) and `finale()` (the "Yes" warm-up). A single document `pointerdown` listener starts the music on first gesture and launches a wish-star when empty sky is tapped.
- **`src/state.ts`** — the `ScreenId` flow order (`FLOW`), the mutable `choices` object (date/time/food/activity), and all date/time formatting helpers. `choices` is the single source of truth, read back on the confirm screen.
- **`src/screens.ts`** — `screenView(id, ctx)` returns `{ html, mount(root) }` for each screen. The accessible option picker (`role=radiogroup` with roving tabindex + arrow keys) and the food/activity/time option lists live here.
- **`src/types.ts`** — shared interfaces (`AudioEngine`, `Sky`, `Constellation`, `AppCtx`) so modules `import type` them without value-import cycles. `AppCtx` is the context object threaded into every screen.

Engines (each a factory returning a control object, instantiated once in `main.ts`):
- **`src/audio.ts`** — generative WebAudio: ambient pad + lookahead-scheduled pentatonic music-box melody + feedback-delay "reverb" + a breathing LFO, plus wish-chimes and a finale swell. **Autoplay-safe**: the `AudioContext` is created/resumed only inside a real user gesture.
- **`src/sky.ts`** — the canvas star field (twinkle, parallax, shooting stars) and the rose-gold finale warm-up.
- **`src/constellation.ts`** — the bottom "plan ribbon" SVG that draws itself in, lights one node per answered question, and completes into a glowing heart at confirmation.
- **`src/effects.ts`** — the word-by-word "mist" headline reveal, the gold stardust pointer trail, and the celebratory shimmer burst.
- **`src/noButton.ts`** — the evasive "No" button (see below).

## Behaviors that are easy to break

- **The "No" button must stay impossible to click, tap, or focus.** It is a `<span>` (not a `<button>`), `tabindex="-1"` + `aria-hidden`, so keyboard/AT users are routed straight to Yes. It dodges on desktop proximity and on touch via **capture-phase** `pointerdown`/`touchstart` with `preventDefault` (so the tap never lands), and clamps inside the viewport **including safe-area insets**, never overlapping the Yes button or the music toggle. Don't make it a real button or give it a handler that can resolve to "yes".
- **Audio must never autoplay.** Only ever create/resume the `AudioContext` inside a user gesture. The music toggle is the source of truth for muting; the global gesture handler must not re-start audio the user has muted.
- **`prefers-reduced-motion` is honored throughout** — the canvas falls back to a static draw, and trails/shimmer/parallax/shooting-stars/finale-shower are disabled (in both the JS engines and the CSS). New motion must respect it.
- **The `.stage` centers the card but scrolls when content is taller than the viewport** (auto margins on `.screen`, not fle­x `justify-content: center`, which would clip the top). Keep that pattern for short/landscape phones.

## TypeScript configuration (sharp edges)

`tsconfig.json` enforces, and `bun run build` will reject:
- `noUnusedLocals` / `noUnusedParameters` — no unused locals/params (prefix an intentionally-unused param with `_`).
- `verbatimModuleSyntax` — type-only imports must use `import type`.
- `erasableSyntaxOnly` — no enums / namespaces / parameter properties; use plain types and union string literals (`ScreenId` is one).
- `allowImportingTsExtensions` — local imports include the `.ts` extension (`import { choices } from './state.ts'`).
- Note: `strict` is **not** set, so null-checks are not enforced — write defensively anyway.

`new Date()` / `Math.random()` / `performance.now()` are used freely in app code (browser runtime); that's fine here.
