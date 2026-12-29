"""Give a sharp picture the colors of another picture of the same item.

The game colors only some parts of a unique or set item, such as the metal of an axe but not its
handle. The older pictures show that but are coarse. The shape and light come from the sharp
picture here, and the color of each part from the older one.
"""

from __future__ import annotations

from typing import Any

import numpy as np  # ty: ignore[import-not-found] - comes from `uv run --with numpy`
from PIL import Image  # ty: ignore[import-not-found] - comes from `uv run --with pillow`
from scipy.ndimage import gaussian_filter  # ty: ignore[import-not-found] - from `uv run --with scipy`

# numpy is not installed when the types are checked.
type Array = Any

TO_XYZ = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WHITE = np.array([0.9505, 1.0, 1.089])
# Below these values the sRGB and CIELAB curves are straight lines.
SRGB_KNEE, LINEAR_KNEE, LAB_KNEE = 0.04045, 0.0031308, 0.008856
# How far the color of a part spreads, in pixels: close by, and where the outlines differ.
NEAR, FAR = 3, 24
SOLID = 128
# The older pictures are harsher, so the brightness moves only part of the way.
BRIGHTNESS = 0.5
# Limits for how much the color grows or fades with the brightness.
LEAST, MOST = 0.7, 1.7


def to_lab(rgb: Array) -> Array:
    """Convert sRGB from 0 to 255 into CIELAB, which separates light from color."""
    part = rgb / 255
    linear = np.where(part > SRGB_KNEE, ((part + 0.055) / 1.055) ** 2.4, part / 12.92)
    xyz = linear @ TO_XYZ.T / WHITE
    f = np.where(xyz > LAB_KNEE, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    x, y, z = f[..., 0], f[..., 1], f[..., 2]
    return np.stack([116 * y - 16, 500 * (x - y), 200 * (y - z)], axis=-1)


def to_rgb(lab: Array) -> Array:
    """Convert CIELAB back into sRGB bytes."""
    y = (lab[..., 0] + 16) / 116
    f = np.stack([y + lab[..., 1] / 500, y, y - lab[..., 2] / 200], axis=-1)
    xyz = np.where(f**3 > LAB_KNEE, f**3, (f - 16 / 116) / 7.787) * WHITE
    linear = np.clip(xyz @ np.linalg.inv(TO_XYZ).T, 0, 1)
    part = np.where(linear > LINEAR_KNEE, 1.055 * linear ** (1 / 2.4) - 0.055, 12.92 * linear)
    return (np.clip(part, 0, 1) * 255).round().astype("uint8")


def spread(values: Array, inside: Array) -> Array:
    """Smooth one channel and carry it past the outline of the picture it came from."""
    near, far = gaussian_filter(inside, NEAR), gaussian_filter(inside, FAR)
    close = gaussian_filter(values * inside, NEAR) / (near + 1e-6)
    wide = gaussian_filter(values * inside, FAR) / (far + 1e-6)
    share = np.clip(near * 4, 0, 1)
    return close * share + wide * (1 - share)


def recolor(sharp: Image.Image, colors: Image.Image) -> Image.Image:
    """Return the sharp picture in the colors of the other. Both are cropped to the item."""
    shape = np.asarray(sharp).astype(float)
    source = np.asarray(colors.resize(sharp.size, Image.Resampling.BICUBIC)).astype(float)
    outline, inside = shape[..., 3] > SOLID, source[..., 3] > SOLID
    light, tint = to_lab(shape[..., :3]), to_lab(source[..., :3])
    brighter = tint[..., 0][inside].mean() - light[..., 0][outline].mean()
    level = np.clip(light[..., 0] + BRIGHTNESS * brighter, 0, 100)
    there, *hues = (spread(tint[..., i], inside * 1.0) for i in range(3))
    # A dark part shows little of its color, so a part that gets lighter gets more of it.
    strength = np.clip(level / np.maximum(there, 1), LEAST, MOST)
    lab = np.stack([level, *(hue * strength for hue in hues)], axis=-1)
    return Image.fromarray(np.dstack([to_rgb(lab), shape[..., 3].astype("uint8")]), "RGBA")
