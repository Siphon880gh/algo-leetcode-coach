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
  var HAS = { review: false, reminders: true, recency: true, diary: true };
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
      onComplete: function () { var r = get(); earn(r); save(r); refresh(); }
    });
  }
  function refresh() { if (C.ui.refreshChrome) C.ui.refreshChrome(); }

  /** Curated lists: Mark done on each problem row (lc:<number>, once across both lists). */
  function initLists() {
    var root = doc.querySelector('[data-clist]');
    if (!root) return;
    C.ui.injectStyles();
    var listId = root.getAttribute('data-rt-list') || '';
    Array.prototype.forEach.call(root.querySelectorAll('li[data-rt-unit]'), function (li) { drawRow(li, listId); });
    decorateLists();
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
      decorateLists();
      refresh();
    });
    holder.appendChild(btn);
  }

  /** Home: today vs pace, streak, Continue, forecasts over the curated lists, diary link and reminder opt-in. */
  function initHome() {
    var sec = doc.getElementById('rt-home');
    if (!sec) return;
    C.ui.renderHome(sec, homeCfg());
  }

  /**
   * The curated-list catalog (home page JSON). Saved to CAT_KEY so the corner sheet and the welcome
   * popover can show pace and Continue on every page.
   */
  var CAT_KEY = 'algos-retention-cat-v1';
  function catalogData() {
    var catEl = doc.getElementById('rt-catalog');
    if (!catEl) { try { return JSON.parse(global.localStorage.getItem(CAT_KEY) || 'null') || { lists: [], order: [], where: {} }; } catch (e) { return { lists: [], order: [], where: {} }; } }
    var cat = { lists: [] };
    try { cat = JSON.parse(catEl.textContent || '{}') || cat; } catch (e) {}
    var lists = cat.lists || [];
    var order = [], where = {};
    // NeetCode 150 first (it holds most of Blind 75), then anything only in the other lists.
    lists.slice().sort(function (a, b) { return (b.items || []).length - (a.items || []).length; }).forEach(function (l) {
      (l.items || []).forEach(function (it) {
        var id = 'lc:' + it.n;
        if (where[id]) return;
        where[id] = { list: l.id, title: it.title, path: ['Lists', it.pattern] };
        order.push(id);
      });
    });
    var data = { lists: lists.map(function (l) { return { id: l.id, name: l.name, ids: (l.items || []).map(function (it) { return 'lc:' + it.n; }) }; }), order: order, where: where };
    try { global.localStorage.setItem(CAT_KEY, JSON.stringify(data)); } catch (e) { /* private mode */ }
    return data;
  }
  /** One cfg for the home card, the welcome popover and the corner progress sheet. */
  function homeCfg() {
    var data = catalogData();
    var r = get();
    var nextId = C.nextUnit(r, data.order || []);
    var next = nextId ? data.where[nextId] : null;
    var modules = (data.lists || []).map(function (l) {
      var left = l.ids.filter(function (id) { return !r.completions[id]; }).length;
      return { title: l.name, total: l.ids.length, remaining: left, href: href('lists/index.php?list=' + encodeURIComponent(l.id)) };
    });
    return {
      get: get, save: save, labels: LABELS, quizGoal: false, title: 'Leetcode Practice Coach',
      theme: { surface: 'var(--panel)', ink: 'var(--ink)', heading: 'var(--ink)', muted: 'var(--ink-muted)', line: 'var(--panel-edge)', accent: 'var(--accent)', accentInk: 'var(--accent-ink)', accentSoft: 'color-mix(in srgb, var(--accent) 14%, transparent)', radius: '6px', font: 'var(--font-sans)' },
      highlight: { cards: 'li.content-tile:has([data-rt-unit]), li.clist-item[data-rt-unit]', idOf: function (li) { var u = li.hasAttribute('data-rt-unit') ? li : li.querySelector('[data-rt-unit]'); return u ? u.getAttribute('data-rt-unit') : null; } },
      continueHref: next ? unitHref(nextId, next) : null, continueTitle: next ? next.title : '',
      modules: modules, dueReviews: 0, reviewHref: null,
      diaryHref: HAS.diary ? href('diary.php') : null, stale: staleFrom(r), badges: true,
      onReminder: function () { if (HAS.reminders) schedule(); }
    };
  }
  /** Section > Category groups untouched for 14+ days (totals are large, so "not finished" is assumed). */
  function staleFrom(r) {
    var last = {};
    Object.keys(r.completions).forEach(function (id) {
      var c = r.completions[id];
      var key = (c.path || []).slice(0, 2).join(' > ');
      if (key && (!last[key] || new Date(c.completedAt) > new Date(last[key]))) last[key] = c.completedAt;
    });
    return Object.keys(last).map(function (k) { return { key: k, days: C.daysAgo(last[k]).days }; })
      .filter(function (x) { return x.days >= 14; })
      .sort(function (a, b) { return b.days - a.days; });
  }

  /** Opt-in reminder while a tab is open; permission is only asked from the Enable reminders button. */
  function schedule() {
    C.ui.scheduleReminder({ get: get, save: save, title: 'Leetcode Practice Coach', body: 'Time for today\u2019s item.', href: href('index.php') });
  }

  /**
   * Category recency from completions whose breadcrumb starts with the key; totals come from the page
   * (data-rt-total), since one category can hold thousands of items.
   */
  function recencyFor(r, nodes) {
    var out = {};
    Array.prototype.forEach.call(nodes, function (n) {
      var key = n.getAttribute('data-rt-cat');
      if (!key || out[key]) return;
      var parts = key.split(' > ');
      var done = 0, lastAt = null;
      Object.keys(r.completions).forEach(function (id) {
        var c = r.completions[id], p = c.path || [];
        for (var i = 0; i < parts.length; i++) if ((p[i] || '').toLowerCase() !== parts[i].toLowerCase()) return;
        done++;
        if (!lastAt || new Date(c.completedAt) > new Date(lastAt)) lastAt = c.completedAt;
      });
      if (!done) return;
      out[key] = { done: done, total: Math.max(done, Number(n.getAttribute('data-rt-total') || 0)), lastAt: lastAt, ago: C.daysAgo(lastAt) };
    });
    return out;
  }
  /** Browse pages: a days-ago badge on each completed tile, recency on the heading and category options. */
  function initBrowse() {
    var root = doc.querySelector('.browse');
    if (!root) return;
    C.ui.injectStyles();
    var paint = function () { var r = get(); C.ui.decorate(root, r, recencyFor(r, root.querySelectorAll('[data-rt-cat]'))); };
    paint();
    var tiles = root.querySelector('.content-tiles');
    if (tiles && global.MutationObserver) {
      var t = null;
      new MutationObserver(function (muts) {
        // Ignore our own badge insertions; repaint only when tiles arrive.
        var added = muts.some(function (m) { return Array.prototype.some.call(m.addedNodes, function (x) { return x.nodeType === 1 && x.matches && x.matches('li'); }); });
        if (!added) return;
        clearTimeout(t);
        t = setTimeout(paint, 50);
      }).observe(tiles, { childList: true });
    }
  }
  /** Detail page: days-ago next to the title when done, and the category's recency after the breadcrumb. */
  function initDetailRecency() {
    var m = doc.querySelector('[data-recent-visit]');
    var crumb = doc.querySelector('.problem-head__crumb .crumb');
    if (!m || !crumb) return;
    var d;
    try { d = JSON.parse(m.getAttribute('data-recent-visit') || '{}'); } catch (e) { return; }
    var cats = (d.categories && d.categories[0]) || [];
    var key = [m.getAttribute('data-rt-section') || ''].concat(cats).filter(Boolean).join(' > ');
    var span = doc.createElement('span');
    span.setAttribute('data-rt-cat', key);
    crumb.appendChild(span);
    var r = get();
    C.ui.decorate(crumb, r, recencyFor(r, [span]));
    var badge = span.querySelector('.rt-cat');
    if (badge) badge.firstChild.textContent = 'in this category: ' + recencyFor(r, [span])[key].done + ' done ';
  }
  /** Lists page: days-ago on completed problems and done/total + recency on each pattern heading. */
  function decorateLists() {
    var root = doc.querySelector('[data-clist]');
    if (!root) return;
    var r = get();
    Array.prototype.forEach.call(root.querySelectorAll('[data-rt-group]'), function (g) {
      var rows = g.querySelectorAll('li[data-rt-unit]');
      var done = 0, lastAt = null;
      Array.prototype.forEach.call(rows, function (li) {
        var c = r.completions[li.getAttribute('data-rt-unit')];
        var t = li.querySelector('.clist-item__title');
        var old = t && t.querySelector('.rt-ago');
        if (old) old.remove();
        if (!c) return;
        done++;
        if (!lastAt || new Date(c.completedAt) > new Date(lastAt)) lastAt = c.completedAt;
        if (t) t.appendChild(C.ui.agoBadge(c.completedAt));
      });
      var h = g.querySelector('.clist-group__title');
      var oldCat = h && h.querySelector('.rt-cat');
      if (oldCat) oldCat.remove();
      if (h && done) h.appendChild(C.ui.catBadge({ done: done, total: rows.length, lastAt: lastAt, ago: C.daysAgo(lastAt) }));
    });
  }

  /** Diary page: completed items newest first by day, filter by category, breadcrumb and days-ago; last done per section. */
  function initDiary() {
    var el = doc.getElementById('rt-diary');
    if (!el) return;
    var r = get();
    var sections = {};
    Object.keys(r.completions).forEach(function (id) {
      var c = r.completions[id], s = (c.path || [])[0];
      if (!s) return;
      var x = sections[s] || (sections[s] = { done: 0, lastAt: null });
      x.done++;
      if (!x.lastAt || new Date(c.completedAt) > new Date(x.lastAt)) x.lastAt = c.completedAt;
    });
    var sum = doc.getElementById('rt-diary-sections');
    if (sum) {
      sum.innerHTML = '';
      Object.keys(sections).sort().forEach(function (k) {
        var li = doc.createElement('li');
        li.setAttribute('data-rt-section-row', k);
        li.appendChild(doc.createTextNode(k + ': ' + sections[k].done + ' done, last '));
        li.appendChild(C.ui.agoBadge(sections[k].lastAt));
        sum.appendChild(li);
      });
      sum.hidden = !Object.keys(sections).length;
    }
    C.ui.renderDiary(el, {
      get: get,
      hrefFor: function (id, row) {
        var c = r.completions[id];
        return unitHref(id, { path: row.path, list: c && c.list });
      },
      emptyText: 'Nothing completed yet. Use Mark complete at the end of a guide, game or Step-by-step, or Mark done on a list problem.'
    });
  }

  function boot() {
    initDetail(); initLists();
    initHome(); schedule(); initBrowse(); initDetailRecency(); initDiary();
    if (C.ui.mountChrome) C.ui.mountChrome(homeCfg);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
