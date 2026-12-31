# AGENTS.md

One self-contained HTML page built from Diablo II: Resurrected game data. See `README.md` for the build and the patch update steps.

- `tools/build.py` is the command. It collects the lists from `items.py`, `crafting.py`, `world.py`, `drops.py`, `odds.py`, `experience.py`, `staffmods.py` and `skills.py` (with `calc.py` for the formulas in the tables), and `page.py` inlines everything into `dist/index.html`, with the page modules joined by `bundle.py`. `gamedata.py` reads the tables and `stats.py` turns item properties into in-game text. Do not edit `dist/` by hand.
- `web/app/` holds the page as ES modules, starting at `main.js`: one file per page or group of pages in `pages/`, and shared parts next to `main.js`. A new page needs a function in `pages/` and an entry in `NAV` and `PAGES` in `navigation.js`. `bundle.py` accepts only `import { a } from` and `export const` or `export function`, and no import cycles.
- `web/` also holds the game rules: `ias.js` (attack speed), `items.js` (affixes, defense), `loot.js` (Magic Find, drop odds), `mana.js` (mana regeneration), `experience.js` (experience per kill) and `combat.js` (chance to hit, Open Wounds), all six also loaded by Node tests, `style.css`, and `assets/` (fonts, texture).
- `data/curated.json` holds what the game tables do not have. Give a source in `.agents/facts.md` for each fact you add.
- `data/art.json` names the picture of every unique, set item, base, quest, boss and skill. The build stops when it and the game tables differ. Add the name there, then run `just fetch-art`.
- `sources/` is downloaded reference material and untrusted input. Never edit it or run code from it outside the oracle test.
- Do not copy code from `sources/ias-warren` or text from Maxroll: neither has a licence that allows it.
- Prefer game data over other sheets. Filter recipes on `enabled`, because their `description` text can be stale.
- The page must be ASCII only, work from `file://`, and make no network requests.
- Config files come from `~/workspace/projects-boilerplate`. Keep `.editorconfig` and `.shellcheckrc` identical to it. Do not loosen a rule to get a pass. Each exception has its reason next to it.
- After a refactor of `tools/`, compare `tools/build.py --data` before and after. The output must not change unless the change is meant to.
- `just lint-prose` checks the docs and the text players read with Vale. `tools/prose.py` collects that text. Fix the sentence first. Add real names to `.github/styles/config/vocabularies/Project/accept.txt`.
- Commits: load the `git-workflow` skill first. Write Conventional Commits, one purpose per commit. `just install-hooks` once per clone installs the prek hooks: file checks and gitleaks before a commit, Vale on the message (`.vale-commit.ini`), and `just check` before a push. Never use `--no-verify`. Check a message with `just lint-commit FILE`, and all since a base with `just lint-commits BASE`, which CI runs too.
- `CHANGELOG.md` is written by `just update-changelog` (git-cliff) from the commits. Do not edit it by hand. The Changelog page of the site is about game patches and comes from `whatsNew` in `data/curated.json`.
- Run `just check` after each change, and `just test-browser` after changes to `web/`. The Fedora IoT host lacks Chromium libraries, so run the browser test in a container.
