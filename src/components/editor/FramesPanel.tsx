"use client";

import PanelShell from "@/components/editor/PanelShell";
import { useEditorStore } from "@/lib/store/editorStore";
import { FRAME_KINDS, type FrameKind } from "@/lib/store/editorStore";

// A small SVG per frame kind, drawn in the same geometry buildFrameShape
// uses on the canvas so the picker matches what gets added.
function FramePreview({ kind }: { kind: FrameKind }) {
  const common = { fill: "#e4e4ea", stroke: "#c9cad1", strokeWidth: 2, strokeDasharray: "6 4" } as const;
  return (
    <svg viewBox="0 0 100 100" className="h-12 w-12" aria-hidden="true">
      {kind === "rect" && <rect x="10" y="10" width="80" height="80" {...common} />}
      {kind === "rounded" && <rect x="10" y="10" width="80" height="80" rx="14" {...common} />}
      {kind === "circle" && <circle cx="50" cy="50" r="40" {...common} />}
      {kind === "triangle" && <polygon points="50,10 90,90 10,90" {...common} />}
      {kind === "diamond" && <polygon points="50,8 92,50 50,92 8,50" {...common} />}
      {kind === "arch" && <path d="M 10 90 L 10 50 A 40 40 0 0 1 90 50 L 90 90 Z" {...common} />}
    </svg>
  );
}

export default function FramesPanel({ onClose, onBack }: { onClose: () => void; onBack?: () => void }) {
  const addFrame = useEditorStore((state) => state.addFrame);

  return (
    <PanelShell title="Frames" onClose={onClose} onBack={onBack}>
      <div className="px-3 pb-4">
        <p className="mb-3 text-[11px] leading-relaxed text-ink-3">
          Add a frame, select it, then pick a picture from Uploads or Stock photos - it is cropped to the
          frame&apos;s shape automatically.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {FRAME_KINDS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => addFrame(entry.id)}
              title={`Add ${entry.label.toLowerCase()} frame`}
              className="flex flex-col items-center gap-1.5 rounded-lg border border-hairline bg-surface px-2 py-3 transition-colors hover:bg-subtle"
            >
              <FramePreview kind={entry.id} />
              <span className="text-[11px] font-medium text-ink-2">{entry.label}</span>
            </button>
          ))}
        </div>
      </div>
    </PanelShell>
  );
}
