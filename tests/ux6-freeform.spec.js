// @ts-check
// Usability round 6, group `freeform` — the freeform canvas, Annotate & Draw (marks, their
// colours, magnified insets), the layered SVG and PowerPoint, the slide preset, and the
// round-5 rechecks in that area. Each test is a round-6 finding (or a recheck still open)
// and fails on the build the testers used (7599310).
const { test, expect } = require('@playwright/test');
const { loadApp, seedFreeform, seedPanels, gesture } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const HELPERS = `
  window.__rows = () => [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({
    label: e.querySelector('.c-label').textContent.trim(), icon: e.querySelector('.c-icon').textContent.trim(),
    text: e.textContent.replace(/\\s+/g, ' ').trim(), fixes: [...e.querySelectorAll('button')].map(b => b.textContent.trim()) }));
  window.__close = () => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); };
  window.__row = (l) => { checkCompliance(); const r = __rows().find(r => r.label === l) || null; __close(); return r; };
  // Mean luminance of a logical rect on a canvas drawn at scale k.
  window.__lum = (c, r, k) => { const x = c.getContext('2d'), d = x.getImageData(Math.round(r.x * k), Math.round(r.y * k),
      Math.max(1, Math.round(r.w * k)), Math.max(1, Math.round(r.h * k))).data; let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; } return s / n; };
  // Every "x y Tm (…) Tj" text placement in a PDF, in PDF points.
  window.__pdfTexts = (bytes) => { const t = new TextDecoder('latin1').decode(bytes), out = [];
    const re = /1 0 0 1 ([\\d.-]+) ([\\d.-]+) Tm (?:[^()]*?)\\(((?:\\\\.|[^\\\\)])*)\\) Tj/g; let m;
    while ((m = re.exec(t))) out.push({ x: +m[1], y: +m[2], s: m[3] }); return out; };
  window.__mediaBox = (bytes) => { const m = /MediaBox\\s*\\[\\s*([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)/.exec(new TextDecoder('latin1').decode(bytes)); return m.slice(1).map(Number); };
`;

// A dark calibrated picture, 560 px wide, with its 100 µm bar on (0.65 µm/px).
async function darkCalibrated(page) {
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 560, h: 448, label: 'A', iw: 1000, ih: 800, fill: '#202020' }]);
  await page.evaluate(() => { sc('sb-text', true); render(); });
}
const barOn = page => page.evaluate(() => { const el = freeformElements[0]; el.umPerPx = 0.65; el.sbOn = true; el.sbUm = 100; render(); });
// Annotate & Draw › 🔍 Inset, dragged over (200,140)–(320,220) on the picture.
async function drawInset(page) {
  await page.evaluate(() => setTool('inset'));
  await gesture(page, 'drag', [[200, 140], [260, 180], [320, 220]]);
  await page.evaluate(() => { setTool('select'); render(); });
}

// ── freeform6-01 (hard) ────────────────────────────────────────────────────────────
for (const order of ['bar first', 'inset first']) {
  test(`freeform6-01 (${order}): a magnified inset keeps clear of the scale bar; TIFF/PDF keep the bar, the caption gives the enlargement`, async ({ page }) => {
    const errors = await loadApp(page);
    await page.evaluate(HELPERS);
    await darkCalibrated(page);
    if (order === 'bar first') { await barOn(page); await drawInset(page); } else { await drawInset(page); await barOn(page); }
    const r = await page.evaluate(async () => {
      const el = freeformElements[0], a = annotations.find(x => x.type === 'inset');
      const W = canvasLogicalW, H = canvasLogicalH, G = _insetGeom(a, W, H), f = _ffFurniture(el);
      const ins = { x: G.x, y: G.y, w: G.w, h: G.h };
      // The exported raster: the bar is white on the dark picture, where it is meant to be.
      const c = renderExportCanvas(300), k = c.width / W;
      const barLum = f.sb ? __lum(c, f.sb, k) : -1;
      // The PDF: the bar's label is real text, and it is not inside the inset.
      const pdf = await _captureDownload(() => _exportPDFWithText('t', 300, { lossless: true }));
      const T = __pdfTexts(pdf.data).filter(t => /^100 /.test(t.s));
      const mb = __mediaBox(pdf.data), kp = mb[2] / W;
      const inInset = T.some(t => { const x = t.x / kp, y = (mb[3] - t.y) / kp; return x >= ins.x && x <= ins.x + ins.w && y >= ins.y && y <= ins.y + ins.h; });
      return { corner: G.corner, sb: f.sb, hit: !!f.sb && _rectsHit(ins, f.sb), barLum, nLabel: T.length, inInset,
        row: __row('Scale bar drawn'), cap: _captionText(), hist: _panelHistoryText() };
    });
    expect(r.sb).not.toBeNull();
    expect(r.corner).not.toBe('br');                 // it went to the bar's corner
    expect(r.hit).toBe(false);
    expect(r.barLum).toBeGreaterThan(200);           // TIFF/PNG: no bar at all on the picture
    expect(r.nLabel).toBe(1);
    expect(r.inInset).toBe(false);                   // PDF: "750 µm" written inside the 2× inset
    expect(r.row.icon).toBe('✓');
    expect(r.cap).toMatch(/Scale bar, 100 µm/);
    expect(r.cap).toMatch(/Inset: the boxed region enlarged 2\.2× \(the scale bar applies to the main image\)/);
    expect(r.hist).toMatch(/magnifiedInsetMark/);
    expect(errors).toEqual([]);
  });
}

test('freeform6-01: an inset put on the bar by hand hides it honestly — no bar, no label in the PDF, the check fails with a fix', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await darkCalibrated(page);
  await barOn(page);
  await drawInset(page);
  const r = await page.evaluate(async () => {
    const a = annotations.find(x => x.type === 'inset');
    a.insetCorner = 'br'; render();                      // the toolbar's ↘ BR (and every inset saved before)
    const pdf = await _captureDownload(() => _exportPDFWithText('t', 300, { lossless: true }));
    checkCompliance();
    const row = __rows().find(x => x.label === 'Scale bar drawn');
    const btn = [...document.querySelectorAll('#info-modal-bg .compliance-row button')].find(b => /Move the inset clear/.test(b.textContent));
    const out = { row, labels: __pdfTexts(pdf.data).filter(t => /^100 /.test(t.s)).length, cap: _captionText() };
    btn.click(); __close(); render();
    out.after = { corner: a.insetCorner, row: __row('Scale bar drawn'), sb: !!_ffFurniture(freeformElements[0]).sb };
    return out;
  });
  expect(r.row.icon).toBe('✗');
  expect(r.row.text).toMatch(/covered by the magnified inset in its bottom right corner/);
  expect(r.row.fixes).toContain('Move the inset clear');
  expect(r.labels).toBe(0);
  expect(r.cap).not.toMatch(/Scale bar/);
  expect(r.cap).toMatch(/Inset: the boxed region enlarged 2\.2×\./);
  expect(r.after.corner).toBe('auto');
  expect(r.after.sb).toBe(true);
  expect(r.after.row.icon).toBe('✓');
  expect(errors).toEqual([]);
});

test('freeform6-01 (grid): a grid panel\'s bar covered by an inset placed by hand is flagged, and a new inset avoids it', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 1);
  const r = await page.evaluate(() => {
    const im = images[0]; im.umPerPx = 0.1; im.sbOn = true; im.sbUm = 2; sc('sb-text', true); render();
    const pb = panelBounds[0], W = canvasLogicalW, H = canvasLogicalH;
    const box = { type: 'inset', xf: (pb.x + pb.w * 0.3) / W, yf: (pb.y + pb.h * 0.3) / H, x2f: (pb.x + pb.w * 0.45) / W, y2f: (pb.y + pb.h * 0.45) / H, color: '#fff', width: 2 };
    annotations.push({ ...box, insetCorner: 'auto' }); render();
    const auto = { corner: _insetGeom(annotations[0], W, H).corner, row: __row('Scale bar drawn').icon };
    annotations[0].insetCorner = im._sbCornerUsed; render();
    return { auto, forced: __row('Scale bar drawn') };
  });
  expect(r.auto.row).toBe('✓');
  expect(r.forced.icon).toBe('✗');
  expect(r.forced.text).toMatch(/covered by the magnified inset/);
  expect(errors).toEqual([]);
});
