/**
 * Biblioteca local de mazos guardados, sin login (decisión de Dionisio,
 * issue n.º 5): vive solo en este dispositivo/navegador. Si se borran
 * los datos del navegador, se pierde; no hay sincronización (eso sería
 * el futuro login, solo para móvil/PC).
 *
 * Almacenamiento: IndexedDB sin dependencias (envoltura de promesas
 * mínima). Motivo frente a localStorage: una lista de 100 cartas ocupa
 * unos pocos KB y localStorage tiene ~5 MB compartidos con la caché de
 * cartas de Scryfall; IndexedDB da mucho más margen y no bloquea el
 * hilo principal. Si IndexedDB no está disponible, se cae a
 * localStorage con la misma interfaz.
 *
 * La lógica de dedupe/ordenación es pura y testeable sin almacenamiento.
 */

export type LibrarySource = 'pegado' | 'archidekt' | 'moxfield';

export interface LibraryEntry {
  id: string;
  name: string;
  source: LibrarySource;
  /** ID del mazo en el origen (Archidekt numérico, Moxfield publicId). */
  sourceId?: string;
  sourceUrl?: string;
  /** Lista en el formato de texto de la app. */
  text: string;
  commander?: string;
  savedAt: number;
  updatedAt: number;
}

export interface LibraryDraft {
  name: string;
  source: LibrarySource;
  sourceId?: string;
  sourceUrl?: string;
  text: string;
  commander?: string;
}

/** Clave de dedupe: mismo origen+id, o mismo texto normalizado. */
export function entryKey(entry: Pick<LibraryEntry, 'source' | 'sourceId' | 'text'>): string {
  if (entry.sourceId) return `${entry.source}:${entry.sourceId}`;
  const normalized = entry.text
    .split('\n')
    .map((line) => line.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join('\n');
  return `texto:${normalized}`;
}

export function sortEntries(entries: LibraryEntry[]): LibraryEntry[] {
  return [...entries].sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Inserta o actualiza: si ya existe un mazo con la misma clave de
 * dedupe, se actualiza (nombre, texto, comandante, fecha) en vez de
 * duplicar. Devuelve la lista ordenada y si fue alta o actualización.
 */
export function upsertEntry(
  entries: LibraryEntry[],
  draft: LibraryDraft,
  now: number,
  makeId: () => string,
): { entries: LibraryEntry[]; entry: LibraryEntry; created: boolean } {
  const key = entryKey(draft);
  const existing = entries.find((e) => entryKey(e) === key);
  if (existing) {
    const updated: LibraryEntry = {
      ...existing,
      name: draft.name,
      source: draft.source,
      sourceId: draft.sourceId ?? existing.sourceId,
      sourceUrl: draft.sourceUrl ?? existing.sourceUrl,
      text: draft.text,
      commander: draft.commander ?? existing.commander,
      updatedAt: now,
    };
    return {
      entries: sortEntries(entries.map((e) => (e.id === existing.id ? updated : e))),
      entry: updated,
      created: false,
    };
  }
  const entry: LibraryEntry = {
    ...draft,
    id: makeId(),
    savedAt: now,
    updatedAt: now,
  };
  return { entries: sortEntries([...entries, entry]), entry, created: true };
}

export function removeEntry(entries: LibraryEntry[], id: string): LibraryEntry[] {
  return entries.filter((e) => e.id !== id);
}

// --- Almacenamiento (IndexedDB con fallback a localStorage) ---

const DB_NAME = 'mtg-deck-analyzer';
const STORE = 'library';
const LS_KEY = 'mtg-analyzer-library-v1';

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `deck-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idb<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

function loadFromLocalStorage(): LibraryEntry[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? (JSON.parse(raw) as LibraryEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveToLocalStorage(entries: LibraryEntry[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(entries));
  } catch {
    // Sin espacio o sin permiso: la biblioteca simplemente no persiste.
  }
}

export async function loadLibrary(): Promise<LibraryEntry[]> {
  if (typeof indexedDB === 'undefined') {
    return sortEntries(loadFromLocalStorage());
  }
  try {
    const entries = await idb<LibraryEntry[]>('readonly', (store) =>
      store.getAll() as IDBRequest<LibraryEntry[]>,
    );
    return sortEntries(entries);
  } catch {
    return sortEntries(loadFromLocalStorage());
  }
}

export async function saveToLibrary(
  draft: LibraryDraft,
): Promise<{ entries: LibraryEntry[]; created: boolean }> {
  const current = await loadLibrary();
  const { entries, entry, created } = upsertEntry(current, draft, Date.now(), makeId);
  if (typeof indexedDB === 'undefined') {
    saveToLocalStorage(entries);
    return { entries, created };
  }
  try {
    await idb('readwrite', (store) => store.put(entry));
  } catch {
    saveToLocalStorage(entries);
  }
  return { entries, created };
}

export async function deleteFromLibrary(id: string): Promise<LibraryEntry[]> {
  const current = await loadLibrary();
  const entries = removeEntry(current, id);
  if (typeof indexedDB === 'undefined') {
    saveToLocalStorage(entries);
    return entries;
  }
  try {
    await idb('readwrite', (store) => store.delete(id));
  } catch {
    saveToLocalStorage(entries);
  }
  return entries;
}
