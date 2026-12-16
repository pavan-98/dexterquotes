# Dexter Quotes 🩸

Random quotes from Dexter Morgan, Miami Metro's favourite blood spatter analyst: lines from Jeff Lindsay's novels and from all eight seasons of the TV series.

**Live site:** https://pavan-98.github.io/dexterquotes/

## Features

- **No repeats.** Every quote shows once before any repeats (shuffle bag), and **Back** takes you to the previous one.
- **Quote of the day.** Everyone sees the same quote on the same day. First-time visitors start with it.
- **Deep links.** Every quote has its own URL (`…/dexterquotes/#12`), so shared links open that exact quote.
- **Slide box.** Save favourites, the way Dexter keeps his slides. Stored only in your browser.
- **Search** across all quotes, with highlighted matches.
- **Share** with the native share sheet, copy to clipboard, or post to X.
- **Download as image.** Renders a 1080×1350 card ready for Instagram or Stories.
- **Listen.** Reads the quote aloud with the Web Speech API.
- **Dark and light themes.** Follows your OS setting, with a toggle.
- **Installable and offline.** It's a PWA, so you can add it to your home screen and it works without a connection.
- **Keyboard shortcuts:** <kbd>N</kbd>/<kbd>Space</kbd> new · <kbd>←</kbd> back · <kbd>F</kbd> save · <kbd>C</kbd> copy · <kbd>S</kbd> share · <kbd>I</kbd> image · <kbd>R</kbd> read aloud · <kbd>T</kbd> today · <kbd>/</kbd> search
- **Accessible.** Semantic HTML, a screen-reader live region, visible focus, and reduced-motion support.

No frameworks, no build step, no third-party requests. Plain HTML, CSS and an ES module.

## Add a quote

Quotes live in [`data/quotes.json`](data/quotes.json). Add an entry at the end of the list:

```json
{
  "id": 134,
  "text": "Your quote here.",
  "author": "Dexter Morgan",
  "source": "Dexter, season 1, “Dexter”"
}
```

- Use the **next free `id`** (the validator prints it), and never reuse or renumber existing ones, because links depend on them.
- `author` is whoever says the line, so other characters are welcome.
- `source` is optional: the season and episode for TV lines, or the book title. It appears under the quote and is searchable.

Check your change before opening a PR (GitHub Actions runs the same check):

```bash
node scripts/validate-quotes.mjs
```

## Run locally

The page loads its quotes with `fetch`, so open it through a local server rather than as a `file://`:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000. The offline service worker only registers over HTTPS, so it never caches your local edits.

## Project layout

```
index.html              page markup + SVG icon sprite
css/styles.css          styles (cascade layers, native nesting, light-dark())
js/app.js               app logic (ES module)
data/quotes.json        the quotes
sw.js                   service worker for offline support
manifest.webmanifest    PWA manifest
icons/                  favicon, app icons, social preview image
scripts/                quote validator used by CI
```

When you change any file in the precache list in `sw.js`, bump `VERSION` there so returning visitors get the update.
