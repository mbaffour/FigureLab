#!/usr/bin/env python3
"""Independent truth for tests/feat-pdffonts.spec.js, read with fontTools (not FigureLab's parser).

For every test face: its PostScript name, family, weight, italic flag, fsType, outline kind,
glyph count, and for each character the spec typesets whether the face has a glyph and the
advance width in PDF glyph space (1/1000 em, rounded as the PDF's /W array must give it).

    python3 make_truth.py        # writes truth.json beside this file; needs fontTools
"""
import json, os
from fontTools.ttLib import TTFont, TTCollection

HERE = os.path.dirname(os.path.abspath(__file__))
CHARS = ("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;-()*+/=%"
         "µμαβγδΔΩΩλφ±×°−–—→←↑↓≤≥éèüñçÅ⁴⁵²³")


def face(f, name):
    cmap = f.getBestCmap() or {}
    upm = f['head'].unitsPerEm
    hm = f['hmtx']
    os2 = f['OS/2']
    nm = f['name']
    out = {'file': name, 'ps': nm.getDebugName(6), 'family': nm.getDebugName(16) or nm.getDebugName(1),
           'style': nm.getDebugName(17) or nm.getDebugName(2), 'weight': os2.usWeightClass,
           'italic': bool(os2.fsSelection & 1), 'fsType': os2.fsType,
           'outlines': 'cff' if 'CFF ' in f else 'glyf', 'numGlyphs': f['maxp'].numGlyphs, 'upm': upm, 'chars': {}}
    for ch in CHARS:
        g = cmap.get(ord(ch))
        out['chars'][ch] = {'has': g is not None, 'w': round(hm[g][0] * 1000 / upm) if g else None}
    return out


faces = []
for fn in sorted(os.listdir(HERE)):
    p = os.path.join(HERE, fn)
    if fn.endswith('.ttc'):
        for i, f in enumerate(TTCollection(p).fonts):
            faces.append(dict(face(f, fn), index=i))
    elif fn.endswith(('.ttf', '.otf')):
        faces.append(dict(face(TTFont(p), fn), index=0))
with open(os.path.join(HERE, 'truth.json'), 'w', encoding='utf-8') as fh:
    json.dump({'source': 'fontTools ' + __import__('fontTools').version, 'faces': faces}, fh, ensure_ascii=False, indent=1)
print(len(faces), 'faces')
