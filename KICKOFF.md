# Edith — kickoff prompt

This file is the starting brief for building **Edith**, my own self-hosted Canva
alternative. To begin, open a new Claude Code conversation inside this folder and
paste everything between the lines below as your first message.

---

Project: Edith — build my own self-hosted Canva alternative (a web design editor)

Edith is a free, web-based design editor I am building so I can stop paying for
Canva. It runs fully client-side and hosts on a free tier, so there is no
recurring cost. Single user for now, no accounts in the first version.
(The name has "edit" in it on purpose.)

WHAT I USE IT FOR
Social graphics (Instagram posts and stories), simple posters, one-page docs.

STACK (confirm before building, explain your choice)
- Next.js + React + TypeScript + Tailwind
- Canvas: Fabric.js (recommended, built for design editors) or Konva
- Export: Fabric toDataURL/toBlob for images, pdf-lib for PDF, SVG for vector
- Storage: IndexedDB (via idb or localForage). No backend in v1.
- Fonts: Google Fonts on demand. Icons: Lucide or an open SVG set.
- Background remover: @imgly/background-removal (runs in the browser via WASM,
  free, no server, no per-image fee). Confirm license and model size first.
- Stock photos: Unsplash or Pexels free API (optional).
- Hosting: Vercel free tier.

CORE EDITOR (v1 must have)
- Canvas: add, select, move, resize, rotate, delete elements
- Text: Google Fonts, size, color, bold/italic, alignment, spacing, line height
- Shapes: rectangle, circle, line, and basic SVG icons; rounded corners
- Images: upload, place, resize, crop, opacity
- Layers panel: reorder, duplicate, lock, hide, group and ungroup
- Canvas presets: IG post 1080x1080, story 1080x1920, A4, 1920x1080, custom
- Undo and redo, copy and paste, keyboard shortcuts
- Alignment guides and snapping
- Save and load designs locally as JSON, plus a gallery of saved designs
- Starter templates to duplicate and edit
- Export: PNG (transparent and solid), JPG, PDF

IMPORTANT CANVA FEATURES (add these, high value)
- Background remover on any image (the @imgly library above), one click
- Image filters and adjustments: brightness, contrast, saturation, blur
- Crop to shape and image masking
- Color: picker, saved brand palette, gradients, drop shadows, opacity
- Text effects: outline, shadow, letter spacing, optional curved text
- Element library: shapes, lines, icons, stickers
- Multi-page designs (for presentations and docs)
- QR code generator
- Duplicate and rename designs

LATER (out of scope for v1)
Accounts, cloud sync, sharing, real-time collaboration, video, animation,
charts, AI text and image generation.

ARCHITECTURE
One editor page: top bar (size preset, undo/redo, save, export), left sidebar
(add text/shapes/images/templates/stock), center canvas (Fabric), right sidebar
(properties of the selected element) plus a layers panel. A design is Fabric JSON
in IndexedDB keyed by design id. Uploaded images are stored as blobs in IndexedDB.

SUBAGENTS TO CREATE (in .claude/agents/)
1. canvas-engine  (model: sonnet)  tools: Read, Edit, Write, Bash
   Owns the canvas layer: Fabric object model, transforms, serialization to and
   from JSON, and all export paths (PNG, JPG, PDF, SVG). Source of truth for
   anything that touches the canvas or its state.
2. editor-ui  (model: sonnet)  tools: Read, Edit, Write, Bash
   Builds the React and Tailwind interface: editor shell, sidebars, top bar,
   properties panel, layers panel, modals, keyboard shortcuts. Owns look and feel.
3. feature-builder  (model: sonnet)  tools: Read, Edit, Write, Bash
   Implements discrete features end to end: image upload, Google Fonts loading,
   templates, stock photo search, QR codes, multi-page, save and load.
4. image-ai  (model: sonnet)  tools: Read, Edit, Write, Bash
   Owns image processing: background remover integration, filters and
   adjustments, crop to shape and masking. Keeps the heavy model work isolated
   and lazy loaded so it never blocks the editor.

For code review, use the built in /code-review command rather than a custom
agent. Have canvas-engine and editor-ui work in parallel where tasks do not
overlap.

BUILD IN PHASES
Phase 1: scaffold Edith and the editor shell, render a canvas, add and
  manipulate a text box and a rectangle.
Phase 2: properties panel, more shapes, undo and redo, alignment and snapping.
Phase 3: image upload, Google Fonts, canvas presets, layers panel with grouping.
Phase 4: save and load to IndexedDB, design gallery, export to PNG, JPG, PDF.
Phase 5: background remover, image filters, crop to shape.
Phase 6: templates, stock photos, QR codes, multi-page, text effects, gradients.

START HERE
Confirm the stack, then create the four subagents. Begin Phase 1 with
canvas-engine and editor-ui: scaffold Next.js with Fabric.js, build the layout,
and get a working canvas where I can add and move a text box and a rectangle.

STYLE NOTE
For any docs or copy in this project: no em dashes, no hyphens where avoidable,
American z spelling.
