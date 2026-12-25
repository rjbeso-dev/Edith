# Theme — Edith

## Part 1 — Compact token summary

Tailwind **v4**, configured CSS-first in `src/app/globals.css` via `@theme inline`.
**There is no `tailwind.config.ts`** — do not look for one. PostCSS plugin: `@tailwindcss/postcss`.

### Declared CSS variables

| Token | Value | Notes |
| --- | --- | --- |
| `--background` | `#faf9fc` | app shell base — near-white with a violet cast |
| `--foreground` | `#1e1b2e` | body text — very dark desaturated violet |
| `--font-sans` | `var(--font-poppins)` | Poppins, weights 400/500/600/700, latin |

### Named backgrounds

```css
.app-shell-bg  /* <body>: radial violet 10% top-left + fuchsia 8% top-right over --background */
.workspace-bg  /* canvas backdrop: flat #eeeef2 (deliberately flat, like Canva) */
.hide-scrollbar /* scrollbar-width:none + ::-webkit-scrollbar{display:none} */
```

### Palette actually used in the UI (stock Tailwind classes, no custom colors)

| Role | Classes |
| --- | --- |
| Brand / accent | `violet-600` (primary), `violet-700` (hover text), `violet-500`, `violet-400` (section headers, muted icons), `violet-300` (dashed borders), `violet-100` (active press / focus ring), `violet-50` (hover + active surface) |
| Brand gradient | `bg-gradient-to-r from-violet-600 to-fuchsia-500` — wordmark text + Export button; hover `from-violet-500 to-fuchsia-400`; shadow `shadow-violet-500/25` |
| Surfaces | `bg-white` (every panel), `bg-slate-50` (subtle hover / icon-button fill) |
| Borders | `border-slate-200` (all panel edges), `border-gray-100` (ruler edges only) |
| Text | `text-slate-900` (shell base), `text-slate-700` (controls), `text-slate-600`, `text-slate-500` (labels), `text-slate-400` (muted/placeholder), `text-slate-300` (disabled) |
| Ruler | ticks `bg-gray-300` (minor) / `bg-gray-400` (major), labels `text-[9px] text-gray-500` |
| Status | `emerald-600` (saved), `red-500`/`red-600` + `red-50` (errors, delete hover) |
| Category accents (Elements panel only) | amber-100/600, emerald-100/600, fuchsia-100/600, sky-100/600, indigo-100/600 |

### Type scale (as used)

| Class | Where |
| --- | --- |
| `text-xl font-bold tracking-tight` | Edith wordmark |
| `text-sm font-medium` | all buttons, menu rows, inputs |
| `text-xs` | labels, hints, zoom percent |
| `text-xs font-semibold uppercase tracking-wide` | panel section headers (`text-violet-400`) |
| `text-[11px]` / `text-[10px]` / `text-[9px]` | preset captions, popover headers, page numbers, ruler labels |

### Radius / elevation / spacing

| Token | Value |
| --- | --- |
| Radius | `rounded-xl` (panels, popovers, primary buttons), `rounded-lg` (menu rows, inputs, toggles), `rounded-full` (icon buttons), `rounded-md`/`rounded-sm` (thumbnails, canvas) |
| Shadow | `shadow-sm` (panel chrome), `shadow-md` (canvas page), `shadow-lg` (dropdowns/popovers) |
| Focus ring | `focus:border-violet-400 focus:ring-2 focus:ring-violet-100` |
| Fixed sizes | TopBar `h-14`, SelectionToolbar `h-12`, PageNavigator `h-14`, left rail `w-20`, flyout `w-80`, right column `w-72`, LayersPanel `h-64`, ruler `22px` |
| Transitions | `transition-colors` almost everywhere; `transition-all` on the Export button; `transition-opacity` on hover-revealed page icons |

No dark mode: there is no `.dark` block and no `prefers-color-scheme` handling anywhere.

## Part 2 — Raw source

### `src/app/globals.css` (complete, 37 lines)

```css
@import "tailwindcss";

:root {
  --background: #faf9fc;
  --foreground: #1e1b2e;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-poppins);
}

body {
  background: var(--background);
  color: var(--foreground);
}

.app-shell-bg {
  background:
    radial-gradient(circle at 0% 0%, rgba(139, 92, 246, 0.10), transparent 45%),
    radial-gradient(circle at 100% 0%, rgba(236, 72, 153, 0.08), transparent 45%),
    var(--background);
}

.workspace-bg {
  background-color: #eeeef2;
}

/* Canva scrolls its canvas area without ever showing a scrollbar. */
.hide-scrollbar {
  scrollbar-width: none;
}

.hide-scrollbar::-webkit-scrollbar {
  display: none;
}
```

### `postcss.config.mjs`

```js
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

### Font loading — `src/app/layout.tsx`

```tsx
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Edith",
  description: "A self-hosted, Canva-style design editor.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col app-shell-bg">{children}</body>
    </html>
  );
}
```

### `next.config.ts`

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
```
