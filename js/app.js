import { initDatabase } from "./notesRepository.js";
import {
  buildNoteContent,
  createNote,
  deleteNote,
  getNotes,
  updateNote,
} from "./notesService.js";
import { renderEmptyState, renderNoteEditor, renderNotesList } from "./ui.js";

const SAVE_DELAY = 500;

const screenRoot = document.getElementById("screen");
const headerTitle = document.getElementById("app-header-title");
const backButton = document.querySelector("[data-action='back']");
const newNoteButton = document.querySelector("[data-action='new-note']");
const saveNoteButton = document.querySelector("[data-action='save-note']");

let activeNote = null;
let isNewNote = false;
let saveTimer = null;
let saveChain = Promise.resolve();
let isOpeningEditor = false;
let isClosingEditor = false;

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
 * Switches the app chrome between the home shell and the editor shell.
 *
 * @param {boolean} isEditor
 */
function setEditorChrome(isEditor) {
  headerTitle.textContent = isEditor ? "NEW NOTE" : "A Simple Note App";
  backButton.hidden = !isEditor;
  newNoteButton.hidden = isEditor;
  saveNoteButton.hidden = !isEditor;
}

/**
 * Loads the saved notes and renders the matching home screen.
 */
async function showHome() {
  const notes = await getNotes();

  setEditorChrome(false);
  showScreen(notes.length === 0 ? renderEmptyState() : renderNotesList(notes));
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
 * Opens a new note in the editor.
 */
async function showEditor() {
  if (isOpeningEditor || activeNote) return;
  isOpeningEditor = true;

  try {
    const note = await createNote();

    activeNote = note;
    isNewNote = true;

    setEditorChrome(true);

    const editor = renderNoteEditor(note);
    showScreen(editor);

    editor.querySelectorAll("input, textarea").forEach((input) => {
      input.addEventListener("input", scheduleSave);
    });
  } catch (error) {
    console.error("Unable to create the note:", error);
  } finally {
    isOpeningEditor = false;
  }
}

/**
 * Flushes pending changes and returns to the home screen. A new note left
 * empty is discarded instead of appearing in the list.
 */
async function closeEditor() {
  if (isClosingEditor) return;
  isClosingEditor = true;

  cancelScheduledSave();

  try {
    const note = activeNote;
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

    await showHome();
    activeNote = null;
    isNewNote = false;
  } catch (error) {
    console.error("Unable to close the note:", error);
  } finally {
    isClosingEditor = false;
  }
}

backButton.addEventListener("click", () => {
  closeEditor();
});

saveNoteButton.addEventListener("click", () => {
  closeEditor();
});

newNoteButton.addEventListener("click", () => {
  showEditor();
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
