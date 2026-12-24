"use client";

export type OfflineMutationType =
  | "ADD_ITEMS"
  | "SUBMIT_ORDER"
  | "REGISTER_PAYMENT"
  | "UPDATE_ITEM_STATUS";

export interface OfflineMutation {
  clientMutationId: string;
  restaurantId: string;
  type: OfflineMutationType;
  payload: Record<string, unknown>;
  createdAt: number;
}

const DB_NAME = "goresto_pos_offline_db";
const DB_VERSION = 1;
const STORE_NAME = "pending_mutations";

function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB non disponible dans cet environnement."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: "clientMutationId",
        });
        store.createIndex("by_restaurant", "restaurantId", { unique: false });
        store.createIndex("by_created_at", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Erreur ouverture IndexedDB."));
  });
}

export async function enqueueOfflineMutation(
  mutation: OfflineMutation
): Promise<void> {
  const db = await openOfflineDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(mutation);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Erreur écriture file hors-ligne."));
  });
  db.close();
}

export async function getPendingOfflineMutations(
  restaurantId: string
): Promise<OfflineMutation[]> {
  try {
    const db = await openOfflineDB();
    const results = await new Promise<OfflineMutation[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const index = store.index("by_restaurant");
      const req = index.getAll(restaurantId);
      req.onsuccess = () => {
        const rows = (req.result as OfflineMutation[]) ?? [];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () =>
        reject(req.error ?? new Error("Erreur lecture file hors-ligne."));
    });
    db.close();
    return results;
  } catch {
    return [];
  }
}

export async function removeOfflineMutation(
  clientMutationId: string
): Promise<void> {
  const db = await openOfflineDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(clientMutationId);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("Erreur suppression file hors-ligne."));
  });
  db.close();
}
