"""Draw the Plans planet and cut its clouds from the hero. Needs numpy and Pillow.

The planet spins under the plans, so its light has to be radial: every shade depends
on the distance from the center, or points outward, and never on up or down.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ART = Path(__file__).resolve().parents[1] / "mobile/assets/art"
SIZE, OUT = 2400, 1600
RADIUS = 0.875  # The disc's share of the canvas; the rest is room for bushes.
rng = np.random.default_rng(23)

axis = (np.arange(SIZE) - (SIZE - 1) / 2) / (SIZE / 2)
x, y = np.meshgrid(axis, axis)
r = np.hypot(x, y) / RADIUS


def rgb(value):
    return np.array([int(value[i:i + 2], 16) for i in (0, 2, 4)], float)


def noise(cells):
    """Smooth value noise in 0..1."""
    grid = rng.random((cells + 3, cells + 3)).astype("float32")
    t = (axis + 1) / 2 * cells + 1
    i = np.clip(t.astype(int), 1, cells)
    f = t - i
    w = np.stack([(1 - f) ** 3, 3 * f**3 - 6 * f**2 + 4, -3 * f**3 + 3 * f**2 + 3 * f + 1, f**3]) / 6
    cols = sum(w[k][None] * grid[:, i + k - 1] for k in range(4))
    return sum(w[k][:, None] * cols[i + k - 1] for k in range(4))


def fuzz(blur):
    image = Image.fromarray(np.uint8(rng.normal(128, 45, (SIZE, SIZE)).clip(0, 255)))
    return (np.asarray(image.filter(ImageFilter.GaussianBlur(blur)), float) - 128)[..., None]


def mix(a, b, t):
    return a + (b - a) * t


felt = fuzz(1.4) * 0.7 + fuzz(3.5) * 0.9
field = 0.78 * noise(6) + 0.22 * noise(13)
cut = np.quantile(field[r < 1], 0.42)
d = (field - cut) / (np.quantile(field[r < 1], 0.95) - cut)

land = np.clip(d / 0.012 + 0.5, 0, 1)[..., None]
shadow = np.exp(-(np.clip(-d, 0, None) / 0.09) ** 2)[..., None]
foam = np.exp(-(((d + 0.13) / 0.03) ** 2))[..., None]
lip = np.exp(-(((d - 0.05) / 0.045) ** 2))[..., None]
sea = mix(rgb("2FB2F2"), rgb("1E9FE6"), noise(5)[..., None])
sea = mix(mix(sea, rgb("7FD6FB"), foam * 0.55), rgb("1583C4"), shadow * 0.5)
grass = mix(rgb("9CCB2E"), rgb("DCDF33"), np.clip(noise(5)[..., None] * 1.5 - 0.25, 0, 1))
grass = mix(grass, rgb("EDF07A"), lip * 0.55)
color = mix(sea, grass, land) + felt
edge = np.clip(r, 0, 1)[..., None]
color = color + 16 * np.exp(-(((edge - 0.95) / 0.03) ** 2)) - 26 * np.clip((edge - 0.975) / 0.025, 0, 1) ** 2
alpha = np.clip((1 - r) * RADIUS * SIZE / 2 / 1.5, 0, 1)

layer = np.zeros((SIZE, SIZE, 4))


def ball(cx, cy, size, tone, out):
    """A felt ball lit from outside the planet. `out` is the unit vector away from the center."""
    dx, dy = (x - cx) / size, (y - cy) / size
    q = np.hypot(dx, dy)
    a = np.clip((1 - q) * size * SIZE / 2 / 1.5, 0, 1)[..., None]
    lit = (dx * out[0] + dy * out[1])[..., None]
    c = tone + 34 * lit - 26 * q[..., None] ** 3 + felt * 1.2
    layer[..., :3] = mix(layer[..., :3], c, a)
    layer[..., 3:] = np.maximum(layer[..., 3:], a)


def place(angle, along, up):
    """A point `up` from the rim, `along` it, for a prop standing at `angle` from the top."""
    out = np.array([np.sin(angle), -np.cos(angle)])
    side = np.array([-out[1], out[0]])
    return out * (RADIUS + up) + side * along, out


GREENS = [rgb("2F8F3E"), rgb("4FA53A"), rgb("1F7440")]
# Plans stand every 36 degrees, so the greenery grows in between.
for step in range(10):
    angle = np.radians(18 + 36 * step + rng.uniform(-3, 3))
    tone, scale = GREENS[step % 3], rng.uniform(0.8, 1.15)
    for along, up, size in [(-0.05, 0.004, 0.033), (0.052, 0.002, 0.03), (0, 0.022, 0.046)]:
        (cx, cy), out = place(angle, along * scale, up * scale)
        ball(cx, cy, size * scale, tone, out)
for index in range(26):
    # Flowers lie on the grass inside the rim.
    angle, depth = rng.uniform(0, 2 * np.pi), rng.uniform(0.06, 0.45)
    (cx, cy), out = place(angle, 0, -depth)
    px, py = int((cx + 1) / 2 * SIZE), int((cy + 1) / 2 * SIZE)
    if d[max(0, py - 40):py + 40, max(0, px - 40):px + 40].min() < 0.12:
        continue
    for petal in range(5):
        turn = petal * 2 * np.pi / 5 + index
        ball(cx + 0.013 * np.cos(turn), cy + 0.013 * np.sin(turn), 0.0095, rgb("F7F4EA"), out)
    ball(cx, cy, 0.0085, rgb("F4C82E"), out)

props = layer[..., 3:]
total = np.maximum(alpha[..., None], props)
color = mix(color, layer[..., :3], props)
planet = Image.fromarray(np.dstack([color.clip(0, 255), total * 255]).astype("uint8"), "RGBA")
planet.resize((OUT, OUT), Image.LANCZOS).save(ART / "planet.webp", quality=82, method=6)

hero = np.asarray(Image.open(ART / "hero-table.webp").convert("RGB"), float)
for name, box in {"cloud-left": (34, 200, 202, 306), "cloud-right": (1050, 184, 1252, 306)}.items():
    part = hero[box[1]:box[3], box[0]:box[2]]
    sky = np.median(part[:4].reshape(-1, 3), axis=0)
    a = np.clip((part[..., :1] - sky[0] - 8) / 38, 0, 1)
    c = (part - sky * (1 - a)) / np.maximum(a, 0.05)
    Image.fromarray(np.dstack([c.clip(0, 255), a * 255]).astype("uint8"), "RGBA").save(ART / f"{name}.webp", quality=90, method=6)
