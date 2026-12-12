/** ملفات PDF المرفقة تُحفظ على هذا الجهاز في IndexedDB لأن localStorage لا يتسع لها. */
const DB = "masarat-files-v1";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB"));
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? new Error("indexedDB"));
      tx.onabort = () => reject(tx.error ?? new Error("indexedDB"));
    });
  } finally {
    db.close();
  }
}

export async function saveFile(id: string, file: Blob): Promise<void> {
  await run("readwrite", (store) => store.put(file, id));
}

export async function loadFile(id: string): Promise<Blob | null> {
  const value = await run<unknown>("readonly", (store) => store.get(id));
  return value instanceof Blob ? value : null;
}

export async function deleteFile(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}
