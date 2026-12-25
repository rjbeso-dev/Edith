"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Grid2x2, LayoutTemplate, PaintBucket, Pencil, Type, Upload } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import TemplatesPanel from "@/components/editor/TemplatesPanel";
import StockPhotosPanel from "@/components/editor/StockPhotosPanel";
import StockVideosPanel from "@/components/editor/StockVideosPanel";
import QRCodePanel from "@/components/editor/QRCodePanel";
import ElementsPanel from "@/components/editor/ElementsPanel";
import TextPanel from "@/components/editor/TextPanel";
import UploadsPanel from "@/components/editor/UploadsPanel";
import DrawPanel from "@/components/editor/DrawPanel";
import BackgroundPanel from "@/components/editor/BackgroundPanel";
import ChartsPanel from "@/components/editor/ChartsPanel";
import FramesPanel from "@/components/editor/FramesPanel";

type PanelId =
  | "templates"
  | "elements"
  | "text"
  | "uploads"
  | "draw"
  | "background"
  | "stock"
  | "stock-videos"
  | "qrcode"
  | "frames"
  | "charts";

interface NavItem {
  label: string;
  icon: LucideIcon;
  panel: PanelId;
}

// Only these appear in the rail; the rest (stock, QR, frames, charts) are
// reached from inside Elements, the way Canva nests them.
const NAV_ITEMS: NavItem[] = [
  { label: "Templates", icon: LayoutTemplate, panel: "templates" },
  { label: "Elements", icon: Grid2x2, panel: "elements" },
  { label: "Text", icon: Type, panel: "text" },
  { label: "Uploads", icon: Upload, panel: "uploads" },
  { label: "Draw", icon: Pencil, panel: "draw" },
  { label: "Background", icon: PaintBucket, panel: "background" },
];

// Which rail button stays lit while a nested panel is open.
const RAIL_OWNER: Partial<Record<PanelId, PanelId>> = {
  stock: "elements",
  "stock-videos": "elements",
  qrcode: "elements",
  frames: "elements",
  charts: "elements",
};

export default function LeftSidebar() {
  const isDrawingMode = useEditorStore((state) => state.isDrawingMode);
  const setDrawingMode = useEditorStore((state) => state.setDrawingMode);

  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [stockInitialQuery, setStockInitialQuery] = useState<string | undefined>(undefined);

  const openStockPanel = (panel: "stock" | "stock-videos", initialQuery?: string) => {
    setStockInitialQuery(initialQuery);
    setActivePanel(panel);
  };

  const closePanel = () => {
    // Leaving the Draw panel must not strand the canvas in drawing mode -
    // the brush would stay live with no visible control to turn it off.
    if (activePanel === "draw" && isDrawingMode) setDrawingMode(false);
    setActivePanel(null);
  };

  const togglePanel = (panel: PanelId) => {
    if (activePanel === panel) {
      closePanel();
      return;
    }
    if (isDrawingMode && panel !== "draw") setDrawingMode(false);
    setActivePanel(panel);
  };

  const litPanel = activePanel ? RAIL_OWNER[activePanel] ?? activePanel : null;
  const backToElements = () => setActivePanel("elements");

  return (
    <div className="flex h-full shrink-0">
      <nav
        aria-label="Editor tools"
        className="flex w-20 shrink-0 flex-col items-center gap-1.5 border-r border-hairline bg-surface py-3"
      >
        {NAV_ITEMS.map(({ label, icon: Icon, panel }) => {
          const isActive = litPanel === panel;
          return (
            <button
              key={panel}
              type="button"
              onClick={() => togglePanel(panel)}
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                isActive
                  ? "bg-brand-tint text-brand"
                  : "text-ink-2 hover:bg-subtle hover:text-ink active:bg-pressed"
              }`}
            >
              <Icon className="h-5 w-5" />
            </button>
          );
        })}
      </nav>

      {activePanel === "templates" && <TemplatesPanel onClose={closePanel} />}
      {activePanel === "elements" && (
        <ElementsPanel
          onClose={closePanel}
          onOpenStock={(query) => openStockPanel("stock", query)}
          onOpenStockVideos={(query) => openStockPanel("stock-videos", query)}
          onOpenQrCode={() => setActivePanel("qrcode")}
          onOpenFrames={() => setActivePanel("frames")}
          onOpenCharts={() => setActivePanel("charts")}
        />
      )}
      {activePanel === "text" && <TextPanel onClose={closePanel} />}
      {activePanel === "uploads" && <UploadsPanel onClose={closePanel} />}
      {activePanel === "draw" && <DrawPanel onClose={closePanel} />}
      {activePanel === "background" && <BackgroundPanel onClose={closePanel} />}
      {activePanel === "frames" && <FramesPanel onClose={closePanel} onBack={backToElements} />}
      {activePanel === "charts" && <ChartsPanel onClose={closePanel} onBack={backToElements} />}
      {activePanel === "stock" && (
        <StockPhotosPanel onClose={closePanel} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "stock-videos" && (
        <StockVideosPanel onClose={closePanel} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "qrcode" && <QRCodePanel onClose={closePanel} />}
    </div>
  );
}
