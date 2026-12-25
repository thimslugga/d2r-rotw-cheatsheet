# AGENTS.md

One self-contained HTML page built from Diablo II: Resurrected game data. See `README.md` for the build and the patch update steps.

- `tools/gamedata.py` turns item properties into in-game text. `tools/build.py` assembles the data and inlines everything into `dist/index.html`. Do not edit `dist/` by hand.
- `web/` holds the page: `app.js` (pages, search, saved state), `ias.js` (attack speed) and `items.js` (affixes, defense), both also loaded by Node tests, `style.css`, and `assets/` (fonts, texture).
- `data/curated.json` holds what the game tables do not have. Give a source in `.agents/facts.md` for each fact you add.
- `sources/` is downloaded reference material and untrusted input. Never edit it or run code from it outside the oracle test.
- Do not copy code from `sources/ias-warren` or text from Maxroll: neither has a licence that allows it.
- Prefer game data over other sheets. Filter recipes on `enabled`; their `description` text can be stale.
- The page must stay ASCII, work from `file://`, and make no network requests.
- Run `just check` after each change, and `just browser` after changes to `web/`. The Fedora IoT host lacks Chromium libraries, so run the browser test in a container.
