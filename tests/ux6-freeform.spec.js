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
  await page.evaluate(() => { setTool('none'); render(); });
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

// ── freeform6-02 and phage6-04 (the colour half) ───────────────────────────────────
test('freeform6-02: editing or selecting a mark does not set the colour of the next one; ✕ New starts from auto again', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 300, h: 300, label: 'A', fill: '#101010' }]);
  const newArrowOnDark = async () => {
    await page.evaluate(() => setTool('arrow'));
    await gesture(page, 'drag', [[60, 60], [90, 90], [120, 120]]);
    return page.evaluate(() => annotations[annotations.length - 1].color);
  };
  // A Rect on the white canvas, then its Fill and its colour changed in its own toolbar.
  await page.evaluate(() => setTool('rect'));
  await gesture(page, 'drag', [[500, 600], [600, 650], [700, 700]]);
  await page.evaluate(() => setTool('none'));
  await gesture(page, 'click', [[500, 650]]);
  const sel = await page.evaluate(() => selectedAnnotation);
  expect(sel).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => {
    const f = document.getElementById('ann-float-fill-color'); f.value = '#e3eef7'; f.dispatchEvent(new Event('input', { bubbles: true }));
    const c = document.getElementById('ann-float-color'); c.value = '#cc0000'; c.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(await page.evaluate(() => annotations[0].color)).toBe('#cc0000');
  expect(await newArrowOnDark()).toBe('#ffffff');           // was #cc0000 (and #111111 after a Fill edit)
  // The sidebar's Color is the choice, and ✕ New forgets it.
  await page.evaluate(() => { const c = document.getElementById('ann-color'); c.value = '#00aa00'; c.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(await newArrowOnDark()).toBe('#00aa00');
  await page.evaluate(() => { confirmNewFigure(); document.getElementById('cm-ok').click(); });
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 300, h: 300, label: 'A', fill: '#101010' }]);
  expect(await newArrowOnDark()).toBe('#ffffff');
  expect(errors).toEqual([]);
});

test('phage6-04: text typed on a grid figure\'s white margin starts dark, on a panel white', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  await page.evaluate(() => { sv('m-left', '120'); render(); });
  const pts = await page.evaluate(() => {
    const W = canvasLogicalW, H = canvasLogicalH, inPb = (x, y) => panelBounds.some(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
    const pb = panelBounds[0]; let out = null;
    for (let x = 4; x < W && !out; x += 4) for (let y = 4; y < H && !out; y += 4) if (!inPb(x, y)) { const d = document.getElementById('fig-canvas').getContext('2d').getImageData(Math.round(x * document.getElementById('fig-canvas').width / W), Math.round(y * document.getElementById('fig-canvas').height / H), 1, 1).data; if (d[0] > 240 && d[1] > 240) out = [x, y]; }
    return { margin: out, panel: [pb.x + pb.w / 2, pb.y + pb.h / 2] };
  });
  expect(pts.margin).not.toBeNull();
  const type = async (pt, txt) => {
    await page.evaluate(() => setTool('text'));
    await gesture(page, 'click', [pt]);
    await page.fill('#ann-text-input', txt);
    await page.press('#ann-text-input', 'Enter');
    return page.evaluate(() => annotations[annotations.length - 1].color);
  };
  expect(await type(pts.margin, 'KP-01')).toBe('#111111');   // was #ffffff on the white margin
  expect(await type(pts.panel, 'spot')).toBe('#ffffff');
  expect(errors).toEqual([]);
});

// ── freeform6-03 ───────────────────────────────────────────────────────────────────
test('freeform6-03: one magnified inset flattens only the picture it is on in the layered SVG and the PowerPoint', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [
    { type: 'image', x: 20, y: 20, w: 300, h: 240, label: 'A', fill: '#203040' },
    { type: 'image', x: 340, y: 20, w: 300, h: 240, label: 'B', fill: '#402030' },
    { type: 'image', x: 660, y: 20, w: 300, h: 240, label: 'C', fill: '#304020' }]);
  await page.evaluate(() => setTool('inset'));
  await gesture(page, 'drag', [[60, 60], [90, 80], [120, 100]]);
  await page.evaluate(() => { setTool('none'); render(); });
  const r = await page.evaluate(async () => {
    sv('export-svg-mode', 'layered');
    const svg = new TextDecoder().decode((await _captureDownload(() => exportSVG('f', 150, document.getElementById('fig-canvas')))).data);
    const svgToast = `${_lastLayerReport.panels} — flattened: ${_lastLayerReport.fallback}`;
    const rd = window.dl; window.dl = () => {};
    try { await exportPPTX(); } finally { window.dl = rd; }
    const pptToast = document.getElementById('toast').textContent;
    const L = _layerFreeform(150);
    return { svgToast, pptToast, images: L.items.filter(i => i.kind === 'image').map(i => i.el.label),
      flat: L.fallback.map(f => f.el.label), layers: (svg.match(/inkscape:label="[^"]*"/g) || []) };
  });
  expect(r.flat).toEqual(['A']);                         // was A, B and C
  expect(r.images).toEqual(['B', 'C']);
  expect(r.svgToast).toMatch(/^2 — flattened: A \(a magnified inset copies its pixels\)$/);
  expect(r.svgToast).not.toMatch(/\bB\b|\bC\b/);
  expect(r.pptToast).toMatch(/1 panel flattened together/);
  expect(errors).toEqual([]);
});

// ── freeform6-04 ───────────────────────────────────────────────────────────────────
test('freeform6-04: the 16:9 slide exports its PowerPoint pictures at least as sharp as the slide, and a reloaded DPI is shown in its menu', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 900, h: 500, label: 'A', iw: 3000, ih: 1600 }]);
  const r = await page.evaluate(async () => {
    applyDeliverable('slide169'); document.getElementById('info-modal-bg')?.remove(); render();
    const shown = s => { const e = document.getElementById(s); return e.selectedIndex >= 0 ? e.options[e.selectedIndex].textContent : ''; };
    const out = { menu: shown('export-dpi') };
    // The PowerPoint's picture: its pixels across vs its share of the slide.
    const rd = window.dl; let url = null; window.dl = (u, n) => { if (/\.pptx$/.test(n)) url = u; };
    try { await exportPPTX(); } finally { window.dl = rd; }
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer()), dv = new DataView(bytes.buffer), z = {}; let q = 0;
    while (q + 30 <= bytes.length && dv.getUint32(q, true) === 0x04034b50) { const m = dv.getUint16(q + 8, true), cs = dv.getUint32(q + 18, true), nl = dv.getUint16(q + 26, true), el = dv.getUint16(q + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(q + 30, q + 30 + nl)), at = q + 30 + nl + el, raw = bytes.subarray(at, at + cs);
      z[name] = m === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw; q = at + cs; }
    out.media = Object.keys(z).filter(n => /ppt\/media\/.*\.png$/.test(n)).map(n => new DataView(z[n].buffer, z[n].byteOffset).getUint32(16));
    // a session saved with the old 96-dpi slide preset: its DPI is in the menu, not blank
    _applyFigControls({ exportDpi: '96', exportWidthMm: '338' });
    out.reload = { dpi: getExportDPI(), menu: shown('export-dpi'), mm: shown('export-width-mm') };
    return out;
  });
  expect(r.menu).toMatch(/150/);
  // the picture is 900 of the slide's 1920 px: at least 900 px across in the file (was ~600)
  expect(Math.max(...r.media)).toBeGreaterThanOrEqual(900);
  expect(r.reload.dpi).toBe(96);
  expect(r.reload.menu).toMatch(/96/);                     // was blank
  expect(r.reload.mm).toMatch(/338/);
  expect(errors).toEqual([]);
});

// ── freeform6-07 ───────────────────────────────────────────────────────────────────
test('freeform6-07: a plain click in the Elements list selects that object alone; Shift-click adds', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 600, y: 300, w: 200, h: 150, label: 'A', fill: '#336699' }]);
  await page.evaluate(() => setTool('rect'));
  await gesture(page, 'drag', [[40, 40], [200, 200], [400, 400]]);
  await page.evaluate(() => setTool('none'));
  await gesture(page, 'click', [[40, 200]]);                 // the box's left edge: the box is selected
  expect(await page.evaluate(() => _ffSelItems().length)).toBe(1);
  await page.locator('#fm-elem-list .tpl-saved').first().click();
  const r = await page.evaluate(() => ({ n: _ffSelItems().length, w: +gv('geo-w'), box: { ...annotations[0] } }));
  expect(r.n).toBe(1);                                      // was 2: the box and the picture
  expect(r.w).toBe(200);                                    // was the union's width
  await page.evaluate(() => _geoApply('y', '320'));
  const after = await page.evaluate(() => ({ y: freeformElements[0].y, yf: annotations[0].yf }));
  expect(after.y).toBe(320);
  expect(after.yf).toBe(r.box.yf);                          // the box did not move with it
  await gesture(page, 'click', [[40, 200]]);
  await page.locator('#fm-elem-list .tpl-saved').first().click({ modifiers: ['Shift'] });
  expect(await page.evaluate(() => _ffSelItems().length)).toBe(2);
  expect(errors).toEqual([]);
});

// ── freeform6-08 ───────────────────────────────────────────────────────────────────
test('freeform6-08: Raise to 6 pt wraps a text box taller at its width, and names what it now covers', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 500, y: 200, w: 400, h: 400, label: 'C', fill: '#333333' }]);
  const r = await page.evaluate(() => {
    sv('fm-canvas-w', '1200'); sv('fm-canvas-h', '900'); sv('export-width-mm', '89'); render();
    const W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'textbox', xf: 20 / W, yf: 300 / H, x2f: 490 / W, y2f: 360 / H, text: 'High c-di-GMP → matrix genes on, biofilm grows (K_d ≈ 1 µM)', color: '#ffffff',
      fill: true, fillColor: '#000000', fillOpacity: 0.6, shape: 'rect', fontSize: 10, width: 2 });
    annotations.push({ type: 'rect', xf: 20 / W, yf: 368 / H, x2f: 490 / W, y2f: 450 / H, color: '#111111', width: 2 });
    render();
    _auditFix('jtextsoft');
    const b = _annBox(annotations[0], W, H), T = _tbLayout(annotations[0], W, H);
    return { b, overflow: T.overflow, toast: document.getElementById('toast').textContent, fs: annotations[0].fontSize };
  });
  expect(r.fs).toBeGreaterThan(10);
  expect(r.b.w).toBeCloseTo(470, 0);                       // was 718 px wide, over picture C
  expect(r.b.x + r.b.w).toBeLessThan(500);
  expect(r.overflow).toBe(false);
  expect(r.b.h).toBeGreaterThan(60);
  expect(r.toast).toMatch(/now covers a box — move it or make room/);
  expect(errors).toEqual([]);
});

test('freeform6-08: text moved inside the figure onto a picture is said in the toast', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 1000, y: 100, w: 100, h: 300, label: 'C', fill: '#333333' }]);
  const r = await page.evaluate(() => {
    sv('fm-canvas-w', '1200'); render();
    const W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'text', xf: 1150 / W, yf: 200 / H, text: 'label beside it', color: '#111111', fontSize: 16 });
    render(); _ckTextEdgeFix();
    return document.getElementById('toast').textContent;
  });
  expect(r).toMatch(/moved \d+ px left \(now over picture C/);
  expect(errors).toEqual([]);
});

// ── freeform6-09 and freeform6-05 ─────────────────────────────────────────────────
test('freeform6-09: ⌘K swaps two selected objects — each keeps its shape in the other\'s box, the letters stay with the places', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [
    { type: 'image', x: 20, y: 20, w: 400, h: 300, label: 'b', fill: '#203040' },
    { type: 'image', x: 500, y: 400, w: 200, h: 200, label: 'd', fill: '#402030' }]);
  // two clicks on the canvas: the second with Shift
  await gesture(page, 'click', [[200, 150]]);
  await page.evaluate(() => { const c = document.getElementById('ann-canvas'), r = c.getBoundingClientRect(), k = r.width / canvasLogicalW;
    for (const t of ['mousedown', 'mouseup']) c.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: r.left + 600 * k, clientY: r.top + 500 * k, shiftKey: true, buttons: t === 'mousedown' ? 1 : 0 })); });
  expect(await page.evaluate(() => selectedElems.size)).toBe(2);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('ctx-swap')).display)).not.toBe('none');
  const r = await page.evaluate(() => {
    CMD_REGISTRY.find(c => c.label === 'Swap or reorder panels').run();
    const [p, q] = freeformElements;
    return { p: { x: p.x, y: p.y, w: p.w, h: p.h, label: p.label, fill: p.src === q.src }, q: { x: q.x, y: q.y, w: q.w, h: q.h, label: q.label }, toast: document.getElementById('toast').textContent };
  });
  // the 4:3 picture into the 200 × 200 box: 200 × 150, centred
  expect(r.p).toMatchObject({ x: 500, y: 425, w: 200, h: 150, label: 'd' });
  // the square into the 400 × 300 box: 300 × 300, centred
  expect(r.q).toMatchObject({ x: 70, y: 20, w: 300, h: 300, label: 'b' });
  expect(r.toast).toMatch(/Swapped b and d/i);
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => [freeformElements[0].x, freeformElements[0].label])).toEqual([20, 'b']);
  expect(errors).toEqual([]);
});

test('freeform6-05: trying to connect two drawn boxes says that marks cannot be connected', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 700, y: 500, w: 100, h: 100, label: 'A' }]);
  await page.evaluate(() => setTool('rect'));
  await gesture(page, 'drag', [[40, 40], [100, 100], [200, 200]]);
  await gesture(page, 'drag', [[300, 40], [400, 100], [500, 200]]);
  await page.evaluate(() => { setTool('none'); ffAnnSel.clear(); annotations.forEach(a => ffAnnSel.add(a)); connectSelected(); });
  expect(await page.evaluate(() => document.getElementById('toast').textContent)).toMatch(/cannot be connected/);
  expect(errors).toEqual([]);
});

// ── freeform5-03 recheck ───────────────────────────────────────────────────────────
test('freeform5-03: an object typed past the canvas bottom is said, and the check has a row with a fix', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 600, w: 300, h: 150, label: 'F' }]);
  const r = await page.evaluate(() => {
    sv('fm-canvas-h', '800'); render();
    selectedElems.clear(); selectedElems.add(0); updateElemPropsBar(); _geoSync(true);
    _geoApply('h', '400');
    const toastText = document.getElementById('toast').textContent;
    checkCompliance();
    const row = __rows().find(x => x.label === 'Objects past the canvas');
    [...document.querySelectorAll('#info-modal-bg .compliance-row button')].find(b => /Enlarge the canvas/.test(b.textContent)).click();
    __close();
    return { toastText, row, h: gv('fm-canvas-h'), after: __row('Objects past the canvas') };
  });
  expect(r.toastText).toMatch(/F now runs 200 px past the canvas’s bottom edge/);
  expect(r.row.icon).toBe('✗');
  expect(r.row.text).toMatch(/F runs 200 px past the canvas’s bottom edge/);
  expect(+r.h).toBe(1008);
  expect(r.after).toBeNull();
  expect(errors).toEqual([]);
});

// ── freeform5-02 / freeform3-15 recheck (and ISSUES "a freeform gene map's labels overprint") ──
test('freeform5-02: a gene map whose labels overprint at a narrow printed width is told the height it needs, and given it', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 400, h: 300, label: 'A' }]);
  const r = await page.evaluate(() => {
    const feats = [['vpsU', 2, 700], ['vpsA', 720, 1900], ['vpsB', 1920, 3100], ['VC0919 protein', 3120, 3600], ['vpsD', 3620, 4900], ['vpsE', 4920, 6400],
      ['VC0922 protein', 6420, 6900], ['vpsF', 6920, 8000], ['vpsG', 8020, 9100], ['vpsH', 9120, 10300], ['vpsI', 10320, 11500], ['VpsR binding region', 11520, 11900]]
      .map(([name, start, end]) => ({ name, type: 'cds', start, end, strand: 1 }));
    const map = _defaultGenemap(); map.length = 12000; map.features = feats; map.style.showLabels = true; map.style.showRuler = true;
    addFreeformElement({ type: 'genemap', x: 20, y: 400, w: 446, h: 160, map, label: 'vps map', letter: 'F' });
    sv('fm-canvas-w', '958'); sv('fm-canvas-h', '798'); sv('export-width-mm', '89'); render();
    const row = __row('Text over text'), gm = freeformElements[1];
    checkCompliance();
    const btn = [...document.querySelectorAll('#info-modal-bg .compliance-row button')].find(b => /Make the map taller/.test(b.textContent));
    if (btn) btn.click(); __close(); render();
    return { row, h: gm.h, canvasH: +gv('fm-canvas-h'), after: __row('Text over text'), past: __row('Objects past the canvas') };
  });
  expect(r.row.text).toMatch(/needs H \d+ px \(now 160\)/);
  expect(r.row.fixes).toContain('Make the map taller');
  expect(r.h).toBeGreaterThan(160);
  expect(r.canvasH).toBeGreaterThanOrEqual(400 + r.h);
  expect(r.after).toBeNull();                              // nothing overprints any more
  expect(r.past).toBeNull();                               // and nothing runs off the canvas
  expect(errors).toEqual([]);
});

// ── freeform6-15, 6-16, 6-18 (polish) ─────────────────────────────────────────────
test('freeform6-15: Helvetica is written as Helvetica in the PowerPoint', async ({ page }) => {
  const errors = await loadApp(page);
  const r = await page.evaluate(() => { sv('label-font', "'Helvetica Neue',Arial,sans-serif");
    return [_pptxTypeface(gv('label-font')), _pptxTypeface('Arial,Helvetica,sans-serif'), _pptxTypeface("'Helvetica Neue'")]; });
  expect(r).toEqual(['Helvetica', 'Arial', 'Helvetica Neue']);   // was "Helvetica Neue" for the menu's Helvetica
  expect(errors).toEqual([]);
});

test('freeform6-16: a graphical abstract is not asked for panel letters', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 400, h: 300 }]);
  const r = await page.evaluate(() => { applyDeliverable('graphicalAbstract'); __close(); render(); return __row('Panel labels'); });
  expect(r.icon).not.toBe('✗');
  expect(r.text).toMatch(/Does not apply — a graphical abstract canvas \(1328×531\)/);
  expect(errors).toEqual([]);
});

test('freeform6-18: the package says how much of it is the session, and can be made without it', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 20, y: 20, w: 400, h: 300, label: 'A', iw: 2400, ih: 1800 }]);
  const r = await page.evaluate(async () => {
    const unzipNames = async (bytes) => { const dv = new DataView(bytes.buffer), out = {}; let p = 0;
      while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) { const method = dv.getUint16(p + 8, true), cs = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
        const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl)), at = p + 30 + nl + el, raw = bytes.subarray(at, at + cs);
        out[name] = method === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw; p = at + cs; }
      return out; };
    const run = async (o) => { const rd = window.dl; let url = null; window.dl = (u) => { url = u; };
      try { await exportSubmissionPackage(o); } finally { window.dl = rd; }
      const z = await unzipNames(new Uint8Array(await (await fetch(url)).arrayBuffer()));
      return { toast: document.getElementById('toast').textContent, names: Object.keys(z), readme: new TextDecoder().decode(z['README.txt']) }; };
    return { full: await run(), small: await run({ noSession: true }) };
  });
  expect(r.full.toast).toMatch(/files zipped, [\d.]+ MB/);
  expect(r.full.names.some(n => /-session\.json$/.test(n))).toBe(true);
  expect(r.full.readme).toMatch(/session JSON \([\d.]+ MB\)/);
  expect(r.small.names.some(n => /-session\.json$/.test(n))).toBe(false);
  expect(r.small.toast).toMatch(/without the session file/);
  expect(r.small.readme).toMatch(/no session file/);
  expect(errors).toEqual([]);
});

// ── freeform6-21 ───────────────────────────────────────────────────────────────────
test('freeform6-21: a freeform object\'s letter can go to another corner or above the picture, in every export', async ({ page }) => {
  const errors = await loadApp(page);
  await seedFreeform(page, [{ type: 'image', x: 100, y: 100, w: 300, h: 200, label: 'e', fill: '#ffffff' }]);
  await page.evaluate(() => { selectedElems.clear(); selectedElems.add(0); updateElemPropsBar(); });
  await page.selectOption('#ep-lpos', 'above');
  await page.evaluate(HELPERS);
  const r = await page.evaluate(async () => {
    const el = freeformElements[0], L = _ffFurniture(el).label;
    const out = { pos: el.letterPos, above: L.y + L.fs <= el.y, fill: L.fill };
    // the layered SVG and the PDF write it there too (not clipped to the picture's layer)
    sv('export-svg-mode', 'layered');
    const svg = new TextDecoder().decode((await _captureDownload(() => exportSVG('f', 150, document.getElementById('fig-canvas')))).data);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const t = [...doc.querySelectorAll('text')].find(e => e.textContent.trim() === formatLabel('e'));
    out.svgY = t ? +t.getAttribute('y') : null; out.svgClip = t ? !!t.closest('[clip-path]') : null;
    const pdf = await _captureDownload(() => _exportPDFWithText('t', 300, { lossless: true }));
    const mb = __mediaBox(pdf.data), kp = mb[2] / canvasLogicalW;
    const T = __pdfTexts(pdf.data).find(q => q.s === formatLabel('e'));
    out.pdfY = T ? (mb[3] - T.y) / kp : null; out.top = el.y;
    return out;
  });
  expect(r.svgY).not.toBeNull();
  expect(r.svgY).toBeLessThan(r.top);
  expect(r.svgClip).toBe(false);
  expect(r.pdfY).not.toBeNull();
  expect(r.pdfY).toBeLessThan(r.top);
  expect(r.pos).toBe('above');
  expect(r.above).toBe(true);                             // was always on the picture's top-left corner
  await page.selectOption('#ep-lpos', 'br');
  const r2 = await page.evaluate(() => { const el = freeformElements[0], L = _ffFurniture(el).label; return { x: L.x, y: L.y, fs: L.fs, ex: el.x + el.w, ey: el.y + el.h }; });
  expect(r2.x).toBeGreaterThan(r2.ex - 60);
  expect(r2.y + r2.fs).toBeGreaterThan(r2.ey - 12);
  expect(errors).toEqual([]);
});

test('freeform6-01: a second, automatic inset does not clear the record of a bar the first one covers', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await darkCalibrated(page);
  await barOn(page);
  const r = await page.evaluate(() => {
    const W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'inset', xf: 200 / W, yf: 140 / H, x2f: 320 / W, y2f: 220 / H, color: '#fff', width: 2, insetCorner: 'br' });
    annotations.push({ type: 'inset', xf: 100 / W, yf: 300 / H, x2f: 160 / W, y2f: 340 / H, color: '#fff', width: 2, insetCorner: 'auto' });
    render();
    return { row: __row('Scale bar drawn'), cap: _captionText(), sb: !!_ffFurniture(freeformElements[0]).sb };
  });
  expect(r.sb).toBe(false);
  expect(r.row.icon).toBe('✗');
  expect(r.cap).not.toMatch(/Scale bar/);
  expect(r.cap).toMatch(/Insets: the boxed regions enlarged/);
  expect(errors).toEqual([]);
});

test('freeform6-01 (grid): the layered SVG leaves out a bar an inset covers, and keeps the other panel\'s', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  const r = await page.evaluate(async () => {
    for (const im of images) { im.umPerPx = 0.1; im.sbOn = true; im.sbUm = 5; } sc('sb-text', true); render();
    const pb = panelBounds[0], W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'inset', xf: (pb.x + pb.w * 0.3) / W, yf: (pb.y + pb.h * 0.3) / H, x2f: (pb.x + pb.w * 0.45) / W, y2f: (pb.y + pb.h * 0.45) / H,
      color: '#fff', width: 2, insetCorner: images[0]._sbCornerUsed });
    render();
    sv('export-svg-mode', 'layered');
    const svg = new TextDecoder().decode((await _captureDownload(() => exportSVG('f', 150, document.getElementById('fig-canvas')))).data);
    return { labels: (svg.match(/>5 µm</g) || []).length };
  });
  expect(r.labels).toBe(1);
  expect(errors).toEqual([]);
});
