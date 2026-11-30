import { initDatabase } from "./notesRepository.js";
import {
  buildNoteContent,
  createNote,
  deleteNote,
  getNotes,
  parseNoteContentParts,
  searchNotes,
  setPinned,
  updateNote,
} from "./notesService.js";
import {
  renderEmptyState,
  renderNoteEditor,
  renderNotesList,
  renderNoteVisualization,
  updateNotesList,
} from "./ui.js";

const SAVE_DELAY = 500;

const screenRoot = document.getElementById("screen");
const headerTitle = document.getElementById("app-header-title");
const backButton = document.querySelector("[data-action='back']");
const newNoteButton = document.querySelector("[data-action='new-note']");
const saveNoteButton = document.querySelector("[data-action='save-note']");
const noteActions = document.querySelector("[data-note-actions]");
const deleteNoteButton = document.querySelector("[data-action='delete-note']");
const editNoteButton = document.querySelector("[data-action='edit-note']");
const shareNoteButton = document.querySelector("[data-action='share-note']");

let currentMode = "home";
let activeNote = null;
let viewingNote = null;
let isNewNote = false;
let saveTimer = null;
let saveChain = Promise.resolve();
let isOpeningEditor = false;
let isClosingEditor = false;
let isDeletingNote = false;

/**
 * Replaces the current screen with the given element.
 *
 * @param {HTMLElement} screen
 */
function showScreen(screen) {
  screenRoot.replaceChildren(screen);
  screenRoot.scrollTop = 0;
}

/**
 * Switches the app chrome between the home, editor and visualization shells.
 *
 * @param {"home" | "editor" | "view"} mode
 * @param {number} [notePosition] Note number shown while viewing a note.
 */
function setChrome(mode, notePosition = 0) {
  currentMode = mode;

  headerTitle.textContent =
    mode === "editor"
      ? "NEW NOTE"
      : mode === "view"
        ? `NOTE /${String(notePosition).padStart(2, "0")}`
        : "A Simple Note App";

  backButton.hidden = mode === "home";
  newNoteButton.hidden = mode !== "home";
  saveNoteButton.hidden = mode !== "editor";
  noteActions.hidden = mode !== "view";
  shareNoteButton.hidden = mode !== "view";
}

/**
 * Loads the saved notes and renders the matching home screen.
 */
async function showHome() {
  const notes = await getNotes();

  viewingNote = null;
  setChrome("home");

  const screen =
    notes.length === 0 ? renderEmptyState() : renderNotesList(notes);
  showScreen(screen);

  if (notes.length === 0) return;

  const positions = new Map(
    notes.map((note, index) => [note.id, notes.length - index])
  );

  screen
    .querySelector(".notes-list__search-input")
    .addEventListener("input", (event) => {
      updateNotesList(screen, searchNotes(notes, event.target.value), positions);
    });
}

/**
 * Reads the current editor values.
 *
 * @returns {{title: string, body: string, tag: string} | null}
 */
function readDraft() {
  const editor = screenRoot.querySelector(".editor");
  if (!editor) return null;

  return {
    title: editor.querySelector(".editor__title").value,
    body: editor.querySelector(".editor__body").value,
    tag: editor.querySelector(".editor__tag-input").value.trim(),
  };
}

/**
 * Saves the current editor values to the active note. Writes are queued after
 * any pending save so IndexedDB transactions never overlap.
 *
 * @returns {Promise<object | null>}
 */
function persistActiveNote() {
  const note = activeNote;
  if (!note) return saveChain;

  saveChain = saveChain
    .catch(() => {})
    .then(() => {
      const draft = readDraft();
      if (!draft) return null;

      return updateNote(note.id, {
        content: buildNoteContent({
          createdAt: note.createdAt,
          title: draft.title,
          body: draft.body,
        }),
        tag: draft.tag,
      });
    })
    .then((updated) => {
      if (updated && activeNote?.id === note.id) activeNote = updated;
      return updated;
    });

  return saveChain;
}

/**
 * Cancels any pending debounced save.
 */
function cancelScheduledSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
}

/**
 * Saves the editor immediately, cancelling the pending debounce.
 *
 * @returns {Promise<object | null>}
 */
function flushPendingSave() {
  cancelScheduledSave();
  if (!activeNote) return saveChain;

  return persistActiveNote().catch((error) => {
    console.error("Unable to save the note:", error);
  });
}

/**
 * Schedules an autosave 500 ms after the last editor input.
 */
function scheduleSave() {
  if (!activeNote) return;

  cancelScheduledSave();
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistActiveNote().catch((error) => {
      console.error("Unable to save the note:", error);
    });
  }, SAVE_DELAY);
}

/**
 * Mounts the editor for the given note and wires up autosave.
 *
 * @param {object} note
 * @param {boolean} isNew Whether the note was just created.
 */
function mountEditor(note, isNew) {
  activeNote = note;
  isNewNote = isNew;

  setChrome("editor");
  if (!isNew) headerTitle.textContent = "EDIT NOTE";

  const editor = renderNoteEditor(note);
  showScreen(editor);

  editor.querySelectorAll("input, textarea").forEach((input) => {
    input.addEventListener("input", scheduleSave);
  });
}

/**
 * Opens the editor for a new note or a pre-filled existing note.
 *
 * @param {object | null} [note] Existing note to edit; omit to create one.
 */
async function showEditor(note = null) {
  if (isOpeningEditor || activeNote) return;

  if (note) {
    mountEditor(note, false);
    return;
  }

  isOpeningEditor = true;

  try {
    const created = await createNote();
    mountEditor(created, true);
  } catch (error) {
    console.error("Unable to create the note:", error);
  } finally {
    isOpeningEditor = false;
  }
}

/**
 * Flushes pending changes and leaves the editor. A new note left empty is
 * discarded. New notes return home; edited notes return to their visualization.
 */
async function closeEditor() {
  if (isClosingEditor) return;
  isClosingEditor = true;

  cancelScheduledSave();

  try {
    const note = activeNote;
    const editingExistingNote = Boolean(note) && !isNewNote;
    const draft = readDraft();
    const isEmpty =
      draft &&
      !draft.title.trim() &&
      !draft.body.trim() &&
      !draft.tag;

    if (note && isNewNote && isEmpty) {
      await saveChain.catch(() => {});
      await deleteNote(note.id);
    } else if (note) {
      await persistActiveNote();
    }

    if (editingExistingNote && note) {
      await openNote(note.id);
    } else {
      await showHome();
    }

    activeNote = null;
    isNewNote = false;
  } catch (error) {
    console.error("Unable to close the note:", error);
  } finally {
    isClosingEditor = false;
  }
}

/**
 * Opens the read-only visualization screen for a note.
 *
 * @param {string} id
 */
async function openNote(id) {
  try {
    const notes = await getNotes();
    const index = notes.findIndex((note) => note.id === id);

    if (index === -1) {
      await showHome();
      return;
    }

    const note = notes[index];
    const position = notes.length - index;

    viewingNote = note;

    setChrome("view", position);
    showScreen(renderNoteVisualization(note, position));
  } catch (error) {
    console.error("Unable to open the note:", error);
  }
}

/**
 * Toggles the pinned state of the note currently being viewed.
 */
async function toggleViewedNotePin() {
  const note = viewingNote;
  if (!note) return;

  try {
    const updated = await setPinned(note.id, !note.pinned);
    if (updated) await openNote(updated.id);
  } catch (error) {
    console.error("Unable to update the pin:", error);
  }
}

/**
 * Soft-deletes the note currently being viewed and returns home.
 */
async function deleteViewedNote() {
  const note = viewingNote;
  if (!note || isDeletingNote) return;

  isDeletingNote = true;

  try {
    await deleteNote(note.id);
    await showHome();
  } catch (error) {
    console.error("Unable to delete the note:", error);
  } finally {
    isDeletingNote = false;
  }
}

/**
 * Builds the title and text passed to the native share sheet.
 *
 * @param {object} note
 * @returns {{title: string, text: string}}
 */
function buildSharePayload(note) {
  const { title, body } = parseNoteContentParts(note.content);
  const displayTitle = title || "Untitled note";
  const tag =
    typeof note.tag === "string" ? note.tag.trim().replace(/^#/, "") : "";
  const parts = [title, body].filter((part) => part.trim());

  if (tag) parts.push(`#${tag}`);

  return {
    title: displayTitle,
    text: parts.join("\n\n") || displayTitle,
  };
}

/**
 * Shares the note currently being viewed through the Web Share API.
 */
async function shareViewedNote() {
  const note = viewingNote;
  if (!note) return;

  if (typeof navigator.share !== "function") {
    console.warn("Web Share is not supported in this browser.");
    return;
  }

  try {
    await navigator.share(buildSharePayload(note));
  } catch (error) {
    // AbortError means the user dismissed the native share sheet.
    if (error?.name === "AbortError") return;

    console.error("Unable to share the note:", error);
  }
}

/**
 * Opens the visualization for a card activated by click, Enter or Space.
 *
 * @param {HTMLElement} card
 */
function openNoteFromCard(card) {
  const id = card.dataset.noteId;

  if (id) openNote(id);
}

backButton.addEventListener("click", () => {
  if (currentMode === "editor") closeEditor();
  else if (currentMode === "view") showHome();
});

saveNoteButton.addEventListener("click", () => {
  closeEditor();
});

newNoteButton.addEventListener("click", () => {
  showEditor();
});

deleteNoteButton.addEventListener("click", () => {
  deleteViewedNote();
});

editNoteButton.addEventListener("click", () => {
  if (viewingNote) showEditor(viewingNote);
});

shareNoteButton.addEventListener("click", () => {
  shareViewedNote();
});

screenRoot.addEventListener("click", (event) => {
  const pinButton = event.target.closest("[data-action='toggle-pin']");
  if (pinButton) {
    toggleViewedNotePin();
    return;
  }

  const card = event.target.closest(".note-card");
  if (card) openNoteFromCard(card);
});

screenRoot.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = event.target.closest(".note-card");
  if (!card) return;

  event.preventDefault();
  openNoteFromCard(card);
});

// Flush pending edits when the app goes to the background or is unloaded.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushPendingSave();
});

window.addEventListener("pagehide", () => {
  flushPendingSave();
});

/**
 * Starts the application.
 */
async function start() {
  try {
    await initDatabase();
    await showHome();
  } catch (error) {
    console.error("Unable to load the notes:", error);
  }
}

start();
