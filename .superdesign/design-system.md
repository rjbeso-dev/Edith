# Edith — Design System

> **Two sections, two jobs.** §A **Baseline** records what the app looks like *today* and is the
> fidelity reference for pixel-perfect reproduction. §B **Target chrome rules** is the agreed
> direction for the overhaul and governs every redesign draft. A reproduction draft follows §A and
> the source code only. A redesign draft follows §B.

---

## 0. Product context

**Edith** is a free, fully client-side, self-hosted alternative to Canva — a browser design editor
with no backend. Everything runs in the user's tab: Fabric.js v7 renders the canvas, Zustand holds
editor state, IndexedDB persists designs. Next.js 16 App Router, React 19, Tailwind v4, deployed on
Vercel. No accounts, no server, no upload of the user's work anywhere.

**Architecture:** a single route (`/`) that *is* the product — one full-viewport, non-scrolling
editor screen. There is no marketing site, dashboard, or settings page.

**Key features:** multi-page documents, 100+ size presets, shapes/graphics/tables/QR codes, stock
photos (Unsplash) and videos (Pexels), Google Fonts, text effects, layers with grouping, guides and
rulers, background removal and image filters (WASM, lazy-loaded), undo/redo, keyboard shortcuts,
present mode, and export to PNG/JPG/PDF/SVG/video.

**Jobs to be done**
1. *Make a social post / poster / deck fast* — pick a size, drop in elements, export. The common path
   must be reachable without reading anything.
2. *Stay out of the way while composing* — the canvas is the subject; chrome is scaffolding. Panels
   must never compete with the artwork for attention.
3. *Find the one control I need* — fill, font, opacity, layer order. Findable in under a second,
   without a hunt through nested menus.
4. *Trust that my work is safe* — save/export state is always legible, and nothing leaves the browser.

**Primary user:** someone who knows Canva and expects Canva's muscle memory to transfer. Desktop,
mouse and keyboard, 1440px+ viewport. Edith is judged against Canva on sight.

---

## A. Baseline — the as-built system (reproduction reference)

Factual record of the current implementation. Do **not** treat as aspirational.

### A.1 Type
- Single family: **Poppins** (`next/font/google`, weights 400/500/600/700, latin), exposed as
  `--font-poppins` → `--font-sans`.
- Scale in use: `text-xl font-bold tracking-tight` (wordmark) · `text-sm font-medium` (all buttons,
  menu rows, inputs) · `text-xs` (labels, hints) · `text-xs font-semibold uppercase tracking-wide`
  (panel section headers) · `text-[11px]` / `text-[10px]` / `text-[9px]` (captions, popover headers,
  page numbers, ruler labels).

### A.2 Color
| Role | Value |
| --- | --- |
| `--background` | `#faf9fc` |
| `--foreground` | `#1e1b2e` |
| Canvas backdrop (`.workspace-bg`) | flat `#eeeef2` |
| Body wash (`.app-shell-bg`) | radial violet 10% top-left + fuchsia 8% top-right over `#faf9fc` |
| Brand accent | `violet-600` primary; `violet-700` hover text; `violet-400` section headers & muted icons; `violet-300` dashed borders; `violet-100` press & focus ring; `violet-50` hover surface |
| Brand gradient | `from-violet-600 to-fuchsia-500` — wordmark text **and** Export button |
| Panel surface | `bg-white`; subtle fill `bg-slate-50` |
| Borders | `border-slate-200` (all panel edges); `border-gray-100` (ruler edges only) |
| Text | `slate-900` base · `slate-700` controls · `slate-500` labels · `slate-400` muted · `slate-300` disabled |
| Ruler | minor ticks `gray-300`, major `gray-400`, labels `text-[9px] text-gray-500` |
| Status | `emerald-600` saved · `red-500`/`red-600` + `red-50` errors and delete hover |
| Category accents (Elements panel only) | amber, emerald, fuchsia, sky, indigo at `-100`/`-600` |

No dark mode exists — no `.dark` block, no `prefers-color-scheme`.

### A.3 Geometry
`rounded-xl` panels/popovers/primary buttons · `rounded-lg` menu rows, inputs, toggles ·
`rounded-full` icon buttons · `rounded-md`/`rounded-sm` thumbnails and the canvas page.
Shadows: `shadow-sm` panel chrome, `shadow-md` canvas page, `shadow-lg` dropdowns.
Focus: `focus:border-violet-400 focus:ring-2 focus:ring-violet-100`.

### A.4 Shell geometry (fixed, load-bearing — see §B.6)
TopBar `h-14` (56px) · SelectionToolbar `h-12` (48px, conditional) · PageNavigator `h-14` (56px) ·
left rail `w-20` (80px) · left flyout `w-80` (320px) · right column `w-72` (288px) ·
LayersPanel `h-64` (256px) · rulers 22px · canvas area padded `p-8`.

### A.5 Motion
`transition-colors` on nearly every interactive element; `transition-all` on the Export button;
`transition-opacity` on hover-revealed page-thumbnail icons; `animate-spin` on the saving spinner.
No page transitions, no entrance animations, no spring physics.

---

## B. Target chrome rules — the overhaul direction

**Agreed with the user: neutral chrome, violet reserved for actions.** Edith should read as calm and
obvious as Canva. The brand survives in the accent, not in the furniture.

### B.1 The one rule
**Chrome is grayscale. Violet marks only what the user can act on or has acted on.**

Violet is permitted for exactly four things:
1. The **primary action** (Export) — one solid violet button, the single most saturated pixel on screen.
2. **Selection and active state** — the selected canvas object's handles, the active rail tab, the
   active page thumbnail, the active layer row, a pressed toggle.
3. **Focus rings** on keyboard focus.
4. **Small toggle "on" states** inside the selection toolbar.

Everything else — panel backgrounds, borders, section headers, icons at rest, hover fills, dividers,
rulers, empty states — is **white / gray / slate only**.

### B.2 Explicitly removed
- The **gradient wordmark**. "Edith" becomes solid near-black text at the same weight.
- The **gradient Export button**. Becomes flat `violet-600`, white label, hover `violet-700`, no
  coloured glow shadow.
- `.app-shell-bg`'s **radial violet + fuchsia wash**. The shell is flat; it is behind opaque panels
  anyway, so it buys nothing and tints nothing but the seams.
- **Violet-tinted hovers on neutral controls.** `hover:bg-violet-50 hover:text-violet-600` on top-bar
  buttons, rail items, icon buttons and menu rows becomes `hover:bg-slate-100 hover:text-slate-900`.
- **Violet section headers.** `text-violet-400` uppercase headers become `text-slate-500`.
- The per-category **accent swatches** in the Elements panel (amber/emerald/fuchsia/sky/indigo).
  One neutral tile treatment for every category; the icon carries the meaning.

### B.3 Palette (normative for redesign drafts)
| Role | Value |
| --- | --- |
| Panel surface | `#ffffff` |
| App gutter / seams | `#f1f1f4` |
| Canvas backdrop | `#eeeef2` (unchanged — it is already right) |
| Hairline border | `#e8e8ed` — lighter than today's `slate-200`; seams should be felt, not seen |
| Hover fill | `#f4f4f6` |
| Pressed fill | `#e9e9ee` |
| Text primary | `#1a1a1f` |
| Text secondary | `#5f6068` |
| Text muted / placeholder | `#9a9ba4` |
| Icon at rest | `#5f6068` |
| Accent (actions only) | `violet-600` `#7c3aed`; hover `violet-700`; tint `violet-50`; ring `violet-100` |
| Danger | `red-600`, tint `red-50` |
| Success | `emerald-600` |

### B.4 Type (keep Poppins)
Poppins stays — it is already clean and the swap is not the problem. Tighten usage instead:
- Exactly three weights in the chrome: 400 body, 500 controls/labels, 600 headers and the wordmark.
- Section headers drop `uppercase tracking-wide`: plain `text-xs font-semibold text-slate-500`,
  sentence case. Shouted labels are noise at this density.
- Collapse the `text-[11px]`/`text-[10px]`/`text-[9px]` sprawl to **two** small sizes: `text-xs`
  (12px) for anything readable, `text-[10px]` for ruler labels and page numbers only.

### B.5 Geometry — flatter and more consistent
- **Radii:** `rounded-lg` (8px) for buttons, inputs, menu rows and tiles; `rounded-xl` (12px) for
  floating surfaces only (dropdowns, popovers, modals); `rounded-md` for thumbnails. Nothing else.
- **Shadows:** panels get **no shadow at all** — a hairline border instead. Only genuinely floating
  layers cast a shadow (dropdowns, popovers, the canvas page). Panel `shadow-sm` is the main source
  of the current fuzzy, boxed-in feel.
- **Dividers:** a 1px `#e8e8ed` line between regions, never a shadow and never a double border.
- **Icon buttons:** uniform 32px hit target, `rounded-lg`, icon 16px, no border at rest.
- **Density:** one vertical rhythm — 8px between controls in a row, 12px between groups, 16px panel
  padding. Today's mix of `gap-0.5` / `gap-1` / `gap-1.5` / `gap-6` is the clutter.

### B.6 What must NOT change (hard constraints)
These are load-bearing for a working Fabric.js editor:
1. **Every outer region keeps its current size.** TopBar 56px tall, selection toolbar 48px tall,
   page navigator 56px tall, left rail 80px wide, flyout 320px wide, right column 288px wide,
   rulers 22px. The canvas measures itself against these, so changing them breaks zoom-to-fit and
   the ruler geometry. How a region is divided *internally* is free — e.g. the 288px right column
   may split between properties and layers however the design wants.
2. **The rulers stay exactly as they are** — 22px, white track, no highlight band, horizontal pinned
   above the scroll area, vertical flush at the content column's left edge, gray ticks. These were
   fixed deliberately and match Canva; do not restyle, re-colour, or move them.
3. **No visible scrollbars** anywhere in the canvas area.
4. **Canvas backdrop stays flat `#eeeef2`** with the page as a white rectangle with a soft shadow.
5. **Every existing control must survive.** This is a visual overhaul, not a feature cut — no button,
   toggle, or panel may be dropped to make the layout look cleaner.
6. **Single route, no scroll.** The shell is `h-screen w-screen overflow-hidden`; only panel interiors
   scroll.

### B.7 Motion
Keep it restrained. `transition-colors` at 150ms on hover/active, `transition-opacity` for
hover-revealed controls, a 120ms fade+2px rise for dropdowns and popovers. No entrance animation on
panels, no spring physics, nothing that moves while the user is composing.

### B.8 Accessibility
Body and control text ≥ 4.5:1 on white (`#5f6068` on white = 6.4:1 ✓; `#9a9ba4` is for
placeholders and non-essential captions only). Every icon-only button keeps its `title` **and**
`aria-label`. Focus is always visible: `ring-2 ring-violet-100 border-violet-400`. Active state is
never signalled by colour alone — pair it with a fill, border, or weight change.
