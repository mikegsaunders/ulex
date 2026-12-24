# ulex documentation module

For documentation pages. Load `ulex-docs.css` and `ulex-docs.js` alongside the
core files; pages without documentation furniture carry none of it. Code
blocks name their language with `class="language-…"` on the `<code>` — the
HTML specification's convention, and the one class the linter accepts —
for highlighting of Python, JavaScript/TypeScript, HTML, CSS, JSON and shell.

- [admonition](#admonition)
- [toc](#toc)
- [nav tree](#nav-tree)
- [pager](#pager)
- [code](#code)

## admonition

A titled callout, richer than alert: it has a heading, it may hold anything, and on a <details> it collapses. alert announces a change that just happened and is a live region; an admonition is part of the document and must never announce itself.

- **Write it as:** `[data-ulex-admonition]`
- **Axes:** tone
- **The linter checks:** the title states the kind in words

```html
<div data-ulex-stack>
  <div data-ulex-admonition data-ulex-tone="info">
    <p data-ulex-admonition-title>Note</p>
    <p>Part of the document, so it never announces itself the way an alert does.</p>
  </div>
  <div data-ulex-admonition data-ulex-tone="warning">
    <p data-ulex-admonition-title>Careful</p>
    <p>Density stops at the 24&nbsp;px target floor.</p>
  </div>
  <details data-ulex-admonition data-ulex-tone="success">
    <summary data-ulex-admonition-title>Collapsible</summary>
    <p>On a <code>&lt;details&gt;</code>, and the open state is the platform&rsquo;s.</p>
  </details>
</div>
```

## toc

Contents for one page, with scroll-spy. The spy sets aria-current on the entry for the section in view and nothing else — no class of its own, so the styling hook and the announcement are the same thing.

- **Write it as:** `nav[data-ulex-toc]`
- **Axes:** —
- **The linter checks:** aria-label, since a docs page has several navs

```html
<!-- the third column of a documentation shell, after <main> -->
<nav data-ulex-toc aria-label="On this page">
  <ul>
    <li><a href="#overview">Overview</a></li>
    <li><a href="#request">Request</a></li>
    <li><a href="#response">Response</a></li>
  </ul>
</nav>
```

## nav tree

The site tree, with the trail to the current page open. Built from nested <ul> and <details>, so it works with no script and the open state is the platform's.

- **Write it as:** `nav[data-ulex-nav-tree]`
- **Axes:** —
- **The linter checks:** aria-label; the page you are on carries aria-current="page"

```html
<nav data-ulex-nav-tree aria-label="Site tree">
  <ul>
    <li><a href="#c-navTree">Overview</a></li>
    <li>
      <details open>
        <summary>The grammar</summary>
        <ul>
          <li><a href="#c-navTree">Axes</a></li>
          <li><a href="#c-navTree" aria-current="page">Emphasis</a></li>
        </ul>
      </details>
    </li>
    <li>
      <details>
        <summary>Reference</summary>
        <ul><li><a href="#c-navTree">Tokens</a></li></ul>
      </details>
    </li>
  </ul>
</nav>
```

## pager

Previous and next in reading order. Distinct from pagination, which moves through pages of one list; this moves through a sequence of documents, so the links carry rel="prev" and rel="next".

- **Write it as:** `nav[data-ulex-pager]`
- **Axes:** —
- **The linter checks:** aria-label

```html
<nav data-ulex-pager aria-label="Documentation pages">
  <a href="#c-pager" rel="prev"><span>Previous</span>Axes</a>
  <a href="#c-pager" rel="next"><span>Next</span>Tokens</a>
</nav>
```

## code

Wraps <pre><code>. Line numbers are a CSS counter on the wrapper, never markup, so copying gives the code and not the numbers — the single most common defect in a documentation code block. Highlighting reads the language from class="language-x" on the <code> -- the HTML specification's convention and what Markdown renderers emit -- for Python, JavaScript/TypeScript, HTML, CSS, JSON and shell. Token colours are tone tokens, already contrast-verified. The docs script adds a copy button to every block; data-ulex-copy="off" leaves it out where nobody would paste the code, such as sample output.

- **Write it as:** `[data-ulex-code]`
- **Axes:** —
- **The linter checks:** role="group" on a named <div>

```html
  <div data-ulex-stack>
    <div>
      <div role="tablist" data-ulex-tabs-sync="g-code" data-ulex-size="sm" aria-label="Fetch a record">
        <button role="tab" id="g-c-py" aria-controls="g-cp-py" aria-selected="true">Python</button>
        <button role="tab" id="g-c-js" aria-controls="g-cp-js" aria-selected="false">JavaScript</button>
        <button role="tab" id="g-c-sh" aria-controls="g-cp-sh" aria-selected="false">Shell</button>
      </div>
      <div role="tabpanel" id="g-cp-py" aria-labelledby="g-c-py">
        <div data-ulex-code role="group" aria-label="the Python example">
          <pre><code class="language-python"># Fetch one record and report its shelfmark
import httpx

def shelfmark(record_id: int, timeout: float = 2.5) -> str | None:
    r = httpx.get(f"https://example.org/records/{record_id}", timeout=timeout)
    if r.status_code == 404:
        return None
    return r.json()["shelfmark"]

print(shelfmark(1400))</code></pre>
        </div>
      </div>
      <div role="tabpanel" id="g-cp-js" aria-labelledby="g-c-js">
        <div data-ulex-code role="group" aria-label="the JavaScript example">
          <pre><code class="language-js">// Fetch one record and report its shelfmark
async function shelfmark(recordId, timeout = 2500) {
  const r = await fetch(`https://example.org/records/${recordId}`, {
    signal: AbortSignal.timeout(timeout),
  });
  if (r.status === 404) return null;
  return (await r.json()).shelfmark;
}

console.log(await shelfmark(1400));</code></pre>
        </div>
      </div>
      <div role="tabpanel" id="g-cp-sh" aria-labelledby="g-c-sh">
        <div data-ulex-code role="group" aria-label="the shell example">
          <pre><code class="language-bash"># Fetch one record and report its shelfmark
ID=1400
curl -s "https://example.org/records/$ID" | jq -r '.shelfmark'</code></pre>
        </div>
      </div>
    </div>
    <div data-ulex-code="numbered" role="group" aria-label="the emphasis axis">
      <pre><code class="language-html"><span>&lt;td data-ulex-cell="numeric"&gt;1,204&lt;/td&gt;</span><span>&lt;!-- a nil figure is quiet, not neutral --&gt;</span><span>&lt;td data-ulex-cell="numeric" data-ulex-emphasis="quiet"&gt;0&lt;/td&gt;</span><span>&lt;td data-ulex-cell="numeric" data-ulex-tone="danger"&gt;6&lt;/td&gt;</span></code></pre>
    </div>
    <div data-ulex-code role="group" aria-label="the emphasis rules">
      <pre><code class="language-css">/* quiet is a verified token, never a faded colour */
[data-ulex-emphasis="quiet"] {
  --_emph: var(--ulex-text-subtle);
  --_emph-weight: 400;
}</code></pre>
    </div>
  </div>
```
