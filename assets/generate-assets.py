#!/usr/bin/env python3
# Engineered by uncoalesced
"""Generate ScamSniff SVG assets from E:/uncoalescedDZN Mosaic System rules.

Builds:
  - assets/logo/scamsniff-mark.svg              (18x18 Watermelon '!' on Graphite)
  - assets/logo/scamsniff-mark-transparent.svg  (18x18 Watermelon '!', transparent)
  - assets/logo/favicon.svg                     (32px-legible Watermelon '!' icon)
  - assets/logo/scamsniff-banner.svg            (1200x300 README/social banner)

Stdlib only.
"""
import argparse
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOKENS_PATH = ROOT / "tokens.json"
OUT_DIR = ROOT / "logo"

# 18x18 exclamation silhouette: centered horizontally across cols 7..10,
# vertically across rows 2..15. Center 2x2 hole (rows 8-9, cols 8-9) stays empty
# so the uncoalesced "centre never coalesces" rule holds structurally.
EXCLAMATION_18X18 = [
    "..................",
    "..................",
    ".......####.......",
    ".......####.......",
    ".......####.......",
    ".......####.......",
    ".......####.......",
    ".......####.......",
    ".......#..#.......",
    ".......#..#.......",
    "........##........",
    "........##........",
    "..................",
    "..................",
    "........##........",
    "........##........",
    "..................",
    "..................",
]


def load_tokens() -> dict:
    return json.loads(TOKENS_PATH.read_text(encoding="utf-8"))


def build_mark_cells(tokens: dict, seed: int) -> list[dict]:
    rng = random.Random(seed)
    ramp = tokens["ramp"]["watermelon"]
    palette = [
        (ramp["shade"], 0.20),
        (ramp["base"], 0.60),
        (ramp["tint"], 0.20),
    ]
    colors, weights = zip(*palette)
    circle_p = tokens["shape"]["circleMix"]
    center_hole = {tuple(pair) for pair in tokens["grid"]["centerHole"]}

    cells: list[dict] = []
    for r, row_str in enumerate(EXCLAMATION_18X18):
        for c, ch in enumerate(row_str):
            if ch != "#":
                continue
            if (r, c) in center_hole:
                raise AssertionError(f"center hole cell ({r}, {c}) must remain empty")
            # Keep bottom 2x2 dot predominantly circular so the '!' reads cleanly at small sizes.
            if r >= 14:
                shape = "circle"
                color = ramp["base"]
            else:
                shape = "circle" if rng.random() < circle_p else "square"
                color = rng.choices(colors, weights=weights, k=1)[0]
            cells.append({"row": r, "col": c, "shape": shape, "color": color})
    return cells


def render_cell_svg(cell: dict, ox: float, oy: float, cell_size: float, shape_spec: dict) -> str:
    cx = ox + cell["col"] * cell_size + cell_size / 2
    cy = oy + cell["row"] * cell_size + cell_size / 2
    if cell["shape"] == "circle":
        radius = cell_size * shape_spec["circleDiameterRatio"] / 2
        return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{radius:.1f}" fill="{cell["color"]}"/>'
    side = cell_size * shape_spec["squareSideRatio"]
    rad = side * shape_spec["squareCornerRadiusRatio"]
    x, y = cx - side / 2, cy - side / 2
    return (
        f'<rect x="{x:.1f}" y="{y:.1f}" width="{side:.1f}" height="{side:.1f}" '
        f'rx="{rad:.1f}" fill="{cell["color"]}"/>'
    )


def render_mark_svg(tokens: dict, cells: list[dict], transparent: bool = False) -> str:
    canvas = tokens["grid"]["canvas"]
    cell_size = tokens["grid"]["cellSize"]
    bg = tokens["color"]["graphite"]
    shape_spec = tokens["shape"]

    parts = [f'<svg viewBox="0 0 {canvas} {canvas}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="scamsniff mark">']
    if not transparent:
        parts.append(f'<rect width="{canvas}" height="{canvas}" fill="{bg}"/>')
    for cell in cells:
        parts.append(render_cell_svg(cell, 0.0, 0.0, cell_size, shape_spec))
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


def render_favicon_svg(tokens: dict) -> str:
    """High-contrast favicon optimized for 16px-32px browser tabs."""
    bg = tokens["color"]["graphite"]
    watermelon = tokens["color"]["watermelon"]
    tint = tokens["ramp"]["watermelon"]["tint"]
    return "\n".join([
        '<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="scamsniff favicon">',
        f'  <rect width="32" height="32" rx="6" fill="{bg}"/>',
        f'  <rect x="12.5" y="5" width="7" height="9" rx="1.5" fill="{watermelon}"/>',
        f'  <rect x="12.5" y="14.5" width="1.8" height="2.8" rx="0.6" fill="{tint}"/>',
        f'  <rect x="17.7" y="14.5" width="1.8" height="2.8" rx="0.6" fill="{tint}"/>',
        f'  <rect x="13.5" y="17.8" width="5" height="2.2" rx="1" fill="{watermelon}"/>',
        f'  <circle cx="16" cy="24.5" r="2.6" fill="{watermelon}"/>',
        '</svg>',
    ]) + "\n"


def render_banner_svg(tokens: dict, cells: list[dict], seed: int) -> str:
    w, h = 1200, 300
    bg = tokens["color"]["graphite"]
    ink = tokens["color"]["porcelain"]
    watermelon = tokens["color"]["watermelon"]
    muted = tokens["ui"]["dark"]["inkMuted"]
    mono = tokens["typography"]["mono"]

    mark_box = 220
    gscale = mark_box / tokens["grid"]["canvas"]
    cell_size = tokens["grid"]["cellSize"] * gscale
    mark_x, mark_y = 60, (h - mark_box) / 2

    parts = [f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="scamsniff banner">']
    parts.append(f'<rect width="{w}" height="{h}" fill="{bg}"/>')

    # Subtle right-side mosaic field echoing all six uncoalesced brand colours.
    rng = random.Random(seed + 42)
    accent_pool = [
        (tokens["color"]["palmLeaf"], 0.45),
        (tokens["color"]["sandyBrown"], 0.26),
        (tokens["color"]["watermelon"], 0.24),
        (tokens["color"]["moss"], 0.05),
    ]
    pool_colors, pool_weights = zip(*accent_pool)
    for row in range(6):
        for col in range(6):
            if rng.random() > max(0.08, 0.55 - (5 - col) * 0.09):
                continue
            cx = 920 + col * 42 + 21
            cy = 24 + row * 42 + 21
            color = rng.choices(pool_colors, weights=pool_weights, k=1)[0]
            if rng.random() < 0.63:
                parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="11.5" fill="{color}" opacity="0.28"/>')
            else:
                parts.append(f'<rect x="{cx - 12:.1f}" y="{cy - 12:.1f}" width="24" height="24" rx="3" fill="{color}" opacity="0.28"/>')

    for cell in cells:
        parts.append(render_cell_svg(cell, mark_x, mark_y, cell_size, tokens["shape"]))

    text_x = mark_x + mark_box + 44
    parts.append(
        f'<text x="{text_x}" y="152" font-family="{mono}" font-weight="600" '
        f'font-size="62" fill="{ink}" letter-spacing="-1">ScamSniffer</text>'
    )
    parts.append(
        f'<text x="{text_x}" y="192" font-family="{mono}" font-weight="400" '
        f'font-size="16" fill="{watermelon}" letter-spacing="1.2">SCAMSNIFFER.UNCOALESCED.COM</text>'
    )
    parts.append(
        f'<text x="{text_x}" y="220" font-family="{mono}" font-weight="400" '
        f'font-size="14" fill="{muted}" letter-spacing="0.6">REAL-TIME FRAUD DEFENSE ON EDGE</text>'
    )
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()

    tokens = load_tokens()
    cells = build_mark_cells(tokens, args.seed)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    (OUT_DIR / "scamsniff-mark.svg").write_text(render_mark_svg(tokens, cells, transparent=False), encoding="utf-8")
    (OUT_DIR / "scamsniff-mark-transparent.svg").write_text(render_mark_svg(tokens, cells, transparent=True), encoding="utf-8")
    (OUT_DIR / "favicon.svg").write_text(render_favicon_svg(tokens), encoding="utf-8")
    (OUT_DIR / "scamsniff-banner.svg").write_text(render_banner_svg(tokens, cells, args.seed), encoding="utf-8")

    print(f"generated 4 SVG assets in {OUT_DIR} ({len(cells)} cells, 18x18 grid, seed={args.seed})")


if __name__ == "__main__":
    main()
