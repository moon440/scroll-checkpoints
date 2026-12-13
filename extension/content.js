/*
  Scroll Checkpoints — extension loader (MV3, Chrome + Firefox).

  Content scripts have no GM_* APIs, but chrome.storage.local is shared
  across all origins — exactly the cross-site storage the userscript wants.
  This adapter prefetches the store into a sync cache, then runs the
  unmodified userscript with GM_* shims wired to that cache. One file
  (scroll-checkpoints.user.js) serves script and extension alike.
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
  const GM_registerMenuCommand = () => {}; // panel + hotkeys already cover it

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
