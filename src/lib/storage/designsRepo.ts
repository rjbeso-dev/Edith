import { DESIGNS_STORE, getDB } from "@/lib/storage/db";
import type { PageData, PageTransitionType, StoredDesign } from "@/lib/storage/db";

export type { PageData, PageTransitionType, StoredDesign };

export async function saveDesign(design: StoredDesign): Promise<void> {
  const db = await getDB();
  await db.put(DESIGNS_STORE, design);
}

export async function getDesign(id: string): Promise<StoredDesign | undefined> {
  const db = await getDB();
  return db.get(DESIGNS_STORE, id);
}

export async function listDesigns(): Promise<StoredDesign[]> {
  const db = await getDB();
  const all = await db.getAll(DESIGNS_STORE);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteDesign(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(DESIGNS_STORE, id);
}

export async function renameDesign(id: string, name: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get(DESIGNS_STORE, id);
  if (!existing) return;
  await db.put(DESIGNS_STORE, { ...existing, name, updatedAt: Date.now() });
}

export async function duplicateDesign(id: string): Promise<StoredDesign> {
  const db = await getDB();
  const existing = await db.get(DESIGNS_STORE, id);
  if (!existing) {
    throw new Error(`Design not found: ${id}`);
  }

  const copy: StoredDesign = {
    ...existing,
    id: crypto.randomUUID(),
    name: `Copy of ${existing.name}`,
    updatedAt: Date.now(),
  };

  await db.put(DESIGNS_STORE, copy);
  return copy;
}
