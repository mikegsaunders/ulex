/* Tooltip.
 *
 * JavaScript because 1.4.13 Content on Hover or Focus asks for three things
 * CSS cannot do: dismissible with Escape without moving focus, hoverable
 * (the pointer can travel onto the tooltip without it closing), and persistent
 * until dismissed rather than on a timer.
 *
 * Opt-in only. The library never transforms [title]: a hidden ::after left
 * behind still counts toward scrollWidth, which is a 1.4.10 reflow failure as
 * well as a 1.4.13 one.
 */
(function () {
  'use strict';

  var GAP = 8;          /* px between anchor and bubble */
  var HIDE_DELAY = 120; /* ms grace so the pointer can reach the bubble */

  var LAYER = 'popover' in HTMLElement.prototype;

  var bubble = null, current = null, hideTimer = null, seq = 0;

  function ensureBubble() {
    if (bubble) return bubble;
    bubble = document.createElement('div');
    bubble.setAttribute('data-ulex-tooltip-bubble', '');
    bubble.setAttribute('role', 'tooltip');
    bubble.hidden = true;
    /* The top layer, so an open dialog or menu cannot cover it. Where popover is
       missing it falls back to the stylesheet's z-index. */
    if (LAYER) bubble.setAttribute('popover', 'manual');
    /* Hoverable: entering the bubble cancels the pending hide. */
    bubble.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    bubble.addEventListener('mouseleave', scheduleHide);
    return bubble;
  }

  /* Positioned by script so it can be clamped inside the viewport. A CSS-only
     tooltip near the right edge is how a page ends up with a permanent
     horizontal scrollbar. */
  function place(anchor) {
    var a = anchor.getBoundingClientRect();
    var b = bubble.getBoundingClientRect();
    var top = a.top - b.height - GAP;
    if (top < GAP) top = a.bottom + GAP;                     /* flip below */
    var left = a.left + (a.width - b.width) / 2;             /* centre */
    var max = document.documentElement.clientWidth - b.width - GAP;
    if (left > max) left = max;
    if (left < GAP) left = GAP;
    /* Physical, because the measurements are: this holds right to left too. */
    bubble.style.top = Math.round(top) + 'px';
    bubble.style.left = Math.round(left) + 'px';
  }

  function show(anchor) {
    var text = anchor.getAttribute('data-ulex-tooltip');
    if (!text) return;
    clearTimeout(hideTimer);
    ensureBubble();
    if (current !== anchor) hide();
    current = anchor;
    /* Inside the anchor's own dialog: a modal makes everything else inert, and
       an inert tooltip cannot be hovered. */
    var host = anchor.closest('dialog') || document.body;
    if (bubble.parentNode !== host) host.appendChild(bubble);
    bubble.textContent = text;
    if (!bubble.id) bubble.id = 'ulex-tooltip-' + (++seq);
    bubble.hidden = false;
    if (LAYER && !bubble.matches(':popover-open')) bubble.showPopover();
    /* Described-by, not labelled-by: a tooltip supplements the control's own
       name, it does not replace it. Added to any description the author gave. */
    var ids = describedBy(anchor);
    if (ids.indexOf(bubble.id) < 0) anchor.setAttribute('aria-describedby', ids.concat(bubble.id).join(' '));
    place(anchor);
  }

  function describedBy(el) {
    return (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  }

  function clearDescribedBy(el) {
    var ids = describedBy(el).filter(function (id) { return id !== bubble.id; });
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  }

  function hide() {
    clearTimeout(hideTimer);
    if (!bubble || bubble.hidden) return;
    if (LAYER && bubble.matches(':popover-open')) bubble.hidePopover();
    bubble.hidden = true;
    if (current) clearDescribedBy(current);
    current = null;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_DELAY);
  }

  /* A control taken off the page sends no mouseout. */
  function settle() {
    if (!current) return;
    if (current.isConnected) place(current); else hide();
  }

  document.addEventListener('mouseover', function (e) {
    if (current && !current.isConnected) hide();
    var t = e.target.closest && e.target.closest('[data-ulex-tooltip]');
    if (t) show(t);
  });
  document.addEventListener('mouseout', function (e) {
    var t = e.target.closest && e.target.closest('[data-ulex-tooltip]');
    if (t && t === current) scheduleHide();
  });
  document.addEventListener('focusin', function (e) {
    var t = e.target.closest && e.target.closest('[data-ulex-tooltip]');
    if (t) show(t);
  });
  document.addEventListener('focusout', function (e) {
    var t = e.target.closest && e.target.closest('[data-ulex-tooltip]');
    if (t && t === current) hide();
  });

  /* Dismissible without moving focus (1.4.13). Escape is spent on the tooltip:
     preventDefault keeps the dialog or menu around it open. */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current) { e.preventDefault(); e.stopPropagation(); hide(); }
  }, true);

  window.addEventListener('scroll', settle, true);
  window.addEventListener('resize', settle);

  window.ulex = window.ulex || {};
  window.ulex.tooltip = { show: show, hide: hide };
})();
