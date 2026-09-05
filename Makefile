# ulex

CSS_FILES = src/css/01-contract.css \
            src/css/00-base.css \
            src/css/02-axes.css \
            src/css/03-layout.css \
            src/css/10-shell.css \
            src/css/15-card.css \
            src/css/20-button.css \
            src/css/25-dialog.css \
            src/css/30-field.css \
            src/css/35-accordion.css \
            src/css/40-alert.css \
            src/css/45-progress.css \
            src/css/50-badge.css \
            src/css/60-tag.css \
            src/css/70-table.css \
            src/css/80-bar.css \
            src/css/90-stat.css

.PHONY: check lint contrast manifest test css size gen tasks clean

## Everything CI runs.
check: gen manifest contrast lint test

## Regenerate everything derived from the manifest.
gen:
	@node tools/gen-matrix.mjs
	@node tools/gen-agents.mjs

manifest:
	@node tools/check-manifest.mjs

contrast:
	@node tools/contrast.mjs --level=aa
	@node tools/contrast.mjs --level=aaa

lint:
	@node tools/lint.mjs examples

test:
	@node --test test/*.test.mjs

css:
	@mkdir -p dist
	@cat $(CSS_FILES) > dist/ulex.css
	@cat themes/plain.css > dist/ulex-plain.css
	@cat themes/quiet.css > dist/ulex-quiet.css
	@echo "dist/ulex.css: $$(wc -c < dist/ulex.css | tr -d ' ') bytes"

size: css
	@gzip -9 -kf dist/ulex.css
	@echo "gzip: $$(wc -c < dist/ulex.css.gz | tr -d ' ') bytes"

## The backlog, if helical is installed.
tasks:
	@helical ls 2>/dev/null || \
	 (echo "helical not installed — tasks are markdown in .helical/tasks/:"; \
	  grep -h "^title:" .helical/tasks/*.md | sed "s/^title: /  · /")

clean:
	@rm -rf dist
