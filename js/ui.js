/**
 * View renderers for the application screens.
 *
 * Each renderer returns a detached element. The application layer decides
 * which screen to show and mounts it into the `#screen` container.
 */

import { parseNoteContent, parseNoteContentParts } from "./notesService.js";

const EMPTY_STATE_HERO = "assets/imgs/empty_space-hero.svg";
const SEARCH_ICON = "assets/icons/search.svg";
const PIN_ICON = "assets/icons/pin.svg";
const UNPIN_ICON = "assets/icons/unpin.svg";
const DELETE_ICON = "assets/icons/delete.svg";

/**
 * Renders the empty state shown when there are no saved notes.
 *
 * @returns {HTMLElement}
 */
export function renderEmptyState() {
  const screen = document.createElement("section");
  screen.className = "screen empty-state";

  screen.innerHTML = `
    <div class="empty-state__meta">
      <span class="empty-state__index">/00</span>
      <span class="eyebrow">A FRESH START</span>
    </div>

    <figure class="empty-state__figure">
      <img class="empty-state__hero" src="${EMPTY_STATE_HERO}" alt="">
    </figure>

    <p class="empty-state__message">
      There are no notes here.<br>
      Try adding a new note
    </p>
  `;

  return screen;
}

/**
 * Formats a timestamp for a note card: "MAY 14, 2025 · 08:37".
 *
 * @param {number} timestamp
 * @returns {string}
 */
function formatNoteCardDate(timestamp) {
  const date = new Date(timestamp);
  const pad = (value) => String(value).padStart(2, "0");
  const month = date
    .toLocaleString("en-US", { month: "short" })
    .toUpperCase();

  return `${month} ${pad(date.getDate())}, ${date.getFullYear()} · ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Counts words in a plain text string.
 *
 * @param {string} text
 * @returns {number}
 */
function countWords(text) {
  const trimmed = text.trim();

  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Renders a single note card.
 *
 * @param {object} note
 * @param {number} position Descending position shown at the left of the card.
 * @returns {HTMLLIElement}
 */
function renderNoteCard(note, position) {
  const { title, preview } = parseNoteContent(note.content);
  const item = document.createElement("li");
  item.className = "note-card";
  item.dataset.noteId = note.id;
  item.dataset.pinned = String(Boolean(note.pinned));
  item.tabIndex = 0;
  item.setAttribute("role", "button");
  item.setAttribute(
    "aria-label",
    `Open note ${position}: ${title || "Untitled note"}`
  );

  const actions = document.createElement("div");
  actions.className = "note-card__actions";
  actions.setAttribute("aria-hidden", "true");

  const deleteAction = document.createElement("span");
  deleteAction.className = "note-card__action note-card__action--delete";

  const deleteIcon = document.createElement("img");
  deleteIcon.src = DELETE_ICON;
  deleteIcon.alt = "";
  deleteIcon.width = 18;
  deleteIcon.height = 18;

  deleteAction.append(deleteIcon);

  const pinAction = document.createElement("span");
  pinAction.className = "note-card__action note-card__action--pin";

  const pinIcon = document.createElement("img");
  pinIcon.src = note.pinned ? UNPIN_ICON : PIN_ICON;
  pinIcon.alt = "";
  pinIcon.width = 18;
  pinIcon.height = 18;

  pinAction.append(pinIcon);
  actions.append(deleteAction, pinAction);

  const surface = document.createElement("div");
  surface.className = "note-card__surface";

  const index = document.createElement("span");
  index.className = "note-card__index";
  index.textContent = String(position).padStart(2, "0");
  index.setAttribute("aria-hidden", "true");

  const body = document.createElement("div");
  body.className = "note-card__body";

  const meta = document.createElement("div");
  meta.className = "note-card__meta";

  const createdAt =
    Number(note.createdAt) || Number(note.updatedAt) || Date.now();
  const date = document.createElement("time");
  date.className = "note-card__date";
  date.dateTime = new Date(createdAt).toISOString();
  date.textContent = formatNoteCardDate(createdAt);
  meta.append(date);

  if (note.pinned) {
    const pin = document.createElement("img");
    pin.className = "note-card__pin";
    pin.src = PIN_ICON;
    pin.alt = "Pinned";
    pin.width = 18;
    pin.height = 18;
    meta.append(pin);
  }

  const heading = document.createElement("h2");
  heading.className = "note-card__title";
  heading.textContent = title || "Untitled note";

  body.append(meta, heading);

  if (preview) {
    const previewText = document.createElement("p");
    previewText.className = "note-card__preview";
    previewText.textContent = preview;
    body.append(previewText);
  }

  surface.append(index, body);
  item.append(actions, surface);
  return item;
}

/**
 * Renders the notes list screen.
 *
 * @param {object[]} notes Notes already sorted in display order.
 * @returns {HTMLElement}
 */
export function renderNotesList(notes) {
  const screen = document.createElement("section");
  screen.className = "screen notes-list";

  screen.innerHTML = `
    <div class="notes-list__meta">
      <span class="notes-list__index">/01</span>
      <span class="eyebrow">YOUR PERSONAL JOURNAL</span>
    </div>

    <header class="notes-list__header">
      <h1 class="notes-list__title display">Your notes.</h1>
      <p class="notes-list__subtitle">Small moments. Lasting words.</p>
    </header>

    <div class="notes-list__search" role="search">
      <img class="notes-list__search-icon" src="${SEARCH_ICON}" alt="" width="22" height="22">
      <input
        class="notes-list__search-input"
        type="search"
        placeholder="Search your notes"
        aria-label="Search your notes"
        autocomplete="off"
      >
    </div>

    <div class="notes-list__toolbar">
      <span class="notes-list__tab">All notes (00)</span>
      <span class="eyebrow">Newest first</span>
    </div>

    <ol class="notes-list__items"></ol>
    <p class="notes-list__empty" hidden>No notes match your search.</p>
  `;

  updateNotesList(screen, notes);

  return screen;
}

/**
 * Replaces the rendered cards and count for a notes list screen.
 *
 * The search input lives outside the replaced `<ol>`, so typing keeps focus
 * and the caret position. `positions` keeps each card's global note number
 * when the visible list is a filtered subset.
 *
 * @param {HTMLElement} screen
 * @param {object[]} notes Notes already sorted in display order.
 * @param {Map<string, number>} [positions] Note id to global position.
 */
export function updateNotesList(screen, notes, positions = null) {
  const entries = notes.map((note, index) => ({
    note,
    position: positions?.get(note.id) ?? notes.length - index,
  }));

  const items = screen.querySelector(".notes-list__items");
  const empty = screen.querySelector(".notes-list__empty");
  const count = screen.querySelector(".notes-list__tab");

  items.replaceChildren(
    ...entries.map(({ note, position }) => renderNoteCard(note, position))
  );
  items.hidden = entries.length === 0;
  empty.hidden = entries.length > 0;
  count.textContent = `All notes (${String(entries.length).padStart(2, "0")})`;
}

/**
 * Renders the note editor screen for the given note.
 *
 * The word counter includes the title and the body, ignoring the tag.
 *
 * @param {object} note
 * @returns {HTMLElement}
 */
export function renderNoteEditor(note) {
  const screen = document.createElement("section");
  screen.className = "screen editor";

  const timestamp = Number(note.createdAt) || Date.now();
  const { title, body } = parseNoteContentParts(note.content);

  screen.innerHTML = `
    <time class="editor__date" datetime="${new Date(timestamp).toISOString()}">
      ${formatNoteCardDate(timestamp)}
    </time>

    <div class="editor__tag">
      <span class="editor__tag-plus" aria-hidden="true">+</span>
      <input
        class="editor__tag-input"
        type="text"
        placeholder="Add a tag"
        aria-label="Note tag"
        autocomplete="off"
      >
    </div>

    <input
      class="editor__title"
      type="text"
      placeholder="Title of your note"
      aria-label="Note title"
      autocomplete="off"
    >

    <textarea
      class="editor__body"
      placeholder="Start writing. This space is yours."
      aria-label="Note text"
    ></textarea>

    <div class="editor__footer">
      <span class="editor__words">0 WORDS</span>
      <span class="editor__hint">A blank canvas for your mind</span>
    </div>
  `;

  const titleInput = screen.querySelector(".editor__title");
  const bodyInput = screen.querySelector(".editor__body");
  const tagInput = screen.querySelector(".editor__tag-input");
  const words = screen.querySelector(".editor__words");

  titleInput.value = title;
  bodyInput.value = body;
  tagInput.value = typeof note.tag === "string" ? note.tag : "";

  const updateWordCount = () => {
    const count = countWords(`${titleInput.value} ${bodyInput.value}`);

    words.textContent = `${count} ${count === 1 ? "WORD" : "WORDS"}`;
  };

  titleInput.addEventListener("input", updateWordCount);
  bodyInput.addEventListener("input", updateWordCount);
  updateWordCount();

  return screen;
}

/**
 * Renders the read-only note visualization screen.
 *
 * User text is always inserted with `textContent`. Blank lines split the body
 * into paragraphs, while single line breaks are preserved by CSS.
 *
 * @param {object} note
 * @param {number} position Note number shown in the header (e.g. 3 -> "03").
 * @returns {HTMLElement}
 */
export function renderNoteVisualization(note, position) {
  const screen = document.createElement("section");
  screen.className = "screen note-view";

  const timestamp =
    Number(note.createdAt) || Number(note.updatedAt) || Date.now();
  const { title, body } = parseNoteContentParts(note.content);
  const tag = typeof note.tag === "string" ? note.tag.trim() : "";
  const wordCount = countWords(`${title} ${body}`);
  const pinned = Boolean(note.pinned);

  screen.innerHTML = `
    <div class="note-view__meta">
      <time class="note-view__date" datetime="${new Date(
        timestamp
      ).toISOString()}">${formatNoteCardDate(timestamp)}</time>
      <button
        class="icon-button note-view__pin"
        type="button"
        data-action="toggle-pin"
        aria-label="${pinned ? "Unpin note" : "Pin note"}"
        aria-pressed="${pinned}"
      >
        <img src="${pinned ? UNPIN_ICON : PIN_ICON}" alt="" width="18" height="18">
      </button>
    </div>

    <h1 class="note-view__title display"></h1>
    <p class="note-view__tag eyebrow"${tag ? "" : " hidden"}></p>
    <div class="rule note-view__rule" aria-hidden="true"></div>
    <div class="note-view__body"></div>

    <div class="note-view__footer">
      <span class="note-view__status">Saved to your journal</span>
      <span class="note-view__words">${wordCount} ${
    wordCount === 1 ? "WORD" : "WORDS"
  }</span>
    </div>
  `;

  screen.querySelector(".note-view__title").textContent =
    title || "Untitled note";

  if (tag) screen.querySelector(".note-view__tag").textContent = tag;

  const bodyElement = screen.querySelector(".note-view__body");

  if (body) {
    body.split(/\n{2,}/).forEach((paragraph) => {
      const text = paragraph.replace(/^\n+|\n+$/g, "");
      if (!text) return;

      const element = document.createElement("p");
      element.className = "note-view__paragraph";
      element.textContent = text;
      bodyElement.append(element);
    });
  }

  return screen;
}
