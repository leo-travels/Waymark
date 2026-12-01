import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { VisitRecord } from "./types";

const DB_NAME = "waymark";
const STORE = "visits";
const LOCAL_KEY = "waymark.visits.v1";

interface WaymarkDb extends DBSchema {
  visits: {
    key: string;
    value: VisitRecord;
  };
}

let databasePromise: Promise<IDBPDatabase<WaymarkDb>> | null = null;
let backendPromise: Promise<"idb" | "local"> | null = null;

export function resetVisitStoreForTests(): void {
  databasePromise = null;
  backendPromise = null;
}

function openDatabase(): Promise<IDBPDatabase<WaymarkDb>> {
  databasePromise ??= openDB<WaymarkDb>(DB_NAME, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "placeId" });
      }
    },
  });
  return databasePromise;
}

async function backend(): Promise<"idb" | "local"> {
  backendPromise ??= (async () => {
    if (typeof indexedDB === "undefined") return "local";
    try {
      await openDatabase();
      return "idb";
    } catch {
      databasePromise = null;
      return "local";
    }
  })();
  return backendPromise;
}

function readLocal(): VisitRecord[] {
  if (typeof localStorage === "undefined") return [];
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? (parsed as VisitRecord[]) : [];
}

function writeLocal(records: VisitRecord[]): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
}

export async function loadVisits(): Promise<VisitRecord[]> {
  if ((await backend()) === "idb") {
    const database = await openDatabase();
    return database.getAll(STORE);
  }
  return readLocal();
}

export async function saveVisit(record: VisitRecord): Promise<void> {
  if ((await backend()) === "idb") {
    const database = await openDatabase();
    await database.put(STORE, record);
    return;
  }
  const records = readLocal().filter((item) => item.placeId !== record.placeId);
  records.push(record);
  writeLocal(records);
}

export async function deleteVisit(placeId: string): Promise<void> {
  if ((await backend()) === "idb") {
    const database = await openDatabase();
    await database.delete(STORE, placeId);
    return;
  }
  writeLocal(readLocal().filter((item) => item.placeId !== placeId));
}

export async function replaceAllVisits(records: VisitRecord[]): Promise<void> {
  if ((await backend()) === "idb") {
    const database = await openDatabase();
    const tx = database.transaction(STORE, "readwrite");
    await tx.store.clear();
    for (const record of records) await tx.store.put(record);
    await tx.done;
    return;
  }
  writeLocal(records);
}

export async function clearVisits(): Promise<void> {
  await replaceAllVisits([]);
}
