/* Toast.
 *
 * One stack per placement, created on first use and reused after, holding a
 * polite live region and an urgent one. The stack is what is positioned, so
 * the two never cover each other. The tone chooses the politeness the same way
 * alert does: danger and warning are role="alert", everything else is
 * role="status", and that pairing is declared in the manifest rather than
 * guessed here.
 *
 * 2.2.1 shapes the rest. Content that disappears on a timer needs a way to
 * hold it, so:
 *
 *   - every toast has a close button
 *   - the timer pauses while the pointer is over the toast or focus is inside
 *   - duration 0 means it stays until dismissed
 *
 * An open modal makes the rest of the page inert, so the stacks move into it
 * while it is open and back out when it closes.
 *
 * The API is deliberately small: one function. The escape hatch is that
 * ulex.toast returns the element, so anything else can be done to it
 * directly rather than through more options.
 */
(function () {
  'use strict';

  var URGENT = { danger: 'alert', warning: 'alert' };
  var DEFAULT_PLACEMENT = 'bottom-end';
  var DEFAULT_DURATION = 6000;

  var stacks = {};      /* placement -> its stack */

  function region(urgent) {
    var el = document.createElement('div');
    el.setAttribute('data-ulex-toast-region', '');
    /* role and aria-live together: role carries the semantics, aria-live is
       what older screen readers actually watch. */
    el.setAttribute('role', urgent ? 'alert' : 'status');
    el.setAttribute('aria-live', urgent ? 'assertive' : 'polite');
    /* Read the new toast, not every toast still showing. */
    el.setAttribute('aria-atomic', 'false');
    return el;
  }

  /* The modal in use, or the page. Focus is in the topmost one; if it is
     nowhere useful, the last in the document is the best guess. */
  function host() {
    var modals = document.querySelectorAll('dialog:modal');
    var active = document.activeElement;
    return (active && active.closest('dialog:modal')) || modals[modals.length - 1] || document.body;
  }

  /* A dialog can be taken off the page while open, with the toasts in it and no
     event to say so. Watched for only while a stack is inside one. */
  var removals = 'MutationObserver' in window && new MutationObserver(function () {
    each(function (stack) { if (!stack.isConnected) settle(stack); });
  });

  function each(fn) { Object.keys(stacks).forEach(function (k) { fn(stacks[k]); }); }

  function settle(stack) {
    var to = host();
    if (stack.parentNode === to) return;
    to.appendChild(stack);
    if (removals) {
      if (to === document.body) removals.disconnect();
      else removals.observe(document.body, { childList: true, subtree: true });
    }
    /* The top layer, so a dialog neither covers nor clips it. Moving a popover
       closes it, hence showing it again here. */
    if (stack.showPopover) {
      stack.setAttribute('popover', 'manual');
      stack.showPopover();
    }
  }

  function settleAll(e) {
    if (e.target.localName !== 'dialog') return;
    each(settle);
  }
  /* Neither event bubbles. Browsers without toggle on dialogs still move the
     stack at the next toast. */
  document.addEventListener('toggle', settleAll, true);
  document.addEventListener('close', settleAll, true);

  function regionFor(placement, urgent) {
    var stack = stacks[placement];
    if (!stack) {
      stack = stacks[placement] = document.createElement('div');
      stack.setAttribute('data-ulex-toast-placement', placement);
      /* Urgent first, which the stylesheet puts nearest the edge. */
      stack.appendChild(region(true));
      stack.appendChild(region(false));
      /* Where focus came from, to give it back once the toasts are gone. */
      stack.addEventListener('focusin', function (e) {
        if (e.relatedTarget && !stack.contains(e.relatedTarget)) stack.ulexReturn = e.relatedTarget;
      });
    }
    settle(stack);
    return stack.children[urgent ? 0 : 1];
  }

  function dismiss(toast) {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }

  /**
   * ulex.toast(message, options) -> the toast element.
   *
   * options: { tone, placement, duration, closeLabel }
   */
  function toast(message, options) {
    options = options || {};
    var tone = options.tone || 'neutral';
    var placement = options.placement || DEFAULT_PLACEMENT;
    var duration = options.duration == null ? DEFAULT_DURATION : options.duration;
    var urgent = !!URGENT[tone];

    var el = document.createElement('output');
    el.setAttribute('data-ulex-toast', '');
    if (tone !== 'neutral') el.setAttribute('data-ulex-tone', tone);

    var text = document.createElement('span');
    text.textContent = message;
    el.appendChild(text);

    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('data-ulex-toast-close', '');
    close.setAttribute('aria-label', options.closeLabel || 'Dismiss');
    close.textContent = '×';
    close.addEventListener('click', function (e) {
      var stack = el.closest('[data-ulex-toast-placement]');
      var focused = el.contains(document.activeElement);
      dismiss(el);
      if (!stack || !focused) return;
      /* From the keyboard, on to the next toast. After a pointer that would
         hold the next toast's timer, so focus goes straight back. */
      var next = (!e.detail && stack.querySelector('[data-ulex-toast-close]')) || stack.ulexReturn;
      if (next && next.isConnected) next.focus({ preventScroll: true });
    });
    el.appendChild(close);

    regionFor(placement, urgent).appendChild(el);

    if (duration > 0) {
      var timer = null;
      var start = function () {
        clearTimeout(timer);
        timer = setTimeout(function () { dismiss(el); }, duration);
      };
      /* 2.2.1 -- reading it must be enough to keep it. Pointer and focus each
         hold it, and the timer restarts only once neither does: one leaving
         says nothing about the other. */
      var pointer = false, focus = false;
      var update = function () {
        if (pointer || focus) clearTimeout(timer); else start();
      };
      el.addEventListener('mouseenter', function () { pointer = true; update(); });
      el.addEventListener('mouseleave', function () { pointer = false; update(); });
      el.addEventListener('focusin', function () { focus = true; update(); });
      el.addEventListener('focusout', function () { focus = false; update(); });
      start();
    }

    return el;
  }

  var ulex = (window.ulex = window.ulex || {});
  ulex.toast = toast;
})();
