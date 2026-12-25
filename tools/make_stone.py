"""Write web/assets/stone.png, the seamless dark stone texture. Run by hand; the result is committed."""

import random
import struct
import zlib
from pathlib import Path

SIZE = 256


def layer(rng: random.Random, cells: int) -> list[list[float]]:
    """Value noise that wraps around at the edges."""
    grid = [[rng.random() for _ in range(cells)] for _ in range(cells)]
    out = []
    for y in range(SIZE):
        row = []
        for x in range(SIZE):
            gx, gy = x * cells / SIZE, y * cells / SIZE
            x0, y0 = int(gx), int(gy)
            fx, fy = (t * t * (3 - 2 * t) for t in (gx - x0, gy - y0))
            x1, y1 = (x0 + 1) % cells, (y0 + 1) % cells
            top = grid[y0][x0] * (1 - fx) + grid[y0][x1] * fx
            low = grid[y1][x0] * (1 - fx) + grid[y1][x1] * fx
            row.append(top * (1 - fy) + low * fy)
        out.append(row)
    return out


def main() -> None:
    rng = random.Random(1996)
    layers = [(layer(rng, cells), share) for cells, share in ((6, 0.12), (16, 0.2), (64, 0.3), (128, 0.38))]
    raw = b""
    for y in range(SIZE):
        shades = [sum(n[y][x] * share for n, share in layers) for x in range(SIZE)]
        raw += b"\0" + bytes(max(0, min(15, round((s - 0.5) * 22 + 6))) for s in shades)
    palette = b"".join(bytes((13 + i, 11 + i, 10 + round(i * 0.9))) for i in range(16))

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 3, 0, 0, 0))
    png += chunk(b"PLTE", palette) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    (Path(__file__).resolve().parent.parent / "web" / "assets" / "stone.png").write_bytes(png)


if __name__ == "__main__":
    main()
