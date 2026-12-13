# Scroll Checkpoints

Save and restore scroll positions on any webpage. No dependencies, works
offline. Ships as a userscript (Violentmonkey, Greasemonkey, Tampermonkey)
and as an unpacked MV3 extension (Chrome, Edge, Firefox).

Licensed under GPL-3.0-or-later. See LICENSE.

## Features

- Auto-saves your scroll position per page. One passive scroll listener,
  sampled once per second, writes debounced by 400 ms. No network access.
- Named checkpoints, up to 25 per page.
- Auto-restores your position when a page reopens.
- One panel lists checkpoints from every site. Click an entry to navigate
  there and land at the saved spot.
- Export/import as JSON, so you can back checkpoints up or move them between
  machines yourself. Nothing is uploaded anywhere automatically.

## Install (userscript)

Direct install link, works in Violentmonkey, Greasemonkey and Tampermonkey:

```
https://raw.githubusercontent.com/moon440/scroll-checkpoints/main/scroll-checkpoints.user.js
```

Greasyfork listing (the directory both Greasemonkey and Violentmonkey import
from; Violentmonkey has no separate script repository of its own):

```
https://greasyfork.org/en/scripts/new
```

Press "Import a script", paste the raw URL above, submit.

Manual install:

1. Install [Violentmonkey](https://violentmonkey.github.io/) or Greasemonkey.
2. Open `scroll-checkpoints.user.js`, copy its contents into a new script,
   or drag the file onto the manager icon.
3. No build step, no dependencies, no network access.

## Install (extension)

`extension/` is an unpacked MV3 extension. It runs the same script file
through a loader (`content.js`) that shims `GM_getValue` and `GM_setValue`
onto `chrome.storage.local`, so checkpoints are shared across all sites
while staying on your machine.

- Chrome/Edge: `chrome://extensions`, enable Developer mode, "Load unpacked",
  select the `extension/` folder. For local PDFs and other `file://` pages,
  also enable "Allow access to file URLs" on the extension.
- Firefox: `about:debugging#/runtime/this-firefox`, "Load Temporary Add-on",
  select `extension/manifest.json`. For a permanent install, zip the folder
  contents and sign it through AMO, or distribute it unsigned in Developer
  Edition/ESR.

## Hotkeys

| Keys          | Action                                        |
|---------------|-----------------------------------------------|
| `Alt+Shift+S` | Save checkpoint at current position           |
| `Alt+Shift+R` | Restore last position or newest checkpoint    |
| `Alt+Shift+L` | Open/close the checkpoint panel               |

The extension manager's toolbar menu has the same actions.

## Storage

- With a script manager, data lives in the manager's shared `GM_*` storage:
  one key, visible across all sites, offline.
- Without GM APIs (for example `@grant none`) it falls back to
  `localStorage`, which is per-origin. Each site then only sees its own
  checkpoints.
- The extension uses `chrome.storage.local`, shared across origins.
- Caps: 25 checkpoints per page, 100 pages, oldest entries pruned. Typical
  footprint is a few KB of JSON under the key `scrollCheckpoints.v1`.

## Limitations

- Built-in PDF viewers (Chrome PDFium, Firefox native) are separate
  privileged documents. No page script can read their scroll position.
  PDFs rendered inside a web page, for example through pdf.js, work as long
  as the viewer scrolls the window.
- Tracks the window scrollbar only. Pages that scroll an inner container,
  common in some web apps, are out of scope by design.
- Long or virtualized pages: restore retries for about 3 s so late-loading
  content settles. On lazily loaded infinite feeds the exact position may
  drift.
- Positions are pixel offsets. If a page changes its layout, an old
  checkpoint can point somewhere unintended.

## Repository layout

```
scroll-checkpoints.user.js   the userscript
extension/                   MV3 extension (manifest, loader, script copy)
LICENSE                      GPL-3.0-or-later full text
README.md
```

## License

GPL-3.0-or-later. If you ship a modified version, keep it open under the
same license.
