// @ts-check
// The PDF embeds the figure's own font (subset TrueType, Type 0 / CIDFontType2, Identity-H)
// once FigureLab has it: a .ttf/.ttc picked once a session, or an installed font read with
// the browser's permission. Open since usability round 2 (charts2-19): the PDF named
// Helvetica/Times/Courier/Symbol without embedding them, and a journal's preflight flags that.
//
// The fonts are tests/fixtures/feat-pdffonts (a renamed subset of Liberation Sans, SIL OFL).
// CI's Chromium has no Arial, so the "Choose font files…" path is driven with them, and the
// installed-fonts path with a stand-in for window.queryLocalFonts serving the .ttc.
//
// Truth is read with fontTools (fixtures/feat-pdffonts/truth.json, make_truth.py): each
// character's advance in 1/1000 em, which the PDF's /W must equal exactly. When PyMuPDF,
// fontTools, numpy and Pillow are present (CI installs them), validate_pdffonts.py reads the
// file with MuPDF: emb / sub / uni for every font (what poppler's pdffonts reports), the
// embedded program's outlines against the source face's, /W against its hmtx, the extracted
// text, and the page rendered against the canvas's own PNG: fewer than 0.5 % of pixels may
// differ by more than 128 in any channel (antialiasing at glyph edges; a glyph off by one
// pixel at 300 DPI already fails it).
const { test, expect } = require('@playwright/test');
const { loadApp, seedPanels } = require('./helpers');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { spawnSync, execFileSync } = require('child_process');

const FX = path.join(__dirname, 'fixtures', 'feat-pdffonts');
const OUT = path.join(__dirname, '.pdfout', 'feat-pdffonts');
const TRUTH = JSON.parse(fs.readFileSync(path.join(FX, 'truth.json'), 'utf8'));
const SANS = ['FLTestSans-Regular.ttf', 'FLTestSans-Bold.ttf', 'FLTestSans-Italic.ttf', 'FLTestSans-BoldItalic.ttf'].map(f => path.join(FX, f));
const hasPy = spawnSync('python3', ['-c', 'import fitz, fontTools, numpy, PIL'], { encoding: 'utf8' }).status === 0;

// ── A small independent PDF reader: objects, inflated streams, fonts, /W, the text shown ──
function readPdf(buf) {
  const s = buf.toString('latin1'), objs = {};
  for (const m of s.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj/g)) {
    const body = m[2], o = { dict: body, stream: null };
    const st = /stream\n([\s\S]*)\nendstream$/.exec(body);
    if (st) { let b = Buffer.from(st[1], 'latin1'); if (/\/FlateDecode/.test(body.slice(0, st.index))) { try { b = zlib.inflateSync(b); } catch (e) {} } o.stream = b; o.dict = body.slice(0, st.index); }
    objs[+m[1]] = o;
  }
  const ref = (d, k) => { const m = new RegExp('/' + k + ' (\\d+) 0 R').exec(d); return m ? +m[1] : null; };
  const fonts = Object.entries(objs).filter(([, o]) => /\/Type \/Font\b/.test(o.dict) && !/CIDFontType2/.test(o.dict)).map(([id, o]) => {
    const base = (/\/BaseFont \/([^\s/]+)/.exec(o.dict) || [])[1];
    const f = { id: +id, base, subtype: (/\/Subtype \/(\w+)/.exec(o.dict) || [])[1], uni: /\/ToUnicode/.test(o.dict) };
    const dId = (/\/DescendantFonts \[(\d+) 0 R\]/.exec(o.dict) || [])[1];
    if (dId) {
      const d = objs[+dId].dict, fd = objs[ref(d, 'FontDescriptor')].dict;
      f.cid = /CIDFontType2/.test(d); f.identity = /\/Encoding \/Identity-H/.test(o.dict);
      f.file2 = ref(fd, 'FontFile2'); f.program = f.file2 ? objs[f.file2].stream : null;
      f.length1 = +((/\/Length1 (\d+)/.exec(objs[f.file2].dict) || [])[1] || 0);
      f.fontName = (/\/FontName \/(\S+)/.exec(fd) || [])[1];
      f.W = {}; const w = /\/W \[(.*?)\] \/CIDToGIDMap/.exec(d)[1];
      for (const g of w.matchAll(/(\d+) \[([^\]]*)\]/g)) g[2].trim().split(/\s+/).forEach((v, i) => { f.W[+g[1] + i] = +v; });
      const map = objs[ref(d, 'CIDToGIDMap')].stream; f.gidOf = c => map.readUInt16BE(2 * c);
      const tu = objs[ref(o.dict, 'ToUnicode')].stream.toString('latin1');
      f.tu = {}; for (const p of tu.matchAll(/<([0-9A-F]{4})> <([0-9A-F]{4})>/g)) f.tu[parseInt(p[1], 16)] = String.fromCharCode(parseInt(p[2], 16));
    }
    return f;
  });
  // the strings the content streams show, per BT…ET, decoded through each font's ToUnicode
  const texts = [];
  Object.values(objs).forEach(o => { if (!o.stream || !/\/Length/.test(o.dict) || /\/Subtype|\/Length1|CIDInit/.test(o.dict) || /CIDInit/.test(o.stream.toString('latin1', 0, 40))) return;
    const cs = o.stream.toString('latin1'); if (!/\bBT\b/.test(cs)) return;
    for (const bt of cs.matchAll(/BT([\s\S]*?)ET/g)) {
      let out = '', cur = null;
      for (const t of bt[1].matchAll(/\/(F\d+) [\d.]+ Tf|\[([^\]]*)\] TJ|\(((?:\\.|[^\\)])*)\) Tj/g)) {
        if (t[1]) cur = t[1];
        else if (t[2] != null) for (const h of t[2].matchAll(/<([0-9A-F]+)>/g)) for (let i = 0; i < h[1].length; i += 4) out += String.fromCharCode(parseInt(h[1].slice(i, i + 4), 16));
        else if (t[3] != null) out += t[3];
      }
      if (out) texts.push(out);
    } });
  return { s, objs, fonts, texts };
}
const truthFace = ps => TRUTH.faces.find(f => f.ps === ps);
function py(pdf, png, boxes) {
  const r = spawnSync('python3', [path.join(__dirname, 'validate_pdffonts.py'), pdf, png || '', FX, boxes || ''], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error('validate_pdffonts.py: ' + r.stderr + r.stdout);
  return JSON.parse(r.stdout);
}

async function figure(page, chart) {
  await seedPanels(page, 4);
  if (chart) {   // a bar chart: its words (axis title, tick numbers, slanted group names) are PDF text too
    await page.evaluate(() => addFiles([new File(['group,Rep1,Rep2,Rep3\nWT,1.2,1.4,1.1\nΔfliC,3.1,2.9,3.3\nΔmotA µ,2.2,2.0,2.4\n'], 'cfu.csv', { type: 'text/csv' })]));
    await expect(page.locator('#chart-modal')).toBeVisible();
    await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('#chart-modal')).toBeHidden();
  }
  await page.evaluate(() => {
    sv('export-dpi', '300'); sv('show-labels', true); sv('label-format', 'custom');
    images[0].label = '5 µm α-tubulin';                       // µ (micro sign) and Greek
    images[1].label = 'Δ*fliC* 10^{8} CFU';                     // rich text: italic run, superscript
    images[2].label = 'AVAWAY To ±2 °C × 3 → café';             // kerning pairs, signs, an arrow, accented Latin
    images[3].label = '**WT** vs *mutant* — μM';                // bold and italic runs, a dash, Greek mu
    sv('fig-title', 'Figure 1 — Long run of text with kerning: AVATAR Wavy LTA, Ty, Yo, P. aeruginosa PAO1 at 37 °C');
    sv('show-row-labels', true); onLayoutChange();
    const ins = [...document.querySelectorAll('#row-label-inputs input')]; ins[0].value = 'Rotated row label'; ins[0].dispatchEvent(new Event('input'));
    render();
  });
}
// Choose font files… in the Save dialog, through the browser's own file chooser.
async function pickInDialog(page, files) {
  await page.evaluate(() => doExportPreflight('pdf-lossless'));
  const btn = page.locator('#pf-fonts button', { hasText: 'Choose font files…' });
  await expect(btn).toBeVisible();
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), btn.click()]);
  await fc.setFiles(files);
  await expect(page.locator('#toast')).toContainText('Loaded for this session', { timeout: 15000 });
  return page.locator('#toast').textContent();
}
// Save through doExport with the download caught but the toasts left on (_captureDownload mutes them).
const exportPdf = (page, key) => page.evaluate(async key => {
  let cap = null; const real = window.dl; window.dl = (url, name) => { cap = { url, name }; };
  try { await doExport('pdf-lossless', key ? { key: true } : undefined); } finally { window.dl = real; }
  return { name: cap.name, data: Array.from(new Uint8Array(await (await fetch(cap.url)).arrayBuffer())) };
}, key);
// The canvas's own PNG at the export scale, and each label's box in its pixels (for the ink check).
const canvasPng = page => page.evaluate(() => {
  const c = renderExportCanvas(300), S = c._exportScale, u = c.toDataURL('image/png');
  // a label on a chip: the chip's inside (its colour is then the commonest); else the text box, padded
  const boxes = figTextItems.filter(t => t.bbox && String(t.str || '').trim() && !t.rot)
    // (inset past its rounded corners: the PDF's chip is square, as it always was — not text)
    .map(t => t.bg ? ((i) => [_rtPlainOf(t), t.bg.x * S + i, t.bg.y * S + i, (t.bg.x + t.bg.w) * S - i, (t.bg.y + t.bg.h) * S - i])(Math.max(2, (t.bg.r || 0) * S + 2))
      : [_rtPlainOf(t), (t.bbox.x - 0.3 * t.fs) * S, (t.bbox.y - 0.3 * t.fs) * S, (t.bbox.x + t.bbox.w + 0.3 * t.fs) * S, (t.bbox.y + t.bbox.h + 0.4 * t.fs) * S]);
  scheduleRender(0); return { png: u.split(',')[1], boxes };
});

test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

test('picked .ttf files: the PDF embeds every face it uses as a subset Type 0 font, text and widths exact, placed where the canvas drew it', async ({ page }) => {
  const errors = await loadApp(page);
  await figure(page, true);
  const before = await page.evaluate(() => gv('label-font'));
  const toastTxt = await pickInDialog(page, SANS);
  // all four faces loaded; the figure was in System Sans, so it is now set in FLTest Sans (one undo step)
  expect(toastTxt).toMatch(/FLTest Sans Regular, Bold, Italic and Bold Italic — PDFs embed it \(subset\)/);
  expect(toastTxt).toMatch(/The figure is now set in FLTest Sans \(was System Sans; Ctrl\+Z puts it back\)/);
  expect(await page.evaluate(() => gv('label-font'))).toBe("'FLTest Sans', sans-serif");
  // the Save dialog now says what the file will hold
  await expect(page.locator('#pf-fonts')).toContainText('all embedded');
  await expect(page.locator('#pf-fonts')).toContainText('FLTest Sans Bold (FLTestSans-Bold.ttf)');
  await page.evaluate(() => closePreflight());

  const strings = await page.evaluate(() => figTextItems.map(t => _rtPlainOf(t)).filter(s => s.trim()));
  const cap = await exportPdf(page);
  expect(cap.name).toBe('figure.pdf');
  const buf = Buffer.from(cap.data), pdfPath = path.join(OUT, 'sans.pdf'), pngPath = path.join(OUT, 'sans.png');
  const cp = await canvasPng(page), boxPath = path.join(OUT, 'sans-boxes.json');
  fs.writeFileSync(pdfPath, buf); fs.writeFileSync(pngPath, Buffer.from(cp.png, 'base64')); fs.writeFileSync(boxPath, JSON.stringify(cp.boxes));
  const P = readPdf(buf);
  // every font is an embedded subset: no base-14 name left
  expect(P.fonts.length).toBeGreaterThanOrEqual(3);
  expect(/\/Subtype \/Type1/.test(P.s)).toBe(false);
  for (const f of P.fonts) {
    expect(f.subtype, f.base).toBe('Type0');
    expect(f.cid && f.identity && f.uni, f.base).toBe(true);
    expect(f.base).toMatch(/^[A-Z]{6}\+FLTestSans-(Regular|Bold|Italic|BoldItalic)$/);
    expect(f.fontName).toBe(f.base);
    expect(f.program.length).toBe(f.length1);
    expect(f.program.toString('latin1', 0, 4)).toBe('\x00\x01\x00\x00');
    // /W equals fontTools' advance for every character used; ToUnicode gives the character back
    const T = truthFace(f.base.split('+')[1]);
    for (const [cid, w] of Object.entries(f.W)) {
      const ch = String.fromCharCode(+cid);
      if (T.chars[ch]) expect(w, `${f.base} ${ch}`).toBe(T.chars[ch].w);
      expect(f.tu[+cid]).toBe(ch);
      expect(f.gidOf(+cid)).toBeGreaterThan(0);
    }
    // a subset: far smaller than the face it came from
    const src = fs.statSync(path.join(FX, T.file)).size;
    expect(f.length1).toBeLessThan(src * 0.4);
  }
  // µ (U+00B5) and μ (U+03BC) stay two characters
  const all = Object.assign({}, ...P.fonts.map(f => f.tu));
  expect(all[0xB5]).toBe('µ'); expect(all[0x3BC]).toBe('μ');
  // the text shown is the canvas's text, every label (rich text joined run by run)
  const shown = P.texts.join('\n');
  for (const s of strings) expect(shown, s).toContain(s);
  // the chart's words went in as text, in the embedded face
  expect(shown).toContain('ΔfliC'); expect(shown).toContain('ΔmotA µ');
  // bold, italic and bold italic runs each in their own face
  expect(P.fonts.map(f => f.base.split('+')[1]).sort()).toEqual(['FLTestSans-Bold', 'FLTestSans-BoldItalic', 'FLTestSans-Regular']);
  // the long title is placed with the canvas's kerning: TJ adjustments, not a bare Tj
  const content = Object.values(P.objs).map(o => o.stream && /\bBT\b/.test(o.stream.toString('latin1')) ? o.stream.toString('latin1') : '').join('');
  const titleTJ = /<0046[0-9A-F]*>[^\]]*\] TJ/.exec(content);              // "F…": the title's run
  expect(titleTJ && / -?\d+(\.\d)? /.test(titleTJ[0]), 'the title carries kerning adjustments').toBe(true);

  if (hasPy) {
    const v = py(pdfPath, pngPath, boxPath);
    for (const f of v.fonts) {
      expect([f.emb, f.sub, f.uni], f.name).toEqual([true, true, true]);
      expect(f.outlines_match_source, f.name + ' ' + (f.outline_mismatch || []).join('')).toBe(true);
      expect(f.w_mismatch, f.name).toEqual([]);
    }
    const txt = v.text.join('\n');
    for (const s of strings) expect(txt, s).toContain(s.replace(/\s+/g, ' ').trim());
    expect(v.render.pdf).toEqual(v.render.png);
    // Pixels: the whole page within 0.5 % (antialiasing at glyph edges), and every unchipped
    // label's ink within 1 px of the canvas's on each edge at 300 DPI (0.085 mm). A baseline
    // 2–3 px off passed the first and fails the second.
    expect(v.render.over128, JSON.stringify(v.render)).toBeLessThan(0.005);
    expect(v.render.ink.length).toBeGreaterThan(3);
    for (const k of v.render.ink) expect(k.max_edge_px, JSON.stringify(k)).toBeLessThanOrEqual(1);
  }
  // one undo step puts the figure's font back
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => gv('label-font'))).toBe(before);
  expect(errors).toEqual([]);
});

test('a .ttc collection gives each of its faces; a CFF .otf and a no-embedding font are refused with the reason; a missing glyph leaves its label in the picture and is named', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 3);
  await page.evaluate(() => { sv('export-dpi', '300'); sv('export-width-mm', '170'); _syncWidthOptions(); sv('show-labels', true); sv('label-format', 'custom');
    images[0].label = '10⁵ cells'; images[1].label = 'Ωmega'; images[2].label = 'Bold café'; render(); });
  const t = await pickInDialog(page, ['FLTestColl.ttc', 'FLTestCFF-Regular.otf', 'FLTestLocked-Regular.ttf'].map(f => path.join(FX, f)));
  expect(t).toMatch(/FLTest Coll Regular and Bold — PDFs embed it \(subset\)/);
  expect(t).toMatch(/FLTest CFF Regular \(FLTestCFF-Regular\.otf\) is not used: it has PostScript \(CFF\) outlines, which FigureLab cannot embed yet — choose the TrueType \(\.ttf\) version/);
  expect(t).toMatch(/FLTest Locked Regular \(FLTestLocked-Regular\.ttf\) is not used: its licence forbids embedding it in a document \(OS\/2 fsType: restricted licence\)/);
  // ⁵ (U+2075) is not in the face (fontTools agrees): the label stays in the picture, said so
  expect(truthFace('FLTestColl-Bold').chars['⁵'].has).toBe(false);
  await expect(page.locator('#pf-fonts')).toContainText('Left in the picture (the face has no glyph for “⁵” U+2075): “10⁵ cells” in FLTest Coll Bold');
  await page.evaluate(() => closePreflight());
  const cap = await exportPdf(page);
  await expect(page.locator('#toast')).toContainText(/Saved figure\.pdf — fonts embedded \(subset, [\d.]+ KB\): FLTest Coll Bold; left in the picture/);
  const P = readPdf(Buffer.from(cap.data));
  fs.writeFileSync(path.join(OUT, 'coll.pdf'), Buffer.from(cap.data));
  expect(P.fonts.map(f => f.base.replace(/^[A-Z]{6}\+/, ''))).toEqual(['FLTestColl-Bold']);   // the right member of the collection
  expect(P.texts).toEqual(expect.arrayContaining(['Ωmega', 'Bold café']));
  expect(P.texts.join('|')).not.toContain('cells');
  for (const [cid, w] of Object.entries(P.fonts[0].W)) expect(w).toBe(truthFace('FLTestColl-Bold').chars[String.fromCharCode(+cid)].w);
  // the journal Font row says the same (its own font rule fails FLTest Coll, as it should)
  // (checked as Nature, not set to Nature: the preset would set its own font, Arial)
  const row = await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); checkCompliance({ as: 'nature' });
    const r = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(e => e.querySelector('.c-label').textContent.trim() === 'Font');
    return r.textContent.replace(/\s+/g, ' '); });
  expect(row).toMatch(/PDF: embedded \(subset\): FLTest Coll Bold \(FLTestColl\.ttc\)\. Left in the picture \(the face has no glyph for “⁵” U\+2075\): “10⁵ cells”/);
  if (hasPy) { const v = py(path.join(OUT, 'coll.pdf')); expect(v.fonts.map(f => [f.emb, f.sub, f.uni, f.outlines_match_source])).toEqual([[true, true, true, true]]); }
  expect(errors).toEqual([]);
});

test('installed fonts: the permission is explained, the face is taken from the collection by its PostScript name, and a missing bold face is named, not faked', async ({ page }) => {
  const errors = await loadApp(page);
  const ttc = Array.from(fs.readFileSync(path.join(FX, 'FLTestColl.ttc')));
  // Stand-ins for an installed collection: the browser draws FLTest Coll (FontFaces made from the
  // collection's members, as an installed font would be), and queryLocalFonts hands its file.
  await page.evaluate(async bytes => {
    const u8 = new Uint8Array(bytes), faces = _ttFaces(u8, { name: 'FLTestColl.ttc' });
    for (const f of faces) { const ff = new FontFace('FLTest Coll', _ttStandalone(f), { weight: String(f.weight), style: 'normal' }); await ff.load(); document.fonts.add(ff); }
    window.__asked = 0;
    window.queryLocalFonts = async () => { window.__asked++; return faces.map(f => ({ family: f.family, style: f.style, fullName: f.full, postscriptName: f.ps,
      blob: async () => new Blob([u8]) })); };
  }, ttc);
  await seedPanels(page, 2);
  await page.evaluate(() => { sv('export-dpi', '300'); sv('show-labels', true); sv('label-format', 'custom'); sc('label-bold', false); _ensureFontOption("'FLTest Coll', sans-serif"); sv('label-font', "'FLTest Coll', sans-serif");
    images[0].label = 'Bold label'; images[1].label = 'Δ 37 °C'; sv('fig-title', 'A regular title'); render();
    doExportPreflight('pdf-lossless'); });
  // the one sentence on why, before anything is asked
  await expect(page.locator('#pf-fonts')).toContainText('your browser asks once whether FigureLab may read your installed fonts, so it can copy the letters this figure uses into the PDF; nothing leaves your computer');
  expect(await page.evaluate(() => __asked)).toBe(0);
  await page.locator('#pf-fonts button', { hasText: 'Use installed fonts' }).click();
  await expect(page.locator('#toast')).toContainText('Installed fonts allowed for this session: PDFs embed FLTest Coll Regular and FLTest Coll Bold (subset).');
  await expect(page.locator('#pf-fonts')).toContainText('all embedded');
  await page.evaluate(() => closePreflight());
  const P = readPdf(Buffer.from((await exportPdf(page)).data));
  expect(P.fonts.map(f => f.base.replace(/^[A-Z]{6}\+/, '')).sort()).toEqual(['FLTestColl-Bold', 'FLTestColl-Regular']);
  expect(P.texts).toEqual(expect.arrayContaining(['Bold label', 'Δ 37 °C', 'A regular title']));
  // Italic labels: the collection has no italic face. The browser slants the upright one, so the
  // PDF names the base-14 face and says why — never the upright face passed off as italic.
  const st = await page.evaluate(() => { sc('label-italic', true); render(); return _pdfFontSummary(_pdfFontStatus()); });
  expect(st).toMatch(/^not embedded: /);
  expect(st).toMatch(/Helvetica-Oblique for FLTest Coll italic text — FLTest Coll has no italic face loaded \(the browser slants the upright one\)/);
  expect(errors).toEqual([]);
});

test('the standalone legend key and the submission package PDF embed the font too; SVG says it names the font', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 3);
  await page.evaluate(() => { const [A, B, C] = images; A.name = 'a_DAPI.tif'; A.lut = 'blue'; B.name = 'b_GFP.tif'; B.lut = 'green'; C.name = 'c_BF.tif';
    sv('tag-channels', false); sv('cols', '3'); sv('rows', '1'); onLayoutChange(); sv('export-dpi', '300'); sv('export-name', 'fig1'); render(); });
  await pickInDialog(page, SANS);
  await page.evaluate(() => closePreflight());
  const key = await exportPdf(page, true);
  expect(key.name).toBe('fig1-key.pdf');
  const K = readPdf(Buffer.from(key.data));
  expect(K.fonts.length).toBeGreaterThan(0);
  K.fonts.forEach(f => expect(f.base).toMatch(/^[A-Z]{6}\+FLTestSans-/));
  expect(K.texts).toEqual(expect.arrayContaining(['DAPI', 'GFP', 'BF']));
  const zipPath = path.join(OUT, 'package.zip');
  const z = await page.evaluate(async () => { const c = await _captureDownload(() => exportSubmissionPackage()); return Array.from(c.data); });
  fs.writeFileSync(zipPath, Buffer.from(z));
  const pdfB64 = execFileSync('python3', ['-c', 'import zipfile,sys,base64;z=zipfile.ZipFile(sys.argv[1]);n=[x for x in z.namelist() if x.endswith(".pdf")][0];print(base64.b64encode(z.read(n)).decode())', zipPath], { maxBuffer: 256 << 20 }).toString().trim();
  const Z = readPdf(Buffer.from(pdfB64, 'base64'));
  expect(Z.fonts.length).toBeGreaterThan(0);
  Z.fonts.forEach(f => { expect(f.subtype).toBe('Type0'); expect(f.base).toMatch(/^[A-Z]{6}\+FLTestSans-/); });
  // SVG cannot carry the font: the Save dialog says so once fonts are loaded
  await page.evaluate(() => { doExportPreflight('svg'); });
  await expect(page.locator('#preflight-body')).toContainText('SVG text names its font and carries no font file');
  expect(errors).toEqual([]);
});

test('with no font given, the PDF is the base-14 file it always was, and the Save dialog offers the two ways to embed', async ({ page }) => {
  const errors = await loadApp(page);
  await figure(page);
  await page.evaluate(() => doExportPreflight('pdf-lossless'));
  const body = page.locator('#preflight-body');
  await expect(body).toContainText('The fonts are named in the file, not embedded');
  await expect(page.locator('#pf-fonts button', { hasText: 'Choose font files…' })).toBeVisible();
  await page.evaluate(() => closePreflight());
  const P = readPdf(Buffer.from((await exportPdf(page)).data));
  expect(/FontFile/.test(P.s)).toBe(false);
  expect(P.fonts.every(f => f.subtype === 'Type1')).toBe(true);
  expect(P.fonts.map(f => f.base)).toEqual(expect.arrayContaining(['Helvetica-Bold', 'Symbol']));
  await expect(page.locator('#toast')).toContainText('Saved figure.pdf');
  await expect(page.locator('#toast')).not.toContainText('embedded');
  expect(errors).toEqual([]);
});

test('a saved session keeps the figure set in the picked font but not the font file; reopened, the dialog says the font is missing, and picking it again embeds it', async ({ page }) => {
  const errors = await loadApp(page);
  await figure(page);
  await pickInDialog(page, SANS);
  await page.evaluate(() => closePreflight());
  const saved = await page.evaluate(() => JSON.stringify(serializeSession(true)));
  expect(saved).toContain("'FLTest Sans', sans-serif");      // the figure's font is saved…
  expect(saved.length).toBeLessThan(2e6);
  expect(saved).not.toMatch(/FLTestSans-Regular\.ttf|AAEAAAA/);   // …the font file is not (no name, no base64 sfnt)
  await page.reload();
  await page.waitForFunction(() => typeof render === 'function' && typeof _commitImage === 'function');
  await page.evaluate(s => { applySession(JSON.parse(s)); render(); }, saved);
  await page.waitForFunction(() => images.length === 4 && images.every(im => im.img));
  expect(await page.evaluate(() => gv('label-font'))).toBe("'FLTest Sans', sans-serif");
  await page.evaluate(() => doExportPreflight('pdf-lossless'));
  await expect(page.locator('#pf-fonts')).toContainText("FLTest Sans is not installed here and its font file is not loaded this session, so the figure is drawn in the browser's fallback font — choose its file to draw and embed it.");
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#pf-fonts button', { hasText: 'Choose font files…' }).click()]);
  await fc.setFiles(SANS);
  await expect(page.locator('#toast')).toContainText('Loaded for this session');
  await expect(page.locator('#toast')).not.toContainText('now set in');          // it already was
  await expect(page.locator('#pf-fonts')).toContainText('all embedded');
  expect(errors).toEqual([]);
});

test('a font whose licence allows embedding but not subsetting (fsType bit 8) goes in whole, untagged, and is called whole', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  const reg = Array.from(fs.readFileSync(SANS[0]));
  const r = await page.evaluate(async bytes => {
    sv('export-dpi', '300'); sv('export-width-mm', '170'); _syncWidthOptions(); sv('show-labels', true); sv('label-format', 'custom'); sc('label-bold', false);
    images[0].label = 'Whole'; images[1].label = 'font'; render();
    const u8 = new Uint8Array(bytes), f = _ttFaces(u8, {})[0], o = f.T['OS/2'].off + 8;
    u8[o] = 0x01; u8[o + 1] = 0x00;                                  // fsType = 0x0100: no subsetting
    const res = await _pdfFontsFromFiles([new File([u8], 'FLTestSans-NoSubset.ttf')]); _pdfFontsReport(res);
    return { sum: _pdfFontSummary(_pdfFontStatus()), font: gv('label-font') };
  }, reg);
  expect(r.font).toBe("'FLTest Sans', sans-serif");
  expect(r.sum).toBe('embedded whole (its licence forbids subsetting): FLTest Sans Regular (FLTestSans-NoSubset.ttf)');
  const P = readPdf(Buffer.from((await exportPdf(page)).data));
  await expect(page.locator('#toast')).toContainText(/Saved figure\.pdf — fonts embedded \([\d.]+ KB\): FLTest Sans Regular \(whole\)/);
  expect(P.fonts.map(f => f.base)).toEqual(['FLTestSans-Regular']);   // no subset tag: it is not a subset
  expect(P.fonts[0].program.readUInt16BE(4)).toBeGreaterThan(8);     // numTables of a full font
  if (hasPy) { const p = path.join(OUT, 'whole.pdf'); fs.writeFileSync(p, Buffer.from(P.s, 'latin1')); const v = py(p);
    expect(v.fonts[0].glyphs).toBe(truthFace('FLTestSans-Regular').numGlyphs); expect([v.fonts[0].emb, v.fonts[0].sub, v.fonts[0].uni]).toEqual([true, false, true]); }
  expect(errors).toEqual([]);
});
