"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import InspectorSection from "@/components/editor/InspectorSection";
import LayersPanel from "@/components/editor/LayersPanel";
import PropertiesPanel from "@/components/editor/PropertiesPanel";
import PositionPanel from "@/components/editor/PositionPanel";
import EffectsPanel from "@/components/editor/EffectsPanel";
import { useEditorStore } from "@/lib/store/editorStore";

type Tab = "design" | "layers";

export default function RightSidebar() {
  const selected = useEditorStore((state) => state.selected);
  const layerCount = useEditorStore((state) => state.layers.length);
  const [tab, setTab] = useState<Tab>("design");

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-b border-hairline p-2">
        <div className="seg">
          <button
            type="button"
            onClick={() => setTab("design")}
            aria-pressed={tab === "design"}
            className={`seg-item flex-1 ${tab === "design" ? "seg-item-on" : ""}`}
          >
            Design
          </button>
          <button
            type="button"
            onClick={() => setTab("layers")}
            aria-pressed={tab === "layers"}
            className={`seg-item flex-1 ${tab === "layers" ? "seg-item-on" : ""}`}
          >
            Layers
            {layerCount > 0 && <span className="ml-1 tabular-nums text-ink-3">{layerCount}</span>}
          </button>
        </div>
      </div>

      {tab === "design" ? (
        <div className="thin-scrollbar flex-1 overflow-y-auto">
          {selected ? (
            <>
              <InspectorSection title="Design">
                <PropertiesPanel />
              </InspectorSection>
              <InspectorSection title="Position" defaultOpen={false}>
                <PositionPanel />
              </InspectorSection>
              <InspectorSection title="Effects" defaultOpen={false}>
                <EffectsPanel />
              </InspectorSection>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-ink-3">
                <SlidersHorizontal className="h-4.5 w-4.5" />
              </div>
              <p className="text-sm text-ink-3">Select something on the canvas to edit it.</p>
            </div>
          )}
        </div>
      ) : (
        <LayersPanel />
      )}
    </div>
  );
}
