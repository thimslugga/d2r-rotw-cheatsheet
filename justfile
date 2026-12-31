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

# Format Python, JavaScript, CSS, HTML, JSON, TOML, Markdown, shell, YAML and this justfile.
[group('format')]
fmt:
    uv run ruff check --select I --fix
    uv run ruff format
    oxfmt
    tombi format
    rumdl fmt .
    shfmt -w scripts
    ryl format .
    just --fmt

# Check formatting without changing files.
[group('format')]
fmt-check:
    uv run ruff format --check
    oxfmt --check
    tombi format --check
    rumdl fmt --check .
    shfmt -d scripts
    just --fmt --check

# Run every linter.
[group('lint')]
lint: lint-py lint-types lint-js lint-toml lint-md lint-sh lint-yaml lint-prose lint-secrets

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
    [[ -d .github/styles/Commits ]] || vale --no-global sync
    uv run tools/prose.py .prose
    vale --no-global .

# Install the Vale styles again, after a change to the packages in .vale.ini.
[group('lint')]
vale-sync:
    vale --no-global sync

# Check a commit message in a file. The commit-msg hook runs this. Git writes the skipped ones.
[group('lint')]
lint-commit file:
    [[ -d .github/styles/Commits ]] || vale --no-global sync
    grep -Eq '^(Merge |Revert "|Reapply "|fixup! |squash! |amend! )' <(head -n 1 "$1") || vale --no-global --config=.vale-commit.ini --path=COMMIT_EDITMSG < "$1"

# Check every commit message after a base. CI runs this for pull requests and for main.
[group('lint')]
lint-commits base='origin/main':
    scripts/lint-commits.sh "$1"

# Scan the working tree for secrets.
[group('lint')]
lint-secrets:
    gitleaks dir . --redact --no-banner

# Scan the whole git history for secrets.
[group('lint')]
lint-secrets-history:
    gitleaks git . --redact --no-banner

# Everything: formatting, lints, tests.
[group('ci')]
check: fmt-check lint test

# Write CHANGELOG.md from the Conventional Commits.
[group('release')]
changelog:
    git cliff --output CHANGELOG.md
    rumdl fmt --no-exclude CHANGELOG.md

# Show the changes that are not released yet.
[group('release')]
changelog-preview:
    git cliff --unreleased

# Install the git hooks: pre-commit, commit-msg and pre-push.
[group('hooks')]
install-hooks:
    prek install --prepare-hooks --hook-type pre-commit --hook-type commit-msg --hook-type pre-push

# Run the pre-commit hooks on all files, not only staged ones. For after you add or change a hook.
[group('hooks')]
pre-commit-all-files:
    prek run --all-files

# Remove caches. dist/ is committed, so it stays.
[group('housekeeping')]
clean:
    rm -rf .ruff_cache .rumdl_cache .ryl_cache .pytest_cache htmlcov
    rm -f .venv/.coverage
