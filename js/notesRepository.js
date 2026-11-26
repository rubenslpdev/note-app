/**
 * IndexedDB adapter for notes storage.
 *
 * This module is the only place that knows about IndexedDB. Business rules
 * (initial content, timestamps, pinning and deletion semantics) live in
 * notesService.js. To migrate to another backend, provide the same functions
 * backed by that storage engine.
 *
 * Note record shape:
 * {
 *   id: string,
 *   content: string,
 *   createdAt: number,
 *   updatedAt: number,
 *   pinned: boolean,
 *   deleted: boolean,
 *   deletedAt: number | null
 * }
 */

export const DB_NAME = "note-app";
export const DB_VERSION = 1;
export const NOTES_STORE = "notes";

let databasePromise = null;

/**
 * Creates or upgrades the database schema.
 * Add a new `if (oldVersion < N)` block for every future schema version.
 *
 * @param {IDBDatabase} db
 * @param {number} oldVersion
 * @param {IDBTransaction} transaction
 */
function upgradeSchema(db, oldVersion, transaction) {
  if (oldVersion < 1) {
    const notes = db.createObjectStore(NOTES_STORE, { keyPath: "id" });

    // IndexedDB does not index boolean keys, so pinned/deleted flags are
    // filtered in memory. Only sortable timestamp fields are indexed.
    notes.createIndex("updatedAt", "updatedAt");
    notes.createIndex("createdAt", "createdAt");
    notes.createIndex("deletedAt", "deletedAt");
  }

  // Future migrations use the transaction provided by `versionchange`.
  void transaction;
}

/**
 * Opens the notes database, creating the schema on first use.
 * Repeated calls return the same open connection.
 *
 * @returns {Promise<IDBDatabase>}
 */
export function initDatabase() {
  if (databasePromise) return databasePromise;

  if (!("indexedDB" in globalThis)) {
    return Promise.reject(
      new Error("IndexedDB is not available in this environment.")
    );
  }

  databasePromise = new Promise((resolve, reject) => {
    let request;

    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      databasePromise = null;
      reject(error);
      return;
    }

    request.onupgradeneeded = (event) => {
      try {
        upgradeSchema(request.result, event.oldVersion, request.transaction);
      } catch (error) {
        request.transaction.abort();
        databasePromise = null;
        reject(error);
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      // Another tab wants to upgrade the schema: release this connection so
      // the upgrade is not blocked. The next initDatabase() reopens it.
      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };

      db.onclose = () => {
        databasePromise = null;
      };

      resolve(db);
    };

    request.onerror = () => {
      databasePromise = null;
      reject(request.error || new Error("Unable to open the notes database."));
    };

    request.onblocked = () => {
      console.warn(
        "The notes database upgrade is blocked by another open tab."
      );
    };
  });

  return databasePromise;
}

/**
 * Closes the current connection. The next initDatabase() call reopens it.
 *
 * @returns {Promise<void>}
 */
export async function closeDatabase() {
  const pending = databasePromise;
  databasePromise = null;

  if (!pending) return;

  try {
    const db = await pending;
    db.close();
  } catch {
    // The connection never opened, so there is nothing to close.
  }
}

/**
 * Returns a small snapshot of the current database schema.
 * Intended for diagnostics and tests.
 *
 * @returns {Promise<{name: string, version: number, stores: string[], notes: {keyPath: string | string[], indexes: string[]}}>}
 */
export async function getDatabaseInfo() {
  const db = await initDatabase();
  const store = db
    .transaction(NOTES_STORE, "readonly")
    .objectStore(NOTES_STORE);

  return {
    name: db.name,
    version: db.version,
    stores: Array.from(db.objectStoreNames),
    notes: {
      keyPath: store.keyPath,
      indexes: Array.from(store.indexNames),
    },
  };
}

/**
 * Runs an operation inside a notes store transaction.
 *
 * The executor receives the store, a `setResult` callback and a `fail`
 * callback. The operation resolves with the last value passed to `setResult`
 * after the transaction commits, so writes are only reported once durable.
 *
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore, setResult: (value: unknown) => void, fail: (error: unknown) => void) => void} executor
 * @returns {Promise<unknown>}
 */
function runTransaction(mode, executor) {
  return initDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(NOTES_STORE, mode);
        const store = transaction.objectStore(NOTES_STORE);
        let result;
        let settled = false;

        const fail = (error) => {
          if (settled) return;
          settled = true;
          reject(error);
        };

        transaction.oncomplete = () => {
          if (settled) return;
          settled = true;
          resolve(result);
        };

        transaction.onerror = () => {
          fail(
            transaction.error || new Error("The notes transaction failed.")
          );
        };

        transaction.onabort = () => {
          fail(
            transaction.error || new Error("The notes transaction was aborted.")
          );
        };

        try {
          executor(
            store,
            (value) => {
              result = value;
            },
            fail
          );
        } catch (error) {
          try {
            transaction.abort();
          } catch {
            // The transaction may have already finished.
          }
          fail(error);
        }
      })
  );
}

/**
 * Returns a stored note record by id, or null when it does not exist.
 *
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export function getNoteRecord(id) {
  return runTransaction("readonly", (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      setResult(request.result ?? null);
    };
  });
}

/**
 * Returns every stored note record, including soft-deleted ones.
 *
 * @returns {Promise<object[]>}
 */
export function getNoteRecords() {
  return runTransaction("readonly", (store, setResult) => {
    const request = store.getAll();
    request.onsuccess = () => {
      setResult(request.result || []);
    };
  });
}

/**
 * Inserts a complete note record.
 *
 * @param {object} record
 * @returns {Promise<object>}
 */
export function addNoteRecord(record) {
  if (!record || typeof record.id !== "string") {
    return Promise.reject(
      new TypeError("addNoteRecord requires a record with a string id.")
    );
  }

  return runTransaction("readwrite", (store, setResult) => {
    store.add(record);
    setResult(record);
  });
}

/**
 * Atomically reads a record, applies `updater` and stores the returned
 * record. The updater receives the current record and must return the record
 * to persist. Returning a falsy value leaves the store untouched.
 * Resolves with null when the note does not exist.
 *
 * @param {string} id
 * @param {(record: object) => object | null} updater
 * @returns {Promise<object | null>}
 */
export function updateNoteRecord(id, updater) {
  if (typeof updater !== "function") {
    return Promise.reject(
      new TypeError("updateNoteRecord requires an updater function.")
    );
  }

  return runTransaction("readwrite", (store, setResult, fail) => {
    const request = store.get(id);

    request.onsuccess = () => {
      const record = request.result;

      if (!record) {
        setResult(null);
        return;
      }

      let updated;

      try {
        updated = updater(record);
      } catch (error) {
        try {
          store.transaction.abort();
        } catch {
          // The transaction may have already finished.
        }
        fail(error);
        return;
      }

      if (!updated) {
        setResult(null);
        return;
      }

      store.put(updated);
      setResult(updated);
    };
  });
}
