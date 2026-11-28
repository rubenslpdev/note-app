import { initDatabase } from "./notesRepository.js";
import { getNotes } from "./notesService.js";
import { renderEmptyState, renderNoteEditor, renderNotesList } from "./ui.js";

const screenRoot = document.getElementById("screen");
const headerTitle = document.getElementById("app-header-title");
const backButton = document.querySelector("[data-action='back']");
const footer = document.getElementById("app-footer");
const newNoteButton = document.querySelector("[data-action='new-note']");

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
  footer.hidden = isEditor;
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
 * Opens a blank editor screen.
 */
function showEditor() {
  setEditorChrome(true);
  showScreen(renderNoteEditor());
}

backButton.addEventListener("click", () => {
  showHome().catch((error) => {
    console.error("Unable to load the notes:", error);
  });
});

newNoteButton.addEventListener("click", showEditor);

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
