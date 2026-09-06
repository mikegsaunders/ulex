/* Toast.
 *
 * One live region per placement, created on first use and reused after, so a
 * page never accumulates regions. The tone chooses the politeness the same way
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
 * The API is deliberately small. oat ships toast.el(), toast.clear(placement)
 * and six placements; the escape hatch here is that ulex.toast returns the
 * element, so anything else can be done to it directly.
 */
(function () {
  'use strict';

  var URGENT = { danger: 'alert', warning: 'alert' };
  var DEFAULT_PLACEMENT = 'top-end';
  var DEFAULT_DURATION = 6000;

  function regionFor(placement, urgent) {
    var role = urgent ? 'alert' : 'status';
    var sel = '[data-ulex-toast-region][data-ulex-toast-placement="' + placement +
              '"][role="' + role + '"]';
    var region = document.querySelector(sel);
    if (region) return region;

    region = document.createElement('div');
    region.setAttribute('data-ulex-toast-region', '');
    region.setAttribute('data-ulex-toast-placement', placement);
    /* role and aria-live together: role carries the semantics, aria-live is
       what older screen readers actually watch. */
    region.setAttribute('role', role);
    region.setAttribute('aria-live', urgent ? 'assertive' : 'polite');
    document.body.appendChild(region);
    return region;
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
    close.addEventListener('click', function () { dismiss(el); });
    el.appendChild(close);

    regionFor(placement, urgent).appendChild(el);

    if (duration > 0) {
      var timer = null;
      var start = function () {
        clearTimeout(timer);
        timer = setTimeout(function () { dismiss(el); }, duration);
      };
      var hold = function () { clearTimeout(timer); };
      /* 2.2.1 -- reading it must be enough to keep it. Pointer and focus are
         both held, because "reading" is not only "hovering". */
      el.addEventListener('mouseenter', hold);
      el.addEventListener('mouseleave', start);
      el.addEventListener('focusin', hold);
      el.addEventListener('focusout', start);
      start();
    }

    return el;
  }

  var ulex = (window.ulex = window.ulex || {});
  ulex.toast = toast;
})();
