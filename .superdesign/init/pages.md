# Page Dependency Trees — Edith

Edith has exactly one route, so there is exactly one tree. Traced recursively from
`src/app/page.tsx` through all local imports (`@/*` → `./src/*`); `node_modules`
(`fabric`, `lucide-react`, `zustand`, `idb`, `qrcode`, `pdf-lib`, `onnxruntime-web`) skipped.

## `/` (Editor — the whole product)

Entry: `src/app/page.tsx`
Layout: `src/app/layout.tsx` → `src/app/globals.css`

Dependencies:
- src/components/editor/TopBar.tsx
  - src/components/editor/DesignGallery.tsx
    - src/lib/store/designStore.ts
    - src/lib/storage/designsRepo.ts
  - src/components/editor/ExportModal.tsx
    - src/lib/export/video.ts
  - src/components/editor/PresentMode.tsx
  - src/lib/store/editorStore.ts
  - src/lib/store/designStore.ts
- src/components/editor/LeftSidebar.tsx
  - src/components/editor/TemplatesPanel.tsx
    - src/lib/templates/templates.ts
  - src/components/editor/ElementsPanel.tsx
    - src/lib/graphics/icons.ts
    - src/lib/store/editorStore.ts
  - src/components/editor/TextPanel.tsx
    - src/components/editor/FontSelect.tsx
      - src/lib/fonts/googleFonts.ts
  - src/components/editor/StockPhotosPanel.tsx
    - src/lib/stock/unsplash.ts
  - src/components/editor/StockVideosPanel.tsx
    - src/lib/stock/pexels.ts
  - src/components/editor/QRCodePanel.tsx
    - src/lib/qrcode/qrcode.ts
  - src/lib/store/editorStore.ts
- src/components/editor/SelectionToolbar.tsx
  - src/components/editor/ColorPicker.tsx
  - src/components/editor/FontSelect.tsx
    - src/lib/fonts/googleFonts.ts
  - src/lib/store/editorStore.ts
- src/components/editor/Canvas.tsx                  [single-page mode]
  - src/components/editor/RulerTicks.tsx
  - src/lib/hooks/useEditorKeyboardShortcuts.ts
  - src/lib/store/editorStore.ts
  - src/lib/store/designStore.ts
- src/components/editor/ContinuousCanvas.tsx        [continuous-scroll mode]
  - src/components/editor/RulerTicks.tsx
  - src/lib/hooks/useEditorKeyboardShortcuts.ts
  - src/lib/store/editorStore.ts
  - src/lib/store/designStore.ts
- src/components/editor/PageNavigator.tsx
  - src/components/editor/GridView.tsx
  - src/components/editor/ZoomControls.tsx
  - src/lib/store/designStore.ts
  - src/lib/storage/designsRepo.ts
- src/components/editor/RightSidebar.tsx
  - src/components/editor/PropertiesPanel.tsx
    - src/components/editor/ColorPicker.tsx
    - src/components/editor/FontSelect.tsx
    - src/lib/image/backgroundRemoval.ts
    - src/lib/image/crop.ts
    - src/lib/image/filters.ts
    - src/lib/store/editorStore.ts
  - src/lib/store/editorStore.ts
- src/components/editor/LayersPanel.tsx
  - src/lib/store/editorStore.ts

## Context selection for design work

Every UI file is well under the ~900-line trimming threshold, so pass them whole.
The stores (`editorStore.ts` 2268 lines, `designStore.ts` 486) and
`templates.ts` (967) are **pure logic with no JSX** — never pass them as design context.

Recommended `--context-file` bundle for redesigning the editor shell:

```
.superdesign/design-system.md
src/app/globals.css
src/app/layout.tsx
src/app/page.tsx
src/components/editor/TopBar.tsx
src/components/editor/LeftSidebar.tsx
src/components/editor/SelectionToolbar.tsx
src/components/editor/RightSidebar.tsx
src/components/editor/PropertiesPanel.tsx
src/components/editor/LayersPanel.tsx
src/components/editor/PageNavigator.tsx
src/components/editor/ZoomControls.tsx
src/components/editor/Canvas.tsx
src/components/editor/RulerTicks.tsx
src/components/editor/ElementsPanel.tsx
```
