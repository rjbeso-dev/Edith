"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import PanelShell from "@/components/editor/PanelShell";
import { useEditorStore } from "@/lib/store/editorStore";
import {
  buildChartSvg,
  CHART_PALETTES,
  CHART_TYPES,
  DEFAULT_CHART_DATA,
  parseChartData,
  serializeChartData,
  type ChartSpec,
  type ChartType,
} from "@/lib/charts/charts";

export default function ChartsPanel({ onClose, onBack }: { onClose: () => void; onBack?: () => void }) {
  const addSvgGraphic = useEditorStore((state) => state.addSvgGraphic);

  const [type, setType] = useState<ChartType>("bar");
  const [paletteId, setPaletteId] = useState(CHART_PALETTES[0].id);
  const [raw, setRaw] = useState(serializeChartData(DEFAULT_CHART_DATA));
  const [showValues, setShowValues] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [adding, setAdding] = useState(false);

  const data = useMemo(() => parseChartData(raw), [raw]);
  const palette = CHART_PALETTES.find((entry) => entry.id === paletteId) ?? CHART_PALETTES[0];

  const spec: ChartSpec = useMemo(
    () => ({ type, data, palette: palette.colors, showValues, showLabels }),
    [type, data, palette.colors, showValues, showLabels],
  );

  const svg = useMemo(() => (data.length > 0 ? buildChartSvg(spec) : null), [spec, data.length]);

  async function handleAdd() {
    if (!svg) return;
    setAdding(true);
    try {
      await addSvgGraphic(svg);
    } finally {
      setAdding(false);
    }
  }

  return (
    <PanelShell
      title="Charts"
      onClose={onClose}
      onBack={onBack}
      footer={
        <button type="button" onClick={handleAdd} disabled={!svg || adding} className="btn-primary w-full justify-center">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add chart
        </button>
      }
    >
      <div className="flex flex-col gap-4 px-3 pb-4">
        <div>
          <div className="mb-2 text-xs font-semibold text-ink-2">Chart type</div>
          <div className="grid grid-cols-3 gap-2">
            {CHART_TYPES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setType(entry.id)}
                className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                  type === entry.id
                    ? "border-brand bg-brand-tint text-brand"
                    : "border-hairline text-ink-2 hover:bg-subtle"
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold text-ink-2">Colours</div>
          <div className="flex items-center gap-2">
            {CHART_PALETTES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setPaletteId(entry.id)}
                title={entry.label}
                aria-label={entry.label}
                className={`flex h-8 flex-1 overflow-hidden rounded-lg border transition-transform hover:scale-105 ${
                  paletteId === entry.id ? "border-brand ring-2 ring-brand/30" : "border-hairline"
                }`}
              >
                {entry.colors.slice(0, 4).map((color) => (
                  <span key={color} className="flex-1" style={{ backgroundColor: color }} />
                ))}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-2">Data</span>
            <span className="text-[11px] text-ink-3">label, value</span>
          </div>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={6}
            spellCheck={false}
            aria-label="Chart data"
            className="w-full rounded-lg border border-hairline bg-surface px-2 py-2 font-mono text-xs text-ink outline-none transition-colors hover:border-ink-4 focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
          {data.length === 0 && (
            <p className="mt-1 text-[11px] text-red-600">
              Add at least one row shaped like <span className="font-mono">Jan, 42</span>.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#7c3aed]"
            />
            Show labels
          </label>
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={showValues}
              onChange={(e) => setShowValues(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#7c3aed]"
            />
            Show values
          </label>
        </div>

        {svg && (
          <div>
            <div className="mb-2 text-xs font-semibold text-ink-2">Preview</div>
            <div
              className="overflow-hidden rounded-lg border border-hairline bg-surface p-2 [&>svg]:h-auto [&>svg]:w-full"
              // The SVG is built from the user's own numbers by buildChartSvg,
              // which escapes every label it writes - no external markup.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-ink-3">
          Charts are added as vector shapes, so you can ungroup them and restyle any bar, slice or label by
          hand.
        </p>
      </div>
    </PanelShell>
  );
}
