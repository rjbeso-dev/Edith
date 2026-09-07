"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { Grid2x2, Image as ImageIcon, LayoutTemplate, Type } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import TemplatesPanel from "@/components/editor/TemplatesPanel";
import StockPhotosPanel from "@/components/editor/StockPhotosPanel";
import QRCodePanel from "@/components/editor/QRCodePanel";
import ElementsPanel from "@/components/editor/ElementsPanel";

interface NavItem {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
}

export default function LeftSidebar() {
  const addText = useEditorStore((state) => state.addText);
  const addImage = useEditorStore((state) => state.addImage);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [elementsOpen, setElementsOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [qrCodeOpen, setQrCodeOpen] = useState(false);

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

  const items: NavItem[] = [
    { label: "Templates", icon: LayoutTemplate, onClick: () => setTemplatesOpen(true) },
    { label: "Elements", icon: Grid2x2, onClick: () => setElementsOpen(true) },
    { label: "Text", icon: Type, onClick: addText },
    { label: "Images", icon: ImageIcon },
  ];

  return (
    <nav className="flex w-20 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-3 shadow-sm">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      {items.map(({ label, icon: Icon, onClick }) => {
        const isImages = label === "Images";
        const disabled = !onClick && !isImages;
        return (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={isImages ? handleImageClick : onClick}
            onDragOver={isImages ? handleDragOver : undefined}
            onDragLeave={isImages ? handleDragLeave : undefined}
            onDrop={isImages ? handleDrop : undefined}
            title={disabled ? `${label} (coming soon)` : label}
            className={`flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-xs font-medium transition-colors ${
              disabled
                ? "cursor-not-allowed text-slate-300"
                : isImages && isDraggingImage
                  ? "bg-violet-50 text-violet-700 ring-2 ring-inset ring-violet-300"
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
      {templatesOpen && <TemplatesPanel onClose={() => setTemplatesOpen(false)} />}
      {elementsOpen && (
        <ElementsPanel
          onClose={() => setElementsOpen(false)}
          onOpenStock={() => setStockOpen(true)}
          onOpenQrCode={() => setQrCodeOpen(true)}
        />
      )}
      {stockOpen && <StockPhotosPanel onClose={() => setStockOpen(false)} />}
      {qrCodeOpen && <QRCodePanel onClose={() => setQrCodeOpen(false)} />}
    </nav>
  );
}
