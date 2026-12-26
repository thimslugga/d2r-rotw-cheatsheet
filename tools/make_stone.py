#!/usr/bin/env python3
"""Write web/assets/stone.png, the seamless dark stone texture.

Run by hand; the result is committed. The same seed always gives the same file.
"""

from __future__ import annotations

import random
import struct
import sys
import zlib

from gamedata import ROOT

OUTPUT = ROOT / "web" / "assets" / "stone.png"
SIZE = 256
SEED = 1996
SHADES = 16
# Grid cells per side of each noise layer, and its share of the result.
LAYERS = ((6, 0.12), (16, 0.2), (64, 0.3), (128, 0.38))
CONTRAST = 22
BRIGHTNESS = 6


def smooth(cells: int) -> list[tuple[int, int, float]]:
    """Return for each pixel the two grid cells around it and the eased blend between them."""
    out = []
    for pixel in range(SIZE):
        position = pixel * cells / SIZE
        cell = int(position)
        part = position - cell
        # The last cell blends into the first, so the tile repeats without a seam.
        out.append((cell, (cell + 1) % cells, part * part * (3 - 2 * part)))
    return out


def noise(rng: random.Random, cells: int) -> list[list[float]]:
    """Return one layer of value noise."""
    grid = [[rng.random() for _ in range(cells)] for _ in range(cells)]
    axis = smooth(cells)

    def across(row: list[float]) -> list[float]:
        return [row[left] * (1 - t) + row[right] * t for left, right, t in axis]

    wide = [across(row) for row in grid]
    return [
        [a * (1 - t) + b * t for a, b in zip(wide[top], wide[low], strict=True)]
        for top, low, t in axis
    ]


def chunk(kind: bytes, body: bytes) -> bytes:
    """Return one PNG chunk with its length and checksum."""
    checksum = zlib.crc32(kind + body)
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", checksum)


def encode(rows: list[bytes]) -> bytes:
    """Encode rows of palette indexes as a PNG."""
    palette = b"".join(bytes((13 + i, 11 + i, 10 + round(i * 0.9))) for i in range(SHADES))
    header = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 3, 0, 0, 0)
    pixels = b"".join(b"\0" + row for row in rows)
    return b"\x89PNG\r\n\x1a\n" + b"".join(
        (
            chunk(b"IHDR", header),
            chunk(b"PLTE", palette),
            chunk(b"IDAT", zlib.compress(pixels, 9)),
            chunk(b"IEND", b""),
        )
    )


def main() -> int:
    """Write the texture and return the exit status."""
    # A repeatable texture, not a secret.
    rng = random.Random(SEED)  # ruff: ignore[suspicious-non-cryptographic-random-usage]
    layers = [(noise(rng, cells), share) for cells, share in LAYERS]

    def shade(x: int, y: int) -> int:
        level = sum(layer[y][x] * share for layer, share in layers)
        return max(0, min(SHADES - 1, round((level - 0.5) * CONTRAST + BRIGHTNESS)))

    rows = [bytes(shade(x, y) for x in range(SIZE)) for y in range(SIZE)]
    OUTPUT.write_bytes(encode(rows))
    print(f"{OUTPUT.relative_to(ROOT)}: {OUTPUT.stat().st_size // 1024} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
