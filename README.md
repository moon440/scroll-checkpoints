# Scroll Checkpoints

Zero-dependency, fully offline userscript that saves scroll-position
checkpoints on any webpage. Works with Violentmonkey, Greasemonkey and
Tampermonkey. MIT licensed.

## What it does

- **Auto-saves** your scroll position per page (throttled, passive listener,
  ~1 write per 400 ms of idle at most — negligible CPU/network, zero).
- **Named checkpoints**: drop as many marks per page as you like (25 kept).
- **Auto-restores** where you left off when you reopen a page.
- **Cross-site list**: one panel shows checkpoints from every site, click to
  jump there and land at the saved spot.
- **Export / import JSON** — back up your checkpoints or sync them between
  machines yourself (git, a gist, a file). Nothing ever leaves your machine
  on its own.

## Browser extension (no script manager needed)

`extension/` is an unpacked MV3 extension for Chrome, Edge, and Firefox.
It runs the same script file through a tiny adapter that shims `GM_getValue`/
`GM_setValue` onto `chrome.storage.local` — so checkpoints are shared across
all sites, offline, with no external dependencies.

Install for local use:

- **Chrome/Edge**: `chrome://extensions` → enable Developer mode →
  "Load unpacked" → select the `extension/` folder. For `file://` pages
  (local PDFs), also enable "Allow access to file URLs" on the extension.
- **Firefox**: `about:debugging#/runtime/this-firefox` → "Load Temporary
  Add-on" → select `extension/manifest.json`. For permanent install, zip the
  folder contents and sign via AMO (self-hosted release is fine too).

## Install (userscript)

One-click install link (works in Violentmonkey, Greasemonkey, Tampermonkey):

```
https://raw.githubusercontent.com/moon440/scroll-checkpoints/main/scroll-checkpoints.user.js
```

Listed below Greasyfork once published (https://greasyfork.org/en/scripts/new):

1. Press "Import a script", paste the raw URL above, or paste the file
   contents directly.
2. Set category, tick the license declaration, submit. Greasemonkey and
   Violentmonkey users then install/search it from the Greasyfork directory.

Manual:

1. Install [Violentmonkey](https://violentmonkey.github.io/) (recommended) or
   Greasemonkey.
2. Open `scroll-checkpoints.user.js` and copy its contents into a new script,
   or drag the file onto the manager icon.
3. Done — no build step, no dependencies, no network access.

## Hotkeys

| Keys          | Action                                  |
|---------------|-----------------------------------------|
| `Alt+Shift+S` | Save checkpoint at current position     |
| `Alt+Shift+R` | Restore last position / newest checkpoint |
| `Alt+Shift+L` | Open/close the checkpoint panel         |

Also available in the extension manager's toolbar menu.

## Storage

- Uses the manager's shared `GM_getValue`/`GM_setValue` storage: one key,
  visible across all sites. Works offline.
- Without GM APIs (`@grant none` setups) it falls back to `localStorage`,
  which is per-origin — each site then only sees its own checkpoints.
- Caps: 25 checkpoints/page, 100 pages, oldest pruned. Typical footprint is
  a few KB of JSON.

## Limitations

- **PDFs**: browser built-in PDF viewers (Chrome PDFium, Firefox native) are
  separate privileged documents — no userscript can reach their scroll
  position. Workaround: open PDFs in an HTML-hosted pdf.js viewer; the script
  tracks it like any page if the viewer scrolls the window. The included
  extension helps with `file://` PDFs opened in HTML viewers, but the native
  PDFium/native viewer itself stays unreachable to page scripts.
- Tracks the **window** scrollbar only. Pages that scroll an inner div
  (some web apps) are out of scope by design — keeps the script tiny and
  cheap.
- Long/virtualized pages: restore retries for ~3 s so late-loading content
  settles; if a page lazily loads infinite content, exact position may drift.
- Positions go stale when page layout changes. Checkpoints store pixels, not
  semantic anchors.

## GitHub

This repo is just:

```
scroll-checkpoints.user.js   the script
extension/                   MV3 extension (manifest + loader + script copy)
README.md                    this file
LICENSE                      MIT
```

Push as-is. Users can install straight from the raw file URL
(Violentmonkey/Tampermonkey auto-detect `.user.js`).
