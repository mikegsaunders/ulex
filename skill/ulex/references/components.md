# ulex core components

Every example is the markup the ulex gallery renders and the linter passes.

- [button](#button)
- [button group](#button-group)
- [badge](#badge)
- [tag](#tag)
- [alert](#alert)
- [toast](#toast)
- [field](#field)
- [switch](#switch)
- [shell](#shell)
- [breadcrumb](#breadcrumb)
- [pagination](#pagination)
- [dialog](#dialog)
- [dropdown](#dropdown)
- [table](#table)
- [stack](#stack)
- [row](#row)
- [card](#card)
- [kbd](#kbd)
- [avatar](#avatar)
- [avatar group](#avatar-group)
- [accordion](#accordion)
- [progress](#progress)
- [skeleton](#skeleton)
- [spinner](#spinner)
- [meter](#meter)
- [cell](#cell)
- [bar](#bar)
- [bar segment](#bar-segment)
- [stat](#stat)
- [tabs](#tabs)
- [prose](#prose)
- [visually hidden](#visually-hidden)
- [skip link](#skip-link)
- [tooltip](#tooltip)

## button



- **Write it as:** `button`, `a[data-ulex-button]`, `input[type=submit]`, `input[type=button]`, `input[type=reset]`
- **Axes:** tone, fill, size, shape
- **The linter checks:** text content, a <label>, aria-label or aria-labelledby; a glyph alone is not a name; href

```html
<div data-ulex-stack>
  <div data-ulex-row>
    <button data-ulex-tone="neutral">Neutral</button>
    <button data-ulex-tone="accent">Accent</button>
    <button data-ulex-tone="success">Success</button>
    <button data-ulex-tone="warning">Warning</button>
    <button data-ulex-tone="danger">Danger</button>
    <button data-ulex-tone="info">Info</button>
  </div>
  <div data-ulex-row>
    <button data-ulex-tone="accent" data-ulex-fill="solid">Solid</button>
    <button data-ulex-tone="accent" data-ulex-fill="soft">Soft</button>
    <button data-ulex-tone="accent" data-ulex-fill="outline">Outline</button>
    <button data-ulex-tone="accent" data-ulex-fill="ghost">Ghost</button>
  </div>
  <div data-ulex-row>
    <button data-ulex-size="sm">Small</button>
    <button data-ulex-size="md">Medium</button>
    <button data-ulex-size="lg">Large</button>
    <button data-ulex-shape="pill">Pill</button>
    <button data-ulex-fill="ghost" data-ulex-shape="square" aria-label="Settings">&#9881;</button>
    <button disabled>Disabled</button>
    <a href="#c-button" data-ulex-button data-ulex-fill="outline">A link as a button</a>
  </div>
</div>
```

## button group



- **Write it as:** `[data-ulex-group="button"]`
- **Axes:** size
- **The linter checks:** role=group with aria-label, or a fieldset/legend; the controls are direct children, with no <li>; in a set of toggles, aria-pressed on every button, "false" included

```html
<div data-ulex-group="button" role="group" aria-label="Result view">
  <button data-ulex-fill="outline" aria-pressed="true">List</button>
  <button data-ulex-fill="outline" aria-pressed="false">Grid</button>
  <button data-ulex-fill="outline" aria-pressed="false">Table</button>
</div>
```

## badge



- **Write it as:** `[data-ulex-badge]`
- **Axes:** tone, fill, size, shape
- **The linter checks:** text content or aria-label

```html
<div data-ulex-stack>
  <div data-ulex-row>
    <span data-ulex-badge data-ulex-tone="neutral">Neutral</span>
    <span data-ulex-badge data-ulex-tone="accent">Accent</span>
    <span data-ulex-badge data-ulex-tone="success">Passed</span>
    <span data-ulex-badge data-ulex-tone="warning">Draft</span>
    <span data-ulex-badge data-ulex-tone="danger">3 failed</span>
    <span data-ulex-badge data-ulex-tone="info">Info</span>
  </div>
  <div data-ulex-row>
    <span data-ulex-badge data-ulex-tone="success" data-ulex-fill="soft">Soft</span>
    <span data-ulex-badge data-ulex-tone="success" data-ulex-fill="outline">Outline</span>
    <span data-ulex-badge data-ulex-tone="success" data-ulex-fill="ghost">Ghost</span>
    <span data-ulex-badge data-ulex-shape="pill">Pill</span>
    <span data-ulex-badge data-ulex-shape="square">7</span>
  </div>
</div>
```

## tag



- **Write it as:** `[data-ulex-tag]`
- **Axes:** tone, fill, size, shape
- **The linter checks:** text content or aria-label

```html
<div data-ulex-row>
  <a href="#c-tag" data-ulex-tag data-ulex-tone="info">Manuscripts</a>
  <a href="#c-tag" data-ulex-tag data-ulex-tone="accent" data-ulex-fill="soft">Maps</a>
  <button data-ulex-tag aria-pressed="true">Digitised</button>
  <button data-ulex-tag aria-pressed="false">In copyright</button>
  <span data-ulex-tag data-ulex-tone="warning" data-ulex-fill="soft">
    Needs review
    <button aria-label="Remove the Needs review filter">&times;</button>
  </span>
</div>
```

## alert



- **Write it as:** `[data-ulex-alert]`
- **Axes:** tone, fill
- **The linter checks:** text content

```html
<div data-ulex-stack>
  <div data-ulex-alert data-ulex-tone="info" role="status">Reindexing will finish in about ten minutes.</div>
  <div data-ulex-alert data-ulex-tone="success" data-ulex-fill="soft" role="status">All 412 records were saved.</div>
  <div data-ulex-alert data-ulex-tone="warning" role="alert">
    <span><strong>Two records could not be indexed.</strong>
    Their shelfmarks are missing a collection prefix.</span>
  </div>
  <div data-ulex-alert data-ulex-tone="danger" data-ulex-fill="outline" role="alert">The export failed. Nothing was written.</div>
</div>
```

## toast

Announced from a polite and an urgent live region, stacked in one corner: bottom-end unless told otherwise. The tone picks the politeness the same way alert does, so an urgent message is not read politely after whatever the user was already hearing. Auto-dismiss pauses on hover and on focus and every toast carries a close button, because content that vanishes on a timer is 2.2.1. Show one from script: ulex.toast("Saved", { tone: "success" }) returns the element. Its options are tone, placement (top or bottom, then start, center or end), duration in milliseconds (6000 by default, 0 to stay until dismissed) and closeLabel.

- **Write it as:** `[data-ulex-toast]`
- **Axes:** tone
- **The linter checks:** text content

```html
<div data-ulex-row>
  <button type="button" id="g-toast-ok">Announce politely</button>
  <button type="button" id="g-toast-bad" data-ulex-tone="danger" data-ulex-fill="outline">Announce urgently</button>
</div>
```

## field



- **Write it as:** `[data-ulex-field]`
- **Axes:** size, tone
- **The linter checks:** label[for] matching control id, or a wrapping label; aria-describedby pointing at the message; a <label>, not only a placeholder

```html
<div data-ulex-stack>
  <div data-ulex-field>
    <label for="g-q">Search the catalogue</label>
    <input type="search" id="g-q" aria-describedby="g-q-hint" placeholder="Title, author or shelfmark">
    <span data-ulex-hint id="g-q-hint">Placeholders are live text, so they meet 4.5:1.</span>
  </div>
  <div data-ulex-field>
    <label for="g-email">Email address</label>
    <input type="email" id="g-email" aria-invalid="true" aria-describedby="g-email-error" value="not-an-address">
    <span data-ulex-error id="g-email-error">Enter an address in the form name@example.com.</span>
  </div>
  <div data-ulex-field data-ulex-size="sm">
    <label for="g-collection">Collection</label>
    <select id="g-collection">
      <option>Manuscripts</option>
      <option>Maps</option>
    </select>
  </div>
  <div data-ulex-field-row>
    <input type="checkbox" id="g-digitised">
    <label for="g-digitised">Only digitised items</label>
  </div>
</div>
```

## switch

A checkbox with role="switch" — not a div. The platform gives keyboard operation, the checked state and form participation for free, and none of the three can be reimplemented correctly. State is :checked, never a data attribute.

- **Write it as:** `input[type="checkbox"][role="switch"]`
- **Axes:** size
- **The linter checks:** an associated <label>, or aria-label

```html
<div data-ulex-stack>
  <label data-ulex-row><input type="checkbox" role="switch" checked> Show catalogued items</label>
  <label data-ulex-row><input type="checkbox" role="switch"> Include withdrawn</label>
  <label data-ulex-row><input type="checkbox" role="switch" disabled> Locked by an administrator</label>
  <div data-ulex-row>
    <label data-ulex-row><input type="checkbox" role="switch" data-ulex-size="sm" checked> Small</label>
    <label data-ulex-row><input type="checkbox" role="switch" checked> Medium</label>
    <label data-ulex-row><input type="checkbox" role="switch" data-ulex-size="lg" checked> Large</label>
  </div>
</div>
```

## shell

One primitive, not three. With a [data-ulex-toc] it is the three-column documentation shell — nav across the top, tree on the left, contents on the right — and the columns collapse in order as the viewport narrows: contents first, then the tree.

- **Write it as:** `[data-ulex-shell]`
- **Axes:** —
- **The linter checks:** aria-label on each nav when more than one; aria-current="page" on the active item; a skip link to [data-ulex-main]

```html
<body>
  <div data-ulex-shell>
    <a href="#main" data-ulex-skip-link>Skip to content</a>
    <header data-ulex-nav>
      <strong>Catalogue</strong>
      <a href="#main" aria-current="page">Collections</a>
      <a href="#main">Reports</a>
      <span data-ulex-nav-spacer></span>
      <button data-ulex-fill="ghost" data-ulex-size="sm">Sign out</button>
    </header>
    <nav data-ulex-sidebar aria-label="Collections">
      <a href="#main" aria-current="page">Manuscripts</a>
      <a href="#main">Maps</a>
    </nav>
    <main id="main" data-ulex-main>
      <h1>Manuscripts</h1>
    </main>
  </div>
</body>
```

## breadcrumb

A <nav> holding an <ol>: the order is the meaning, so it is an ordered list. Separators are CSS, never text, never an aria-hidden "/" list item, which would be markup doing a stylesheet's job.

- **Write it as:** `nav[data-ulex-breadcrumb]`
- **Axes:** —
- **The linter checks:** aria-label on the <nav>, since a page may have several; the last crumb carries aria-current="page"

```html
<nav data-ulex-breadcrumb aria-label="Breadcrumb">
  <ol>
    <li><a href="#c-breadcrumb">Collections</a></li>
    <li><a href="#c-breadcrumb">Manuscripts</a></li>
    <li><a href="#c-breadcrumb" aria-current="page">MS.1400&ndash;1899</a></li>
  </ol>
</nav>
```

## pagination

Links, not buttons: each page is a location with a URL. The current page is aria-current="page" and is not a link to itself.

- **Write it as:** `nav[data-ulex-pagination]`
- **Axes:** size
- **The linter checks:** aria-label on the <nav>; the current page carries aria-current="page"

```html
<nav data-ulex-pagination aria-label="Results">
  <ul>
    <li><a href="#c-pagination" rel="prev">Previous</a></li>
    <li><a href="#c-pagination">1</a></li>
    <li><span aria-current="page">2</span></li>
    <li><a href="#c-pagination">3</a></li>
    <li aria-hidden="true">&hellip;</li>
    <li><a href="#c-pagination">27</a></li>
    <li><a href="#c-pagination" rel="next">Next</a></li>
  </ul>
</nav>
```

## dialog

Open it from script with showModal(), which supplies the backdrop, the focus trap and Escape. A button inside a form with method="dialog" closes it.

- **Write it as:** `dialog`
- **Axes:** size
- **The linter checks:** aria-label or aria-labelledby; closedby="any", or closedby="closerequest" where a stray click would lose work

```html
<div data-ulex-row>
  <button type="button" id="g-dialog-open">Delete collection&hellip;</button>
</div>
<dialog id="g-dialog" closedby="any" aria-labelledby="g-dialog-title">
  <form method="dialog">
    <header><h2 id="g-dialog-title">Delete Maps?</h2></header>
    <p>412 records and their annotations will be removed. This cannot be undone.</p>
    <footer>
      <button value="cancel" data-ulex-fill="outline">Cancel</button>
      <button value="delete" data-ulex-tone="danger">Delete</button>
    </footer>
  </form>
</dialog>
```

## dropdown

A popover with role="menu", opened by a button carrying popovertarget. The platform supplies the top layer, light dismiss and Escape; the script adds arrow-key movement between items, aria-expanded on the trigger, and placement inside the viewport. With no script the menu still opens, because popovertarget is markup.

- **Write it as:** `[popover][role="menu"]`
- **Axes:** —
- **The linter checks:** aria-label on the menu itself

```html
<div data-ulex-row>
  <button popovertarget="g-menu" data-ulex-fill="outline" aria-expanded="false">Actions</button>
</div>
  <div popover id="g-menu" role="menu" aria-label="Actions for Maps">
    <button role="menuitem" type="button">Open in viewer</button>
    <button role="menuitem" type="button">Export MARC</button>
    <a role="menuitem" href="#c-dropdown">Permalink</a>
    <hr>
    <button role="menuitem" type="button" data-ulex-tone="danger">Withdraw</button>
  </div>
```

## table



- **Write it as:** `table`
- **Axes:** size
- **The linter checks:** th with scope; caption or aria-label

```html
<table data-ulex-size="sm" data-ulex-sticky-head>
  <caption>Collections, with their status as a stacked bar</caption>
  <thead>
    <tr>
      <th scope="col">Collection</th>
      <th scope="col">Shelfmark</th>
      <th scope="col" data-ulex-cell="numeric">Open</th>
      <th scope="col" data-ulex-cell="numeric">Blocked</th>
      <th scope="col" data-ulex-cell="numeric">Done</th>
      <th scope="col" data-ulex-cell="bar">Progress</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Manuscripts</th>
      <td data-ulex-cell="meta">MS.1400&ndash;1899</td>
      <td data-ulex-cell="numeric">148</td>
      <td data-ulex-cell="numeric" data-ulex-tone="warning">6</td>
      <td data-ulex-cell="numeric">902</td>
      <td data-ulex-cell="bar">
        <div data-ulex-bar role="img" aria-label="902 done, 148 open, 6 blocked">
          <span data-ulex-bar-segment data-ulex-tone="success" style="--ulex-bar-part: 902"></span>
          <span data-ulex-bar-segment data-ulex-tone="info" style="--ulex-bar-part: 148"></span>
          <span data-ulex-bar-segment data-ulex-tone="warning" style="--ulex-bar-part: 6"></span>
        </div>
      </td>
    </tr>
    <tr>
      <th scope="row">Printed books</th>
      <td data-ulex-cell="meta">Bdg.s.&mdash;</td>
      <td data-ulex-cell="numeric">204</td>
      <td data-ulex-cell="numeric" data-ulex-emphasis="quiet">&mdash;</td>
      <td data-ulex-cell="numeric" data-ulex-emphasis="strong">1,106</td>
      <td data-ulex-cell="bar">
        <div data-ulex-bar role="img" aria-label="1,106 done, 204 open, none blocked">
          <span data-ulex-bar-segment data-ulex-tone="success" style="--ulex-bar-part: 1106"></span>
          <span data-ulex-bar-segment data-ulex-tone="info" style="--ulex-bar-part: 204"></span>
        </div>
      </td>
    </tr>
  </tbody>
</table>
```

## stack

Vertical flow. Gap comes from `size`, horizontal placement from `align` -- no new axis. The whole utility surface is this and `row`; it is deliberately not going to grow.

- **Write it as:** `[data-ulex-stack]`
- **Axes:** size, align

```html
<div data-ulex-stack data-ulex-size="sm">
  <div data-ulex-row data-ulex-align="start"><span data-ulex-badge>start</span><span data-ulex-badge>row</span></div>
  <div data-ulex-row data-ulex-align="center"><span data-ulex-badge>center</span><span data-ulex-badge>row</span></div>
  <div data-ulex-row data-ulex-align="end"><span data-ulex-badge>end</span><span data-ulex-badge>row</span></div>
</div>
```

## row

A wrapping horizontal cluster. Wraps rather than scrolls, so it cannot break 1.4.10.

- **Write it as:** `[data-ulex-row]`
- **Axes:** size, align


## card

Parts are <header>, <footer> and the flow between them -- no slot attributes, because those elements already carry the meaning.

- **Write it as:** `[data-ulex-card]`, `a[data-ulex-card]`
- **Axes:** tone, fill, size
- **The linter checks:** card content

```html
<div data-ulex-row data-ulex-align="start">
  <article data-ulex-card>
    <header><h4>Manuscripts</h4>
      <span data-ulex-badge data-ulex-tone="success" data-ulex-fill="soft">Indexed</span></header>
    <p>902 of 1,056 records have a validated shelfmark.</p>
    <footer><button data-ulex-size="sm" data-ulex-fill="outline">Open</button></footer>
  </article>
  <article data-ulex-card data-ulex-tone="warning">
    <header><h4>Maps</h4>
      <span data-ulex-badge data-ulex-tone="warning" data-ulex-fill="soft">Blocked</span></header>
    <p>Three sheets are waiting on a rights decision.</p>
  </article>
  <a href="#c-card" data-ulex-card data-ulex-fill="outline">
    <h4>Printed books</h4>
    <p>The whole card is the link.</p>
  </a>
</div>
```

## kbd

A key, styled from the element. No attribute: <kbd> already means this, and an attribute would be a second way to say it.

- **Write it as:** `kbd`
- **Axes:** —

```html
<p>Press <kbd>Esc</kbd> to dismiss a tooltip, or <kbd>Ctrl</kbd> + <kbd>C</kbd> to copy.</p>
```

## avatar

The image inside is always alt="" — the name belongs on the avatar, not on the picture, or a screen reader hears the person twice.

- **Write it as:** `[data-ulex-avatar]`
- **Axes:** size, shape
- **The linter checks:** aria-label, or text content for initials

```html
<div data-ulex-row>
  <span data-ulex-group="avatar" role="group" aria-label="Catalogued by">
    <figure data-ulex-avatar aria-label="Jane Doe">JD</figure>
    <figure data-ulex-avatar aria-label="Alex Lee">AL</figure>
    <figure data-ulex-avatar aria-label="Sam Ng">SN</figure>
  </span>
  <figure data-ulex-avatar data-ulex-size="sm" aria-label="Priya Shah">PS</figure>
  <figure data-ulex-avatar data-ulex-size="lg" aria-label="Robin Hart">RH</figure>
  <figure data-ulex-avatar data-ulex-size="lg" data-ulex-shape="box" aria-label="National Library">NL</figure>
</div>
```

## avatar group

Reuses data-ulex-group, the same attribute buttonGroup uses. A new attribute per grouping would be five ways to say one thing.

- **Write it as:** `[data-ulex-group="avatar"]`
- **Axes:** size
- **The linter checks:** role="group" with aria-label naming the set


## accordion

Native <details>. The disclosure state is [open], which is both the styling hook and what the platform announces -- the reason data-ulex-open is forbidden.

- **Write it as:** `details`
- **Axes:** size

```html
<div data-ulex-stack>
  <details open>
    <summary>Why the nav stops being sticky when it wraps</summary>
    <p>A wrapped nav is taller than its published height, so it gives up sticky rather than hide focus.</p>
  </details>
  <details data-ulex-size="sm">
    <summary>Why there is no twelve-column grid</summary>
    <p>Stack and row covered every layout the example pages needed.</p>
  </details>
</div>
```

## progress

A task advancing. The element carries its value in the accessibility tree already; only the name has to be supplied.

- **Write it as:** `progress`
- **Axes:** tone, size
- **The linter checks:** text content, a <label>, aria-label or aria-labelledby; a glyph alone is not a name

```html
<div data-ulex-stack>
  <label for="g-p1">Indexing progress</label>
  <progress id="g-p1" value="902" max="1056"></progress>
  <label for="g-p2">Failed imports</label>
  <progress id="g-p2" value="3" max="10" data-ulex-tone="danger"></progress>
</div>
```

## skeleton

Decorative by contract. Marking each skeleton role="status" instead would announce nothing (the element is empty) and create one live region per placeholder. Here the placeholder is aria-hidden and the region it sits in carries aria-busy, so the page says "loading" once.

- **Write it as:** `[data-ulex-skeleton=line]`, `[data-ulex-skeleton=block]`
- **Axes:** —
- **Inputs:** `--ulex-skeleton-w`
- **The linter checks:** the placeholder is hidden from assistive technology

```html
<article data-ulex-card aria-busy="true" aria-describedby="g-loading">
  <p id="g-loading" data-ulex-visually-hidden>Loading the next collection</p>
  <div data-ulex-stack data-ulex-size="sm">
    <span data-ulex-skeleton="block" aria-hidden="true" style="--ulex-skeleton-w: 3rem"></span>
    <span data-ulex-skeleton="line" aria-hidden="true"></span>
    <span data-ulex-skeleton="line" aria-hidden="true" style="--ulex-skeleton-w: 60%"></span>
  </div>
</article>
```

## spinner

A picture of waiting, and nothing more. It is always aria-hidden; the text beside it is what says what is being waited for, and the container carries aria-busy. Honours prefers-reduced-motion.

- **Write it as:** `[data-ulex-spinner]`
- **Axes:** size, tone
- **The linter checks:** the spinner is hidden from assistive technology

```html
<div data-ulex-row>
  <span data-ulex-row>
    <span data-ulex-spinner data-ulex-size="sm" aria-hidden="true"></span>
    <span>Fetching results</span>
  </span>
  <span data-ulex-row>
    <span data-ulex-spinner aria-hidden="true"></span>
    <span>Saving</span>
  </span>
  <span data-ulex-row>
    <span data-ulex-spinner data-ulex-size="lg" data-ulex-tone="accent" aria-hidden="true"></span>
    <span>Reindexing</span>
  </span>
</div>
```

## meter

A measurement within a known range -- not a task advancing. Its optimum/suboptimum bands come from the element's own min/max/low/high, not from the tone axis.

- **Write it as:** `meter`
- **Axes:** tone, size
- **The linter checks:** text content, a <label>, aria-label or aria-labelledby; a glyph alone is not a name

```html
<div data-ulex-stack>
  <label for="g-m1">Disk used</label>
  <meter id="g-m1" value="0.82" low="0.5" high="0.75" optimum="0.2">82%</meter>
  <label for="g-m2">Records validated</label>
  <meter id="g-m2" value="0.96" low="0.5" high="0.9" optimum="1">96%</meter>
</div>
```

## cell

A table cell modifier. Declared as a component in its own right because it takes the tone axis -- a numeric cell showing a blocked count is `data-ulex-cell="numeric" data-ulex-tone="warning"`. The legal values come from table.cellModifiers.

- **Write it as:** `[data-ulex-cell]`
- **Axes:** tone, emphasis
- **The linter checks:** cell content


## bar

stacked proportional bar; each segment is a barSegment carrying a tone and a --ulex-bar-part proportion

- **Write it as:** `[data-ulex-bar]`
- **Axes:** size
- **The linter checks:** role=img with aria-label giving the values as text


## bar segment

One band of a bar. It has no semantic element to stand on, so it carries an explicit attribute rather than being matched as 'any child' -- the same reason field declares hint and error but styles bare <label> and <input>. Its proportion is the --ulex-bar-part custom property, set inline.

- **Write it as:** `[data-ulex-bar-segment]`
- **Axes:** tone
- **Inputs:** `--ulex-bar-part`


## stat



- **Write it as:** `[data-ulex-stat]`
- **Axes:** tone, size, emphasis

```html
<div data-ulex-row>
  <div data-ulex-stat><b data-ulex-stat-value>1,056</b><span data-ulex-stat-label>Records</span></div>
  <div data-ulex-stat data-ulex-tone="success"><b data-ulex-stat-value>902</b><span data-ulex-stat-label>Indexed</span></div>
  <div data-ulex-stat data-ulex-tone="warning"><b data-ulex-stat-value>6</b><span data-ulex-stat-label>Blocked</span></div>
  <div data-ulex-stat data-ulex-emphasis="quiet"><b data-ulex-stat-value>0</b><span data-ulex-stat-label>Withdrawn</span></div>
</div>
```

## tabs

Styled from the ARIA roles: role="tablist", role="tab" and role="tabpanel" already say what this is. The tablist carries size and, to switch several groups together, data-ulex-tabs-sync; each tab names its panel with aria-controls. With no script every panel stays visible, so nothing is hidden behind a control that does not work. Tabs in synced groups are matched by visible label, or by data-ulex-tab-key where the labels differ. Tabs added after the page has loaded need ulex.tabs.init(tablist).

- **Write it as:** `[role="tablist"]`
- **Axes:** size
- **The linter checks:** role=tablist / tab / tabpanel with aria-selected and aria-controls

```html
<div>
  <div role="tablist" data-ulex-tabs-sync="g-lang" data-ulex-size="sm" aria-label="Install">
    <button role="tab" id="g-t-py" aria-controls="g-tp-py" aria-selected="true">Python</button>
    <button role="tab" id="g-t-rs" aria-controls="g-tp-rs" aria-selected="false">Rust</button>
    <button role="tab" id="g-t-js" aria-controls="g-tp-js" aria-selected="false">Node</button>
  </div>
  <div role="tabpanel" id="g-tp-py" aria-labelledby="g-t-py"><pre>uv add ulex</pre></div>
  <div role="tabpanel" id="g-tp-rs" aria-labelledby="g-t-rs"><pre>cargo add ulex</pre></div>
  <div role="tabpanel" id="g-tp-js" aria-labelledby="g-t-js"><pre>npm install @ulex/core</pre></div>
</div>
```

## prose

A passage of text, held to the reading measure. `align="center"` makes it the single centred column of a blog post or article page; put the whole page's content inside. `size` steps the text.

- **Write it as:** `[data-ulex-prose]`
- **Axes:** size, emphasis, align

```html
<div data-ulex-stack>
  <p data-ulex-prose>
    Body copy holds a readable measure and the 1.4.8 line-height floor at
    every size.
  </p>
  <p data-ulex-prose data-ulex-emphasis="quiet">
    A quieter voice for captions and asides &mdash; the emphasis axis on a
    whole passage.
  </p>
  <p data-ulex-prose>
    Inline code is a chip with no attribute at all, like <code>tone</code>
    or <code>aria-current</code>, and names its language to be highlighted:
    <code class="language-css">[data-ulex-emphasis="quiet"] { --_emph: var(--ulex-text-subtle); }</code>
    or <code class="language-python">shelfmark(1400)</code>.
  </p>
</div>
```

## visually hidden

Clipped, not display:none — must stay in the accessibility tree.

- **Write it as:** `[data-ulex-visually-hidden]`
- **Axes:** —

```html
<div data-ulex-row>
  <button data-ulex-fill="outline">
    Delete<span data-ulex-visually-hidden> the Maps collection</span>
  </button>
  <span>A screen reader announces &ldquo;Delete the Maps collection&rdquo;.</span>
</div>
```

## skip link



- **Write it as:** `[data-ulex-skip-link]`
- **Axes:** —
- **The linter checks:** href pointing at the [data-ulex-main] id

```html
<a href="#main" data-ulex-skip-link>Skip to content</a>
<!-- … the page's nav … -->
<main id="main" data-ulex-main>…</main>
```

## tooltip

Opt-in with data-ulex-tooltip, and never derived from [title]: a global [title] transform leaves a hidden element that widens the page (1.4.10) and a tooltip that Escape cannot dismiss (1.4.13).

- **Write it as:** `[data-ulex-tooltip]`
- **Axes:** —

```html
<div data-ulex-row>
  <button data-ulex-fill="outline"
          data-ulex-tooltip="Dismissible with Escape, hoverable, and it stays until you leave.">
    Hover or focus me
  </button>
</div>
```
