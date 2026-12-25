"use client";

import { ClipboardPaste, Copy } from "lucide-react";
import {
  BLEND_MODES,
  ELEMENT_ANIMATIONS,
  MAX_TEXT_CURVE,
  useEditorStore,
  type BlendMode,
  type ElementAnimation,
} from "@/lib/store/editorStore";

export default function EffectsPanel() {
  const selected = useEditorStore((state) => state.selected);
  const copiedStyle = useEditorStore((state) => state.copiedStyle);
  const setCornerRadius = useEditorStore((state) => state.setCornerRadius);
  const setBlendMode = useEditorStore((state) => state.setBlendMode);
  const setTextCurve = useEditorStore((state) => state.setTextCurve);
  const setElementAnimation = useEditorStore((state) => state.setElementAnimation);
  const copyStyle = useEditorStore((state) => state.copyStyle);
  const pasteStyle = useEditorStore((state) => state.pasteStyle);

  if (!selected) return null;

  return (
    <div className="flex flex-col gap-4">
      {selected.cornerRadius !== undefined && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="field-label">Corner radius</span>
            <span className="text-xs tabular-nums text-ink-3">{Math.round(selected.cornerRadius)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={200}
            value={Math.round(selected.cornerRadius)}
            onChange={(e) => setCornerRadius(Number(e.target.value))}
            aria-label="Corner radius"
            className="w-full"
          />
        </div>
      )}

      {selected.textCurve !== undefined && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="field-label">Curve</span>
            <span className="text-xs tabular-nums text-ink-3">{Math.round(selected.textCurve)}</span>
          </div>
          <input
            type="range"
            min={-MAX_TEXT_CURVE}
            max={MAX_TEXT_CURVE}
            value={Math.round(selected.textCurve)}
            onChange={(e) => setTextCurve(Number(e.target.value))}
            aria-label="Curve text"
            className="w-full"
          />
        </div>
      )}

      <label className="flex flex-col gap-1.5">
        <span className="field-label">Blend mode</span>
        <select
          value={selected.blendMode}
          onChange={(e) => setBlendMode(e.target.value as BlendMode)}
          className="field"
        >
          {BLEND_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {mode === "normal" ? "Normal" : mode.replace("-", " ").replace(/^./, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="field-label">Animate</span>
        <select
          value={selected.animation}
          onChange={(e) => setElementAnimation(e.target.value as ElementAnimation)}
          className="field"
        >
          {ELEMENT_ANIMATIONS.map((animation) => (
            <option key={animation.id} value={animation.id}>
              {animation.label}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-ink-3">Plays in Present mode. Video exports still render flat pages.</span>
      </label>

      <div className="flex items-center gap-2">
        <button type="button" onClick={copyStyle} className="btn-outline flex-1 justify-center">
          <Copy className="h-3.5 w-3.5" />
          Copy style
        </button>
        <button
          type="button"
          onClick={pasteStyle}
          disabled={!copiedStyle}
          className="btn-outline flex-1 justify-center"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          Paste style
        </button>
      </div>
    </div>
  );
}
