/**
 * Business logic for notes.
 *
 * This module owns the note rules (initial content, timestamps, pinning and
 * soft deletion) and depends only on the operations exposed by
 * notesRepository.js. It never touches IndexedDB directly, so the storage
 * implementation can be replaced without changing this layer.
 */

import {
  addNoteRecord,
  getNoteRecord,
  getNoteRecords,
  updateNoteRecord,
} from "./notesRepository.js";

/**
 * Matches the automatic date header stored at the top of every note.
 */
const NOTE_DATE_HEADER = /^\d{2}\/\d{2}\/\d{4} - \d{2}:\d{2}$/;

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
 * Extracts the title and the raw body from a note's content.
 *
 * Content starts with the automatic date header (`\nDD/MM/YYYY - HH:MM\n\n`),
 * followed by the title line and the body. The blank line after the date
 * header is its separator, so the next line is always the title even when it
 * is empty. That keeps an untitled note with a body round-trippable.
 *
 * @param {string} content
 * @returns {{title: string, body: string}}
 */
export function parseNoteContentParts(content) {
  const lines = String(content ?? "").split("\n");
  let index = 0;

  // Skip leading blank lines and the automatic date header.
  while (index < lines.length && lines[index].trim() === "") index++;
  if (index < lines.length && NOTE_DATE_HEADER.test(lines[index].trim())) {
    index++;
    if (index < lines.length && lines[index].trim() === "") index++;
  }

  const title = index < lines.length ? lines[index].trim() : "";
  const body = lines
    .slice(index + 1)
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\s+$/, "");

  return { title, body };
}

/**
 * Builds note content from an editor draft, reusing the note's original date
 * header. The format is `\nDD/MM/YYYY - HH:MM\n\nTITLE\nBODY`.
 *
 * @param {{createdAt: number, title: string, body: string}} draft
 * @returns {string}
 */
export function buildNoteContent({ createdAt, title, body }) {
  const date = formatNoteDate(new Date(Number(createdAt) || Date.now()));

  return `\n${date}\n\n${title}\n${body}`;
}

/**
 * Extracts the title and a plain-text preview from a note's content.
 *
 * The preview collapses every whitespace run into a single space so it can be
 * clamped to two lines by the list view.
 *
 * @param {string} content
 * @returns {{title: string, preview: string}}
 */
export function parseNoteContent(content) {
  const { title, body } = parseNoteContentParts(content);
  const preview = body.replace(/\s+/g, " ").trim();

  return { title, preview };
}

/**
 * Normalizes text for accent- and case-insensitive search.
 *
 * @param {string} value
 * @returns {string}
 */
function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Filters notes by a search query.
 *
 * Matching is case- and accent-insensitive and covers the title, full body and
 * tag. Every whitespace-separated query token must appear in the note, so
 * "cafe naive" matches a note containing both words in any field.
 *
 * @param {object[]} notes
 * @param {string} query
 * @returns {object[]}
 */
export function searchNotes(notes, query) {
  const tokens = normalizeSearchText(query)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return [...notes];

  return notes.filter((note) => {
    const { title, body } = parseNoteContentParts(note.content);
    const tag = typeof note.tag === "string" ? note.tag : "";
    const haystack = normalizeSearchText(`${title} ${body} ${tag}`);

    return tokens.every((token) => haystack.includes(token));
  });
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
    tag: "",
  };

  return addNoteRecord(note);
}

/**
 * Returns a note by id, or null when it does not exist.
 * Soft-deleted notes are still returned by this method.
 *
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export function getNote(id) {
  return getNoteRecord(id);
}

/**
 * Sorts notes for display: pinned notes first, then most recently modified
 * first. Returns a new array and leaves the input untouched.
 *
 * @param {object[]} notes
 * @returns {object[]}
 */
export function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    const pinnedA = Boolean(a.pinned);
    const pinnedB = Boolean(b.pinned);

    if (pinnedA !== pinnedB) return pinnedA ? -1 : 1;

    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  });
}

/**
 * Returns notes in display order (pinned first, then most recently modified),
 * excluding soft-deleted ones by default.
 *
 * @param {{includeDeleted?: boolean}} [options]
 * @returns {Promise<object[]>}
 */
export function getNotes({ includeDeleted = false } = {}) {
  return getNoteRecords().then((notes) =>
    sortNotes(includeDeleted ? notes : notes.filter((note) => !note.deleted))
  );
}

/**
 * Updates a note's content, optional tag and refreshes `updatedAt`.
 * Returns null when the note does not exist.
 *
 * @param {string} id
 * @param {{content: string, tag?: string}} changes
 * @returns {Promise<object | null>}
 */
export function updateNote(id, changes) {
  if (!changes || typeof changes.content !== "string") {
    return Promise.reject(
      new TypeError("updateNote requires a string content value.")
    );
  }

  return updateNoteRecord(id, (note) => ({
    ...note,
    content: changes.content,
    ...(typeof changes.tag === "string" ? { tag: changes.tag } : {}),
    updatedAt: Date.now(),
  }));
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
  return updateNoteRecord(id, (note) => ({
    ...note,
    pinned: Boolean(pinned),
  }));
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
  return updateNoteRecord(id, (note) => ({
    ...note,
    deleted: true,
    deletedAt: Date.now(),
  }));
}
