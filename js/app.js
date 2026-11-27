import { initDatabase } from "./notesRepository.js";
import { getNotes } from "./notesService.js";
import { renderEmptyState, renderNotesList } from "./ui.js";

const screenRoot = document.getElementById("screen");

/**
 * Replaces the current screen with the given element.
 *
 * @param {HTMLElement} screen
 */
function showScreen(screen) {
  screenRoot.replaceChildren(screen);
}

/**
 * Loads the saved notes and renders the matching screen.
 */
async function start() {
  try {
    await initDatabase();

    const notes = await getNotes();

    if (notes.length === 0) {
      showScreen(renderEmptyState());
    } else {
      // Newest first. Pinned notes are moved to the top in step 3.3.
      notes.sort((a, b) => b.updatedAt - a.updatedAt);
      showScreen(renderNotesList(notes));
    }
  } catch (error) {
    console.error("Unable to load the notes:", error);
  }
}

start();
