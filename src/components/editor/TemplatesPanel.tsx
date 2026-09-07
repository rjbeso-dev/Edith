"use client";

import { LayoutTemplate, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { TEMPLATES, TEMPLATE_PREVIEW_COLORS } from "@/lib/templates/templates";
import type { Template } from "@/lib/templates/templates";

export default function TemplatesPanel({ onClose }: { onClose: () => void }) {
  function handleSelect(template: Template) {
    useEditorStore.getState().loadDesign({
      canvasJSON: template.canvasJSON,
      canvasSize: template.canvasSize,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl shadow-violet-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Templates</h2>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {TEMPLATES.map((template) => {
              const aspectRatio = template.canvasSize.width / template.canvasSize.height;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleSelect(template)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 text-left transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div
                    className="flex w-full items-center justify-center"
                    style={{
                      aspectRatio,
                      backgroundColor: TEMPLATE_PREVIEW_COLORS[template.id] ?? "#7C3AED",
                    }}
                  >
                    <LayoutTemplate className="h-6 w-6 text-white/70 transition-transform group-hover:scale-110" />
                  </div>
                  <div className="border-t border-slate-200 px-2.5 py-2">
                    <p className="truncate text-xs font-medium text-slate-700">
                      {template.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {template.canvasSize.width} x {template.canvasSize.height}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
