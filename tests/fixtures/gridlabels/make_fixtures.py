#!/usr/bin/env python3
"""Spot-assay and host-range test pictures for tests/feat-gridlabels.spec.js, with their truth.

Run:  python3 make_fixtures.py     (numpy + Pillow; seeded, so the files are reproducible)

Writes, beside this script:
  spot_titre_6x8.jpg    1400 x 1000 px photo: a square agar plate on a dark bench, off-centre and
                        turned 1.0 deg, with 6 strains (rows) x 8 tenfold dilutions (columns) spotted
  host_range_7x5.jpg    1000 x 1200 px photo: 7 strains (rows) x 5 phages (columns), not turned,
                        unequal margins
  TRUTH.json            every spot's centre in source pixels, each row's and column's centre (the
                        mean of its spots), the axis-aligned box that holds the grid's cells, and
                        that box as insets in % of the picture (what the spec types into the dialog)

The truth is the geometry the picture was drawn from, not anything FigureLab computes.
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(20261125)


def rot(pt, c, deg):
    a = math.radians(deg)
    x, y = pt[0] - c[0], pt[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


def make(name, W, H, plate, deg, rows, cols, pitch, first, spot_r, kinds, bench=(46, 48, 52)):
    """plate = (cx, cy, w, h) of the agar; first = (x, y) of spot (0,0) before the turn, both in px."""
    im = Image.new('RGB', (W, H), bench)
    d = ImageDraw.Draw(im, 'RGBA')
    pc = (plate[0], plate[1])
    hw, hh = plate[2] / 2, plate[3] / 2
    quad = [rot(p, pc, deg) for p in [(pc[0] - hw, pc[1] - hh), (pc[0] + hw, pc[1] - hh), (pc[0] + hw, pc[1] + hh), (pc[0] - hw, pc[1] + hh)]]
    d.polygon(quad, fill=(226, 205, 150))                      # the plate's rim
    inner = [rot(p, pc, deg) for p in [(pc[0] - hw + 14, pc[1] - hh + 14), (pc[0] + hw - 14, pc[1] - hh + 14), (pc[0] + hw - 14, pc[1] + hh - 14), (pc[0] - hw + 14, pc[1] + hh - 14)]]
    d.polygon(inner, fill=(214, 190, 128))                     # agar with a lawn
    spots = []
    for r in range(rows):
        row = []
        for c in range(cols):
            x0, y0 = first[0] + c * pitch[0], first[1] + r * pitch[1]
            x, y = rot((x0, y0), pc, deg)
            row.append([round(x, 2), round(y, 2)])
            k = kinds[r][c]
            if k == 'clear':                                   # confluent lysis: a dark clear zone
                d.ellipse([x - spot_r, y - spot_r, x + spot_r, y + spot_r], fill=(150, 124, 70))
            elif k == 'turbid':
                d.ellipse([x - spot_r, y - spot_r, x + spot_r, y + spot_r], fill=(188, 164, 104))
            elif k == 'plaques':                               # countable plaques inside the spot
                for _ in range(int(rng.integers(5, 14))):
                    a, q = rng.uniform(0, 2 * math.pi), spot_r * math.sqrt(rng.uniform(0, 0.8))
                    px, py, pr = x + q * math.cos(a), y + q * math.sin(a), rng.uniform(2.5, 4.5)
                    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(150, 124, 70))
            # 'none': the lawn, untouched
        spots.append(row)
    im = im.filter(ImageFilter.GaussianBlur(1.2))
    a = np.asarray(im).astype(np.int16) + rng.normal(0, 3.0, (H, W, 1)).astype(np.int16)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(HERE, name), quality=88)
    S = np.array(spots)
    row_y = [round(float(v), 2) for v in S[:, :, 1].mean(axis=1)]
    col_x = [round(float(v), 2) for v in S[:, :, 0].mean(axis=0)]
    # The box of the grid's cells: half a pitch around the outer rows' and columns' centres.
    box = [col_x[0] - pitch[0] / 2, row_y[0] - pitch[1] / 2, col_x[-1] + pitch[0] / 2, row_y[-1] + pitch[1] / 2]
    return {
        'file': name, 'width': W, 'height': H, 'rows': rows, 'cols': cols, 'turn_deg': deg,
        'pitch_px': list(pitch), 'spot_radius_px': spot_r, 'spots_px': spots,
        'row_centre_y_px': row_y, 'col_centre_x_px': col_x,
        'grid_box_px': [round(v, 2) for v in box],
        'insets_pct': {'left': round(100 * box[0] / W, 2), 'top': round(100 * box[1] / H, 2),
                       'right': round(100 * (W - box[2]) / W, 2), 'bottom': round(100 * (H - box[3]) / H, 2)},
        # how far a spot at the end of a row sits from its row's mean because of the turn
        'tilt_residual_px': round(abs(math.sin(math.radians(deg))) * (cols - 1) * pitch[0] / 2, 2),
    }


def titre_kinds(rows, cols, last_clear):
    out = []
    for r in range(rows):
        k = last_clear[r]
        out.append(['clear' if c < k else 'plaques' if c == k else 'none' for c in range(cols)])
    return out


truth = {
    'about': 'Geometry the test pictures were drawn from (make_fixtures.py). Pixels are source pixels of each file.',
    'tolerance': 'A row or column name must sit within 0.15 of the pitch of its row or column centre, measured in the exported SVG through the picture\'s own <image> rectangle. The turn of the spot-titre plate (1.0 deg) moves the spots at the ends of a row 6.1 px from the row mean; that residual is inside the tolerance (0.15 x 110 px = 16.5 px) and is not corrected.',
    'spot_titre': dict(
        make('spot_titre_6x8.jpg', 1400, 1000, (730, 520, 1060, 800), 1.0, 6, 8, (100, 110), (380, 245), 30,
             titre_kinds(6, 8, [6, 5, 0, 7, 3, 5])),
        row_names=['MG1655', 'BW25113', '*ΔfhuA*', '*E. coli* B', 'UTI89', '*Salmonella enterica* LT2'],
        col_names_plain=['10⁰', '10⁻¹', '10⁻²', '10⁻³', '10⁻⁴', '10⁻⁵', '10⁻⁶', '10⁻⁷'],
        row_title='Strain', col_title='Phage dilution'),
    'host_range': dict(
        make('host_range_7x5.jpg', 1000, 1200, (540, 610, 760, 1020), 0.0, 7, 5, (120, 130), (300, 220), 34,
             [['clear', 'clear', 'none', 'turbid', 'clear'],
              ['clear', 'none', 'none', 'none', 'clear'],
              ['none', 'clear', 'clear', 'none', 'none'],
              ['turbid', 'clear', 'none', 'none', 'clear'],
              ['none', 'none', 'none', 'clear', 'none'],
              ['clear', 'clear', 'turbid', 'none', 'clear'],
              ['none', 'none', 'clear', 'clear', 'turbid']]),
        row_names=['PAO1', 'PA14', 'PAK', 'LESB58', 'CF-12', 'CF-27', 'ATCC 27853'],
        col_names=['Odo3', 'Tq4', 'Rw9', 'PKO1', 'φKZ'],
        row_title='*P. aeruginosa* strain', col_title='Phage'),
}
with open(os.path.join(HERE, 'TRUTH.json'), 'w') as f:
    json.dump(truth, f, indent=1, ensure_ascii=False)
print('wrote', [truth[k]['file'] for k in ('spot_titre', 'host_range')], 'and TRUTH.json')
