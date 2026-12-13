// ==UserScript==
// @name         Scroll Checkpoints
// @namespace    https://github.com/moon440/scroll-checkpoints
// @version      1.0.0
// @description  Save and restore scroll-position checkpoints on any webpage. Offline, no dependencies, minimal resource use.
// @author       moon440
// @license      GPL-3.0-or-later
// @match        *://*/*
// @match        file://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// @noframes
// ==/UserScript==

/*
  Scroll Checkpoints. A userscript with no dependencies.
  Copyright (C) 2026 moon440

  This program is free software: you can redistribute it and/or modify it
  under the terms of the GNU General Public License, version 3. See LICENSE.

  Storage: uses the manager's shared GM_* storage when available, so the
  checkpoint list covers all sites. Falls back to localStorage when the
  script runs with @grant none. That fallback is per-origin, so each site
  only sees its own checkpoints.

  Hotkeys:
    Alt+Shift+S  save a checkpoint at the current position (auto-named)
    Alt+Shift+R  restore the last saved position or newest checkpoint
    Alt+Shift+L  open/close the checkpoint panel
  Also available from the extension manager's menu.
*/

(function () {
  'use strict';
  if (window.top !== window) return;

  var STORE = 'scrollCheckpoints.v1'; // single storage key
  var MAX_PER_PAGE = 25;   // checkpoints kept per page
  var MAX_PAGES = 100;     // pages kept overall (oldest pruned)
  var AUTOSAVE_MS = 1000;  // how often scroll position is sampled

  var HAS_GM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

  // ---------- storage ----------
  function defaults() {
    return { v: 1, s: { autoSave: true, autoRestore: true }, a: {}, c: {}, p: null };
  }
  function load() {
    var raw = null;
    try { raw = HAS_GM ? GM_getValue(STORE, null) : localStorage.getItem(STORE); } catch (e) {}
    if (!raw) return defaults();
    try {
      var d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || d.v !== 1) return defaults();
      if (!d.s) d.s = defaults().s;
      if (!d.a) d.a = {};
      if (!d.c) d.c = {};
      return d;
    } catch (e) { return defaults(); }
  }
  var data = load();

  var flushTimer = null;
  function flush(now) {
    var json = JSON.stringify(data);
    var write = function () {
      try {
        if (HAS_GM) GM_setValue(STORE, json);
        else localStorage.setItem(STORE, json);
      } catch (e) {}
    };
    if (now) { if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; } write(); return; }
    if (flushTimer) return;
    flushTimer = setTimeout(function () { flushTimer = null; write(); }, 400);
  }
  window.addEventListener('pagehide', function () { flush(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flush(true);
  });

  // ---------- page identity ----------
  function cleanUrl() { return location.href.split('#')[0]; }
  function pageKey() { return location.origin + '|' + location.pathname + '|' + location.search; }

  function prune() {
    var keys = Object.keys(data.c);
    if (keys.length <= MAX_PAGES) return;
    keys.sort(function (a, b) {
      return newestOf(b) - newestOf(a);
    });
    for (var i = MAX_PAGES; i < keys.length; i++) {
      delete data.c[keys[i]];
      delete data.a[keys[i]];
    }
  }
  function newestOf(key) {
    var list = data.c[key] || [];
    var best = 0;
    for (var i = 0; i < list.length; i++) if (list[i].t > best) best = list[i].t;
    if (data.a[key] && data.a[key].t > best) best = data.a[key].t;
    return best;
  }

  // ---------- checkpoints ----------
  function saveCheckpoint(name) {
    var key = pageKey();
    var list = data.c[key] || (data.c[key] = []);
    var cp = {
      id: Date.now() + '-' + Math.floor(Math.random() * 1e6),
      name: (name && name.trim()) || (fmtTime(Date.now()) + ' @ ' + Math.round(window.scrollY)),
      y: Math.round(window.scrollY),
      t: Date.now(),
      u: cleanUrl()
    };
    list.push(cp);
    if (list.length > MAX_PER_PAGE) list.splice(0, list.length - MAX_PER_PAGE);
    prune();
    flush();
    toast('Checkpoint saved: ' + cp.name);
    return cp;
  }

  // ---------- restore ----------
  var userMoved = false;
  function markUserMoved(e) {
    if (e && e.target && e.target.closest && e.target.closest('#scpx-panel')) return;
    userMoved = true;
  }
  window.addEventListener('wheel', markUserMoved, { passive: true });
  window.addEventListener('touchstart', markUserMoved, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) !== -1) {
      markUserMoved(e);
    }
  });

  function restoreTo(y, label) {
    userMoved = false;
    var delays = [0, 150, 350, 700, 1200, 2000, 3000];
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var i = 0;
    function step() {
      if (userMoved || i >= delays.length) return;
      window.scrollTo(0, y);
      i++;
      if (i < delays.length) setTimeout(step, delays[i] - delays[i - 1]);
    }
    step();
    if (label) toast('Restored: ' + label);
    void max;
  }

  function restoreAuto() {
    var key = pageKey();
    var list = data.c[key] || [];
    if (data.p && data.p.k === key) {          // cross-site jump from the panel
      var y = data.p.y;
      data.p = null;
      flush();
      restoreTo(y, 'checkpoint');
      return;
    }
    if (!data.s.autoRestore) return;
    var auto = data.a[key];
    if (auto && auto.y > 4) {
      restoreTo(auto.y, 'last position');
    } else if (list.length) {
      var last = list[list.length - 1];
      restoreTo(last.y, last.name);
    }
  }

  // ---------- autosave (throttled, passive) ----------
  var lastSample = 0;
  function sample() {
    if (!data.s.autoSave) return;
    var now = Date.now();
    if (now - lastSample < AUTOSAVE_MS) return;
    lastSample = now;
    var key = pageKey();
    var prev = data.a[key];
    if (prev && Math.abs(prev.y - window.scrollY) < 4) return;
    data.a[key] = { y: Math.round(window.scrollY), t: now, u: cleanUrl() };
    flush();
  }
  window.addEventListener('scroll', sample, { passive: true });

  // ---------- UI ----------
  function fmtTime(t) {
    var d = new Date(t);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' +
           d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.setAttribute('role', 'status');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);' +
        'z-index:2147483647;background:#111;color:#eee;padding:6px 14px;border-radius:6px;' +
        'font:13px/1.4 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.4);pointer-events:none;';
      document.documentElement.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.display = '';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.style.display = 'none'; }, 1800);
  }

  var panel = null;
  function buildStyle() {
    if (document.getElementById('scpx-style')) return;
    var st = document.createElement('style');
    st.id = 'scpx-style';
    st.textContent =
      '#scpx-panel{position:fixed;top:12px;right:12px;width:320px;max-height:80vh;overflow:auto;' +
      'z-index:2147483646;background:#18181b;color:#e4e4e7;border:1px solid #3f3f46;border-radius:10px;' +
      'font:13px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5);padding:10px 12px;}' +
      '#scpx-panel h3{margin:0 0 6px;font-size:14px;}' +
      '#scpx-panel .scpx-row{display:flex;gap:6px;margin:4px 0;align-items:center;}' +
      '#scpx-panel button{cursor:pointer;background:#27272a;color:#e4e4e7;border:1px solid #52525b;' +
      'border-radius:6px;padding:2px 8px;font:inherit;}' +
      '#scpx-panel button:hover{background:#3f3f46;}' +
      '#scpx-panel input[type=text]{flex:1;background:#101012;color:#e4e4e7;border:1px solid #52525b;' +
      'border-radius:6px;padding:3px 7px;font:inherit;min-width:0;}' +
      '#scpx-panel .scpx-cp{cursor:pointer;flex:1;text-align:left;white-space:nowrap;overflow:hidden;' +
      'text-overflow:ellipsis;}' +
      '#scpx-panel .scpx-meta{color:#a1a1aa;font-size:11px;}' +
      '#scpx-panel .scpx-sep{border-top:1px solid #3f3f46;margin:8px 0;}' +
      '#scpx-panel label{display:flex;gap:6px;align-items:center;}';
    document.documentElement.appendChild(st);
  }

  function openPanel() {
    if (panel) { renderPanel(); return; }
    buildStyle();
    panel = document.createElement('div');
    panel.id = 'scpx-panel';
    document.documentElement.appendChild(panel);
    renderPanel();
  }
  function closePanel() {
    if (panel) { panel.remove(); panel = null; }
  }
  function togglePanel() { panel ? closePanel() : openPanel(); }

  function renderPanel() {
    if (!panel) return;
    panel.textContent = '';
    var key = pageKey();

    var head = document.createElement('h3');
    head.textContent = 'Scroll Checkpoints';
    panel.appendChild(head);

    // save row
    var row = document.createElement('div');
    row.className = 'scpx-row';
    var nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.placeholder = 'name (optional)';
    var saveBtn = document.createElement('button');
    saveBtn.textContent = 'Save here';
    saveBtn.addEventListener('click', function () {
      saveCheckpoint(nameIn.value);
      renderPanel();
    });
    nameIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { saveCheckpoint(nameIn.value); renderPanel(); }
      e.stopPropagation();
    });
    row.appendChild(nameIn);
    row.appendChild(saveBtn);
    panel.appendChild(row);

    // settings
    var settings = document.createElement('div');
    settings.className = 'scpx-row';
    settings.appendChild(mkToggle('Auto-save', 'autoSave'));
    settings.appendChild(mkToggle('Auto-restore', 'autoRestore'));
    panel.appendChild(settings);

    panel.appendChild(mkSep());
    panel.appendChild(mkSectionLabel('This page'));
    var auto = data.a[key];
    if (auto) panel.appendChild(mkRow('(auto-save) ' + fmtTime(auto.t), auto.y, auto, false));
    var list = (data.c[key] || []).slice().reverse();
    if (!list.length && !auto) panel.appendChild(mkEmpty('none yet'));
    for (var i = 0; i < list.length; i++) panel.appendChild(mkRow(list[i].name, list[i].y, list[i], true));

    // other pages
    var others = Object.keys(data.c).filter(function (k) { return k !== key; })
      .sort(function (a, b) { return newestOf(b) - newestOf(a); }).slice(0, 15);
    var otherAuto = Object.keys(data.a).filter(function (k) {
      return k !== key && !data.c[k];
    }).sort(function (a, b) { return data.a[b].t - data.a[a].t; }).slice(0, 8);
    if (others.length || otherAuto.length) {
      panel.appendChild(mkSep());
      panel.appendChild(mkSectionLabel('Other pages (click to jump)'));
      others.forEach(function (k) {
        var cp = data.c[k][data.c[k].length - 1];
        panel.appendChild(mkRow(shortUrl(cp.u), cp.y, cp, true, true));
      });
      otherAuto.forEach(function (k) {
        var a = data.a[k];
        panel.appendChild(mkRow(shortUrl(a.u) + ' (auto)', a.y, a, false, true));
      });
    }

    // footer
    panel.appendChild(mkSep());
    var foot = document.createElement('div');
    foot.className = 'scpx-row';
    var exp = document.createElement('button');
    exp.textContent = 'Export JSON';
    exp.addEventListener('click', exportJson);
    var imp = document.createElement('button');
    imp.textContent = 'Import JSON';
    imp.addEventListener('click', importJson);
    var clr = document.createElement('button');
    clr.textContent = 'Clear this page';
    clr.addEventListener('click', function () {
      delete data.c[key]; delete data.a[key];
      flush(true); renderPanel();
    });
    var close = document.createElement('button');
    close.textContent = 'Close';
    close.addEventListener('click', closePanel);
    foot.appendChild(exp); foot.appendChild(imp); foot.appendChild(clr); foot.appendChild(close);
    panel.appendChild(foot);
  }

  function mkToggle(label, prop) {
    var l = document.createElement('label');
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!data.s[prop];
    cb.addEventListener('change', function () { data.s[prop] = cb.checked; flush(); });
    l.appendChild(cb);
    l.appendChild(document.createTextNode(label));
    return l;
  }
  function mkSep() { var d = document.createElement('div'); d.className = 'scpx-sep'; return d; }
  function mkSectionLabel(t) {
    var d = document.createElement('div'); d.className = 'scpx-meta'; d.textContent = t; return d;
  }
  function mkEmpty(t) {
    var d = document.createElement('div'); d.className = 'scpx-meta'; d.textContent = t; return d;
  }
  function shortUrl(u) {
    try { var x = new URL(u); return x.hostname + x.pathname.slice(0, 28); } catch (e) { return u.slice(0, 40); }
  }

  // one row: [restore] name [delete]
  function mkRow(label, y, entry, isCp, jump) {
    var row = document.createElement('div');
    row.className = 'scpx-row';
    var btn = document.createElement('button');
    btn.className = 'scpx-cp';
    btn.textContent = label;
    btn.title = 'Scroll to ' + y + 'px';
    btn.addEventListener('click', function () {
      if (jump && entry.u && cleanUrl() !== entry.u) {
        data.p = { k: pageKeyOf(entry.u), y: entry.y };
        flush(true);
        window.location.href = entry.u;
      } else {
        restoreTo(entry.y, label);
      }
    });
    row.appendChild(btn);
    var meta = document.createElement('span');
    meta.className = 'scpx-meta';
    meta.textContent = y + 'px';
    row.appendChild(meta);
    if (isCp) {
      var del = document.createElement('button');
      del.textContent = '×';
      del.title = 'Delete checkpoint';
      del.addEventListener('click', function () {
        var key = pageKeyOf(entry.u);
        var list = data.c[key] || [];
        data.c[key] = list.filter(function (c) { return c.id !== entry.id; });
        if (!data.c[key].length) delete data.c[key];
        flush(); renderPanel();
      });
      row.appendChild(del);
    }
    return row;
  }
  function pageKeyOf(url) {
    try {
      var u = new URL(url, cleanUrl());
      return u.origin + '|' + u.pathname + '|' + u.search;
    } catch (e) { return pageKey(); }
  }

  // ---------- export / import ----------
  function exportJson() {
    var json = JSON.stringify(data, null, 1);
    var ta = document.createElement('textarea');
    ta.value = json;
    ta.style.cssText = 'position:fixed;top:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    toast(ok ? 'JSON copied to clipboard' : 'Copy failed. Storage key: ' + STORE);
  }
  function importJson() {
    var raw = window.prompt('Paste exported JSON:');
    if (!raw) return;
    try {
      var d = JSON.parse(raw);
      if (!d || d.v !== 1 || !d.c) throw new Error('bad format');
      data = d;
      flush(true);
      renderPanel();
      toast('Imported ' + Object.keys(d.c).length + ' page(s)');
    } catch (e) { toast('Import failed: ' + e.message); }
  }

  // ---------- hotkeys ----------
  window.addEventListener('keydown', function (e) {
    if (!(e.altKey && e.shiftKey)) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.code === 'KeyS') { e.preventDefault(); saveCheckpoint(); if (panel) renderPanel(); }
    else if (e.code === 'KeyR') {
      e.preventDefault();
      var list = data.c[pageKey()] || [];
      var auto = data.a[pageKey()];
      if (auto) restoreTo(auto.y, 'last position');
      else if (list.length) restoreTo(list[list.length - 1].y, list[list.length - 1].name);
      else toast('Nothing to restore here');
    }
    else if (e.code === 'KeyL') { e.preventDefault(); togglePanel(); }
  }, true);

  // ---------- manager menu ----------
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Save checkpoint here', function () { saveCheckpoint(); });
    GM_registerMenuCommand('Show checkpoints', togglePanel);
    GM_registerMenuCommand('Toggle auto-restore', function () {
      data.s.autoRestore = !data.s.autoRestore;
      flush(true);
      toast('Auto-restore: ' + (data.s.autoRestore ? 'ON' : 'OFF'));
    });
  }

  restoreAuto();
})();
