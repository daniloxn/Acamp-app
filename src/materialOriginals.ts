/** Mantém os binários fora do localStorage para preservar páginas e formatação dos anexos. */
const DATABASE_NAME = 'acamp-materials';
const STORE_NAME = 'originals';

function openMaterialDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function materialKey(subjectId: string, sourceId: string): string {
  return `${subjectId}:${sourceId}`;
}

/** Falhas de quota ou de permissão são propagadas ao formulário, antes de salvar a matéria. */
export async function saveMaterialOriginal(subjectId: string, sourceId: string, file: File): Promise<void> {
  const database = await openMaterialDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(file, materialKey(subjectId, sourceId));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

export async function loadMaterialOriginal(subjectId: string, sourceId: string): Promise<File | undefined> {
  const database = await openMaterialDatabase();
  try {
    return await new Promise<File | undefined>((resolve, reject) => {
      const request = database.transaction(STORE_NAME).objectStore(STORE_NAME).get(materialKey(subjectId, sourceId));
      request.onsuccess = () => resolve(request.result as File | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}

export async function deleteMaterialOriginals(subjectId: string, sourceIds: string[]): Promise<void> {
  if (!sourceIds.length) return;
  const database = await openMaterialDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      sourceIds.forEach(sourceId => store.delete(materialKey(subjectId, sourceId)));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { database.close(); }
}
