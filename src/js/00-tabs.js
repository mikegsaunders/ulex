/* Tabs.
 *
 * Progressive: with no script every panel stays visible under its tab, so the
 * content is whole even when this never runs. Nothing is hidden in the markup.
 *
 * State is ARIA throughout -- aria-selected on the tab, [hidden] on the panel.
 * The script sets no class of its own and invents no attribute, so the styling
 * hook and the announcement are always the same thing.
 */
(function () {
  'use strict';

  var SYNC_PREFIX = 'ulex:tabs:';

  /* A group is one tablist: its tabs, and the panels they name through
     aria-controls. The list carries data-ulex-tabs-sync when it has one. */
  function tabsIn(list) {
    var root = list;
    var tabs = Array.prototype.filter.call(
      list.querySelectorAll('[role="tab"]'),
      function (t) { return t.closest('[role="tablist"]') === list; });
    if (!tabs.length) return null;
    return { root: root, list: list, tabs: tabs };
  }

  function usable(tab) { return !tab.disabled && tab.getAttribute('aria-disabled') !== 'true'; }

  function panelFor(tab) {
    var id = tab.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  /* Tabs are matched across synced groups by their visible label, which is how
     an author would expect "Python" to line up with "Python". An explicit
     data-ulex-tab-key wins where the labels differ. */
  function keyOf(tab) {
    return (tab.getAttribute('data-ulex-tab-key') ||
            tab.textContent || '').trim().toLowerCase();
  }

  function store(name, key) {
    try { localStorage.setItem(SYNC_PREFIX + name, key); } catch (e) { /* private mode */ }
  }
  function recall(name) {
    try { return localStorage.getItem(SYNC_PREFIX + name); } catch (e) { return null; }
  }

  function select(group, tab, opts) {
    opts = opts || {};
    group.tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      /* Roving tabindex: the group is one tab stop, arrows move within it. */
      t.tabIndex = on ? 0 : -1;
      var panel = panelFor(t);
      if (panel) panel.hidden = !on;
    });
    if (opts.focus) tab.focus();

    var sync = group.root.getAttribute('data-ulex-tabs-sync');
    if (sync && !opts.fromSync) {
      store(sync, keyOf(tab));
      document.querySelectorAll('[data-ulex-tabs-sync="' + sync + '"]').forEach(function (other) {
        if (other === group.root) return;
        var g = tabsIn(other);
        if (!g) return;
        var match = g.tabs.filter(function (t) { return usable(t) && keyOf(t) === keyOf(tab); })[0];
        if (match) select(g, match, { fromSync: true });
      });
    }
  }

  function init(root) {
    var group = tabsIn(root);
    if (!group || root.ulexTabs) return;
    root.ulexTabs = true;

    var sync = root.getAttribute('data-ulex-tabs-sync');
    var remembered = sync ? recall(sync) : null;
    var initial =
      (remembered && group.tabs.filter(function (t) { return usable(t) && keyOf(t) === remembered; })[0]) ||
      group.tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] ||
      group.tabs.filter(usable)[0] || group.tabs[0];

    select(group, initial, { fromSync: true });

    /* The tabs are looked up each time, so one added later works too. */
    root.addEventListener('click', function (e) {
      var tab = e.target.closest('[role="tab"]'), group = tabsIn(root);
      if (tab && group && group.tabs.indexOf(tab) !== -1 && usable(tab)) select(group, tab, { focus: true });
    });

    root.addEventListener('keydown', function (e) {
      /* With a modifier it is the browser's: Alt+Left goes back a page. */
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var group = tabsIn(root);
      var tabs = group ? group.tabs.filter(usable) : [];
      var i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      var rtl = getComputedStyle(root).direction === 'rtl';
      var next = null;
      if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
      else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      select(group, tabs[next], { focus: true });
    });
  }

  function boot() { document.querySelectorAll('[role="tablist"]').forEach(init); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }

  window.ulex = window.ulex || {};
  window.ulex.tabs = { init: init };
})();
