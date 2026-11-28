#!/usr/bin/env python3
"""Build the test fonts for tests/feat-pdffonts.spec.js from Liberation Sans 2.00.1.

Liberation Sans is licensed under the SIL Open Font License 1.1 (see OFL.txt beside this
file). "Liberation" (and Arimo, Tinos, Cousine) are Reserved Font Names: a modified
version — and a subset is one — may not carry them, so every font written here is renamed
"FLTest …". They are test fixtures, not fonts to set a figure in.

    python3 make_fixtures.py /path/to/liberation-fonts     # needs fontTools

Written (all beside this file):
  FLTestSans-Regular.ttf      hinted (cvt/fpgm/prep kept), kerning kept
  FLTestSans-Bold.ttf, FLTestSans-Italic.ttf, FLTestSans-BoldItalic.ttf   unhinted
  FLTestColl.ttc              a TrueType collection: "FLTest Coll" Regular and Bold
  FLTestLocked-Regular.ttf    OS/2 fsType = 2 (restricted-licence embedding): must be refused
  FLTestCFF-Regular.otf       the same outlines as CFF (PostScript) curves: must be refused
The Liberation sources are not run through any hinting or outline change: glyphs are
dropped, names are changed, and for the .otf the quadratic curves are re-expressed as cubics.
"""
import os, sys
from fontTools import subset
from fontTools.ttLib import TTFont, TTCollection
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else '.'

UNICODES = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + list(range(0x100, 0x180))
            + list(range(0x391, 0x3CA)) + [0x3D5]
            + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2074,
               0x2190, 0x2191, 0x2192, 0x2193, 0x2202, 0x2206, 0x220F, 0x2211, 0x2212, 0x221A, 0x221E,
               0x2248, 0x2260, 0x2264, 0x2265])


def rename(font, family, style):
    ps = family.replace(' ', '') + '-' + style.replace(' ', '')
    names = {1: family, 2: style, 3: 'FigureLab test fixture: ' + ps, 4: (family + ' ' + style).replace(' Regular', '') if style == 'Regular' else family + ' ' + style,
             6: ps, 16: None, 17: None}
    nt = font['name']
    nt.names = [n for n in nt.names if n.nameID in (0, 13, 14)]      # copyright and licence stay
    for nid, val in names.items():
        if val is None:
            continue
        nt.setName(val, nid, 3, 1, 0x409)
        nt.setName(val, nid, 1, 0, 0)
    nt.setName('Subset of Liberation Sans 2.00.1, renamed as the SIL OFL 1.1 requires. Test fixture only.', 10, 3, 1, 0x409)


def make(src_style, family, style, hinting=False):
    f = TTFont(os.path.join(SRC, 'LiberationSans-%s.ttf' % src_style))
    opt = subset.Options()
    opt.hinting = hinting
    opt.layout_features = ['kern']
    opt.name_IDs = ['*']
    opt.notdef_outline = True
    opt.glyph_names = False
    s = subset.Subsetter(opt)
    s.populate(unicodes=UNICODES)
    s.subset(f)
    rename(f, family, style)
    return f


def save(f, name):
    p = os.path.join(HERE, name)
    f.save(p)
    print('%-28s %7d bytes' % (name, os.path.getsize(p)))


def to_cff(tt, family, style):
    order = tt.getGlyphOrder()
    gs = tt.getGlyphSet()
    cs = {}
    for g in order:
        pen = T2CharStringPen(tt['hmtx'][g][0], gs)
        gs[g].draw(pen)                       # composites are decomposed, quadratics become cubics
        cs[g] = pen.getCharString()
    fb = FontBuilder(tt['head'].unitsPerEm, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(tt.getBestCmap())
    ps = family.replace(' ', '') + '-' + style
    fb.setupCFF(ps, {'FullName': family + ' ' + style}, cs, {})
    fb.setupHorizontalMetrics({g: tt['hmtx'][g] for g in order})
    fb.setupHorizontalHeader(ascent=tt['hhea'].ascent, descent=tt['hhea'].descent)
    fb.setupNameTable({'familyName': family, 'styleName': style, 'psName': ps})
    fb.setupOS2(sTypoAscender=tt['OS/2'].sTypoAscender, sTypoDescender=tt['OS/2'].sTypoDescender,
                usWinAscent=tt['OS/2'].usWinAscent, usWinDescent=tt['OS/2'].usWinDescent, fsType=0)
    fb.setupPost()
    return fb.font


if __name__ == '__main__':
    save(make('Regular', 'FLTest Sans', 'Regular', hinting=True), 'FLTestSans-Regular.ttf')
    save(make('Bold', 'FLTest Sans', 'Bold'), 'FLTestSans-Bold.ttf')
    save(make('Italic', 'FLTest Sans', 'Italic'), 'FLTestSans-Italic.ttf')
    save(make('BoldItalic', 'FLTest Sans', 'Bold Italic'), 'FLTestSans-BoldItalic.ttf')

    coll = TTCollection()
    coll.fonts = [make('Regular', 'FLTest Coll', 'Regular'), make('Bold', 'FLTest Coll', 'Bold')]
    p = os.path.join(HERE, 'FLTestColl.ttc')
    coll.save(p)
    print('%-28s %7d bytes' % ('FLTestColl.ttc', os.path.getsize(p)))

    locked = make('Regular', 'FLTest Locked', 'Regular')
    locked['OS/2'].fsType = 2
    save(locked, 'FLTestLocked-Regular.ttf')

    save(to_cff(make('Regular', 'FLTest CFF', 'Regular'), 'FLTest CFF', 'Regular'), 'FLTestCFF-Regular.otf')
