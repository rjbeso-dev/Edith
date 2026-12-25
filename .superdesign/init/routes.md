# Routes — Edith

File-based routing, **Next.js App Router**. Edith is a single-route app: there is exactly one
page and no API route handlers.

| URL | Component file | Layout |
| --- | --- | --- |
| `/` | `src/app/page.tsx` (`EditorPage`, `"use client"`) | `src/app/layout.tsx` (`RootLayout`) |

There is no router config file — no React Router, no route groups, no middleware.

## `/` — Editor (the entire product)

A full-viewport, non-scrolling design editor (`h-screen w-screen overflow-hidden`):

- **TopBar** — wordmark, design name, Resize preset dropdown, undo/redo, My Designs, Save, Present, Export.
- **LeftSidebar** — 80px icon rail; opening a tab slides out a 320px flyout (Templates, Elements, Text, Stock photos, Stock videos, QR code).
- **Canvas area** — `SelectionToolbar` (only with a selection) over the Fabric canvas, framed by 22px rulers on a flat `#eeeef2` workspace.
- **Right column** — `RightSidebar` (Properties, or a dashed empty state) above a fixed-height `LayersPanel`.
- **PageNavigator** — page thumbnails, add page, thumbnail toggle, grid view, zoom controls.

Modals/overlays launched from this page: `DesignGallery`, `ExportModal`, `PresentMode`, `GridView`.

## Non-route files of interest

| Path | Role |
| --- | --- |
| `src/lib/store/editorStore.ts` | Zustand store for the active Fabric canvas: selection, layers, guides, zoom, history (2268 lines) |
| `src/lib/store/designStore.ts` | Zustand store for multi-page documents and IndexedDB persistence |
| `src/lib/templates/templates.ts` | Built-in template definitions |
| `src/lib/hooks/useEditorKeyboardShortcuts.ts` | Shared keyboard shortcut hook used by both canvas modes |
