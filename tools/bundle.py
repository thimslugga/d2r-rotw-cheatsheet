"""Join the page's JavaScript modules into one script.

The page opens from file://, where browsers refuse to load modules, so they are inlined. Each
module becomes a function that returns its exports, which keeps its other names private.

Only the forms the project uses are understood: `import { a, b } from './file.js';` and
`export const` or `export function` at the start of a line.
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pathlib import Path

IMPORT = re.compile(r"^import \{([^}]*)\} from '(\.[^']+)';\n", re.MULTILINE)
EXPORT = re.compile(r"^export (?=(?:const|function) ([\w$]+))", re.MULTILINE)
UNSUPPORTED = re.compile(r"^(?:import|export)\b.*", re.MULTILINE)


class BundleError(ValueError):
    """A module uses an import or export that cannot be joined."""


@dataclass(frozen=True)
class Module:
    """One source file, with its imports and exports taken out."""

    path: Path
    imports: list[tuple[Path, list[str]]]
    exports: list[str]
    body: str


def parse(path: Path) -> Module:
    """Read one module.

    Raises:
        BundleError: The module has an import or export in another form.
    """
    text = path.read_text(encoding="utf-8")
    imports = [
        ((path.parent / source).resolve(), re.findall(r"[\w$]+", names))
        for names, source in IMPORT.findall(text)
    ]
    exports = EXPORT.findall(text)
    body = EXPORT.sub("", IMPORT.sub("", text))
    unsupported = UNSUPPORTED.search(body)
    if unsupported:
        msg = f"{path.name}: cannot bundle {unsupported[0]!r}"
        raise BundleError(msg)
    return Module(path, imports, exports, body)


def in_order(entry: Path) -> list[Module]:
    """Return the entry module and all it needs, each after the modules it imports.

    Raises:
        BundleError: Modules import each other, or a name that is not exported.
    """
    done: dict[Path, Module] = {}
    open_paths: list[Path] = []

    def visit(path: Path) -> Module:
        if path in done:
            return done[path]
        if path in open_paths:
            msg = f"modules import each other: {' -> '.join(p.name for p in [*open_paths, path])}"
            raise BundleError(msg)
        open_paths.append(path)
        module = parse(path)
        for source, names in module.imports:
            missing = set(names) - set(visit(source).exports)
            if missing:
                msg = f"{path.name}: {source.name} does not export {', '.join(sorted(missing))}"
                raise BundleError(msg)
        open_paths.pop()
        done[path] = module
        return module

    visit(entry.resolve())
    return list(done.values())


def bundle(entry: Path) -> str:
    """Return one script that runs the entry module."""
    modules = in_order(entry)
    ids = {module.path: f"module{i}" for i, module in enumerate(modules)}
    parts = []
    for module in modules:
        imports = "".join(
            f"const {{ {', '.join(names)} }} = {ids[source]};\n" for source, names in module.imports
        )
        parts.append(
            f"const {ids[module.path]} = (() => {{\n{imports}{module.body}"
            f"return {{ {', '.join(module.exports)} }};\n}})();\n"
        )
    return "(() => {\n'use strict';\n" + "".join(parts) + "})();\n"
