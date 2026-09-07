"use client";

import { SlidersHorizontal } from "lucide-react";
import PropertiesPanel from "@/components/editor/PropertiesPanel";
import { useEditorStore } from "@/lib/store/editorStore";

export default function RightSidebar() {
  const selected = useEditorStore((state) => state.selected);

  return (
    <div className="flex flex-1 flex-col overflow-y-auto border-b border-zinc-200 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        Properties
      </h2>
      {selected ? (
        <PropertiesPanel />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-zinc-200 px-4 py-10 text-center">
          <SlidersHorizontal className="h-5 w-5 text-zinc-300" />
          <p className="text-sm text-zinc-400">
            Select an element to edit its properties.
          </p>
        </div>
      )}
    </div>
  );
}
