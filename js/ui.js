/**
 * View renderers for the application screens.
 *
 * Each renderer returns a detached element. The application layer decides
 * which screen to show and mounts it into the `#screen` container.
 */

const EMPTY_STATE_HERO = "assets/imgs/empty_space-hero.svg";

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
