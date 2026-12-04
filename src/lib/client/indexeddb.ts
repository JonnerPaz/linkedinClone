import type { AttachmentMeta } from '../types';
import { resolveFileType } from './fileValidation';

export const ATTACHMENTS_DB_NAME = 'linkedin-clone';
export const ATTACHMENTS_DB_VERSION = 1;
export const ATTACHMENTS_STORE_NAME = 'attachments';

const OBJECT_URL_LIFETIME_MS = 60_000;

export interface StoredAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  blob: Blob;
}

export type AttachmentErrorCode =
  | 'UNAVAILABLE'
  | 'NOT_FOUND'
  | 'QUOTA_EXCEEDED'
  | 'FAILED';

export class AttachmentStorageError extends Error {
  constructor(
    public code: AttachmentErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'AttachmentStorageError';
  }
}

export interface AttachmentStore {
  save(file: File): Promise<AttachmentMeta>;
  get(id: string): Promise<StoredAttachment | null>;
  has(id: string): Promise<boolean>;
  delete(id: string): Promise<void>;
  open(id: string): Promise<void>;
}

export interface AttachmentStoreOptions {
  indexedDB?: IDBFactory | null;
  openBlob?: (blob: Blob, name: string) => void;
}

const UNAVAILABLE_MESSAGE =
  'Tu navegador no permite guardar archivos localmente. Revisa que no estés en modo privado o que el almacenamiento del sitio esté habilitado.';
const NOT_FOUND_MESSAGE =
  'El archivo no está disponible en este navegador. Puede que la postulación se haya enviado desde otro dispositivo o que se hayan borrado los datos del sitio.';

function generateId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }

  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `att-${time}-${random}`;
}

function toStorageError(error: unknown): AttachmentStorageError {
  if (error instanceof AttachmentStorageError) {
    return error;
  }

  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';

  if (name === 'QuotaExceededError') {
    return new AttachmentStorageError(
      'QUOTA_EXCEEDED',
      'No hay espacio suficiente en el navegador para guardar el archivo.'
    );
  }

  return new AttachmentStorageError(
    'FAILED',
    'No se pudo acceder al almacenamiento local de archivos.'
  );
}

function isStoredAttachment(value: unknown): value is StoredAttachment {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const record = value as Partial<StoredAttachment>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.size === 'number' &&
    typeof record.type === 'string' &&
    record.blob instanceof Blob
  );
}

function openBlobInBrowser(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;

  if (blob.type === 'application/pdf') {
    link.target = '_blank';
    link.rel = 'noopener';
  } else {
    link.download = name;
  }

  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_LIFETIME_MS);
}

export function createAttachmentStore(
  options: AttachmentStoreOptions = {}
): AttachmentStore {
  const factory =
    'indexedDB' in options
      ? (options.indexedDB ?? null)
      : typeof indexedDB !== 'undefined'
        ? indexedDB
        : null;
  const openBlob = options.openBlob ?? openBlobInBrowser;

  let databasePromise: Promise<IDBDatabase> | null = null;

  function getDatabase(): Promise<IDBDatabase> {
    if (databasePromise) {
      return databasePromise;
    }

    if (!factory) {
      return Promise.reject(
        new AttachmentStorageError('UNAVAILABLE', UNAVAILABLE_MESSAGE)
      );
    }

    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(
        ATTACHMENTS_DB_NAME,
        ATTACHMENTS_DB_VERSION
      );

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(ATTACHMENTS_STORE_NAME)) {
          db.createObjectStore(ATTACHMENTS_STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          databasePromise = null;
        };
        resolve(db);
      };

      request.onerror = () =>
        reject(new AttachmentStorageError('UNAVAILABLE', UNAVAILABLE_MESSAGE));
    });

    databasePromise = opening;
    opening.catch(() => {
      if (databasePromise === opening) {
        databasePromise = null;
      }
    });

    return opening;
  }

  async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await getDatabase();

    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(ATTACHMENTS_STORE_NAME, mode);
        let result: T;

        transaction.oncomplete = () => resolve(result);
        const fail = () => {
          const reason = transaction.error ?? new Error('IndexedDB failed');
          reject(reason);
        };
        transaction.onerror = fail;
        transaction.onabort = fail;

        const request = action(transaction.objectStore(ATTACHMENTS_STORE_NAME));
        request.onsuccess = () => {
          result = request.result;
        };
      });
    } catch (error) {
      throw toStorageError(error);
    }
  }

  const store: AttachmentStore = {
    async save(file) {
      const type = resolveFileType(file);
      const meta: AttachmentMeta = {
        id: generateId(),
        name: file.name,
        size: file.size,
        type,
      };
      const blob = file.type === type ? file : new Blob([file], { type });

      await run('readwrite', (objectStore) =>
        objectStore.put({ ...meta, blob } satisfies StoredAttachment)
      );

      return meta;
    },

    async get(id) {
      const record = await run('readonly', (objectStore) =>
        objectStore.get(id)
      );
      return isStoredAttachment(record) ? record : null;
    },

    async has(id) {
      const key = await run('readonly', (objectStore) =>
        objectStore.getKey(id)
      );
      return key !== undefined;
    },

    async delete(id) {
      await run('readwrite', (objectStore) => objectStore.delete(id));
    },

    async open(id) {
      const record = await store.get(id);
      if (!record) {
        throw new AttachmentStorageError('NOT_FOUND', NOT_FOUND_MESSAGE);
      }

      openBlob(record.blob, record.name);
    },
  };

  return store;
}

let defaultStore: AttachmentStore | null = null;

export function getAttachmentStore(): AttachmentStore {
  defaultStore ??= createAttachmentStore();
  return defaultStore;
}

export function saveAttachment(file: File): Promise<AttachmentMeta> {
  return getAttachmentStore().save(file);
}

export function getAttachment(id: string): Promise<StoredAttachment | null> {
  return getAttachmentStore().get(id);
}

export function hasAttachment(id: string): Promise<boolean> {
  return getAttachmentStore().has(id);
}

export function deleteAttachment(id: string): Promise<void> {
  return getAttachmentStore().delete(id);
}

export function openAttachment(id: string): Promise<void> {
  return getAttachmentStore().open(id);
}
