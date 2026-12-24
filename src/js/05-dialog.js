/* Dialog.
 *
 * closedby="any" is the platform's way to let a click outside close a modal
 * dialog. This does the same in browsers that do not have it yet, and nothing
 * in those that do.
 *
 * The press has to start outside as well as end there, so dragging a text
 * selection past the edge does not close a form.
 */
(function () {
  'use strict';

  if (!('showModal' in HTMLDialogElement.prototype) || 'closedBy' in HTMLDialogElement.prototype) return;

  var pressed = null;

  /* A press on the backdrop lands on the dialog itself, outside its box. */
  function outside(e) {
    var d = e.target;
    if (!(d instanceof HTMLDialogElement) || d.getAttribute('closedby') !== 'any' || !d.matches(':modal')) return null;
    var r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom ? d : null;
  }

  document.addEventListener('pointerdown', function (e) { pressed = outside(e); });
  document.addEventListener('click', function (e) {
    var d = outside(e);
    if (d && d === pressed) d.close();
    pressed = null;
  });
})();
