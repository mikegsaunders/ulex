/* Syntax highlighting for [data-ulex-code], for the languages documentation
 * actually shows: Python, JavaScript/TypeScript, HTML, CSS, JSON and shell.
 *
 * The language comes from class="language-x" on the <code>, which is the HTML
 * specification's own convention and exactly what every Markdown renderer
 * already emits -- so fenced code highlights with no new attribute. A block
 * with no language is left alone rather than guessed at.
 *
 * Tokens become <span data-ulex-token="...">, built with textContent and never
 * innerHTML, so highlighting cannot turn code into markup. Each token colour
 * is one of the tone tokens tools/contrast.mjs already verifies against every
 * surface, so highlighting cannot introduce a contrast failure.
 *
 * Deliberately small: a regex lexer per language, not a parser. It gets
 * strings, comments, numbers, keywords and calls right, which is what a
 * reader uses highlighting for. Anything subtler wants a real highlighter,
 * whose output this stylesheet does not try to style.
 */
(function () {
  'use strict';

  var words = function (s) { return new RegExp('\\b(?:' + s.split(' ').join('|') + ')\\b'); };

  /* Each rule is [token, regex]. Order matters: earlier rules win where they
     overlap, so comments and strings come before anything inside them. */
  var LANGS = {
    python: [
      ['comment', /#[^\n]*/],
      ['string', /[rbfu]{0,2}("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/],
      ['keyword', words('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case None True False self')],
      ['number', /\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?[jJ]?\b/],
      ['function', /\b[A-Za-z_]\w*(?=\s*\()/],
    ],
    javascript: [
      ['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//],
      ['string', /`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/],
      ['keyword', words('async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield true false null undefined interface type enum implements readonly')],
      ['number', /\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?\b/],
      ['function', /\b[A-Za-z_$][\w$]*(?=\s*\()/],
    ],
    shell: [
      ['comment', /(^|\s)#[^\n]*/],
      ['string', /"(?:\\.|[^"\\])*"|'[^']*'/],
      ['number', /\$\{?[A-Za-z_]\w*\}?|\$[0-9@#?*]/],
      ['keyword', words('if then else elif fi for while until do done case esac function in return export local set unset source')],
      ['function', /(^|[|;&]\s*|\n\s*)[A-Za-z_][\w.-]*/],
    ],
    json: [
      ['attr', /"(?:\\.|[^"\\])*"(?=\s*:)/],
      ['string', /"(?:\\.|[^"\\])*"/],
      ['number', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/],
      ['keyword', words('true false null')],
    ],
    css: [
      ['comment', /\/\*[\s\S]*?\*\//],
      ['string', /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/],
      ['keyword', /@[\w-]+|!important/],
      ['attr', /--?[\w-]+(?=\s*:)|\b[a-z-]+(?=\s*:[^:{]*[;}])/],
      ['number', /#[0-9a-fA-F]{3,8}\b|-?\b\d*\.?\d+(?:%|[a-z]+)?\b/],
      ['function', /\b[\w-]+(?=\()/],
    ],
    html: [
      ['comment', /<!--[\s\S]*?-->/],
      ['tag', /<\/?[A-Za-z][\w:-]*|\/?>/],
      ['attr', /\b[A-Za-z_:][\w:.-]*(?==)/],
      ['string', /"[^"]*"|'[^']*'/],
    ],
  };
  var ALIASES = { py: 'python', js: 'javascript', mjs: 'javascript', ts: 'javascript',
                  typescript: 'javascript', jsx: 'javascript', tsx: 'javascript',
                  sh: 'shell', bash: 'shell', zsh: 'shell', console: 'shell',
                  xml: 'html', svg: 'html' };

  function langOf(code) {
    var m = /(?:^|\s)lang(?:uage)?-([\w-]+)/.exec(code.className);
    if (!m) return null;
    var name = m[1].toLowerCase();
    name = ALIASES[name] || name;
    return LANGS[name] ? name : null;
  }

  /* One combined, sticky-free regex per language: every rule is a capture
     group, and the first group that matched names the token. */
  var compiled = {};
  function lexer(lang) {
    if (compiled[lang]) return compiled[lang];
    var rules = LANGS[lang];
    /* No rule may be case-insensitive: one flag applies to the whole
       combined expression, and would make None match none. */
    var re = new RegExp(rules.map(function (r) { return '(' + r[1].source + ')'; }).join('|'), 'g');
    /* Count each rule's own groups, so a match can be traced to its rule. */
    var offsets = [], n = 1;
    rules.forEach(function (r) {
      offsets.push(n);
      n += 1 + (new RegExp(r[1].source + '|')).exec('').length - 1;
    });
    return (compiled[lang] = { re: re, rules: rules, offsets: offsets });
  }

  function highlight(el, lang) {
    var text = el.textContent;
    var L = lexer(lang);
    var frag = document.createDocumentFragment();
    var last = 0, m;
    L.re.lastIndex = 0;
    while ((m = L.re.exec(text))) {
      if (!m[0]) { L.re.lastIndex++; continue; }
      var which = -1;
      for (var i = 0; i < L.offsets.length; i++) if (m[L.offsets[i]] !== undefined) { which = i; break; }
      var token = L.rules[which][0];
      var start = m.index, value = m[0];
      /* The shell rules capture a leading boundary; keep it as plain text. */
      var lead = /^(\s+|[|;&]\s*)/.exec(value);
      if (lead && (token === 'comment' || token === 'function')) {
        start += lead[0].length; value = value.slice(lead[0].length);
      }
      if (start > last) frag.appendChild(document.createTextNode(text.slice(last, start)));
      var span = document.createElement('span');
      span.setAttribute('data-ulex-token', token);
      span.textContent = value;
      frag.appendChild(span);
      last = start + value.length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    el.textContent = '';
    el.appendChild(frag);
  }

  /* Blocks, and inline code that names its language. Inline code without a
     class is left as a plain chip: a fragment like `aaa` has no language to
     be highlighted against, and guessing would colour prose at random. */
  document.querySelectorAll('[data-ulex-code] pre > code, :not(pre) > code[class*="lang"]').forEach(function (code) {
    var lang = langOf(code);
    if (!lang) return;
    /* A numbered block keeps one span per line for its CSS counter, so each
       line is highlighted inside its own span and the counter is untouched. */
    var lines = Array.prototype.filter.call(code.children, function (c) { return c.tagName === 'SPAN'; });
    if (lines.length) lines.forEach(function (line) { highlight(line, lang); });
    else highlight(code, lang);
  });
})();
