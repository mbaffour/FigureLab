#!/usr/bin/env python3
"""Check FigureLab's embedded PDF fonts with readers that are not FigureLab's.

    python3 validate_pdffonts.py <file.pdf> [<canvas.png>] [<fixtures dir>] [<boxes.json>]

Prints one JSON object:
  fonts   — per font, what poppler's pdffonts reports, read with PyMuPDF (MuPDF): its name,
            type, emb (a FontFile/2/3 is present), sub (an ABCDEF+ subset tag), uni (a
            /ToUnicode map), and the embedded program reopened with fontTools: its glyph
            count, whether every glyph's outline matches the source fixture face's glyph for
            the same character, and whether /W agrees with the program's own hmtx;
  text    — the text MuPDF extracts, page by page;
  render  — with a PNG of the canvas: the PDF rendered by MuPDF at the PNG's pixel size,
            and the share of pixels whose largest channel difference is above 64 and 128;
            with boxes (a JSON list of [name, x0, y0, x1, y1] in PNG pixels, one per label),
            each label's ink extent in both images (pixels far from the box's commonest
            colour) and the largest difference of its four edges, in pixels.
Needs PyMuPDF (fitz), fontTools, numpy and Pillow; exits 3 when one is missing.
"""
import io, json, os, re, sys

try:
    import fitz
    from fontTools.ttLib import TTFont, TTCollection
    import numpy as np
    from PIL import Image
except ImportError as e:
    print(json.dumps({'missing': str(e)}))
    sys.exit(3)


def src_faces(fx):
    out = {}
    if not fx or not os.path.isdir(fx):
        return out
    for fn in os.listdir(fx):
        p = os.path.join(fx, fn)
        fonts = TTCollection(p).fonts if fn.endswith('.ttc') else [TTFont(p)] if fn.endswith('.ttf') else []
        for f in fonts:
            out[f['name'].getDebugName(6)] = f
    return out


def outline(f, ch):
    g = (f.getBestCmap() or {}).get(ord(ch))
    if g is None:
        return None
    gs = f.getGlyphSet()
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    pen = DecomposingRecordingPen(gs)
    gs[g].draw(pen)
    return [(op, tuple(tuple(round(v, 3) for v in pt) for pt in args)) for op, args in pen.value], f['hmtx'][g][0]


def main():
    pdf = sys.argv[1]
    png = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
    srcs = src_faces(sys.argv[3] if len(sys.argv) > 3 else None)
    doc = fitz.open(pdf)
    res = {'pages': doc.page_count, 'fonts': [], 'text': []}
    seen = set()
    for pno in range(doc.page_count):
        page = doc[pno]
        res['text'].append(page.get_text())
        for (xref, ext, typ, base, rname, enc, *_rest) in page.get_fonts(full=True):
            if xref in seen:
                continue
            seen.add(xref)
            obj = doc.xref_object(xref)
            uni = '/ToUnicode' in obj
            emb = False
            desc = None
            if typ == 'Type0':
                m = re.search(r'/DescendantFonts\s*\[\s*(\d+)', obj)
                if m:
                    desc = int(m.group(1))
            fd_src = doc.xref_object(desc) if desc else obj
            m = re.search(r'/FontDescriptor\s+(\d+)', fd_src)
            if m:
                fd = doc.xref_object(int(m.group(1)))
                emb = bool(re.search(r'/FontFile[23]?\s', fd))
            info = {'name': base, 'type': typ, 'encoding': enc, 'emb': emb, 'sub': bool(re.match(r'^[A-Z]{6}\+', base)), 'uni': uni}
            if emb:
                _n, _e, _t, buf = doc.extract_font(xref)
                info['program_bytes'] = len(buf)
                try:
                    tt = TTFont(io.BytesIO(buf))
                    info['glyphs'] = tt['maxp'].numGlyphs
                    ps = base.split('+', 1)[-1]
                    src = srcs.get(ps)
                    cmap = tt.getBestCmap() or {}
                    chars = [chr(c) for c in sorted(cmap) if c > 0x20]
                    if src is not None:
                        bad = [c for c in chars if outline(tt, c) != outline(src, c)]
                        info['outlines_match_source'] = not bad
                        info['outline_mismatch'] = bad
                    # /W against the program's own advance widths (1/1000 em, rounded)
                    wobj = doc.xref_object(desc)
                    wm = re.search(r'/W\s*\[(.*?)\]\s*/', wobj, re.S)
                    ws = {}
                    if wm:
                        toks = re.findall(r'\[|\]|-?\d+(?:\.\d+)?', wm.group(1))
                        i = 0
                        while i < len(toks):
                            c0 = int(toks[i]); i += 1
                            if toks[i] == '[':
                                i += 1; k = 0
                                while toks[i] != ']':
                                    ws[c0 + k] = float(toks[i]); k += 1; i += 1
                                i += 1
                            else:
                                c1 = int(toks[i]); w = float(toks[i + 1]); i += 2
                                for c in range(c0, c1 + 1):
                                    ws[c] = w
                    upm = tt['head'].unitsPerEm
                    wbad = []
                    for cid, w in ws.items():
                        g = cmap.get(cid)
                        if g is None or round(tt['hmtx'][g][0] * 1000 / upm) != round(w):
                            wbad.append(cid)
                    info['w_entries'] = len(ws)
                    info['w_mismatch'] = wbad
                except Exception as e:  # noqa
                    info['program_error'] = str(e)
            res['fonts'].append(info)
    if png:
        a = np.asarray(Image.open(png).convert('RGB')).astype(int)
        page = doc[0]
        zx = a.shape[1] / page.rect.width
        zy = a.shape[0] / page.rect.height
        pix = page.get_pixmap(matrix=fitz.Matrix(zx, zy), alpha=False)
        b = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3].astype(int)
        h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
        d = np.abs(a[:h, :w] - b[:h, :w]).max(axis=2)
        res['render'] = {'png': [int(a.shape[1]), int(a.shape[0])], 'pdf': [pix.width, pix.height],
                         'over64': float((d > 64).mean()), 'over128': float((d > 128).mean()), 'mean': float(d.mean())}
        boxes = json.load(open(sys.argv[4])) if len(sys.argv) > 4 and sys.argv[4] else []
        ink = []
        for name, x0, y0, x1, y1 in boxes:
            x0, y0 = max(0, int(x0)), max(0, int(y0)); x1, y1 = min(w, int(x1)), min(h, int(y1))
            ext = []
            for im in (a, b):
                c = im[y0:y1, x0:x1]
                q = (c // 32).reshape(-1, 3)
                vals, cnt = np.unique(q, axis=0, return_counts=True)
                mode = vals[cnt.argmax()] * 32 + 16
                m = np.abs(c - mode).max(axis=2) > 100
                ys, xs = np.nonzero(m)
                ext.append(None if not len(xs) else [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())])
            d = None if None in ext else max(abs(p - q) for p, q in zip(ext[0], ext[1]))
            ink.append({'name': name, 'canvas': ext[0], 'pdf': ext[1], 'max_edge_px': d})
        res['render']['ink'] = ink
    print(json.dumps(res, ensure_ascii=False))


main()
