"use client";

import { useState } from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  FlipHorizontal,
  FlipVertical,
  MoveDown,
  MoveUp,
  SendToBack,
  BringToFront,
} from "lucide-react";
import { useEditorStore, type AlignTarget } from "@/lib/store/editorStore";

const ALIGN_BUTTONS: { target: AlignTarget; label: string; icon: typeof AlignStartVertical }[] = [
  { target: "left", label: "Align left", icon: AlignStartVertical },
  { target: "center-h", label: "Align centre", icon: AlignCenterVertical },
  { target: "right", label: "Align right", icon: AlignEndVertical },
  { target: "top", label: "Align top", icon: AlignStartHorizontal },
  { target: "center-v", label: "Align middle", icon: AlignCenterHorizontal },
  { target: "bottom", label: "Align bottom", icon: AlignEndHorizontal },
];

function NumberField({
  label,
  value,
  onCommit,
  min,
  suffix,
}: {
  label: string;
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  suffix?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);

  // The canvas is the source of truth: dragging an object must update the
  // field. Adjusting during render (rather than in an effect) means the
  // input never paints one frame holding the stale number.
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(String(value));
  }

  function commit() {
    const next = Number(draft);
    if (!Number.isFinite(next)) {
      setDraft(String(value));
      return;
    }
    if (min !== undefined && next < min) {
      setDraft(String(value));
      return;
    }
    if (Math.round(next) !== value) onCommit(Math.round(next));
  }

  return (
    <label className="flex items-center gap-2">
      <span className="w-6 shrink-0 text-xs font-medium text-ink-2">{label}</span>
      <span className="relative flex-1">
        <input
          type="number"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          aria-label={label}
          className="field tabular-nums"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-ink-3">
            {suffix}
          </span>
        )}
      </span>
    </label>
  );
}

export default function PositionPanel() {
  const selected = useEditorStore((state) => state.selected);
  const selectionCount = useEditorStore((state) => state.selectionCount);
  const alignSelected = useEditorStore((state) => state.alignSelected);
  const distributeSelected = useEditorStore((state) => state.distributeSelected);
  const flipSelected = useEditorStore((state) => state.flipSelected);
  const setSelectedGeometry = useEditorStore((state) => state.setSelectedGeometry);
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const bringToFront = useEditorStore((state) => state.bringToFront);
  const sendToBack = useEditorStore((state) => state.sendToBack);

  if (!selected) return null;

  const multiple = selectionCount > 1;
  const canDistribute = selectionCount > 2;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="mb-2 text-[11px] text-ink-3">
          {multiple ? `Align ${selectionCount} objects to each other` : "Align to page"}
        </div>
        <div className="grid grid-cols-6 gap-1">
          {ALIGN_BUTTONS.map(({ target, label, icon: Icon }) => (
            <button
              key={target}
              type="button"
              onClick={() => alignSelected(target)}
              title={label}
              aria-label={label}
              className="btn-icon w-full"
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => distributeSelected("horizontal")}
          disabled={!canDistribute}
          title="Space evenly across"
          aria-label="Space evenly across"
          className="btn-icon"
        >
          <AlignHorizontalSpaceAround className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => distributeSelected("vertical")}
          disabled={!canDistribute}
          title="Space evenly down"
          aria-label="Space evenly down"
          className="btn-icon"
        >
          <AlignVerticalSpaceAround className="h-4 w-4" />
        </button>
        <div className="mx-1 h-5 w-px bg-hairline" />
        <button
          type="button"
          onClick={() => flipSelected("x")}
          title="Flip horizontally"
          aria-label="Flip horizontally"
          className={`btn-icon ${selected.flipX ? "btn-icon-on" : ""}`}
        >
          <FlipHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => flipSelected("y")}
          title="Flip vertically"
          aria-label="Flip vertically"
          className={`btn-icon ${selected.flipY ? "btn-icon-on" : ""}`}
        >
          <FlipVertical className="h-4 w-4" />
        </button>
      </div>

      {!multiple && (
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="X" value={selected.left} onCommit={(left) => setSelectedGeometry({ left })} />
          <NumberField label="Y" value={selected.top} onCommit={(top) => setSelectedGeometry({ top })} />
          <NumberField
            label="W"
            value={selected.width}
            min={1}
            onCommit={(width) => setSelectedGeometry({ width })}
          />
          <NumberField
            label="H"
            value={selected.height}
            min={1}
            onCommit={(height) => setSelectedGeometry({ height })}
          />
        </div>
      )}

      {!multiple && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-2">Rotate</span>
            <span className="text-xs tabular-nums text-ink-3">{selected.angle}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={selected.angle}
            onChange={(e) => setSelectedGeometry({ angle: Number(e.target.value) })}
            aria-label="Rotate"
            className="w-full"
          />
        </div>
      )}

      <div>
        <div className="mb-2 text-xs font-medium text-ink-2">Layer order</div>
        <div className="grid grid-cols-4 gap-1">
          <button type="button" onClick={bringToFront} title="Bring to front" aria-label="Bring to front" className="btn-icon w-full">
            <BringToFront className="h-4 w-4" />
          </button>
          <button type="button" onClick={bringForward} title="Bring forward" aria-label="Bring forward" className="btn-icon w-full">
            <MoveUp className="h-4 w-4" />
          </button>
          <button type="button" onClick={sendBackward} title="Send backward" aria-label="Send backward" className="btn-icon w-full">
            <MoveDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={sendToBack} title="Send to back" aria-label="Send to back" className="btn-icon w-full">
            <SendToBack className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
