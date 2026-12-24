import { OtherVersion, closeOpen, newSave, parseSave, type Save } from './save';

const DB = 'passo-falso';
const STORE = 'saves';
let key = 'main';

/** Il banco prova salva altrove: la partita vera e il record non si toccano. */
export const useStore = (name: string): void => { key = name; };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database bloccato da un\'altra scheda'));
  });
}

async function run<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      // Si attende la transazione, non la richiesta: solo allora i dati sono scritti.
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export interface Loaded {
  save: Save;
  /** Da mostrare al giocatore se il salvataggio non è utilizzabile. */
  warning: string | null;
  /** L'avviso riguarda solo questo avvio. */
  once?: boolean;
}

export async function loadSave(): Promise<Loaded> {
  let raw: unknown;
  try {
    raw = await run('readonly', (s) => s.get(key));
  } catch {
    return { save: newSave(), warning: 'Il browser non permette di salvare: i progressi si perdono chiudendo la scheda.' };
  }
  if (raw === undefined) return { save: newSave(), warning: null };
  try {
    const save = parseSave(raw);
    return { save: closeOpen(save), warning: save.open && 'La gara lasciata a metà conta come persa.', once: true };
  } catch (e) {
    // Il salvataggio illeggibile resta in una copia: il prossimo autosalvataggio non lo distrugge.
    await run('readwrite', (s) => s.put(raw, `${key}-illeggibile`)).catch(() => undefined);
    if (e instanceof OtherVersion) return { save: newSave(), warning: 'Il gioco è cambiato e il vecchio salvataggio non è più compatibile: si riparte da zero.' };
    return { save: newSave(), warning: `${(e as Error).message}. Si riparte da zero; l'originale è conservato nel browser.` };
  }
}

export async function storeSave(save: Save): Promise<boolean> {
  try {
    await run('readwrite', (s) => s.put(save, key));
    return true;
  } catch {
    return false;
  }
}

export function downloadSave(save: Save): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `passo-falso-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
