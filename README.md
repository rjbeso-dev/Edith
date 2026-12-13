# Edith

A free, self hosted design editor I'm building so I can stop paying for Canva. It runs entirely in the browser: no accounts, no server, and your designs stay on your own device. (The name has "edit" in it on purpose.)

## What it does

- **Canvas editing:** add, move, resize, rotate, group and lock text, shapes, icons, tables and images, with alignment guides, rulers and zoom.
- **Text:** Google Fonts loaded on demand, ready made font combinations, spacing, line height and outlines.
- **Images:** upload, crop, adjust brightness, contrast, saturation and blur, and remove the background in one click. Background removal runs in the browser with the U2Net model on ONNX Runtime Web, so no image ever leaves your machine.
- **Multi page designs** with a page navigator, a grid view and a present mode.
- **Sizes:** Instagram post (1080 x 1080), Instagram story (1080 x 1920), A4, 1920 x 1080 or any custom size.
- **Content:** starter templates, stock photos and videos (Pexels and Unsplash) and a QR code generator.
- **Export:** PNG (transparent or solid), JPG, a multi page PDF, or a video (MP4 or WebM) with page transitions.
- **Saved designs:** stored in IndexedDB in your browser, with a gallery to reopen, rename and duplicate them.
- **Keyboard shortcuts** for delete, nudge, copy and paste, duplicate, and undo and redo.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Fabric.js for the canvas, Zustand for state, idb for IndexedDB, pdf-lib, qrcode and onnxruntime-web.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Stock photos and videos are optional. To turn them on, copy `.env.example` to `.env.local` and add free API keys from Pexels and Unsplash. These keys are used in the browser, so only use free keys.

## How it was built

Built with Claude Code and four focused subagents (canvas engine, editor UI, feature builder and image AI), defined in [.claude/agents](.claude/agents). The original brief is in [KICKOFF.md](KICKOFF.md).

## Status

In progress. Single user for now, with no accounts or cloud sync.
