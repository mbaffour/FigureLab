// @ts-check
// Defects a guide writer met in the gel tools after the review fixes of rev-gel.spec.js
// (docs/guides/verify/ISSUES.md, "gel tools"): one test per defect, each failing on the
// build before its fix.
//
// Every gel is synthesised in the page, as in gel.spec.js and rev-gel.spec.js: rectangular
// lanes holding bands with a Gaussian row profile of known amplitude. The steps a defect
// was met on are taken through the visible controls (a click on the figure, ⌘K, the
// dialog's buttons, Arrange › ⇱ Pop out to free layout); toasts are recorded.
const { test, expect } = require('@playwright/test');
const { loadApp, seedFreeform } = require('./helpers');

const GEN = () => {
  window.__toasts = [];
  const _t = window.toast;
  window.toast = function (m, t) { window.__toasts.push({ m: String(m), t: t || '' }); return _t.apply(this, arguments); };
  window.__gelMake = (spec) => {
    const W = spec.w, H = spec.h;
    let seed = spec.seed || 11;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const model = (x, y) => { let s = 0;
      for (const L of spec.lanes) if (x >= L.x0 && x < L.x1)
        for (const b of (L.bands || [])) s += b.amp * Math.exp(-((y - b.y) ** 2) / (2 * b.s * b.s));
      return s; };
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), id = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const sg = model(i + 0.5, j + 0.5), n = spec.noise ? (rnd() - 0.5) * 2 * spec.noise : 0;
      const v = spec.pol === 'dark' ? spec.bg - sg + n : spec.bg + sg + n;
      const g = Math.max(0, Math.min(255, Math.round(v))), k = (j * W + i) * 4;
      id.data[k] = id.data[k + 1] = id.data[k + 2] = g; id.data[k + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    const src = c.toDataURL('image/png');
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => { _commitImage(img, src, spec.name || 'gel.png'); render(); res(images.length - 1); };
      img.onerror = rej; img.src = src;
    });
  };
  // How many pixels of the figure as drawn are within `tol` of a colour: the blots are grey,
  // so a yellow or red pixel is a band box (the key is not on the figure when this is asked).
  window.__inkOf = (hex, tol) => {
    const cv = document.getElementById('fig-canvas'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); let n = 0;
    for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - r) <= (tol || 24) && Math.abs(d[k + 1] - g) <= (tol || 24) && Math.abs(d[k + 2] - b) <= (tol || 24)) n++;
    return n;
  };
};
async function setup(page) {
  const errors = await loadApp(page);
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.evaluate(GEN);
  return errors;
}
// A new picture can bring a tip up over the top of the figure: it is dismissed, as a user would.
const make = async (page, spec) => { const i = await page.evaluate(s => window.__gelMake(s), spec);
  const tip = page.locator('button', { hasText: /^Got it$/ }); if (await tip.isVisible().catch(() => false)) await tip.click();
  return i; };
const toasts = (page) => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const said = async (page) => (await toasts(page)).map(t => t.m).join(' | ');
const lanes4 = (bandsOf) => [0, 1, 2, 3].map(k => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: bandsOf(k) }));
const blot4 = (bandsOf, extra) => Object.assign({ w: 420, h: 200, pol: 'dark', bg: 230, noise: 2, lanes: lanes4(bandsOf) }, extra || {});

// ── The visible controls ─────────────────────────────────────────────────────
async function section(page, name) {
  const summary = page.locator('details > summary').filter({ hasText: new RegExp('^\\s*' + name) }).first();
  if (!(await summary.evaluate(s => s.parentElement.open))) await summary.click();
  await summary.scrollIntoViewIfNeeded();
  return summary.locator('xpath=..');
}
async function cmdk(page, phrase) {
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.locator('#cmdp-input'); await box.waitFor({ state: 'visible' });
  await box.fill(phrase); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
}
// A point of panel i on the screen, as fractions of its cell.
const panelPoint = (page, i, fx, fy) => page.evaluate(([i, fx, fy]) => { const b = panelBounds.find(p => p.idx === i), r = annCanvas.getBoundingClientRect(), k = r.width / (canvasLogicalW || annCanvas.width);
  return { x: r.left + (b.x + b.w * fx) * k, y: r.top + (b.y + b.h * fy) * k }; }, [i, fx, fy]);
// Click panel i on a corner of its picture, clear of its bands and of anything placed on them.
const clickPanel = async (page, i) => { const q = await page.evaluate(i => { const b = panelBounds.find(p => p.idx === i), r = annCanvas.getBoundingClientRect(), k = r.width / (canvasLogicalW || annCanvas.width);
  return { x: r.left + (b.ix + b.iw - 4) * k, y: r.top + (b.iy + 4) * k }; }, i); await page.mouse.click(q.x, q.y); await page.waitForTimeout(150); };
const gel = (page) => page.locator('#gel-modal-bg');
const gelTitle = async (page) => (await gel(page).locator('h3').first().innerText()).trim();
async function clickGel(page, text) { await gel(page).locator('button', { hasText: text }).first().click(); await page.waitForTimeout(80); }
const closeGel = async (page) => { await gel(page).locator('.modal-close').click(); await page.waitForTimeout(120); };
// Arrange › ⇱ Pop out to free layout (› Pop out, when the dialog names what freeform cannot draw).
async function popOut(page) {
  const ar = await section(page, 'Arrange');
  await ar.locator('button', { hasText: 'Pop out to free layout' }).click(); await page.waitForTimeout(250);
  const ok = page.locator('#confirm-modal-bg button', { hasText: /^Pop out$/ }); if (await ok.isVisible().catch(() => false)) await ok.click();
  await page.waitForFunction(() => layoutMode === 'freeform'); await page.waitForTimeout(300);
}
// The key as the figure gives it now: its rows, the text starter in Export › Legend key, the
// standalone key file (SVG), and — when it is placed — the names the figure's own SVG carries;
// with the band-box colours the figure is drawn in.
const KEY = async () => {
  render();
  const drawn = { yellow: __inkOf('#f5c542') > 0, red: __inkOf('#e05d5d') > 0 };
  const dec = cap => cap ? new TextDecoder().decode(cap.data) : '';
  const file = dec(await _captureDownload(() => doExport('svg', { key: true })));
  const names = ['Band region measured', 'Saturated band (not quantified)'];
  return { drawn, rows: _figureKey().filter(r => r.kind === 'gelbox').map(r => [r.name, r.color, r.marker, r.fill]),
    text: document.getElementById('key-text').value,
    file: names.filter(n => file.includes(n)), fileColours: ['#f5c542', '#e05d5d'].filter(c => file.toLowerCase().includes(c)) };
};
const ROWS2 = [['Band region measured', '#f5c542', 'square', 'open'], ['Saturated band (not quantified)', '#e05d5d', 'square', 'open']];
const TEXT2 = 'Band region measured (yellow, box); Saturated band (not quantified) (red, box).';

// ── 1. Band boxes are keyed wherever they are drawn ──────────────────────────

test('gel2-01: band boxes popped out to free layout stay in the key (rows, text, file, placed), in the caption and in Methods', async ({ page }) => {
  const errors = await setup(page);
  // lane 4's lower band is clipped at the floor: a saturated band, boxed in red
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 230, noise: 2, name: 'blot.png',
    lanes: lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [60, 120, 30, 320][k] }]) });
  await clickPanel(page, 0);
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  await clickGel(page, '▭ Place lane/band boxes'); await clickGel(page, '▣ Place values on bands');
  await closeGel(page);
  const g = await page.evaluate(KEY);
  expect(g.drawn).toEqual({ yellow: true, red: true });
  expect(g.rows).toEqual(ROWS2); expect(g.text).toBe(TEXT2);
  const words = () => page.evaluate(() => ({ cap: _captionText(), methods: generateMethodsParagraph() || document.getElementById('methods-out').value,
    alt: (() => { const c = gv('caption-out'); sv('caption-out', ''); const t = _buildStructuralAltText(); sv('caption-out', c); return t; })() }));
  const CAP = /Numbers beneath the bands: each band as a percentage of its lane’s total band signal\. Yellow boxes mark the region measured for each band; red boxes mark saturated bands, which were not quantified\./;
  const METH = [/Band densitometry of panel A was performed in FigureLab/, /The numbers printed beneath the bands in the figure are each band as a percentage/, /Yellow boxes mark the region measured for each band; red boxes mark saturated bands, which were not quantified in the figure\./];
  const w0 = await words();
  expect(w0.cap).toMatch(CAP); METH.forEach(re => expect(w0.methods).toMatch(re));

  // Arrange › ⇱ Pop out to free layout: the boxes are still drawn, so they are still keyed —
  // the same rows, the same sentence, the same file.
  await popOut(page);
  const f = await page.evaluate(KEY);
  expect(f.drawn).toEqual({ yellow: true, red: true });
  expect(f.rows).toEqual(ROWS2);
  expect(f.text).toBe(TEXT2);
  expect(f.file).toEqual(ROWS2.map(r => r[0])); expect(f.fileColours).toEqual(['#f5c542', '#e05d5d']);
  // The caption, Methods and alt text still say what the numbers and the boxes are.
  const w1 = await words();
  expect(w1.cap).toMatch(CAP); METH.forEach(re => expect(w1.methods).toMatch(re));
  expect(w1.alt).toMatch(/Panel A has densitometry values printed beneath its bands .* and boxes around the bands measured/);
  // The key placed on the freeform figure (Export › Place the key on the figure) lists them too.
  const ex = await section(page, 'Export');
  await ex.locator('#key-on-figure').check(); await page.waitForTimeout(300);
  const placed = await page.evaluate(async () => { render(); const svg = new TextDecoder().decode((await _captureDownload(() => exportSVG('t', 150, document.getElementById('fig-canvas')))).data);
    return { n: annotations.filter(a => a.type === 'legend').length, names: ['Band region measured', 'Saturated band (not quantified)'].filter(n => svg.includes(n)) }; });
  expect(placed).toEqual({ n: 1, names: ROWS2.map(r => r[0]) });
  await ex.locator('#key-on-figure').uncheck(); await page.waitForTimeout(200);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());   // the keyboard back from the switch to the figure

  // The key follows what is drawn. The red box clicked on the canvas and deleted (Delete):
  // its row goes, from the rows, the text and the file.
  const red = await page.evaluate(() => { const a = annotations.find(x => x.gelBox && x.gelSat), r = annCanvas.getBoundingClientRect(), k = r.width / annCanvas.width;
    return { x: r.left + a.xf * annCanvas.width * k, y: r.top + (a.yf + a.y2f) / 2 * annCanvas.height * k }; });
  await page.mouse.click(red.x, red.y); await page.waitForTimeout(150);
  expect(await page.evaluate(() => !!(annotations[selectedAnnotation] && annotations[selectedAnnotation].gelSat))).toBe(true);
  await page.keyboard.press('Delete'); await page.waitForTimeout(200);
  const h = await page.evaluate(KEY);
  expect(h.drawn).toEqual({ yellow: true, red: false });
  expect(h.rows).toEqual([ROWS2[0]]); expect(h.text).toBe('Band region measured (yellow, box).'); expect(h.file).toEqual([ROWS2[0][0]]);
  // A box hidden with its 👁 is not drawn, and not keyed; with every box removed the key has
  // no band-box row, and the caption and Methods no box clause (the numbers are still there).
  await page.evaluate(() => { annotations.forEach(a => { if (a.gelBox) a.hidden = true; }); render(); });
  const hid = await page.evaluate(KEY);
  expect(hid.drawn).toEqual({ yellow: false, red: false }); expect(hid.rows).toEqual([]);
  await page.evaluate(() => { annotations = annotations.filter(a => !a.gelBox); selectedAnnotation = -1; renderAnnotationList(); render(); });
  const d = await page.evaluate(KEY);
  expect(d.drawn).toEqual({ yellow: false, red: false });
  expect(d.rows).toEqual([]); expect(d.text).toBe(''); expect(d.file).toEqual([]);
  const w2 = await words();
  expect(w2.cap).toMatch(/Numbers beneath the bands/); expect(w2.cap).not.toMatch(/boxes mark/);
  expect(w2.methods).toMatch(/Band densitometry of panel A/); expect(w2.methods).not.toMatch(/boxes mark/);
  expect(errors).toEqual([]);
});

test('gel2-02: the key lists band boxes from what is drawn — a figure begun in freeform, a plain switch of Layout, Undo of the pop-out, a hidden blot', async ({ page }) => {
  const errors = await setup(page);
  // The figure begins on the freeform canvas, with a picture added there.
  await seedFreeform(page, [{ type: 'image', x: 30, y: 30, w: 160, h: 120, name: 'cells.png' }]);
  expect((await page.evaluate(KEY)).rows).toEqual([]);
  // Its blot is analysed in the grid (⫼ Lanes & bands works on grid panels).
  const ar = await section(page, 'Arrange');
  await ar.locator('#layout-mode').selectOption('grid'); await page.waitForTimeout(200);
  await make(page, blot4(() => [{ y: 100, s: 4, amp: 100 }], { name: 'blot.png' }));
  await clickPanel(page, 0);
  await cmdk(page, 'band boxes'); await gel(page).waitFor();
  await clickGel(page, '▭ Place lane/band boxes'); await closeGel(page);
  const ROW = [['Band region measured', '#f5c542', 'square', 'open']], TEXT = 'Band region measured (yellow, box).';
  const g = await page.evaluate(KEY);
  expect(g.drawn.yellow).toBe(true); expect(g.rows).toEqual(ROW); expect(g.text).toBe(TEXT);
  // Layout switched back to Freeform, nothing popped out: figure marks are drawn on both
  // canvases, so the boxes are drawn here — and keyed.
  await ar.locator('#layout-mode').selectOption('freeform'); await page.waitForTimeout(250);
  const sw = await page.evaluate(KEY);
  expect(sw.drawn.yellow).toBe(true);
  expect(sw.rows).toEqual(ROW); expect(sw.text).toBe(TEXT); expect(sw.file).toEqual([ROW[0][0]]);
  // Popped out beside the picture that was already on the canvas: keyed, captioned, in Methods.
  await ar.locator('#layout-mode').selectOption('grid'); await page.waitForTimeout(200);
  await toasts(page);
  await popOut(page);
  expect(await said(page)).toMatch(/1 panel popped out .* the 1 object already here kept, moved below/);
  const f = await page.evaluate(KEY);
  expect(f.drawn.yellow).toBe(true);
  expect(f.rows).toEqual(ROW); expect(f.text).toBe(TEXT); expect(f.file).toEqual([ROW[0][0]]);
  expect(await page.evaluate(() => _captionText())).toMatch(/\(A\) Panel A\. Yellow boxes mark the region measured for each band\./);
  expect(await page.evaluate(() => _gelMethodsSentences(_methodsPanels()).join(' '))).toMatch(/Band densitometry of panel A .* Yellow boxes mark the region measured for each band in the figure\./);
  // A popped-out picture cropped again on the canvas no longer shows what was analysed: the
  // caption and Methods stop describing it (the boxes, still drawn, stay in the key).
  await page.evaluate(() => { const el = freeformElements.find(e => e.fromPanel != null); el.cropL = 0.2; render(); });
  expect(await page.evaluate(() => _captionText())).not.toMatch(/boxes mark/);
  expect(await page.evaluate(() => _gelMethodsSentences(_methodsPanels()).join(' '))).toBe('');
  expect((await page.evaluate(KEY)).rows).toEqual(ROW);
  await page.evaluate(() => { const el = freeformElements.find(e => e.fromPanel != null); el.cropL = 0; render(); });
  // Undo brings the grid back, with its key.
  await page.keyboard.press('ControlOrMeta+z'); await page.waitForFunction(() => layoutMode === 'grid'); await page.waitForTimeout(250);
  const u = await page.evaluate(KEY);
  expect(u.drawn.yellow).toBe(true); expect(u.rows).toEqual(ROW); expect(u.text).toBe(TEXT);
  // A blot hidden from the grid leaves its boxes drawn where they were: drawn, so keyed.
  await page.evaluate(() => { togglePanelExcluded(0); render(); });
  const x = await page.evaluate(KEY);
  expect(x.drawn.yellow).toBe(true); expect(x.rows).toEqual(ROW);
  expect(errors).toEqual([]);
});

// ── 2. The analysis that opens is the one for the panel being worked on ──────

// A point on a mark placed on a blot (a band box: its left edge; a value: its middle), on the screen.
const markPoint = (page, panel, kind) => page.evaluate(([panel, kind]) => { const id = images[panel].id, a = annotations.find(x => x.blotPanel === id && x[kind]);
  const r = annCanvas.getBoundingClientRect(), W = annCanvas.width, H = annCanvas.height, k = r.width / W;
  if (a.type === 'rect') return { x: r.left + a.xf * W * k, y: r.top + (a.yf + a.y2f) / 2 * H * k };
  const b = _annBox(a, W, H); return { x: r.left + (b.x + b.w / 2) * k, y: r.top + (b.y + b.h / 2) * k }; }, [panel, kind]);
const selectedMark = (page) => page.evaluate(() => { const a = annotations[selectedAnnotation]; return a ? (a.gelBox ? 'box' : a.gelVal ? 'value' : 'mark') + ' of ' + _panelName(images.findIndex(im => im && im.id === a.blotPanel)) : null; });

test('gel2-03: a click on a band box or value placed on strip A makes A the panel ⌘K densitometry and the Lanes & bands button open — a panel picked afterwards wins, and the title names the panel shown', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(() => [{ y: 100, s: 4, amp: 100 }], { name: 'a.png' }));
  await make(page, blot4(() => [{ y: 100, s: 4, amp: 80 }], { name: 'b.png' }));
  await clickPanel(page, 0);
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel A');
  await clickGel(page, '▭ Place lane/band boxes'); await clickGel(page, '▣ Place values on bands');
  await closeGel(page);
  // Strip B is clicked, then a band box of strip A: the mark is selected, and its panel is
  // the one the user is working on.
  await clickPanel(page, 1);
  let q = await markPoint(page, 0, 'gelBox'); await page.mouse.click(q.x, q.y); await page.waitForTimeout(150);
  expect(await selectedMark(page)).toBe('box of A');
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel A');
  await closeGel(page);
  // The same from a value printed beneath a band, through the sidebar's ⫼ button.
  await clickPanel(page, 1);
  q = await markPoint(page, 0, 'gelVal'); await page.mouse.click(q.x, q.y); await page.waitForTimeout(150);
  expect(await selectedMark(page)).toBe('value of A');
  const side = page.locator('button[onclick="openGelAnalysis()"]');
  await side.evaluate(b => { for (let d = b.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; });
  await side.scrollIntoViewIfNeeded(); await side.click(); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel A');
  await closeGel(page);
  // A panel picked after the mark wins, although the mark is still selected: strip B's row
  // in Images, then strip B on the canvas.
  q = await markPoint(page, 0, 'gelBox'); await page.mouse.click(q.x, q.y); await page.waitForTimeout(150);
  await section(page, 'Images');
  { const t = page.locator('.img-item-main').nth(1).locator('img').first(); await t.scrollIntoViewIfNeeded(); const b = await t.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); }   // the row's thumbnail
  expect(await selectedMark(page)).toBe('box of A');
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel B');
  await closeGel(page);
  q = await markPoint(page, 0, 'gelBox'); await page.mouse.click(q.x, q.y); await page.waitForTimeout(150);
  await clickPanel(page, 1);
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel B');
  await closeGel(page);
  // The title is written from the panel the dialog shows, each time it is drawn: a letter
  // typed for strip A is taken back by the dialog's own ↶ Undo, and the title follows.
  await page.locator('.img-label-input').first().fill('X'); await page.locator('.img-label-input').first().press('Tab'); await page.waitForTimeout(150);
  await clickPanel(page, 0);
  await cmdk(page, 'densitometry'); await gel(page).waitFor();
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel X');
  await clickGel(page, '↶ Undo'); await page.waitForTimeout(150);
  expect(await page.evaluate(() => _rtText(formatLabel(images[0].label)))).toBe('A');
  expect(await gelTitle(page)).toBe('⫼ Lanes & bands — panel A');
  expect(errors).toEqual([]);
});

// ── 3. Saving the replicate summary is an undo step of its own ───────────────

test('gel2-04: ⬇ Replicate summary CSV is its own undo step — ↶ Undo names it and leaves the step before it, a second Undo takes that, Redo brings the summary back, saving again adds no step', async ({ page }) => {
  test.setTimeout(120000);                                    // the submission package is built twice
  const errors = await setup(page);
  const mk = (amps, name) => ({ w: 520, h: 300, pol: 'dark', bg: 230, noise: 2, name,
    lanes: amps.map((amp, k) => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: [{ y: 80, s: 4, amp }, { y: 200, s: 4, amp: 50 }] })) });
  await make(page, mk([60, 120, 30, 90, 150], 'rep1.png')); await make(page, mk([66, 110, 33, 99, 150], 'rep2.png'));
  for (const i of [0, 1]) { await clickPanel(page, i); await cmdk(page, 'densitometry'); await gel(page).waitFor();
    await gel(page).locator('#gel-ref').selectOption('0'); await page.waitForTimeout(150); await closeGel(page); }
  const zipNames = (bytes) => { const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; for (let p = 0; p + 30 < bytes.length;) { if (dv.getUint32(p, true) !== 0x04034b50) break;
    const cs = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true); out.push(new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl))); p += 30 + nl + el + cs; } return out; };
  // The letter, the undo steps, Methods — and, when asked (it builds every file), the submission package.
  const state = async (pkg) => { const r = await page.evaluate(async (pkg) => { const cap = pkg ? await _captureDownload(() => exportSubmissionPackage()) : null;
    return { letter: _rtText(formatLabel(images[0].label)), steps: undoStack.length, methods: generateMethodsParagraph() || document.getElementById('methods-out').value, zip: cap ? Array.from(cap.data) : [] }; }, !!pkg);
    return { letter: r.letter, steps: r.steps, inMethods: /mean ± SEM of n = 2 replicate blots/.test(r.methods), inPackage: pkg ? zipNames(Uint8Array.from(r.zip)).some(n => /replicate-densitometry.*\.csv$/.test(n)) : null }; };
  // Anything changed first: strip A's letter typed in Images.
  await section(page, 'Images');
  await page.locator('.img-label-input').first().fill('X'); await page.locator('.img-label-input').first().press('Tab'); await page.waitForTimeout(150);
  const s0 = await state();
  expect([s0.letter, s0.inMethods]).toEqual(['X', false]);
  // ⫼ Lanes & bands › ⬇ Replicate summary CSV: Methods state it, the package carries it — one step.
  await clickPanel(page, 0); await cmdk(page, 'replicate summary'); await gel(page).waitFor();
  await toasts(page);
  await clickGel(page, '⬇ Replicate summary CSV'); await page.waitForTimeout(200);
  expect(await said(page)).toMatch(/^Replicate summary: 5 lanes × 2 blots \(mean ± SEM\) saved; Methods now states it and the submission package includes it/);
  const s1 = await state(true);
  expect([s1.letter, s1.inMethods, s1.inPackage, s1.steps]).toEqual(['X', true, true, s0.steps + 1]);
  // Saved again unchanged, it is not a second step (an Undo that changed nothing).
  await clickGel(page, '⬇ Replicate summary CSV'); await page.waitForTimeout(200);
  expect(await said(page)).toMatch(/^Replicate summary: /);
  expect((await state()).steps).toBe(s1.steps);
  // ↶ Undo takes the summary, and says so; the letter typed before it stays.
  await clickGel(page, '↶ Undo'); await page.waitForTimeout(200);
  expect(await said(page)).toBe(`Undone: replicate summary (${s0.steps} left)`);
  const s2 = await state(true);
  expect([s2.letter, s2.inMethods, s2.inPackage]).toEqual(['X', false, false]);
  // A second Undo takes the letter.
  await clickGel(page, '↶ Undo'); await page.waitForTimeout(200);
  expect(await said(page)).toBe(`Undone: panel label (${s0.steps - 1} left)`);
  expect((await state()).letter).toBe('A');
  // Redo, twice: the letter, then the summary — named, with its Methods sentence.
  await closeGel(page);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('ControlOrMeta+y'); await page.waitForTimeout(200);
  expect(await said(page)).toBe('Redone: panel label');
  await page.keyboard.press('ControlOrMeta+y'); await page.waitForTimeout(200);
  expect(await said(page)).toBe('Redone: replicate summary');
  const s3 = await state();
  expect([s3.letter, s3.inMethods]).toEqual(['X', true]);
  // With the undo history full (80 steps, the oldest dropped as each new one is taken) the
  // summary's step is still its own and still named — a long session's Undo said "Undo (79 left)".
  await page.keyboard.press('ControlOrMeta+z'); await page.waitForTimeout(200);
  await page.evaluate(() => { for (let i = 0; i < 90; i++) pushUndo(); });
  expect(await page.evaluate(() => undoStack.length)).toBe(80);
  await clickPanel(page, 0); await cmdk(page, 'replicate summary'); await gel(page).waitFor();
  await clickGel(page, '⬇ Replicate summary CSV'); await page.waitForTimeout(200);
  await toasts(page);
  await clickGel(page, '↶ Undo'); await page.waitForTimeout(200);
  expect(await said(page)).toBe('Undone: replicate summary (79 left)');
  expect((await state()).inMethods).toBe(false);
  expect(errors).toEqual([]);
});
