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
