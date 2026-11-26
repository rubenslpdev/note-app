import { initDatabase } from "./notesRepository.js";
import { getNotes } from "./notesService.js";
import { renderEmptyState } from "./ui.js";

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
      showScreen(renderEmptyState()); // Will be updated in step 3.2
    }
  } catch (error) {
    console.error("Unable to load the notes:", error);
  }
}

start();
