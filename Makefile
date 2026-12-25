# ulex

CSS_FILES = src/css/01-contract.css \
            src/css/01-themes.css \
            src/css/00-base.css \
            src/css/02-axes.css \
            src/css/03-layout.css \
            src/css/10-shell.css \
            src/css/12-breadcrumb.css \
            src/css/15-card.css \
            src/css/18-avatar.css \
            src/css/20-button.css \
            src/css/22-switch.css \
            src/css/25-dialog.css \
            src/css/28-pagination.css \
            src/css/30-field.css \
            src/css/35-accordion.css \
            src/css/40-alert.css \
            src/css/45-progress.css \
            src/css/48-skeleton.css \
            src/css/50-badge.css \
            src/css/52-spinner.css \
            src/css/55-tabs.css \
            src/css/58-dropdown.css \
            src/css/60-tag.css \
            src/css/62-toast.css \
            src/css/65-tooltip.css \
            src/css/70-table.css \
            src/css/80-bar.css \
            src/css/90-stat.css

## The documentation module: docs navigation, admonitions and code blocks,
## with copy, scroll-spy and highlighting. Opt-in, built to its own files.
DOCS_CSS_FILES = $(sort $(wildcard src/css/docs/*.css))
DOCS_JS_FILES  = $(sort $(wildcard src/js/docs/*.js))

JS_FILES = src/js/00-tabs.js \
           src/js/05-dialog.js \
           src/js/10-tooltip.js \
           src/js/20-dropdown.js \
           src/js/30-toast.js

.PHONY: serve bundle check extensions lint contrast manifest test browser css js size gen tasks clean

## Everything CI runs.
check: gen manifest extensions contrast lint test

## Regenerate everything derived from the manifest.
gen:
	@node tools/gen-matrix.mjs
	@node tools/gen-agents.mjs
	@node tools/gen-docs.mjs
	@node tools/gen-gallery.mjs
	@node tools/gen-skill.mjs

manifest:
	@node tools/check-manifest.mjs

## Every extension's CSS: its own layer, its own attributes, token colours.
extensions:
	@node tools/check-extensions.mjs

contrast:
	@node tools/contrast.mjs

lint:
	@node tools/lint.mjs examples docs

test: css js
	@node --test test/*.test.mjs

## Behaviour, layout and random use. ULEX_SEED=n replays one random run. Needs a Chrome or Chromium on the
## machine and nothing else; set ULEX_CHROME if it is somewhere unusual.
browser: css js
	@node --test test/browser.test.mjs

css:
	@mkdir -p dist
	@cat $(CSS_FILES) > dist/ulex.css
	@cat $(DOCS_CSS_FILES) > dist/ulex-docs.css
	@echo "dist/ulex.css: $$(wc -c < dist/ulex.css | tr -d ' ') bytes, ulex-docs.css: $$(wc -c < dist/ulex-docs.css | tr -d ' ')"

js:
	@mkdir -p dist
	@for f in $(JS_FILES) $(DOCS_JS_FILES); do node --check $$f || exit 1; done
	@{ echo '(function () {'; \
	   echo '/* Nothing to do on a server, or the second time it is loaded. */'; \
	   echo 'if (typeof document === "undefined" || (window.ulex && window.ulex.started)) return;'; \
	   echo '(window.ulex = window.ulex || {}).started = true;'; \
	   cat $(JS_FILES); echo '})();'; } > dist/ulex.js
	@{ echo '(function () {'; \
	   echo 'if (typeof document === "undefined" || (window.ulex && window.ulex.docsStarted)) return;'; \
	   echo '(window.ulex = window.ulex || {}).docsStarted = true;'; \
	   echo 'function start() {'; cat $(DOCS_JS_FILES); echo '}'; \
	   echo 'if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();'; \
	   echo '})();'; } > dist/ulex-docs.js
	@node tools/gen-check.mjs
	@node tools/gen-types.mjs
	@node --check dist/ulex.js && node --check dist/ulex-docs.js && node --check dist/ulex-check.js
	@echo "dist/ulex.js: $$(wc -c < dist/ulex.js | tr -d ' ') bytes"

size: css js
	@gzip -9 -kf dist/ulex.css dist/ulex.js dist/ulex-docs.css dist/ulex-docs.js
	@echo "gzip, core: css $$(wc -c < dist/ulex.css.gz | tr -d ' ')  js $$(wc -c < dist/ulex.js.gz | tr -d ' ') bytes"
	@echo "gzip, docs: css $$(wc -c < dist/ulex-docs.css.gz | tr -d ' ')  js $$(wc -c < dist/ulex-docs.js.gz | tr -d ' ') bytes"

## The backlog, if helical is installed.
tasks:
	@helical ls 2>/dev/null || \
	 (echo "helical not installed — tasks are markdown in .helical/tasks/:"; \
	  grep -h "^title:" .helical/tasks/*.md | sed "s/^title: /  · /")

## The examples and docs on http://localhost:4173, as top-level pages whose
## DOM and console browser tooling can read. PORT=... to change it.
serve: gen
	@node tools/serve.mjs

## One self-contained page: every component, every stylesheet and script
## inlined, no <html>/<head>/<body>. Opens from disk; publishable as is.
bundle:
	@node tools/gen-gallery.mjs --bundle

clean:
	@rm -rf dist
