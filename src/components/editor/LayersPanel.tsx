import { Layers } from "lucide-react";

export default function LayersPanel() {
  return (
    <div className="flex h-64 shrink-0 flex-col overflow-y-auto p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        Layers
      </h2>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-zinc-200 px-4 py-10 text-center">
        <Layers className="h-5 w-5 text-zinc-300" />
        <p className="text-sm text-zinc-400">No layers yet.</p>
      </div>
    </div>
  );
}
