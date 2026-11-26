/**
 * Leetcode Practice Coach — learning retention (weng/.agents/skills/learning-retention).
 * Units: every item in every section counts once, by a stable id:
 *   guide:<slug> (Algo Guides, Cursor AI Guides), session:<slug> (Step-by-step), game:<slug> (Mini games),
 *   lc:<number> (a curated-list problem; the same problem in Blind 75 and NeetCode 150 is one unit).
 * A unit completes only from Mark complete (detail pages) or Mark done (list rows). Opening, scrolling,
 * playing or visiting never completes it (the Recent list still records visits on its own).
 * Breadcrumb: Section > Category > Subcategory ("Algo Guides > LeetCode > Arrays"); list problems: "Lists > <pattern>".
 * State: localStorage algos-retention-v1 = { version: 1, retention: {...} } (this file is its only writer).
 */
(function (global) {
  'use strict';
  var C = global.RetentionCore;
  var doc = global.document;
  if (!C || !doc) return;
  var KEY = 'algos-retention-v1';
  var VERSION = 1;
  var OPTS = { pace: { lessonsPerDay: 1, quizzesPerDay: 0 }, reminderTime: '09:00' };
  var LABELS = { lesson: 'item', lessons: 'items' };
  var HAS = { review: false, reminders: false, recency: false, diary: false };
  var me = doc.currentScript;
  var BASE = (me && me.getAttribute('data-base')) || '';
  var PAGES = { guide: 'guides/view.php?id=', session: 'coaching/session.php?id=', game: 'games/play.php?id=' };

  function readDoc() {
    try {
      var raw = global.localStorage.getItem(KEY);
      var d = raw ? JSON.parse(raw) : null;
      if (!d || typeof d !== 'object' || d.version !== VERSION) return { version: VERSION, retention: null };
      return d;
    } catch (e) { return { version: VERSION, retention: null }; }
  }
  function get() { return C.normalize(readDoc().retention, OPTS); }
  function save(r) {
    var d = readDoc(); d.retention = r;
    try { global.localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }
  function href(p) { return BASE + '/' + p; }
  /** Link back to a unit: its page, or the curated list row for a list problem. */
  function unitHref(id, row) {
    var i = id.indexOf(':');
    var type = id.slice(0, i), slug = id.slice(i + 1);
    if (PAGES[type]) return href(PAGES[type] + encodeURIComponent(slug));
    if (type === 'lc') {
      var pat = row && row.path && row.path[1];
      return href('lists/index.php?list=' + encodeURIComponent((row && row.list) || 'neetcode-150') + (pat ? '&pattern=' + encodeURIComponent(pat) : '') + '#lc-' + slug);
    }
    return null;
  }
  function earn(r) {
    var fresh = C.updateBadges(r, { modulesFinished: 0 });
    if (fresh.length) C.ui.banner('Badge earned: ' + fresh.map(function (b) { return b.name; }).join(', ') + '.');
  }

  /** Detail page (Algo Guide, Cursor AI Guide, Step-by-step, mini game): Mark complete at the end of the page. */
  function initDetail() {
    var m = doc.querySelector('[data-recent-visit]');
    var main = doc.getElementById('main');
    if (!m || !main) return;
    var d;
    try { d = JSON.parse(m.getAttribute('data-recent-visit') || '{}'); } catch (e) { return; }
    if (!d.type || !d.slug) return;
    var cats = (d.categories && d.categories[0]) || [];
    var unit = { id: d.type + ':' + d.slug, title: d.title || d.slug, path: [m.getAttribute('data-rt-section') || ''].concat(cats).filter(Boolean), kind: 'lesson' };
    var box = doc.createElement('section');
    box.id = 'rt-complete';
    box.setAttribute('aria-label', 'Completion');
    box.style.margin = '2rem 0 1rem';
    main.appendChild(box);
    C.ui.renderMarkComplete(box, {
      get: get, save: save, unit: unit, label: 'Mark complete',
      onComplete: function () { var r = get(); earn(r); save(r); }
    });
  }

  /** Curated lists: Mark done on each problem row (lc:<number>, once across both lists). */
  function initLists() {
    var root = doc.querySelector('[data-clist]');
    if (!root) return;
    C.ui.injectStyles();
    var listId = root.getAttribute('data-rt-list') || '';
    Array.prototype.forEach.call(root.querySelectorAll('li[data-rt-unit]'), function (li) { drawRow(li, listId); });
  }
  function drawRow(li, listId) {
    var id = li.getAttribute('data-rt-unit');
    var group = li.closest('[data-rt-group]');
    var titleEl = li.querySelector('.clist-item__title');
    var unit = { id: id, title: titleEl ? titleEl.textContent.trim() : id, path: ['Lists', group ? group.getAttribute('data-rt-group') : ''].filter(Boolean), kind: 'lesson' };
    var holder = li.querySelector('.rt-row-done');
    if (!holder) {
      holder = doc.createElement('span');
      holder.className = 'rt-row-done';
      (li.querySelector('.clist-item__links') || li).appendChild(holder);
    }
    holder.innerHTML = '';
    var done = !!get().completions[id];
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'rt-btn';
    btn.setAttribute('data-rt-mark-complete', id);
    btn.textContent = done ? 'Done again' : 'Mark done';
    btn.setAttribute('aria-label', (done ? 'Mark done again: ' : 'Mark done: ') + unit.title);
    btn.addEventListener('click', function () {
      var r = get();
      C.complete(r, unit, { source: 'button' });
      if (listId) r.completions[id].list = listId;
      earn(r);
      save(r);
      drawRow(li, listId);
    });
    holder.appendChild(btn);
  }





  function boot() {
    initDetail(); initLists();
    
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
