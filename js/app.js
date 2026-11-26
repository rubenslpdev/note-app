import { initDatabase } from "./notesRepository.js";

initDatabase().catch((error) => {
  console.error("Unable to open the notes database:", error);
});
