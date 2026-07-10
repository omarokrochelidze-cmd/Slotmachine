# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A self-contained 27-ways slot machine game in vanilla JS. The five game files live at the repository root (so GitHub Pages can serve `index.html` directly). There is no build step, no package manager, no test suite, and no dependencies — the game runs directly from the filesystem.

Currency is Georgian lari (₾). Symbol names are Georgian transliterations (Tope, Tanjula, Mariamo, Feiqo, Limuzini, Sabagiro, Taiguli).

## Running

Open `index.html` in a browser. Images are inlined as base64 data URIs specifically so `file://` works without a server. The published site is served by GitHub Pages from the repository root.

Audio is Web Audio API synthesis, so `AudioContext` is created lazily on the first user gesture (`getCtx()` in `sounds.js`). Sound will be silent until the first click — that is browser autoplay policy, not a bug.

## Architecture

### Load order is load-bearing

`index.html` loads three scripts in a fixed order, and each depends on globals from the previous:

1. `images.js` — defines `const IMG` (base64 data URIs keyed by symbol id) and imperatively sets `#bgDiv`'s background image. **Auto-generated; do not hand-edit.** It is ~1.2MB on 12 lines.
2. `slot.js` — the game engine. Reads `IMG` at parse time to build `SYMS` and `PT`.
3. `sounds.js` — the sound engine, plus patches that graft sound onto the engine.

`images.js` applies the background image directly to `#bgDiv`; its only export is `IMG`.

### sounds.js hooks the engine without slot.js knowing

`sounds.js` deliberately contains no game logic and `slot.js` contains no audio calls. The coupling happens two ways, both in the patch section at the bottom of `sounds.js`:

- **Function wrapping** for `snapToResult`, `instantSnap`, and `startCountUp`. This works only because `slot.js` is a *classic script* where top-level `function` declarations become properties of `window`. Reassigning `window.snapToResult` therefore redirects the unqualified calls inside `doSpin`.
- **MutationObservers** watching for CSS class changes (`.spinning` on the spin button, `.active` on scatter indicators, `.tension` on reel 2, `.open` on the bonus modals). State transitions in the DOM are the sound triggers.

Both mechanisms are fragile in the same direction. Converting `slot.js` to an ES module, wrapping it in an IIFE, or rewriting those three functions as `const fn = () => {}` will silently break every wrapped sound with no error. Likewise, renaming the classes the observers watch silently kills those cues.

For the same reason, `slot.js` binds the paytable buttons with `addEventListener` rather than `onclick` — the sound patch overwrites `onclick` on the buttons it wraps, and `addEventListener` is immune. Keep that distinction when adding controls.

### Win math (27 ways, not paylines)

`calcWin()` implements ways-based scoring: for each non-scatter symbol, count its occurrences in each of the three reels, and if all three counts are non-zero, `lines = c0 × c1 × c2`, `win = lines × symbol.mult × betPerLine`. Max 3×3×3 = 27 ways. There is no payline geometry anywhere in the codebase — position within a reel never matters, only presence.

All money arithmetic goes through `+(x).toFixed(2)` to round float drift at every step. Preserve this when touching balance or win totals.

### Scatters are reel-locked

Each scatter has a `reel` index (`piva`→0, `yava`→1, `pivyava`→2) and only enters that reel's pool. `isScatterSym(s)` is just `s.reel !== null`. `genResult()` also enforces at most one scatter per reel column.

Landing all three triggers the bonus: 5× bet immediately, then 10 free spins. During the bonus, `genResultNoScatter()` is used so the bonus cannot re-trigger itself, and every bonus spin is a **guaranteed win** — `doSpin` picks a random symbol and a random row and forces that symbol into that row on all three reels.

### Reel animation and the STOP path

Each reel runs an independent `requestAnimationFrame` loop from `startVisualSpin()`, which returns its own `stop` closure (stored in `stopFns[]`). Reels stop sequentially 0→1→2. If scatters landed on reels 0 and 1, reel 2 gets a `.tension` class and a long anticipation delay — and notably that delay is *longer when the scatter is actually coming* (2400ms vs 1900ms).

`stopNow` is a module-level flag implementing cooperative cancellation. `delay()` polls it every 16ms and resolves early; `stopReel()` reads it to choose `instantSnap` over the animated `snapToResult`. Pressing SPIN mid-spin sets `stopNow = true` and kills the rAF loops directly.

### Symbol height comes from CSS; SYM_H is only a fallback

`style.css` sets `.symbol { height: 120px }`, overridden to **90px below 600px**, **105px between 601–900px**, and **64px on landscape viewports ≤520px tall** (that block is last in the file so it beats the width-based ones). `slot.js` measures the rendered row height (`symH()` — `offsetHeight` of a strip child, falling back to `const SYM_H = 120` only if a strip were empty) inside `startVisualSpin`, `snapToResult`, and `instantSnap`, and a `resize` listener re-aligns snapped strips when the breakpoint flips mid-session. Changing symbol height therefore only requires editing `style.css` — but keep `.reel` height and `.reel-overlay` height at exactly 3× the symbol height in each breakpoint, and keep the `SYM_H` fallback matching the desktop value.

### Layout

The `.reel-strip` inside each `.reel` is taller than the visible window; only 3 rows show. During a spin, `startVisualSpin` builds a 15-row block duplicated twice and wraps the translate offset by one block height for a seamless infinite scroll. `snapToResult`/`instantSnap` rebuild the strip as `6 filler rows + 3 result rows + 3 filler rows` and translate up by 6 × the measured row height (`symH()`) so the result rows land in the window. `.reel-overlay` draws the gold lines marking that window.

On phones (≤600px) the `.btn-row` controls are forced onto one non-wrapping line — SPIN has a fixed width so the SPIN ⇄ STOP label swap can't reflow the row — and flex `order` places AUTO left of MAX BET. The mobile background is composed in CSS: the `.bg` element shows the full scene fitted to the width (both characters visible) and its `::after` shows a darkened zoomed slice behind the controls; both derive from the same JS-set `background-image` (the `::after` uses `background-image: inherit`). Because `.center-col` has `align-items: center`, the reel container needs an explicit `width: 100%` on small screens or it sizes to fit-content (3 × 138px desktop reels) and overflows.

Phones held sideways get their own `(orientation: landscape) and (max-height: 520px)` block (last in the file, overriding the tablet and desktop rules that would otherwise apply at those widths): 64px rows, a narrow bottom-anchored column so the Top&Tanj sign stays clear above the reels and the characters stay visible at the sides, `cover` background pinned to `center top` so the sign is never cropped, and the right panel floating compactly in the bottom-right corner.

## Conventions

- Symbol ids are lowercase transliterations (`tope`, `feyki`) and are used as `data-id` attributes for win highlighting. The display name can differ from the id — `feyki` renders as "Feiqo".
- Adding a symbol means touching three places: `SYMS` in `slot.js`, `PT` (the paytable) in `slot.js`, and the `IMG` object in the generated `images.js`.
- Pool weighting in `buildPool()` is derived from `mult` (40x→weight 2, 20x→4, 10x→6, 5x→10; scatters→4). Changing a symbol's multiplier silently changes its frequency.
