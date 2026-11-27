/**
 * View renderers for the application screens.
 *
 * Each renderer returns a detached element. The application layer decides
 * which screen to show and mounts it into the `#screen` container.
 */

import { parseNoteContent } from "./notesService.js";

const EMPTY_STATE_HERO = "assets/imgs/empty_space-hero.svg";
const SEARCH_ICON = "assets/icons/search.svg";
const PIN_ICON = "assets/icons/pin.svg";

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

  item.append(index, body);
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

  const count = String(notes.length).padStart(2, "0");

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
      <span class="notes-list__tab">All notes (${count})</span>
      <span class="eyebrow">Newest first</span>
    </div>

    <ol class="notes-list__items"></ol>
  `;

  const items = screen.querySelector(".notes-list__items");

  notes.forEach((note, index) => {
    items.append(renderNoteCard(note, notes.length - index));
  });

  return screen;
}
