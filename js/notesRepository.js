/**
 * Data access layer for notes.
 *
 * The rest of the application must go through this module instead of using
 * IndexedDB directly. Keeping the storage details here makes it possible to
 * replace IndexedDB with another backend (for example PostgreSQL) later.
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
 * The executor receives the store and a `setResult` callback. The operation
 * resolves with the last value passed to `setResult` after the transaction
 * commits, so writes are only reported once they are durable.
 *
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore, setResult: (value: unknown) => void) => void} executor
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
          executor(store, (value) => {
            result = value;
          });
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
 * Formats a date as DD/MM/YYYY - HH:MM using local time.
 *
 * @param {Date} [date]
 * @returns {string}
 */
export function formatNoteDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");

  return [
    `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join(" - ");
}

/**
 * Generates a UUID for a new note, with a fallback for browsers that do not
 * expose `crypto.randomUUID`.
 *
 * @returns {string}
 */
function generateNoteId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/**
 * Creates a note with the automatic initial content:
 * "\nDD/MM/YYYY - HH:MM\n\n".
 *
 * @returns {Promise<object>} The created note.
 */
export function createNote() {
  const now = Date.now();
  const note = {
    id: generateNoteId(),
    content: `\n${formatNoteDate(new Date(now))}\n\n`,
    createdAt: now,
    updatedAt: now,
    pinned: false,
    deleted: false,
    deletedAt: null,
  };

  return runTransaction("readwrite", (store, setResult) => {
    store.add(note);
    setResult(note);
  });
}

/**
 * Returns a note by id, or null when it does not exist.
 * Soft-deleted notes are still returned by this method.
 *
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export function getNote(id) {
  return runTransaction("readonly", (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      setResult(request.result ?? null);
    };
  });
}

/**
 * Returns notes, excluding soft-deleted ones by default.
 *
 * @param {{includeDeleted?: boolean}} [options]
 * @returns {Promise<object[]>}
 */
export function getNotes({ includeDeleted = false } = {}) {
  return runTransaction("readonly", (store, setResult) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const notes = request.result || [];
      setResult(
        includeDeleted ? notes : notes.filter((note) => !note.deleted)
      );
    };
  });
}

/**
 * Updates a note's content and refreshes `updatedAt`.
 * Returns null when the note does not exist.
 *
 * @param {string} id
 * @param {{content: string}} changes
 * @returns {Promise<object | null>}
 */
export function updateNote(id, changes) {
  if (!changes || typeof changes.content !== "string") {
    return Promise.reject(
      new TypeError("updateNote requires a string content value.")
    );
  }

  return runTransaction("readwrite", (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const note = request.result;

      if (!note) {
        setResult(null);
        return;
      }

      const updated = {
        ...note,
        content: changes.content,
        updatedAt: Date.now(),
      };

      store.put(updated);
      setResult(updated);
    };
  });
}

/**
 * Pins or unpins a note without changing `updatedAt`.
 * Returns null when the note does not exist.
 *
 * @param {string} id
 * @param {boolean} pinned
 * @returns {Promise<object | null>}
 */
export function setPinned(id, pinned) {
  return runTransaction("readwrite", (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const note = request.result;

      if (!note) {
        setResult(null);
        return;
      }

      const updated = { ...note, pinned: Boolean(pinned) };
      store.put(updated);
      setResult(updated);
    };
  });
}

/**
 * Soft-deletes a note by setting `deleted` and `deletedAt`.
 * `updatedAt` is intentionally left unchanged.
 * Returns null when the note does not exist.
 *
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export function deleteNote(id) {
  return runTransaction("readwrite", (store, setResult) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const note = request.result;

      if (!note) {
        setResult(null);
        return;
      }

      const deleted = {
        ...note,
        deleted: true,
        deletedAt: Date.now(),
      };

      store.put(deleted);
      setResult(deleted);
    };
  });
}
