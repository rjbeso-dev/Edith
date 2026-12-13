"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { Grid2x2, Image as ImageIcon, LayoutTemplate, Type } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import TemplatesPanel from "@/components/editor/TemplatesPanel";
import StockPhotosPanel from "@/components/editor/StockPhotosPanel";
import StockVideosPanel from "@/components/editor/StockVideosPanel";
import QRCodePanel from "@/components/editor/QRCodePanel";
import ElementsPanel from "@/components/editor/ElementsPanel";
import TextPanel from "@/components/editor/TextPanel";

type PanelId = "templates" | "elements" | "text" | "stock" | "stock-videos" | "qrcode";

interface NavItem {
  label: string;
  icon: LucideIcon;
  panel?: PanelId;
}

export default function LeftSidebar() {
  const addImage = useEditorStore((state) => state.addImage);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [stockInitialQuery, setStockInitialQuery] = useState<string | undefined>(undefined);

  const openStockPanel = (panel: "stock" | "stock-videos", initialQuery?: string) => {
    setStockInitialQuery(initialQuery);
    setActivePanel(panel);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setImageError("Please choose an image file.");
      return;
    }

    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        setImageError("Could not read that file.");
        return;
      }
      addImage(dataUrl).catch(() => {
        setImageError("Could not add that image.");
      });
    };
    reader.onerror = () => setImageError("Could not read that file.");
    reader.readAsDataURL(file);
  };

  const handleImageClick = () => {
    setImageError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    handleFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingImage(true);
  };

  const handleDragLeave = () => setIsDraggingImage(false);

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const togglePanel = (panel: PanelId) => {
    setActivePanel((current) => (current === panel ? null : panel));
  };

  const items: NavItem[] = [
    { label: "Templates", icon: LayoutTemplate, panel: "templates" },
    { label: "Elements", icon: Grid2x2, panel: "elements" },
    { label: "Text", icon: Type, panel: "text" },
    { label: "Images", icon: ImageIcon },
  ];

  return (
    <div className="flex h-full shrink-0">
      <nav className="flex w-20 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-3 shadow-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        {items.map(({ label, icon: Icon, panel }) => {
          const isImages = label === "Images";
          const isActive = panel !== undefined && activePanel === panel;
          return (
            <button
              key={label}
              type="button"
              onClick={isImages ? handleImageClick : () => panel && togglePanel(panel)}
              onDragOver={isImages ? handleDragOver : undefined}
              onDragLeave={isImages ? handleDragLeave : undefined}
              onDrop={isImages ? handleDrop : undefined}
              title={label}
              className={`flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-xs font-medium transition-colors ${
                isImages && isDraggingImage
                  ? "bg-violet-50 text-violet-700 ring-2 ring-inset ring-violet-300"
                  : isActive
                    ? "bg-violet-50 text-violet-700"
                    : "text-slate-600 hover:bg-violet-50 hover:text-violet-600 active:bg-violet-100"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          );
        })}
        {imageError && (
          <p className="px-2 text-center text-[10px] leading-tight text-red-500">
            {imageError}
          </p>
        )}
      </nav>
      {activePanel === "templates" && (
        <TemplatesPanel onClose={() => setActivePanel(null)} />
      )}
      {activePanel === "elements" && (
        <ElementsPanel
          onClose={() => setActivePanel(null)}
          onOpenStock={(query) => openStockPanel("stock", query)}
          onOpenStockVideos={(query) => openStockPanel("stock-videos", query)}
          onOpenQrCode={() => setActivePanel("qrcode")}
        />
      )}
      {activePanel === "text" && <TextPanel onClose={() => setActivePanel(null)} />}
      {activePanel === "stock" && (
        <StockPhotosPanel onClose={() => setActivePanel(null)} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "stock-videos" && (
        <StockVideosPanel onClose={() => setActivePanel(null)} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "qrcode" && (
        <QRCodePanel onClose={() => setActivePanel(null)} />
      )}
    </div>
  );
}
