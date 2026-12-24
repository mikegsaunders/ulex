/* The documentation profile's two behaviours.
 *
 * Both are opt-in and both degrade to nothing: with no script the copy button
 * is simply absent (it is created here, never written in the markup, so there
 * is no dead control), and the contents list is a plain set of links that
 * still work.
 */
(function () {
  'use strict';

  /* ---------- copy ----------
   *
   * The button is created rather than authored, because a copy button that
   * exists in the HTML but cannot copy is worse than none: it is a control
   * that lies. Line numbers are a CSS counter, so what is copied is the code.
   */
  document.querySelectorAll('[data-ulex-code]').forEach(function (block) {
    var pre = block.querySelector('pre');
    if (!pre) return;

    /* 2.1.1 -- a region that scrolls must be scrollable from the keyboard. */
    if (!pre.hasAttribute('tabindex')) pre.tabIndex = 0;

    if (!navigator.clipboard || block.getAttribute('data-ulex-copy') === 'off') return;

    var button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('data-ulex-code-copy', '');
    button.textContent = 'Copy';

    var label = block.getAttribute('aria-label') || 'code';
    button.setAttribute('aria-label', 'Copy ' + label);

    button.addEventListener('click', function () {
      navigator.clipboard.writeText(pre.textContent).then(function () {
        /* The confirmation is the button's own name, so it is announced by
           the same element that was activated -- no second live region. */
        button.textContent = 'Copied';
        setTimeout(function () { button.textContent = 'Copy'; }, 2000);
      }, function () {
        button.textContent = 'Press Ctrl+C';
      });
    });

    block.appendChild(button);
  });

  /* ---------- scroll-spy ----------
   *
   * Sets aria-current on the entry for the section in view and clears it
   * elsewhere. No class of its own, so the styling hook and the announcement
   * are the same thing -- the rule tabs already follows.
   */
  document.querySelectorAll('[data-ulex-toc]').forEach(function (toc) {
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    var byId = {};
    var targets = [];
    links.forEach(function (a) {
      var el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!el) return;
      byId[el.id] = a;
      targets.push(el);
    });
    if (!targets.length) return;

    /* Which section is current is a question about geometry, not about
       visibility: it is the last heading that has passed the top of the
       reading area. Asking "which headings intersect a band" leaves nothing
       current whenever no heading is inside it — near the foot of a short
       page, most obviously, where the last section can never reach the top.

       IntersectionObserver is still what wakes this up, because it is far
       cheaper than a scroll listener; the answer is then computed directly. */
    var OFFSET = 72;   /* the sticky nav, in px — rootMargin cannot take rem */

    function mark() {
      var current = null;
      targets.forEach(function (t) {
        if (t.getBoundingClientRect().top <= OFFSET) current = t;
      });
      /* Above the first heading, the first entry is the honest answer. */
      if (!current) current = targets[0];

      /* At the foot of the page the last section can never reach the top —
         there is no scroll left to give it — so geometry alone would leave
         the entry above it marked while the reader is plainly looking at the
         last one. Being at the bottom is the answer to that. */
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
        current = targets[targets.length - 1];
      }

      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      if (byId[current.id]) byId[current.id].setAttribute('aria-current', 'true');
    }

    var io = new IntersectionObserver(mark, {
      rootMargin: '-' + OFFSET + 'px 0px 0px 0px',
      threshold: [0, 1],
    });
    targets.forEach(function (t) { io.observe(t); });
    addEventListener('scroll', mark, { passive: true });
    mark();
  });
})();
