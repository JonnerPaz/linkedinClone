type Handler = (() => void) | null;

interface FakeRequestLike<T> {
  result: T;
  error: Error | null;
  onsuccess: Handler;
  onerror: Handler;
}

export interface FakeIndexedDb {
  factory: IDBFactory;
  stores: Map<string, Map<string, unknown>>;
  failNextWrite(error: Error): void;
}

function defer(task: () => void): void {
  setTimeout(task, 0);
}

export function createFakeIndexedDb(): FakeIndexedDb {
  const stores = new Map<string, Map<string, unknown>>();
  let databaseExists = false;
  let nextWriteError: Error | null = null;

  function createTransaction(storeName: string, mode: string) {
    const data = stores.get(storeName);
    const failure = mode === 'readwrite' ? nextWriteError : null;
    if (failure) {
      nextWriteError = null;
    }

    const transaction = {
      error: null as Error | null,
      oncomplete: null as Handler,
      onerror: null as Handler,
      onabort: null as Handler,
      objectStore(name: string) {
        if (name !== storeName || !data) {
          throw new DOMException('Store inexistente', 'NotFoundError');
        }
        return {
          put: (value: { id: string }) =>
            request(() => {
              data.set(value.id, { ...value });
              return value.id;
            }),
          get: (key: string) => request(() => data.get(key)),
          getKey: (key: string) =>
            request(() => (data.has(key) ? key : undefined)),
          delete: (key: string) =>
            request(() => {
              data.delete(key);
              return undefined;
            }),
        };
      },
    };

    function request<T>(operation: () => T): FakeRequestLike<T> {
      const req: FakeRequestLike<T> = {
        result: undefined as T,
        error: null,
        onsuccess: null,
        onerror: null,
      };

      defer(() => {
        if (failure) {
          transaction.error = failure;
          transaction.onabort?.();
          return;
        }

        req.result = operation();
        req.onsuccess?.();
        defer(() => transaction.oncomplete?.());
      });

      return req;
    }

    return transaction;
  }

  const factory = {
    open(_name: string) {
      const req = {
        result: undefined as unknown,
        error: null as Error | null,
        onsuccess: null as Handler,
        onerror: null as Handler,
        onupgradeneeded: null as Handler,
      };

      const db = {
        objectStoreNames: {
          contains: (name: string) => stores.has(name),
        },
        createObjectStore: (name: string) => {
          stores.set(name, new Map());
        },
        transaction: (storeName: string, mode: string) =>
          createTransaction(storeName, mode),
        close: () => {},
        onversionchange: null as Handler,
      };

      defer(() => {
        req.result = db;
        if (!databaseExists) {
          databaseExists = true;
          req.onupgradeneeded?.();
        }
        req.onsuccess?.();
      });

      return req;
    },
  };

  return {
    factory: factory as unknown as IDBFactory,
    stores,
    failNextWrite(error) {
      nextWriteError = error;
    },
  };
}
