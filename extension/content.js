/*
  Scroll Checkpoints. Extension loader for MV3 browsers (Chrome, Firefox).
  Copyright (C) 2026 moon440

  This program is free software: you can redistribute it and/or modify it
  under the terms of the GNU General Public License, version 3. See LICENSE.

  Content scripts have no GM_* APIs, but chrome.storage.local is shared
  across all origins, which gives the cross-site storage the userscript
  expects. This adapter reads the stored blob once, then runs the unmodified
  userscript with GM_* shims wired to that cache. The same
  scroll-checkpoints.user.js file serves both the script managers and the
  extension.
*/
(async () => {
  'use strict';
  const api = globalThis.chrome || globalThis.browser;
  const KEY = 'scrollCheckpoints.v1';
  const cache = {};

  let prefetched = {};
  try {
    prefetched = await api.storage.local.get(KEY);
    if (typeof prefetched[KEY] === 'string') cache[KEY] = prefetched[KEY];
  } catch (e) { /* storage unavailable: script falls back to localStorage */ }

  const GM_getValue = (k, d) => (k in cache ? cache[k] : d);
  const GM_setValue = (k, v) => {
    cache[k] = v;
    try { api.storage.local.set({ [k]: v }); } catch (e) {}
  };
  const GM_registerMenuCommand = () => {}; // panel and hotkeys cover this

  let src;
  try {
    const res = await fetch(api.runtime.getURL('scroll-checkpoints.user.js'));
    src = await res.text();
  } catch (e) {
    return; // resource not readable (e.g. file:// without user opt-in)
  }
  new Function('GM_getValue', 'GM_setValue', 'GM_registerMenuCommand', src)(
    GM_getValue, GM_setValue, GM_registerMenuCommand
  );
})();
