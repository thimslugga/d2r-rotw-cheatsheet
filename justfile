# Project tasks. Run `just` to list them.
# Needs the tools in mise.toml (`mise install`), plus git and curl.

set shell := ["bash", "-euo", "pipefail", "-c"]
set positional-arguments
set dotenv-load := false

# List the recipes.
[private]
default:
    @just --list --unsorted

# Create the virtual environment and install the locked dependencies.
[group('build')]
setup:
    uv sync --locked

# Download the pinned sources.
[group('build')]
fetch:
    scripts/fetch-sources.sh

# Download the item pictures that data/art.json names and web/assets/items/ lacks.
[group('build')]
fetch-art:
    uv run --with pillow --with numpy --with scipy tools/fetch_art.py

# Build dist/index.html.
[group('build')]
build:
    uv run tools/build.py

# Run the Python and JavaScript tests against a fresh build.
[group('test')]
test: build
    uv run pytest
    node --test tests/*.test.js

# Run the Python tests with a coverage report.
[group('test')]
cov:
    uv run pytest --cov --cov-report=term-missing

# Compare the attack speed engine with Warren's calculator. deps: a folder with node_modules/jsdom.
[group('test')]
oracle deps:
    node tests/ias-oracle.mjs sources/ias-warren "$1"

# Open every page in Chromium. deps: a folder with node_modules/playwright.
[group('test')]
browser deps: build
    node tests/browser.cjs "$1"

# Format Python, JavaScript, CSS, HTML, JSON, TOML, Markdown, shell and YAML.
[group('format')]
fmt:
    uv run ruff check --select I --fix
    uv run ruff format
    oxfmt
    tombi format
    rumdl fmt .
    shfmt -w scripts
    ryl format .

# Check formatting without changing files.
[group('format')]
fmt-check:
    uv run ruff format --check
    oxfmt --check
    tombi format --check
    rumdl fmt --check .
    shfmt -d scripts

# Run every linter.
[group('lint')]
lint: lint-py lint-types lint-js lint-toml lint-md lint-sh lint-yaml lint-prose

# Ruff lint.
[group('lint')]
lint-py:
    uv run ruff check

# Type-check with ty.
[group('lint')]
lint-types:
    uv run ty check

# Lint JavaScript.
[group('lint')]
lint-js:
    oxlint

# Lint TOML.
[group('lint')]
lint-toml:
    tombi lint

# Lint Markdown.
[group('lint')]
lint-md:
    rumdl check .

# Lint shell scripts.
[group('lint')]
lint-sh:
    shellcheck scripts/*.sh

# Lint YAML.
[group('lint')]
lint-yaml:
    ryl check .

# Check the prose of the docs and the page. Installs the Vale styles on the first run.
[group('lint')]
lint-prose:
    [[ -d .github/styles/ai-tells ]] || vale --no-global sync
    uv run tools/prose.py .prose
    vale --no-global .

# Install the Vale styles again, after a change to the packages in .vale.ini.
[group('lint')]
vale-sync:
    vale --no-global sync

# Everything: formatting, lints, tests.
[group('ci')]
check: fmt-check lint test

# Remove caches. dist/ is committed, so it stays.
[group('housekeeping')]
clean:
    rm -rf .ruff_cache .rumdl_cache .ryl_cache .pytest_cache htmlcov
    rm -f .venv/.coverage
