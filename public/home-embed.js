/* GAST homepage inside Squarespace.
   Squarespace holds two pasted lines; everything else (styles, grid, layout) loads
   from here, so Grid Lab saves and design changes never need a new paste. */
(function () {
  'use strict';
  if (window.__gastHome) return;
  window.__gastHome = true;
  var BASE = document.currentScript.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
  var st = document.createElement('style');
  st.textContent = "#board { position: relative; margin: 14px 16px 60px; }\n\n#board .it {\n  position: absolute; display: block; overflow: hidden; background: #111;\n  background-size: cover; background-position: center;\n  text-decoration: none;\n}\n#board .it img, #board .it video {\n  position: absolute; display: block; pointer-events: none; max-width: none;\n}\n#board .it img { opacity: 0; transition: opacity .35s ease; }\n#board .it.ld img { opacity: 1; }\n#board .it video { opacity: 0; transition: opacity .4s ease; z-index: 1; }\n#board .it.playing video { opacity: 1; }\n\n/* hover project title (Grid Lab v2.6: slide up from bottom-left, auto-contrast) */\n#board .it .ttl {\n  position: absolute; left: 10px; bottom: 9px; z-index: 2; pointer-events: none;\n  font: 400 12px/1.3 -apple-system, BlinkMacSystemFont, \"Helvetica Neue\", Arial, sans-serif;\n  color: rgba(228,228,228,.95); letter-spacing: .03em;\n  opacity: 0; transform: translateY(12px);\n  transition: opacity .28s ease, transform .34s cubic-bezier(.2,.7,.3,1);\n}\n#board .it .ttl.dark { color: rgba(70,70,70,.95); }\n#board .it:hover .ttl { opacity: 1; transform: translateY(0); }\n\n/* failure guard: an asset that errors shows a small red note */\n#board .it.err::after {\n  content: 'MEDIA MISSING'; position: absolute; bottom: 6px; left: 6px; z-index: 3;\n  background: rgba(127,29,29,.9); color: #fecaca;\n  font: 700 8px/1 ui-monospace, Menlo, monospace; letter-spacing: .08em;\n  padding: 4px 6px; border-radius: 3px; pointer-events: none;\n}\n\n/* Squarespace: let the code block use the full page width */\n.fluid-engine .fe-block:has(#board) { grid-column: 1 / -1 !important; }\n.sqs-block-code:has(#board), .sqs-block-code:has(#board) .sqs-block-content, .sqs-code-container:has(#board) { max-width: none !important; width: 100% !important; padding: 0 !important; }\n.page-section:has(#board) > .content-wrapper { padding: 0 !important; }\n#board { min-height: 100vh; }";
  document.head.appendChild(st);
  ['https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js', BASE + 'home-grid.js'].forEach(function (src) {
    var s = document.createElement('script');
    s.src = src; s.async = false;   /* keep this order: player first, then grid */
    document.head.appendChild(s);
  });
})();
