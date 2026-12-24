/* Dropdown.
 *
 * The popover API already gives the top layer, light dismiss, Escape and
 * focus return. This adds the three things it does not:
 *
 *   - arrow-key movement between items, so the menu is one tab stop (2.1.1)
 *   - aria-expanded on the trigger, so the state is announced
 *   - placement that stays inside the viewport (1.4.10)
 *
 * With no script the menu still opens: popovertarget is markup. It simply
 * appears unplaced and without roving focus, which is a degraded menu rather
 * than a broken one.
 */
(function () {
  'use strict';

  if (!('popover' in HTMLElement.prototype)) return;   /* nothing to enhance */

  var GAP = 4;
  /* A menu is a popover with role="menu": no attribute of ulex's own. */
  var MENU = '[popover][role="menu"]';

  function itemsIn(menu) {
    return Array.prototype.filter.call(
      menu.querySelectorAll('[role="menuitem"]'),
      function (el) { return !el.disabled && el.getAttribute('aria-disabled') !== 'true'; });
  }

  /* Several buttons may share one menu: it belongs to the one last pressed. */
  var pressed = {};
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[popovertarget], [commandfor]');
    if (t) pressed[t.getAttribute('popovertarget') || t.getAttribute('commandfor')] = t;
  }, true);

  function triggersFor(menu) {
    var id = CSS.escape(menu.id);
    return document.querySelectorAll('[popovertarget="' + id + '"], [commandfor="' + id + '"]');
  }

  function triggerFor(menu) {
    var t = pressed[menu.id];
    return t && t.isConnected ? t : triggersFor(menu)[0];
  }

  /* Placed below the trigger, flipped above when there is no room, and always
     clamped inside the viewport. The same rule the tooltip follows, for the
     same reason: a control you cannot reach is not a control. */
  function place(menu) {
    var trigger = triggerFor(menu);
    if (!trigger) return;
    var t = trigger.getBoundingClientRect();
    var m = menu.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    var vh = document.documentElement.clientHeight;

    var top = t.bottom + GAP;
    if (top + m.height > vh && t.top - GAP - m.height >= 0) top = t.top - GAP - m.height;
    top = Math.max(GAP, Math.min(top, vh - m.height - GAP));

    var left = t.left;
    left = Math.max(GAP, Math.min(left, vw - m.width - GAP));

    menu.style.top = top + 'px';
    menu.style.left = left + 'px';
  }

  function move(menu, from, delta) {
    var items = itemsIn(menu);
    if (!items.length) return;
    var i = items.indexOf(from);
    var next = i < 0 ? 0 : (i + delta + items.length) % items.length;
    items[next].focus();
  }

  document.addEventListener('toggle', function (e) {
    var menu = e.target;
    if (!menu.matches || !menu.matches(MENU)) return;
    var trigger = triggerFor(menu);
    var open = e.newState === 'open';

    triggersFor(menu).forEach(function (t) {
      t.setAttribute('aria-expanded', open && t === trigger ? 'true' : 'false');
    });
    if (!open) return;

    place(menu);
    var items = itemsIn(menu);
    if (items.length) items[0].focus();
  }, true);

  document.addEventListener('keydown', function (e) {
    var menu = e.target.closest && e.target.closest(MENU);
    if (!menu || e.altKey || e.ctrlKey || e.metaKey) return;

    if (e.key === 'ArrowDown')      { e.preventDefault(); move(menu, e.target, 1); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); move(menu, e.target, -1); }
    else if (e.key === 'Home')      { e.preventDefault(); move(menu, null, 0); }
    else if (e.key === 'End')       { e.preventDefault();
                                      var items = itemsIn(menu);
                                      if (items.length) items[items.length - 1].focus(); }
    else if (e.key === 'Tab')       { menu.hidePopover(); }   /* Tab leaves the menu */
  });

  /* Choosing an item closes the menu. Escape and light dismiss are the
     platform's, and both already return focus to the trigger. */
  document.addEventListener('click', function (e) {
    var item = e.target.closest && e.target.closest('[role="menuitem"]');
    if (!item) return;
    var menu = item.closest(MENU);
    if (menu && menu.matches(':popover-open')) menu.hidePopover();
  });

  /* The menu is in the top layer, so it does not move with the page: keep it
     beside its trigger. */
  function placeOpen() {
    document.querySelectorAll(MENU + ':popover-open').forEach(place);
  }
  addEventListener('resize', placeOpen);
  addEventListener('scroll', placeOpen, true);
})();
