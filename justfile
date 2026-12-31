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

# Download the pinned game tables and other sources into sources/. Keeps what is there.
[group('build')]
fetch-sources:
    scripts/fetch-sources.sh

# Download the item pictures that data/art.json names and web/assets/items/ lacks.
[group('build')]
fetch-art:
    uv run --with pillow --with numpy --with scipy tools/fetch_art.py

# Write dist/index.html from the sources, data/ and web/.
[group('build')]
build:
    uv run tools/build.py

# Rebuild dist/index.html and run the Python and JavaScript tests.
[group('test')]
test: build
    uv run pytest
    node --test tests/*.test.js

# Run the Python tests with a coverage report.
[group('test')]
test-coverage:
    uv run pytest --cov --cov-report=term-missing

# Compare our attack speed rules with Warren's calculator.
[arg('jsdom_folder', help='Folder that holds node_modules/jsdom')]
[group('test')]
test-attack-speed jsdom_folder:
    node tests/ias-oracle.mjs sources/ias-warren "$1"

# Rebuild dist/index.html and test every page of it in Chromium.
[arg('playwright_folder', help='Folder that holds node_modules/playwright')]
[group('test')]
test-browser playwright_folder: build
    node tests/browser.cjs "$1"

# Format every source file and this justfile in place. Use check-formatting to only look.
[group('format')]
fmt:
    uv run ruff check --select I --fix
    uv run ruff format
    oxfmt
    tombi format
    rumdl fmt .
    shfmt -w scripts
    ryl format .
    "{{ just_executable() }}" --fmt

# Check the formatting of every source file. Changes nothing.
[group('format')]
check-formatting:
    uv run ruff format --check
    oxfmt --check
    tombi format --check
    rumdl fmt --check .
    shfmt -d scripts
    ryl format --check .
    "{{ just_executable() }}" --fmt --check

# Run every linter below, except those for commits and the history.
[group('lint')]
lint: lint-py lint-types lint-js lint-toml lint-md lint-sh lint-yaml lint-prose lint-secrets

# Lint Python with ruff.
[group('lint')]
lint-py:
    uv run ruff check

# Check the Python types with ty.
[group('lint')]
lint-types:
    uv run ty check

# Lint JavaScript with oxlint.
[group('lint')]
lint-js:
    oxlint

# Lint TOML with tombi.
[group('lint')]
lint-toml:
    tombi lint

# Lint Markdown with rumdl.
[group('lint')]
lint-md:
    rumdl check .

# Lint the shell scripts with shellcheck.
[group('lint')]
lint-sh:
    shellcheck scripts/*.sh

# Lint YAML with ryl.
[group('lint')]
lint-yaml:
    ryl check .

# Lint the prose of the docs and the page with Vale.
[group('lint')]
lint-prose: _ensure-vale-styles
    uv run tools/prose.py .prose
    vale --no-global .

# Download the Vale styles again. Needed after a change to the packages in .vale.ini.
[group('lint')]
sync-vale-styles:
    vale --no-global sync

# Download the Vale styles if they are missing.
_ensure-vale-styles:
    [[ -d .github/styles/Commits ]] || vale --no-global sync

# Lint one commit message with Vale, except those Git writes. The commit-msg hook runs this.
[arg('message_file', help='File that holds the message')]
[group('lint')]
lint-commit message_file: _ensure-vale-styles
    grep -Eq '^(Merge |Revert "|Reapply "|fixup! |squash! |amend! )' <(head -n 1 "$1") || vale --no-global --config=.vale-commit.ini --path=COMMIT_EDITMSG < "$1"

# Lint the message of every commit after a base with lint-commit. CI runs this.
[arg('base', help='Commit or branch to start after')]
[group('lint')]
lint-commits base='origin/main':
    scripts/lint-commits.sh "$1"

# Scan the working tree for secrets with gitleaks.
[group('lint')]
lint-secrets:
    gitleaks dir . --redact --no-banner

# Scan the whole git history for secrets with gitleaks.
[group('lint')]
lint-secrets-history:
    gitleaks git . --redact --no-banner

# Check formatting, lint, rebuild dist/index.html and test. The pre-push hook runs this.
[group('verify')]
check: check-formatting lint test

# Rewrite CHANGELOG.md from the commits with git-cliff.
[group('release')]
update-changelog:
    git cliff --output CHANGELOG.md
    rumdl fmt --no-exclude CHANGELOG.md

# Show the unreleased part of the changelog. Changes nothing.
[group('release')]
preview-changelog:
    git cliff --unreleased

# Install the pre-commit, commit-msg and pre-push hooks in this clone.
[group('hooks')]
install-hooks:
    prek install --prepare-hooks --hook-type pre-commit --hook-type commit-msg --hook-type pre-push

# Run the pre-commit hooks on all files, not only staged ones. Use it after changing a hook.
[group('hooks')]
pre-commit-all-files:
    prek run --all-files

# Delete the caches of the linters and tests. Keeps dist/, which is committed.
[group('housekeeping')]
clean:
    rm -rf .ruff_cache .rumdl_cache .ryl_cache .pytest_cache htmlcov
    rm -f .venv/.coverage
