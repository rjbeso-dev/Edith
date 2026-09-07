"use client";

import { SlidersHorizontal } from "lucide-react";
import PropertiesPanel from "@/components/editor/PropertiesPanel";
import { useEditorStore } from "@/lib/store/editorStore";

export default function RightSidebar() {
  const selected = useEditorStore((state) => state.selected);

  return (
    <div className="flex flex-1 flex-col overflow-y-auto border-b border-slate-200 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-violet-400">
        Properties
      </h2>
      {selected ? (
        <PropertiesPanel />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-violet-400">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-400">
            Select an element to edit its properties.
          </p>
        </div>
      )}
    </div>
  );
}
