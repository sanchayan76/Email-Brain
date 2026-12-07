import type { EmailRecord } from '../types/email';

const DB_NAME = 'email-brain-db';
const DB_VERSION = 1;
const STORE_PROCESSED = 'processedIds';
const STORE_RECORDS = 'records';
const STORE_ACCOUNTS = 'accounts';

export interface StoredAccountMeta {
  email: string;
  displayName: string;
  connectedAt: string;
}

export interface ProcessedIdEntry {
  key: string;
  messageId: string;
  accountEmail: string;
  processedAt: string;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROCESSED)) {
        db.createObjectStore(STORE_PROCESSED, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        db.createObjectStore(STORE_RECORDS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ACCOUNTS)) {
        db.createObjectStore(STORE_ACCOUNTS, { keyPath: 'email' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB transaction failed'));
        tx.oncomplete = () => db.close();
      })
  );
}

export function makeDedupeKey(accountEmail: string, messageId: string): string {
  return `${accountEmail.toLowerCase()}::${messageId}`;
}

export async function isMessageProcessed(
  accountEmail: string,
  messageId: string
): Promise<boolean> {
  if (!hasIndexedDb()) return false;
  const key = makeDedupeKey(accountEmail, messageId);
  const existing = await runTx<ProcessedIdEntry | undefined>(
    STORE_PROCESSED,
    'readonly',
    (store) => store.get(key)
  );
  return Boolean(existing);
}

export async function getAllProcessedKeys(): Promise<Set<string>> {
  if (!hasIndexedDb()) return new Set();
  const entries = await runTx<ProcessedIdEntry[]>(
    STORE_PROCESSED,
    'readonly',
    (store) => store.getAll()
  );
  return new Set(entries.map((e) => e.key));
}

export async function markMessageProcessed(
  accountEmail: string,
  messageId: string
): Promise<void> {
  if (!hasIndexedDb()) return;
  const entry: ProcessedIdEntry = {
    key: makeDedupeKey(accountEmail, messageId),
    messageId,
    accountEmail,
    processedAt: new Date().toISOString(),
  };
  await runTx(STORE_PROCESSED, 'readwrite', (store) => store.put(entry));
}

export async function getAllEmailRecords(): Promise<EmailRecord[]> {
  if (!hasIndexedDb()) return [];
  const list = await runTx<EmailRecord[]>(STORE_RECORDS, 'readonly', (store) =>
    store.getAll()
  );
  return list.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export async function saveEmailRecord(record: EmailRecord): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx(STORE_RECORDS, 'readwrite', (store) => store.put(record));
}

export async function saveEmailBatch(
  records: EmailRecord[],
  processedEntries: Array<{ accountEmail: string; messageId: string }> = []
): Promise<void> {
  if (!hasIndexedDb()) return;
  if (records.length === 0 && processedEntries.length === 0) return;

  const db = await openDatabase();
  const nowIso = new Date().toISOString();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_RECORDS, STORE_PROCESSED], 'readwrite');
    const recordsStore = tx.objectStore(STORE_RECORDS);
    const processedStore = tx.objectStore(STORE_PROCESSED);

    for (const record of records) {
      recordsStore.put(record);
    }

    for (const item of processedEntries) {
      const entry: ProcessedIdEntry = {
        key: makeDedupeKey(item.accountEmail, item.messageId),
        messageId: item.messageId,
        accountEmail: item.accountEmail,
        processedAt: nowIso,
      };
      processedStore.put(entry);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB batch transaction failed'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB batch transaction aborted'));
    };
  });
}

export async function deleteEmailRecord(id: string): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx(STORE_RECORDS, 'readwrite', (store) => store.delete(id));
}

export async function clearAllTriagedData(): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx(STORE_RECORDS, 'readwrite', (store) => store.clear());
  await runTx(STORE_PROCESSED, 'readwrite', (store) => store.clear());
}

export async function getStoredAccounts(): Promise<StoredAccountMeta[]> {
  if (!hasIndexedDb()) return [];
  return runTx<StoredAccountMeta[]>(STORE_ACCOUNTS, 'readonly', (store) =>
    store.getAll()
  );
}

export async function saveStoredAccount(meta: StoredAccountMeta): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx(STORE_ACCOUNTS, 'readwrite', (store) => store.put(meta));
}

export async function removeStoredAccount(email: string): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx(STORE_ACCOUNTS, 'readwrite', (store) => store.delete(email));
}
