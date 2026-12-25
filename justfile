# List the recipes
default:
    @just --list

# Download the pinned sources
fetch:
    scripts/fetch-sources.sh

# Build dist/index.html
build:
    python3 tools/build.py

# Lint, type check, test and build
check: build
    uv run -q ruff check .
    uv run -q ty check tools
    uv run -q pytest -q
    node --test tests/ias.test.js
    shellcheck scripts/*.sh

# Compare the attack speed engine with Warren's calculator. DEPS is a folder with node_modules/jsdom
oracle DEPS:
    node tests/ias-oracle.mjs sources/ias-warren {{DEPS}}

# Open every page in Chromium. DEPS is a folder with node_modules/playwright
browser DEPS: build
    node tests/browser.cjs {{DEPS}}
