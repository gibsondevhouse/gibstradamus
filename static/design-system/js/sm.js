/* Skill Monger document behaviors. Plain JavaScript, no build, safe to load from file://.
   Ported conventions (MIT, see design-system/NOTICE.md):
   - input modality: deepseek-harness ui-primitives/src/client/input-modality.ts
   - hairline width: deepseek-harness ui-theme/src/client/styles.ts
   Load once per page, after skill-monger.css: <script src="js/sm.js"></script> */
(function () {
  'use strict';
  var root = document.documentElement;

  /* Focus rings follow keyboard navigation, never a pointer click.
     html[data-input-modality] is 'pointer' after a pointer press and 'keyboard'
     after a navigation key (Tab, arrows, Home, End, PageUp, PageDown) or a key
     that moved focus to a different control. base/focus.css reads it. */
  var NAVIGATION = { Tab: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1 };
  var pointerOwnsFocus = false;
  var keyFocusOrigin;

  function publish() {
    root.setAttribute('data-input-modality', pointerOwnsFocus ? 'pointer' : 'keyboard');
  }

  window.addEventListener('pointerdown', function () {
    pointerOwnsFocus = true;
    keyFocusOrigin = undefined;
    publish();
  }, true);

  window.addEventListener('keydown', function (event) {
    if (event.isComposing) { keyFocusOrigin = undefined; return; }
    keyFocusOrigin = event.composedPath()[0];
    if (!NAVIGATION[event.key] && event.key.indexOf('Arrow') !== 0) return;
    pointerOwnsFocus = false;
    publish();
  }, true);

  window.addEventListener('focusin', function (event) {
    if (keyFocusOrigin === undefined || event.composedPath()[0] === keyFocusOrigin) return;
    keyFocusOrigin = undefined;
    if (!pointerOwnsFocus) return;
    pointerOwnsFocus = false;
    publish();
  }, true);

  window.addEventListener('blur', function () { keyFocusOrigin = undefined; });

  /* --sm-hairline-width: half a CSS pixel, rounded down to whole device
     pixels with a one-device-pixel minimum, so 0.5px strokes stay crisp. */
  function updateHairline() {
    var dpr = window.devicePixelRatio || 1;
    root.style.setProperty('--sm-hairline-width', Math.max(1, Math.floor(0.5 * dpr)) / dpr + 'px');
    if (window.matchMedia) {
      window.matchMedia('(resolution: ' + dpr + 'dppx)').addEventListener('change', updateHairline, { once: true });
    }
  }
  updateHairline();
})();
