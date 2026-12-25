# Extractable Components — Edith

Edith is a **single-route app**, so "appears on multiple pages" does not apply the usual way:
every component below appears on the one and only screen. Extraction is therefore only worth it
for the persistent chrome, which any redesign draft of the editor needs to render identically.

## Layout Components (the persistent editor chrome)

### TopBar
- Source: `src/components/editor/TopBar.tsx`
- Category: layout
- Description: Top chrome — Edith wordmark, design name, Resize preset dropdown, undo/redo, My Designs, Save, Present, Export
- Extractable props: `designName` (string, default: "Untitled design"), `sizeLabel` (string, default: "Instagram Post"), `canUndo` (boolean, default: false), `canRedo` (boolean, default: true), `saveState` (string, default: "idle")
- Hardcoded: wordmark gradient, all lucide icon glyphs, the full SIZE_CATEGORIES preset list, every CSS class

### LeftRail
- Source: `src/components/editor/LeftSidebar.tsx`
- Category: layout
- Description: 80px vertical icon rail — Templates, Elements, Text, Images
- Extractable props: `activeItem` (string, default: "elements")
- Hardcoded: the four item labels and their lucide icons, all CSS

### SelectionToolbar
- Source: `src/components/editor/SelectionToolbar.tsx`
- Category: layout
- Description: Contextual 48px toolbar shown only while an object is selected — font, size, color, B/I/U/S, case, alignment, list, spacing, transparency, Effects, Position
- Extractable props: `isText` (boolean, default: true), `fontFamily` (string, default: "Poppins"), `fontSize` (number, default: 48), `fillColor` (string, default: "#1e1b2e"), `isBold` (boolean, default: false), `isItalic` (boolean, default: false), `textAlign` (string, default: "left")
- Hardcoded: every icon, the text-effect preset grid, all CSS

### PageNavigator
- Source: `src/components/editor/PageNavigator.tsx`
- Category: layout
- Description: Bottom 56px bar — page thumbnails with hover actions, add page, thumbnail toggle, grid view, zoom controls
- Extractable props: `pageCount` (number, default: 3), `activePageIndex` (number, default: 0), `showThumbnails` (boolean, default: true), `zoomPercent` (number, default: 42)
- Hardcoded: thumbnail geometry (28px tall, 42px max wide), all icons, all CSS

### RightPanel
- Source: `src/components/editor/RightSidebar.tsx` + `src/components/editor/PropertiesPanel.tsx`
- Category: layout
- Description: 288px right column — Properties section (or dashed empty state) above the Layers list
- Extractable props: `hasSelection` (boolean, default: false)
- Hardcoded: section headers, the dashed empty-state block, all CSS

### LayersPanel
- Source: `src/components/editor/LayersPanel.tsx`
- Category: layout
- Description: Fixed 256px layer list with group/ungroup header and per-row visibility, lock, duplicate, delete
- Extractable props: `layerCount` (number, default: 0), `selectedLayerId` (string, default: "")
- Hardcoded: icons, the "No layers yet." empty state, all CSS

### ElementsFlyout
- Source: `src/components/editor/ElementsPanel.tsx`
- Category: layout
- Description: 320px flyout beside the rail — category grid (Shapes, Graphics, Tables, Stock photos, Stock videos, QR code) drilling into tiled item grids
- Extractable props: `activeCategory` (string, default: ""), `searchQuery` (string, default: "")
- Hardcoded: the category list with its per-category accent swatches, the shape catalog, all CSS

## Basic Components — deliberately NOT extracted

`ColorPicker`, `FontSelect`, `ZoomControls`, and `RulerTicks` are inline-HTML-simple or are
canvas-geometry utilities rather than reusable visual primitives. There are no Button / Card /
Input / Badge / Avatar / Tabs primitives in this codebase at all — buttons are styled inline at
every call site. Per the skill's guidance, keep these inline in drafts rather than extracting them.
