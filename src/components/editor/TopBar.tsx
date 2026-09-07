"use client";

import { Download, Redo2, Save, Undo2 } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";

export default function TopBar() {
  const addText = useEditorStore((state) => state.addText);
  const addRectangle = useEditorStore((state) => state.addRectangle);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4">
      <div className="flex items-center gap-6">
        <span className="text-lg font-semibold tracking-tight text-zinc-900">
          Edith
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addText}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100"
          >
            Add Text
          </button>
          <button
            type="button"
            onClick={addRectangle}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100"
          >
            Add Rectangle
          </button>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled
          title="Undo (coming soon)"
          aria-label="Undo"
          className="flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-md text-zinc-300"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled
          title="Redo (coming soon)"
          aria-label="Redo"
          className="flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-md text-zinc-300"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <div className="mx-2 h-5 w-px bg-zinc-200" />
        <button
          type="button"
          disabled
          title="Save (coming soon)"
          className="flex cursor-not-allowed items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-zinc-300"
        >
          <Save className="h-4 w-4" />
          Save
        </button>
        <button
          type="button"
          disabled
          title="Export (coming soon)"
          className="flex cursor-not-allowed items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-300"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>
    </header>
  );
}
