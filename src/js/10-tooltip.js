/* Tooltip.
 *
 * JavaScript because 1.4.13 Content on Hover or Focus asks for three things
 * CSS cannot do: dismissible with Escape without moving focus, hoverable
 * (the pointer can travel onto the tooltip without it closing), and persistent
 * until dismissed rather than on a timer.
 *
 * Opt-in only. The library never transforms [title]: oat does, and the hidden
 * ::after it leaves behind still counts toward scrollWidth, which is a 1.4.10
 * reflow failure as well as a 1.4.13 one.
 */
(function () {
  'use strict';

  var GAP = 8;          /* px between anchor and bubble */
  var HIDE_DELAY = 120; /* ms grace so the pointer can reach the bubble */

  var bubble = null, current = null, hideTimer = null, seq = 0;

  function ensureBubble() {
    if (bubble) return bubble;
    bubble = document.createElement('div');
    bubble.setAttribute('data-ulex-tooltip-bubble', '');
    bubble.setAttribute('role', 'tooltip');
    bubble.hidden = true;
    /* Hoverable: entering the bubble cancels the pending hide. */
    bubble.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    bubble.addEventListener('mouseleave', scheduleHide);
    document.body.appendChild(bubble);
    return bubble;
  }

  /* Positioned by script so it can be clamped inside the viewport. A CSS-only
     tooltip near the right edge is exactly how oat ends up with a permanent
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
    bubble.style.insetBlockStart = Math.round(top) + 'px';
    bubble.style.insetInlineStart = Math.round(left) + 'px';
  }

  function show(anchor) {
    var text = anchor.getAttribute('data-ulex-tooltip');
    if (!text) return;
    clearTimeout(hideTimer);
    ensureBubble();
    if (current && current !== anchor) clearDescribedBy(current);
    current = anchor;
    bubble.textContent = text;
    if (!bubble.id) bubble.id = 'ulex-tooltip-' + (++seq);
    bubble.hidden = false;
    /* Described-by, not labelled-by: a tooltip supplements the control's own
       name, it does not replace it. */
    anchor.setAttribute('aria-describedby', bubble.id);
    place(anchor);
  }

  function clearDescribedBy(el) {
    if (bubble && el.getAttribute('aria-describedby') === bubble.id) {
      el.removeAttribute('aria-describedby');
    }
  }

  function hide() {
    clearTimeout(hideTimer);
    if (!bubble || bubble.hidden) return;
    bubble.hidden = true;
    if (current) clearDescribedBy(current);
    current = null;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_DELAY);
  }

  document.addEventListener('mouseover', function (e) {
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

  /* Dismissible without moving focus (1.4.13). */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current) { e.stopPropagation(); hide(); }
  });

  window.addEventListener('scroll', function () { if (current) place(current); }, true);
  window.addEventListener('resize', function () { if (current) place(current); });

  window.ulex = window.ulex || {};
  window.ulex.tooltip = { show: show, hide: hide };
})();
