"""Checks on how the page's JavaScript modules are joined."""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from bundle import bundle, BundleError

if TYPE_CHECKING:
    from pathlib import Path


def write(folder: Path, **files: str) -> Path:
    """Write modules named after the keywords and return the entry, main.js."""
    for name, text in files.items():
        (folder / f"{name}.js").write_text(text, encoding="utf-8")
    return folder / "main.js"


def test_modules_run_once_and_after_what_they_import(tmp_path: Path) -> None:
    entry = write(
        tmp_path,
        main="import { one } from './a.js';\nimport { two } from './b.js';\none(two);\n",
        a="import { two } from './b.js';\nconst secret = two;\nexport const one = () => secret;\n",
        b="export const two = 2;\n",
    )
    script = bundle(entry)
    assert script.count("const two = 2;") == 1
    assert script.index("const two = 2;") < script.index("const secret") < script.index("one(two)")
    assert "return { one };" in script
    assert "import " not in script
    assert "export " not in script


@pytest.mark.parametrize(
    ("files", "message"),
    [
        ({"main": "import { x } from './a.js';\n", "a": "const x = 1;\n"}, "does not export x"),
        (
            {
                "main": "import { x } from './a.js';\nexport const y = 1;\n",
                "a": "import { y } from './main.js';\nexport const x = y;\n",
            },
            "main.js -> a.js -> main.js",
        ),
        ({"main": "import x from './a.js';\n"}, "cannot bundle"),
        ({"main": "export default 1;\n"}, "cannot bundle"),
    ],
)
def test_what_cannot_be_joined_is_an_error(
    tmp_path: Path, files: dict[str, str], message: str
) -> None:
    with pytest.raises(BundleError, match=message):
        bundle(write(tmp_path, **files))
