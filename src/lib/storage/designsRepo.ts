import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export interface StoredDesign {
  id: string;
  name: string;
  canvasJSON: object;
  canvasSize: { width: number; height: number };
  thumbnail: string;
  updatedAt: number;
}

interface EdithDB extends DBSchema {
  designs: {
    key: string;
    value: StoredDesign;
  };
}

const DB_NAME = "edith";
const DB_VERSION = 1;
const STORE_NAME = "designs";

let dbPromise: Promise<IDBPDatabase<EdithDB>> | null = null;

function getDB(): Promise<IDBPDatabase<EdithDB>> {
  if (!dbPromise) {
    dbPromise = openDB<EdithDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveDesign(design: StoredDesign): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, design);
}

export async function getDesign(id: string): Promise<StoredDesign | undefined> {
  const db = await getDB();
  return db.get(STORE_NAME, id);
}

export async function listDesigns(): Promise<StoredDesign[]> {
  const db = await getDB();
  const all = await db.getAll(STORE_NAME);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteDesign(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE_NAME, id);
}

export async function renameDesign(id: string, name: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get(STORE_NAME, id);
  if (!existing) return;
  await db.put(STORE_NAME, { ...existing, name, updatedAt: Date.now() });
}

export async function duplicateDesign(id: string): Promise<StoredDesign> {
  const db = await getDB();
  const existing = await db.get(STORE_NAME, id);
  if (!existing) {
    throw new Error(`Design not found: ${id}`);
  }

  const copy: StoredDesign = {
    ...existing,
    id: crypto.randomUUID(),
    name: `Copy of ${existing.name}`,
    updatedAt: Date.now(),
  };

  await db.put(STORE_NAME, copy);
  return copy;
}
