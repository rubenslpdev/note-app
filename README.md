# A Simple Note App

> Small moments. Lasting words.

![A Simple Note App presentation](assets/imgs/note-app_presentation.jpg)

A minimalist notepad for everyday use. Write, organize with tags, pin what matters and find anything in seconds — all right in your browser, with no sign-up and no connection needed after the first visit.

**Open the app:** https://www.rubenslp.com.br/note-app/

---

## Why use it

- **No account, no hassle.** Open, write, done.
- **Works offline.** After the first load, the app stays available even without internet.
- **Your notes stay on your device.** Content is stored locally in the browser (IndexedDB), not on a server.
- **Fast and light.** A lean interface designed for phone screens.
- **Installable.** Add it to your home screen and open it like a regular full-screen app.

---

## The screens

### Empty state
The first time you open the app, or whenever there are no notes yet, a welcome illustration appears with the **New note** button — your starting point for the first entry.

### Your notes
The home screen brings together everything you have written:

- Instant search bar that filters as you type.
- Note counter in **All notes (NN)**.
- Cards with a number, creation date, title and the first two lines of text.
- Pinned notes come first; the rest are ordered from newest to oldest.

Tapping a card opens the note. You can also navigate with the keyboard (Tab and Enter/Space).

### Writing a note
The editor has a **tag** field, a **title** field and a writing area with ruled lines. As you type, the word counter updates and the content is saved automatically — there is no mandatory "save" button, though one is also available.

If you leave a new, still-empty note, it is discarded. When editing an existing note, the fields are pre-filled.

### Reading a note
The view shows the creation date, title, tag, full text and word count. On this screen you can:

- **Pin/unpin** the note, keeping it at the top of the list.
- **Share** it through the system's native menu (WhatsApp, email, messages, etc.).
- **Edit** the content.
- **Delete** the note.

![App screens: empty state, notes list, editor and note view](assets/imgs/note-app_presentation2.jpg)

---

## Gestures and shortcuts

| Action | How to do it |
|---|---|
| Create a note | **New note** button in the footer |
| Open a note | Tap the card |
| Search | Type in the search bar |
| Delete | Drag the card to the **right** (red badge) |
| Pin/unpin | Drag the card to the **left** (blue badge) |
| Share | Share icon on the note screen |
| Go back | Back button in the header |

The drag gestures are designed not to interfere with vertical list scrolling. As you drag, the icon grows with the movement; release past the threshold to confirm or earlier to cancel.

---

## Smart search

Search runs in memory over the notes already loaded — that is why it is instant. It ignores case and accents, so `cafe` finds `café`. The query is matched against the title, the full body and the tag. In multi-word searches, every word must appear in one of those fields.

---

## Your data

Notes are stored in the **browser's own IndexedDB**, on your device. There is no login, no syncing across devices and no sending of content to servers.

A few important points:

- Clearing the site data in your browser deletes the notes.
- Content is not shared between different browsers or devices.
- The app is not a backup: to keep an important text somewhere else, use the share button.

---

## Installation

The app is a **PWA (Progressive Web App)**: you access it through a URL and can install it on your home screen, with no app store.

**Link:** https://www.rubenslp.com.br/note-app/

> Requires HTTPS (the link above already does) and the first visit must be online. After that, the app opens offline.

### Android (Chrome, Edge, Samsung Internet)

1. Open the link in the browser.
2. Tap the **⋮** menu (three dots).
3. Choose **Install app** or **Add to Home screen**.
4. Confirm. The app icon appears alongside your other apps.

On some devices, Chrome itself shows an install prompt at the bottom of the screen — just tap **Install**.

### iPhone and iPad (Safari)

1. Open the link in **Safari**.
2. Tap the **Share** button (square with an arrow pointing up).
3. Choose **Add to Home Screen**.
4. Confirm with **Add**.

### Desktop (Chrome or Edge)

1. Open the link.
2. Click the install icon in the address bar (a monitor with an arrow) or open the browser menu and choose **Install A Simple Note App**.
3. Confirm. The app opens in its own window.

---

## For developers

### Stack

- HTML5, CSS3 and plain JavaScript (ES Modules) — no frameworks.
- IndexedDB for local persistence.
- Service Worker for app-shell caching and offline support.
- Web Share API for native sharing.
- Pointer Events for the drag gestures.

### Project structure

```text
note-app/
├── assets/
│   ├── fonts/              # Local fonts (Bodoni Moda, DM Mono, Inter)
│   ├── icons/              # SVG icons and PNG install icons
│   └── imgs/               # Illustrations and README images
├── css/
│   └── style.css           # Styles, safe areas and responsive layout
├── docs/                   # Concept, architecture, plan and status
├── js/
│   ├── app.js              # Router, controller, autosave and gestures
│   ├── notesRepository.js  # IndexedDB access layer
│   ├── notesService.js     # Business rules and sorting
│   └── ui.js               # Screen rendering
├── index.html              # Entry point
├── manifest.json           # PWA manifest
├── sw.js                   # Service Worker
└── README.md
```

### Architecture

The application follows a simple three-layer separation:

1. **UI (`ui.js`)** — functions that build the DOM for each screen.
2. **Controller (`app.js`)** — screen navigation, events, autosave debounce, search and gestures.
3. **Service and repository (`notesService.js` / `notesRepository.js`)** — business rules and IndexedDB access.

This division keeps storage isolated: swapping IndexedDB for a future API only requires changes in the repository layer.

### Data model

```json
{
  "id": "uuid",
  "content": "\n18/11/2026 - 20:40\n\n",
  "tag": "personal",
  "createdAt": 1795038000000,
  "updatedAt": 1795038000000,
  "pinned": false,
  "deleted": false,
  "deletedAt": null
}
```

- The `content` field holds the date header, title and body as plain text.
- The tag is a separate field.
- Deletion is logical (`deleted: true`), which allows future evolution without losing data.
- The date shown on the card comes from `createdAt`; sorting uses `updatedAt`.

### Autosave

Content is saved 500 ms after the last keystroke. In addition, an immediate save happens when:

- the app goes to the background (`visibilitychange`);
- the page is unloaded (`pagehide`);
- the user leaves through the back button;
- the **Save note** button is pressed.

Writes go through a serialized queue, preventing concurrent IndexedDB transactions.

### Service Worker and cache

The app shell is pre-cached on install. Navigation requests use the network with a cache fallback; other files use cache first. When changing CSS, JS or images, update the `CACHE_NAME` constant in `sw.js` to invalidate the old cache.

> The Service Worker only works over HTTPS or on `localhost`. Opening the project via `file://` enables neither offline mode nor installation.

### Running locally

```bash
cd note-app
python3 -m http.server 8765
```

Then open `http://localhost:8765`. To test installation and offline behavior, use a persistent browser profile (incognito mode may refuse installation).

### Quick checks

- Create a note, reload the page and confirm it is still there.
- Type and close the app before the 500 ms mark — the note should persist when you return.
- Search with and without accents, in upper and lower case.
- Drag cards both ways and confirm that vertical scrolling still works normally.
- Turn off the network and reopen the installed app.

---

## Internal documentation

- `docs/CONCEPT.md` — concept and functional specification.
- `docs/ARCHITECTURE.md` — technical decisions and risks.
- `docs/PLAN.md` — phased roadmap.
- `docs/STATUS.md` — current project status and next steps.
