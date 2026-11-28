// @ts-check
// Row and column labels for a picture's own grid (▦ Label rows & columns…): a spot assay's
// strains and dilutions, a host-range matrix, a plate's wells — named outside the picture,
// each name centred on its own row or column, following the picture.
//
// The pictures and their truth are in fixtures/gridlabels (make_fixtures.py draws them and
// writes TRUTH.json from the geometry it drew — nothing FigureLab computes). Where a test
// checks WHERE a name is, it reads the exported file: the name's box in the SVG against the
// truth's row and column centres mapped through the picture found in that file's own raster
// (the dark bench around the plate), within 0.15 of the row or column pitch (TRUTH.tolerance).
const { test, expect } = require('@playwright/test');
const { loadApp, seedPanels, seedFreeform } = require('./helpers');
const fs = require('fs'), path = require('path');

test.use({ viewport: { width: 1440, height: 900 } });

const FX = path.join(__dirname, 'fixtures', 'gridlabels');
const TRUTH = JSON.parse(fs.readFileSync(path.join(FX, 'TRUTH.json'), 'utf8'));
const SPOT = TRUTH.spot_titre, HOST = TRUTH.host_range;
const TOL = 0.15;                       // of the pitch
const INK = '#d000d0';                  // a label colour no plate photo has

// In-page readers of exported files.
const HELPERS = `
  window.__txt = cap => new TextDecoder().decode(cap.data);
  window.__pixels = async (src) => {
    const bmp = await createImageBitmap(src instanceof Blob ? src : new Blob([src]));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
    return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
  };
  // The plate photo inside a raster: the box of its dark bench (grey, darker than anything
  // FigureLab draws around it except black text, which is thin: rows and columns that are
  // mostly bench are the photo's edges).
  window.__photoRect = (P) => {
    const { w, h, d } = P, bench = i => d[i + 3] > 200 && d[i] < 95 && d[i + 1] < 95 && d[i + 2] < 100 && d[i] > 20 && Math.abs(d[i] - d[i + 2]) < 30;
    const col = new Uint32Array(w), row = new Uint32Array(h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bench((y * w + x) * 4)) { col[x]++; row[y]++; }
    const mc = Math.max(...col), mr = Math.max(...row);
    let x0 = 0, x1 = w - 1, y0 = 0, y1 = h - 1;
    while (x0 < w && col[x0] < mc * 0.5) x0++; while (x1 > 0 && col[x1] < mc * 0.5) x1--;
    while (y0 < h && row[y0] < mr * 0.5) y0++; while (y1 > 0 && row[y1] < mr * 0.5) y1--;
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  // Label ink (the colour the test sets): how much of it lies inside a rectangle, how much on
  // the raster's outermost two pixel rows and columns, and the box of all of it.
  window.__ink = (P, r) => {
    const { w, h, d } = P; let inside = 0, edge = 0, n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4;
      if (!(d[i] - d[i + 1] > 70 && d[i + 2] - d[i + 1] > 70)) continue;
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if (x >= r.x + 2 && x < r.x + r.w - 2 && y >= r.y + 2 && y < r.y + r.h - 2) inside++;
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) edge++; }
    return { n, inside, edge, box: n ? { x0, y0, x1, y1 } : null };
  };
  // An SVG as the browser lays it out at one user unit per px: every <text> with what it says
  // and the centre of its box, and the photo found in the SVG's own raster, in user units.
  window.__svgRead = async (svg) => {
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1';
    host.innerHTML = svg.slice(svg.indexOf('<svg'));
    document.body.appendChild(host);
    const el = host.querySelector('svg'), vb = el.getAttribute('viewBox').split(/\\s+/).map(Number);
    el.setAttribute('width', vb[2]); el.setAttribute('height', vb[3]);
    const o = el.getBoundingClientRect();
    const texts = [...el.querySelectorAll('text')].map(t => { const b = t.getBoundingClientRect();
      return { s: t.textContent, cx: b.left - o.left + b.width / 2, cy: b.top - o.top + b.height / 2, w: b.width, h: b.height, x0: b.left - o.left, y0: b.top - o.top,
        turned: /rotate/.test(t.getAttribute('transform') || ''), sup: [...t.querySelectorAll('tspan')].filter(s => s.getAttribute('dy') && +s.getAttribute('dy') < 0).map(s => s.textContent),
        italic: [...t.querySelectorAll('tspan')].filter(s => s.getAttribute('font-style') === 'italic').map(s => s.textContent), fill: t.getAttribute('fill'), font: t.getAttribute('style') }; });
    let photo = null;
    for (const im of el.querySelectorAll('image')) {
      const href = im.getAttribute('xlink:href') || im.getAttribute('href') || ''; if (!/^data:image\\/(png|jpeg)/.test(href)) continue;
      const P = await __pixels(await (await fetch(href)).blob()), r = __photoRect(P);
      if (r.w < 20 || r.h < 20) continue;
      const X = +im.getAttribute('x'), Y = +im.getAttribute('y'), W = +im.getAttribute('width'), H = +im.getAttribute('height');
      photo = { x: X + r.x * W / P.w, y: Y + r.y * H / P.h, w: r.w * W / P.w, h: r.h * H / P.h }; break;
    }
    host.remove();
    return { vb, texts, photo };
  };
  window.__zip = async (bytes) => {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = {};
    let p = 0;
    while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) {
      const size = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl)), at = p + 30 + nl + el, raw = bytes.subarray(at, at + size);
      out[name] = (dv.getUint16(p + 8, true) === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw);
      p = at + size;
    }
    return out;
  };
  window.__setWidth = mm => { const s = document.getElementById('export-width-mm'); s._wasMm = _physFacts().wMm; s.value = String(mm); s.dispatchEvent(new Event('change', { bubbles: true })); render(); };
  window.__gl = () => figTextItems.filter(t => t.kind === 'gridlabel').map(t => ({ s: _rtText(t.str), raw: t.str, role: t.gl.role, i: t.gl.i, x: t.x, y: t.y, fs: t.fs, rot: t.rot, fill: t.fill, font: t.font, b: t.bbox }));
  window.__pic = (i) => { const b = panelBounds.find(p => p.idx === (i || 0)); return { x: b.ix, y: b.iy, w: b.iw, h: b.ih, cell: { x: b.x, y: b.y, w: b.w, h: b.h } }; };
`;

const toast = page => page.evaluate(() => document.getElementById('toast').textContent);
const dlg = page => page.locator('#gl-modal-bg');

/** One picture in the grid: a fixture file through the real file input, in a 1 × 1 grid. */
async function addPicture(page, file = SPOT.file, { w = 640, h = 460 } = {}) {
  const n0 = await page.evaluate(() => images.filter(Boolean).length);
  await page.setInputFiles('#file-input', path.join(FX, file));
  await page.waitForFunction(n0 => images.filter(Boolean).length > n0 && panelBounds.some(b => b.dw > 0), n0);
  await page.evaluate(HELPERS);
  await page.evaluate(([w, h]) => { sv('cols', '1'); sv('rows', '1'); sv('panel-w', String(w)); sv('panel-h', String(h)); onLayoutChange(); render(); }, [w, h]);
}
/** Type into a field of the dialog and leave it (the change is committed on leaving). */
async function type(page, id, text) { await page.locator('#' + id).fill(String(text)); await page.locator('#' + id).blur(); }
async function insets(page, I) { for (const [k, v] of [['l', I.left], ['t', I.top], ['r', I.right], ['b', I.bottom]]) await type(page, 'gl-in-' + k, v); }
/** The spot titre, labelled through the dialog as a user would. */
async function labelSpotTitre(page, { open = true } = {}) {
  if (open) { await page.evaluate(() => { selectedPanel = 0; _notePanelPick(0); }); await page.locator('#gl-open-btn').evaluate(b => b.click()); }
  await expect(dlg(page)).toBeVisible();
  await type(page, 'gl-rownames', SPOT.row_names.join('\n'));
  await type(page, 'gl-rowtitle', SPOT.row_title);
  await type(page, 'gl-cols', 8);
  await page.locator('#gl-fill-go').click();                    // columns, a dilution series 10⁰, 10⁻¹, …
  await type(page, 'gl-coltitle', SPOT.col_title);
  await insets(page, SPOT.insets_pct);
  await page.locator('#gl-done').click();
  await expect(dlg(page)).toBeHidden();
}
/** Where the truth puts row r and column c inside a photo rectangle. */
const rowY = (T, ph, r) => ph.y + T.row_centre_y_px[r] / T.height * ph.h;
const colX = (T, ph, c) => ph.x + T.col_centre_x_px[c] / T.width * ph.w;

// ── finding it ──────────────────────────────────────────────────────────────────────────
test('⌘K finds it by "row labels", "spot assay", "host range" and "dilution"; the panel menu, the panel ⚙ and Annotate open it; a chart is refused', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  for (const q of ['row labels', 'spot assay', 'host range', 'dilution']) {
    await page.keyboard.press('Control+k'); await page.locator('#cmdp-input').fill(q);
    await expect(page.locator('#cmdp-list .cmdp-item, #cmdp-list > *').first()).toContainText('Label rows & columns');
    await page.keyboard.press('Enter');
    await expect(dlg(page).locator('h3')).toContainText('Label rows & columns — panel A');
    await page.keyboard.press('Escape'); await expect(dlg(page)).toBeHidden();
  }
  // the right-click menu of the panel
  const c = await page.evaluate(() => { const b = panelBounds[0], r = document.getElementById('ann-canvas').getBoundingClientRect(), k = r.width / canvasLogicalW; return [r.left + (b.x + b.w / 2) * k, r.top + (b.y + b.h / 2) * k]; });
  await page.mouse.click(c[0], c[1], { button: 'right' });
  await page.locator('#panel-ctx-menu').getByText('Label rows & columns…').click();
  await expect(dlg(page)).toBeVisible();
  await expect(page.locator('#gl-status')).toContainText('Not on the figure yet');
  await page.locator('#gl-done').click();
  // opening and closing it adds nothing to the figure and no undo step
  expect(await page.evaluate(() => [images[0].gridLabels === undefined, figTextItems.some(t => t.kind === 'gridlabel')])).toEqual([true, false]);
  // the panel's ⚙ drawer, and the Annotate section
  expect(await page.evaluate(() => { renderImgList(); const b = [...document.querySelectorAll('#settings-0 button')].find(x => /Label rows & columns/.test(x.textContent)); if (!b) return false; b.click(); return !!document.getElementById('gl-modal-bg'); })).toBe(true);
  await page.keyboard.press('Escape');
  await page.locator('#gl-open-btn').evaluate(b => b.click());
  await expect(dlg(page)).toBeVisible(); await page.keyboard.press('Escape');
  // a chart panel says why not, in words
  const said = await page.evaluate(() => { images.push({ id: 99, type: 'chart', label: 'B', chart: {} }); const r = openGridLabels(1); const t = document.getElementById('toast').textContent; images.pop(); return [r, t]; });
  expect(said[0]).toBe(false);
  expect(said[1]).toContain('row and column labels go beside a picture');
  expect(errors).toEqual([]);
});

// ── the names ───────────────────────────────────────────────────────────────────────────
test('names typed one per line, pasted as an Excel column or row, or split at commas; the counts follow the first list; quick fills write a dilution series with real superscripts, 1…N and A…H', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await page.locator('#gl-open-btn').evaluate(b => b.click());
  // an Excel column arrives with CRLF line ends and a trailing one
  await type(page, 'gl-rownames', 'PAO1\r\nPA14\r\n*P. aeruginosa* PAK\r\nLESB58\r\n');
  expect(await toast(page)).toContain('Rows set to 4 to match the 4 names');
  expect(await page.evaluate(() => [images[0].gridLabels.rows, images[0].gridLabels.rowNames])).toEqual([4, ['PAO1', 'PA14', '*P. aeruginosa* PAK', 'LESB58']]);
  // an Excel row arrives tab-separated on one line
  await type(page, 'gl-colnames', 'Odo3\tTq4\tRw9');
  expect(await page.evaluate(() => [images[0].gridLabels.cols, images[0].gridLabels.colNames])).toEqual([3, ['Odo3', 'Tq4', 'Rw9']]);
  await expect(page.locator('#gl-colnames')).toHaveValue('Odo3\nTq4\nRw9');
  await type(page, 'gl-colnames', 'a, b , c,d');
  expect(await page.evaluate(() => images[0].gridLabels.colNames)).toEqual(['a', 'b', 'c', 'd']);
  // once a count is typed it stays, and a longer list is flagged, not silently cut
  await type(page, 'gl-cols', 3);
  await expect(page.locator('#gl-status')).toContainText('4 column names for 3 columns — the last 1 is not drawn');
  expect(await page.evaluate(() => __gl().filter(t => t.role === 'col').map(t => t.s))).toEqual(['a', 'b', 'c']);
  await page.locator('#gl-status').getByRole('button', { name: 'Set Columns to 4' }).click();
  expect(await page.evaluate(() => __gl().filter(t => t.role === 'col').map(t => t.s))).toEqual(['a', 'b', 'c', 'd']);
  // quick fills
  await type(page, 'gl-cols', 8);
  await page.locator('#gl-fill-go').click();
  expect(await toast(page)).toBe('8 column names filled: 10⁰ … 10⁻⁷');
  expect(await page.evaluate(() => images[0].gridLabels.colNames)).toEqual(['10^{0}', '10^{-1}', '10^{-2}', '10^{-3}', '10^{-4}', '10^{-5}', '10^{-6}', '10^{-7}']);
  // drawn with real superscripts (rich-text runs), the minus a true minus sign
  const runs = await page.evaluate(() => figTextItems.filter(t => t.kind === 'gridlabel' && t.gl.role === 'col')[3].runs.map(r => [r.t, !!r.sup]));
  expect(runs).toEqual([['10', false], ['−3', true]]);
  await page.selectOption('#gl-fill-kind', 'neat'); await page.locator('#gl-fill-go').click();
  expect(await page.evaluate(() => images[0].gridLabels.colNames.slice(0, 3))).toEqual(['neat', '10^{-1}', '10^{-2}']);
  await page.selectOption('#gl-fill-kind', 'undiluted'); await page.locator('#gl-fill-start').fill('-2'); await page.locator('#gl-fill-step').fill('100'); await page.locator('#gl-fill-go').click();
  expect(await page.evaluate(() => images[0].gridLabels.colNames.slice(0, 3))).toEqual(['undiluted', '10^{-4}', '10^{-6}']);
  await page.selectOption('#gl-fill-kind', 'dilution'); await page.locator('#gl-fill-step').fill('2'); await page.locator('#gl-fill-go').click();
  expect(await page.evaluate(() => images[0].gridLabels.colNames.slice(0, 4))).toEqual(['1', '1:2', '1:4', '1:8']);
  await page.selectOption('#gl-fill-kind', 'numbers'); await page.locator('#gl-fill-go').click();
  expect(await page.evaluate(() => images[0].gridLabels.colNames)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  await page.selectOption('#gl-fill-axis', 'row'); await page.selectOption('#gl-fill-kind', 'letters'); await page.locator('#gl-fill-go').click();
  expect(await page.evaluate(() => images[0].gridLabels.rowNames)).toEqual(['A', 'B', 'C', 'D']);
  // italics for a species name use the app's marks
  await type(page, 'gl-rownames', '*E. coli* K-12\nB\nC\nD');
  expect(await page.evaluate(() => figTextItems.find(t => t.kind === 'gridlabel' && t.gl.role === 'row' && t.gl.i === 0).runs.map(r => [r.t, !!r.i]))).toEqual([['E. coli', true], [' K-12', false]]);
  expect(errors).toEqual([]);
});

// ── where the names are, in the exported files ──────────────────────────────────────────
for (const mm of [89, 183]) {
  test(`spot titre at ${mm} mm (Nature): every name sits on its own row or column in the layered and the flat SVG, outside the picture and inside the canvas in the PNG, at 7 pt`, async ({ page }) => {
    const errors = await loadApp(page);
    await addPicture(page);
    await page.selectOption('#target-journal', 'nature');
    await page.evaluate(([mm, ink]) => { sv('panel-w', '640'); sv('panel-h', '460'); sc('axis-auto-color', false); sv('axis-color', ink); onLayoutChange(); __setWidth(mm); }, [mm, INK]);
    await labelSpotTitre(page);
    const r = await page.evaluate(async () => {
      render();
      const k = _physFacts().ptPerPx, out = { pts: [...new Set(__gl().map(t => +(t.fs * k).toFixed(2)))], mm: +_physFacts().wMm.toFixed(1), fonts: [...new Set(__gl().map(t => t.font.replace(/^.*px /, '')))] };
      sv('export-svg-mode', 'layered'); out.layered = await __svgRead(__txt(await _captureDownload(() => exportSVG('f', 300, document.getElementById('fig-canvas')))));
      sv('export-svg-mode', 'flat'); out.flat = await __svgRead(__txt(await _captureDownload(() => exportSVG('f', 300, document.getElementById('fig-canvas')))));
      const png = await _captureDownload(() => doExport('png')), P = await __pixels(png.data), ph = __photoRect(P);
      out.png = { w: P.w, h: P.h, ph, ink: __ink(P, ph) };
      out.letter = figTextItems.find(t => t.kind === 'panel').bbox; out.pic = __pic(0);
      return out;
    });
    expect(r.mm).toBeCloseTo(mm, 0);
    expect(r.pts).toEqual([7]);                                   // names and titles: Nature's 7 pt text and headings
    expect(r.fonts).toEqual(['Arial,Helvetica,sans-serif']);      // the preset's font
    for (const [mode, S] of [['layered', r.layered], ['flat', r.flat]]) {
      const ph = S.photo; expect(ph, mode).not.toBeNull();
      const py = SPOT.pitch_px[1] / SPOT.height * ph.h, px = SPOT.pitch_px[0] / SPOT.width * ph.w;
      const find = s => S.texts.filter(t => t.s === s);
      SPOT.row_names.forEach((raw, i) => { const s = raw.replace(/\*/g, ''), t = find(s);
        expect(t.length, `${mode}: ${s}`).toBe(1);
        expect(Math.abs(t[0].cy - rowY(SPOT, ph, i)) / py, `${mode}: ${s} against its row`).toBeLessThan(TOL);
        expect(t[0].x0 + t[0].w, `${mode}: ${s} ends left of the picture`).toBeLessThan(ph.x - 1);
        expect(t[0].x0, `${mode}: ${s} starts inside the figure`).toBeGreaterThan(0); });
      SPOT.col_names_plain.forEach((s, c) => { const e = String(-c).replace('-', '−'), t = S.texts.filter(q => q.s === '10' + (c === 0 ? '0' : e));
        expect(t.length, `${mode}: ${s}`).toBe(1);
        expect(t[0].sup, `${mode}: ${s} has a real superscript`).toEqual([c === 0 ? '0' : e]);
        expect(Math.abs(t[0].cx - colX(SPOT, ph, c)) / px, `${mode}: ${s} against its column`).toBeLessThan(TOL);
        expect(t[0].y0 + t[0].h, `${mode}: ${s} ends above the picture`).toBeLessThan(ph.y + 0.5);
        expect(t[0].y0, `${mode}: ${s} starts inside the figure`).toBeGreaterThan(0); });
      // species names are italic text, not pictures of text
      expect(find('Salmonella enterica LT2')[0].italic).toEqual(['Salmonella enterica']);
      // the titles: beside the rows (turned) and over the columns, centred on the grid
      const rt = find('Strain')[0], ct = find('Phage dilution')[0];
      expect(rt.turned).toBe(true);
      expect(rt.cx).toBeLessThan(Math.min(...SPOT.row_names.map(n => find(n.replace(/\*/g, ''))[0].x0)));
      expect(Math.abs(rt.cy - (rowY(SPOT, ph, 0) + rowY(SPOT, ph, 5)) / 2)).toBeLessThan(py * TOL);
      expect(Math.abs(ct.cx - (colX(SPOT, ph, 0) + colX(SPOT, ph, 7)) / 2)).toBeLessThan(px * TOL);
      expect(ct.cy).toBeLessThan(Math.min(...S.texts.filter(q => q.sup.length).map(q => q.y0)));
    }
    // PNG: label ink is there, none of it on the picture, none cut at the canvas edge
    expect(r.png.ink.n).toBeGreaterThan(300);
    expect(r.png.ink.inside).toBe(0);
    expect(r.png.ink.edge).toBe(0);
    expect(r.png.ink.box.x1).toBeLessThan(r.png.ph.x + r.png.ph.w);       // rows left, columns above: nothing right of or below the picture
    expect(r.png.ink.box.y1).toBeLessThan(r.png.ph.y + r.png.ph.h);
    // the panel letter is outside the picture, at the top left of the names (phage2-04)
    expect(r.letter.x + r.letter.w).toBeLessThan(r.pic.x);
    expect(r.letter.y + r.letter.h).toBeLessThan(r.pic.y);
    expect(r.letter.x).toBeGreaterThanOrEqual(r.pic.cell.x - 400);
    expect(errors).toEqual([]);
  });
}

// ── a host-range matrix beside another panel ────────────────────────────────────────────
test('host range beside another panel: the row names take room from their own panel only, phage names wider than their columns are written upright, every name is on its row or column, and the check rows are quiet until the panel is too small', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page, HOST.file);
  await page.setInputFiles('#file-input', path.join(FX, SPOT.file));
  await page.waitForFunction(() => images.filter(Boolean).length === 2);
  await page.selectOption('#target-journal', 'nature');
  await page.evaluate(ink => { sv('cols', '2'); sv('rows', '1'); sv('panel-w', '420'); sv('panel-h', '480'); sc('axis-auto-color', false); sv('axis-color', ink); onLayoutChange(); __setWidth(183); }, INK);
  const before = await page.evaluate(() => ({ a: __pic(0), b: __pic(1) }));
  await page.evaluate(() => openGridLabels(0));
  const long = '*Pseudomonas aeruginosa* PA14 Δ*pilA*';
  const rows = HOST.row_names.slice(); rows[1] = long;
  await type(page, 'gl-rownames', rows.join('\n'));
  expect(await toast(page)).toContain('Rows set to 7 to match the 7 names');
  await type(page, 'gl-colnames', HOST.col_names.join('\t'));          // a row of cells from a spreadsheet
  await type(page, 'gl-rowtitle', HOST.row_title); await type(page, 'gl-coltitle', HOST.col_title);
  await insets(page, HOST.insets_pct);
  await expect(page.locator('#gl-status')).toContainText('The column names are written upright');
  await page.locator('#gl-done').click();
  const r = await page.evaluate(async () => {
    render(); checkCompliance();
    const rows = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), text: e.textContent.replace(/\s+/g, ' ').trim() }));
    document.getElementById('info-modal-bg').remove();
    sv('export-svg-mode', 'flat');
    const svg = await __svgRead(__txt(await _captureDownload(() => exportSVG('f', 300, document.getElementById('fig-canvas')))));
    const png = await _captureDownload(() => doExport('png')), P = await __pixels(png.data);
    // the host-range photo found in the PNG's own pixels, left of the neighbour's cell: the dark bench's box
    const cut = Math.floor(__pic(1).cell.x * P.w / canvasLogicalW), L = { w: cut, h: P.h, d: new Uint8ClampedArray(cut * P.h * 4) };
    for (let y = 0; y < P.h; y++) L.d.set(P.d.subarray(y * P.w * 4, (y * P.w + cut) * 4), y * cut * 4);
    const fr = __photoRect(L), ks = canvasLogicalW / P.w;
    return { a: __pic(0), b: __pic(1), gl: __gl(), W: canvasLogicalW, H: canvasLogicalH, over: _ckTextOver().pairs.length, edge: _ckTextOffEdge().length, rows, svg, k: _physFacts().ptPerPx,
      ink: __ink(P, { x: 0, y: 0, w: 0, h: 0 }), pngW: P.w, found: { x: fr.x * ks, y: fr.y * ks, w: fr.w * ks, h: fr.h * ks } };
  });
  // the picture gave up room inside its own cell; the other panel did not move or shrink
  expect(r.a.w).toBeLessThan(before.a.w - 40);
  expect(r.b).toEqual(before.b);
  // every name is inside the figure and left of the neighbour's cell
  for (const t of r.gl) {
    expect(t.b.x, t.s).toBeGreaterThanOrEqual(0); expect(t.b.y, t.s).toBeGreaterThanOrEqual(0);
    expect(t.b.x + t.b.w, t.s).toBeLessThanOrEqual(r.b.cell.x); expect(t.b.y + t.b.h, t.s).toBeLessThanOrEqual(r.H);
    expect(+(t.fs * r.k).toFixed(2), t.s).toBe(7);
  }
  expect(r.gl.filter(t => t.role === 'col').every(t => t.rot === 1)).toBe(true);
  expect(r.over).toBe(0); expect(r.edge).toBe(0);
  expect(r.rows.find(x => x.label === 'Row and column labels').text).toContain('every name is drawn beside its own row or column');
  expect(r.rows.find(x => x.label === 'Text over text')).toBeUndefined();
  expect(r.rows.find(x => x.label === 'Text past the edge')).toBeUndefined();
  expect(r.rows.find(x => x.label === 'Text size').text).toContain('7.0 pt');
  // against the truth, in the exported SVG, through the photo as found in the exported PNG's pixels
  // (not the app's own geometry; the two agree within 2 px)
  for (const q of ['x', 'y', 'w', 'h']) expect(Math.abs(r.found[q] - r.a[q]), 'photo ' + q).toBeLessThan(2);
  const sv2 = r.svg, k = sv2.vb[2] / r.W, ph = { x: r.found.x * k, y: r.found.y * k, w: r.found.w * k, h: r.found.h * k };
  const py = HOST.pitch_px[1] / HOST.height * ph.h, px = HOST.pitch_px[0] / HOST.width * ph.w;
  rows.forEach((raw, i) => { const s = raw.replace(/\*/g, ''), t = sv2.texts.filter(q => q.s === s);
    expect(t.length, s).toBe(1); expect(Math.abs(t[0].cy - rowY(HOST, ph, i)) / py, s).toBeLessThan(TOL); });
  HOST.col_names.forEach((s, c) => { const t = sv2.texts.filter(q => q.s === s);
    expect(t.length, s).toBe(1); expect(t[0].turned).toBe(true); expect(Math.abs(t[0].cx - colX(HOST, ph, c)) / px, s).toBeLessThan(TOL); });
  expect(sv2.texts.find(q => q.s === 'Pseudomonas aeruginosa PA14 ΔpilA').italic).toEqual(['Pseudomonas aeruginosa', 'pilA']);
  expect(r.ink.edge).toBe(0);
  // a panel made narrower: first the picture shrinks inside its own cell (said once the names take most of
  // it), and only when the cell cannot hold the names at all do they run past it — whole, and flagged
  const tight = await page.evaluate(() => { __setWidth(0); const out = [];        // no printed width: the text keeps its px while the panel narrows
    for (let w = 420; w >= 60; w -= 20) { sv('panel-w', String(w)); onLayoutChange(); render();
      const I = _glIssues(images[0], false).filter(i => i.kind === 'squeeze' || i.kind === 'over'), p = __pic(0), b = __pic(1);
      out.push({ w, kind: I.length ? I[0].kind : '', text: I.length ? I[0].text : '', picW: p.w, inCell: __gl().every(t => t.b.x + t.b.w <= b.cell.x && t.b.x >= 0),
        names: __gl().filter(t => t.role === 'row').map(t => t.s).length }); }
    checkCompliance();
    const row = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), text: e.textContent.replace(/\s+/g, ' ').trim() })).find(x => x.label === 'Row and column labels');
    document.getElementById('info-modal-bg').remove();
    return { out, row }; });
  const sq = tight.out.filter(o => o.kind === 'squeeze'), ov = tight.out.filter(o => o.kind === 'over');
  expect(sq.length).toBeGreaterThan(0); expect(ov.length).toBeGreaterThan(0);
  expect(Math.min(...sq.map(o => o.w))).toBeGreaterThan(Math.max(...ov.map(o => o.w)));     // squeezed first, past the cell only after
  sq.forEach(o => { expect(o.inCell, `panel ${o.w}`).toBe(true); expect(o.names).toBe(7); expect(o.picW).toBeGreaterThanOrEqual(Math.floor(o.w * 0.15)); });
  expect(sq[0].text).toMatch(/^the names take \d+ % of the panel’s width at this text size, so the picture is drawn small — make the panel wider \(Arrange › Panel width, or Col span in its ⚙\) or shorten the names$/);
  ov.forEach(o => expect(o.names).toBe(7));                                                  // never clipped, never dropped
  expect(tight.row.text).toMatch(/the names need \d+ px across where the cell can give \d+ \(the picture keeps 15 % of its cell\), so they run past the cell — make the panel wider/);
  // more rows than the picture has room to name at the text size: Text over text names them
  const crowd = await page.evaluate(() => { sv('panel-w', '420'); onLayoutChange(); __setWidth(183); gridLabelsSet(0, { rows: 40 }); gridLabelsFill(0, 'row', 'numbers'); render(); checkCompliance();
    const row = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), text: e.textContent.replace(/\s+/g, ' ').trim() })).find(x => x.label === 'Text over text');
    document.getElementById('info-modal-bg').remove(); return row; });
  expect(crowd.text).toMatch(/row and column name “1” \(a\) and row and column name “2” \(a\)/);
  expect(crowd.text).toContain('more rows or columns than there is room to name at this text size — make the panel larger');
  expect(errors).toEqual([]);
});

// ── the other sides ─────────────────────────────────────────────────────────────────────
test('rows on the right and columns below: the names go there, none over the picture or past the canvas in the PNG, the letter still outside at the top left; a panel too small for them is flagged, never clipped', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await page.selectOption('#target-journal', 'nature');
  await page.evaluate(ink => { sv('panel-w', '640'); sv('panel-h', '460'); sc('axis-auto-color', false); sv('axis-color', ink); onLayoutChange(); __setWidth(183); }, INK);
  await labelSpotTitre(page);
  await page.evaluate(() => openGridLabels(0));
  await page.selectOption('#gl-rowside', 'right'); await page.selectOption('#gl-colside', 'bottom');
  await page.locator('#gl-done').click();
  const r = await page.evaluate(async () => { render();
    const png = await _captureDownload(() => doExport('png')), P = await __pixels(png.data), ph = __photoRect(P);
    return { pic: __pic(0), gl: __gl(), W: canvasLogicalW, H: canvasLogicalH, letter: figTextItems.find(t => t.kind === 'panel').bbox, ph, ink: __ink(P, ph), edge: _ckTextOffEdge().length, over: _ckTextOver().pairs.length }; });
  const R = r.gl.filter(t => t.role === 'row'), C = r.gl.filter(t => t.role === 'col');
  expect(R.length).toBe(6); expect(C.length).toBe(8);
  R.forEach(t => expect(t.b.x, t.s).toBeGreaterThanOrEqual(r.pic.x + r.pic.w));
  C.forEach(t => expect(t.b.y, t.s).toBeGreaterThanOrEqual(r.pic.y + r.pic.h));
  r.gl.forEach(t => { expect(t.b.x + t.b.w, t.s).toBeLessThanOrEqual(r.W); expect(t.b.y + t.b.h, t.s).toBeLessThanOrEqual(r.H); });
  expect(r.ink.n).toBeGreaterThan(300); expect(r.ink.inside).toBe(0); expect(r.ink.edge).toBe(0);
  expect(r.ink.box.x0).toBeGreaterThan(r.ph.x); expect(r.ink.box.y0).toBeGreaterThan(r.ph.y);          // nothing left of or above the picture
  expect(r.letter.x + r.letter.w).toBeLessThan(r.pic.x); expect(r.letter.y + r.letter.h).toBeLessThan(r.pic.y);
  r.gl.forEach(t => expect(t.b.x >= r.letter.x + r.letter.w || t.b.y >= r.letter.y + r.letter.h, t.s).toBe(true));
  expect(r.edge).toBe(0); expect(r.over).toBe(0);
  // a panel far too narrow for the names: they are drawn whole (all six), and the check says so —
  // the Row and column labels row, and Text past the edge if any name leaves the canvas
  const t = await page.evaluate(() => { __setWidth(0); sv('panel-w', '60'); onLayoutChange(); render(); checkCompliance();
    const rows = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), text: e.textContent.replace(/\s+/g, ' ').trim() }));
    document.getElementById('info-modal-bg').remove();
    const g = __gl(); return { n: g.filter(q => q.role === 'row').length, off: g.filter(q => q.b.x < 0 || q.b.y < 0 || q.b.x + q.b.w > canvasLogicalW || q.b.y + q.b.h > canvasLogicalH).length, rows }; });
  expect(t.n).toBe(6);
  expect(t.rows.find(x => x.label === 'Row and column labels').text).toMatch(/the names need \d+ px across where the cell can give \d+/);
  expect(t.off).toBeGreaterThan(0);              // at 60 px the longest names leave a one-panel figure…
  expect(t.rows.find(x => x.label === 'Text past the edge'), 'names off the canvas are named by Text past the edge').toBeTruthy();   // …and are named
  expect(errors).toEqual([]);
});

// ── placing the grid ────────────────────────────────────────────────────────────────────
test('the grid’s sides are dragged on the dialog’s picture or typed as insets, one undo step each; the cell outlines are never in an export', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await page.evaluate(() => openGridLabels(0));
  await type(page, 'gl-rownames', 'a\nb\nc');
  await type(page, 'gl-colnames', '1\n2\n3\n4');
  const u0 = await page.evaluate(() => undoStack.length);
  // typed insets, in % of the picture as shown
  await insets(page, SPOT.insets_pct);
  const g1 = await page.evaluate(() => images[0].gridLabels.rect);
  expect(g1.x0).toBeCloseTo(SPOT.insets_pct.left / 100, 3); expect(g1.y0).toBeCloseTo(SPOT.insets_pct.top / 100, 3);
  expect(g1.x1).toBeCloseTo(1 - SPOT.insets_pct.right / 100, 3); expect(g1.y1).toBeCloseTo(1 - SPOT.insets_pct.bottom / 100, 3);
  expect(await page.evaluate(() => undoStack.length)).toBe(u0 + 4);
  // drag the right side 60 preview px to the left
  const h = await page.evaluate(() => { const cv = document.getElementById('gl-preview'), r = cv.getBoundingClientRect(), pv = _glUI.pv, k = r.width / cv.width;
    return { x: r.left + (pv.rect.x1 - pv.x0) * pv.sc * k, y: r.top + ((pv.rect.y0 + pv.rect.y1) / 2 - pv.y0) * pv.sc * k, perPx: 1 / (pv.sc * k), picW: __pic(0).w }; });
  await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x - 30, h.y, { steps: 3 }); await page.mouse.move(h.x - 60, h.y, { steps: 3 }); await page.mouse.up();
  const g2 = await page.evaluate(() => images[0].gridLabels.rect);
  expect(g2.x1).toBeCloseTo(g1.x1 - 60 * h.perPx / h.picW, 2);
  expect([g2.x0, g2.y0, g2.y1]).toEqual([g1.x0, g1.y0, g1.y1]);
  expect(await page.evaluate(() => undoStack.length)).toBe(u0 + 5);
  expect(+(await page.locator('#gl-in-r').inputValue())).toBeCloseTo((1 - g2.x1) * 100, 1);
  // the names follow: each row and column name sits at the centre of its share of the new grid
  const fol = await page.evaluate(() => { render(); return { pic: __pic(0), gl: __gl() }; });
  for (const t of fol.gl.filter(q => q.role === 'col')) expect(Math.abs(t.x - (fol.pic.x + (g2.x0 + (t.i + 0.5) / 4 * (g2.x1 - g2.x0)) * fol.pic.w)), t.s).toBeLessThan(1);
  for (const t of fol.gl.filter(q => q.role === 'row')) expect(Math.abs(t.y - (fol.pic.y + (g2.y0 + (t.i + 0.5) / 3 * (g2.y1 - g2.y0)) * fol.pic.h)), t.s).toBeLessThan(1);
  expect(fol.gl.filter(q => q.role === 'col').map(t => t.s)).toEqual(['1', '2', '3', '4']);
  // insets that leave no grid are refused in words
  await type(page, 'gl-in-l', 90);
  expect(await toast(page)).toContain('Those insets leave no grid');
  expect(await page.evaluate(() => images[0].gridLabels.rect.x0)).toBe(g2.x0);
  // the outlines live on the dialog's own canvas: an export made with the dialog open is the export made with it closed
  const same = await page.evaluate(async () => { const a = await _captureDownload(() => doExport('png')); const blue = (() => { const c = document.getElementById('gl-preview'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 180 && d[i] < 90 && d[i + 1] < 120) n++; return n; })();
    closeGridLabels(); const b = await _captureDownload(() => doExport('png'));
    const P = await __pixels(a.data); let figBlue = 0; for (let i = 0; i < P.d.length; i += 4) if (P.d[i + 2] > 180 && P.d[i] < 90 && P.d[i + 1] < 120) figBlue++;
    const Q = await __pixels(b.data);
    return { eq: P.w === Q.w && P.h === Q.h && P.d.every((v, i) => v === Q.d[i]), blue, figBlue }; });
  expect(same.blue).toBeGreaterThan(100);      // the outlines were on the dialog's picture
  expect(same.figBlue).toBe(0);                // and not in the figure
  expect(same.eq).toBe(true);
  // Whole picture puts it back, in one step
  await page.evaluate(() => openGridLabels(0));
  await page.locator('#gl-whole').click();
  expect(await page.evaluate(() => images[0].gridLabels.rect)).toEqual({ x0: 0, y0: 0, x1: 1, y1: 1 });
  expect(await toast(page)).toContain('The grid covers the whole picture');
  expect(errors).toEqual([]);
});

// ── following the picture ───────────────────────────────────────────────────────────────
test('the names follow the picture through a new crop, a quarter turn, a mirror, a move to another cell and rows that hug; a row cropped out is not named, and said', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await labelSpotTitre(page);
  const at = () => page.evaluate(() => { render(); return { pic: __pic(0), gl: __gl(), W: canvasLogicalW, H: canvasLogicalH }; });
  // a crop that keeps the whole grid: 10 % off the left, 5 % off the top, 3 % off the right
  await page.evaluate(() => { pushUndo(); Object.assign(images[0], { cropL: 10, cropT: 5, cropR: 3, cropB: 0 }); render(); });
  let s = await at();
  const cy = (r, cT, cB) => s.pic.y + (SPOT.row_centre_y_px[r] / SPOT.height * 100 - cT) / (100 - cT - cB) * s.pic.h;
  const cx = (c, cL, cR) => s.pic.x + (SPOT.col_centre_x_px[c] / SPOT.width * 100 - cL) / (100 - cL - cR) * s.pic.w;
  let py = SPOT.pitch_px[1] / SPOT.height / 0.95 * s.pic.h, px = SPOT.pitch_px[0] / SPOT.width / 0.87 * s.pic.w;
  s.gl.filter(t => t.role === 'row').forEach(t => expect(Math.abs(t.y - cy(t.i, 5, 0)) / py, t.s).toBeLessThan(TOL));
  s.gl.filter(t => t.role === 'col').forEach(t => expect(Math.abs(t.x - cx(t.i, 10, 3)) / px, t.s).toBeLessThan(TOL));
  expect(s.gl.filter(t => t.role === 'row').length).toBe(6);
  // a crop that cuts the first row off: its name is not drawn, the toast and the check say so, the rest stay on their rows
  await page.evaluate(() => { images[0].cropT = 30; render(); });
  expect(await toast(page)).toContain('1 of its 6 rows is outside the crop now, so its name is not drawn');
  s = await at();
  expect(s.gl.filter(t => t.role === 'row').map(t => t.s)).toEqual(['BW25113', 'ΔfhuA', 'E. coli B', 'UTI89', 'Salmonella enterica LT2']);
  py = SPOT.pitch_px[1] / SPOT.height / 0.70 * s.pic.h;
  s.gl.filter(t => t.role === 'row').forEach(t => expect(Math.abs(t.y - cy(t.i, 30, 0)) / py, t.s).toBeLessThan(TOL));
  const ck = await page.evaluate(() => { checkCompliance(); const e = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(e => e.querySelector('.c-label').textContent.trim() === 'Row and column labels'); const t = e.textContent; document.getElementById('info-modal-bg').remove(); return t; });
  expect(ck).toContain('1 of 6 row name not drawn: the crop does not show that row');
  await page.evaluate(() => { Object.assign(images[0], { cropL: 0, cropT: 0, cropR: 0, cropB: 0 }); render(); });
  s = await at();
  expect(s.gl.filter(t => t.role === 'row').length).toBe(6);
  // a quarter turn clockwise: the picture's rows now run across the page, so their names are written along the top,
  // each still at its own row (the first row is on the right now); the column names go down the side
  await page.evaluate(() => { renderImgList(); document.querySelector('#settings-0 [data-rot="cw"]').click(); render(); });
  expect(await toast(page)).toContain('Panel A is turned 90° — its row names now run along the top and its column names down the left side');
  s = await at();
  const R = s.gl.filter(t => t.role === 'row'), C = s.gl.filter(t => t.role === 'col');
  R.forEach(t => { expect(Math.abs(t.x - (s.pic.x + (1 - SPOT.row_centre_y_px[t.i] / SPOT.height) * s.pic.w)) / (SPOT.pitch_px[1] / SPOT.height * s.pic.w), t.s).toBeLessThan(TOL); expect(t.b.y + t.b.h).toBeLessThanOrEqual(s.pic.y); });
  C.forEach(t => { expect(Math.abs(t.y - (s.pic.y + SPOT.col_centre_x_px[t.i] / SPOT.width * s.pic.h)) / (SPOT.pitch_px[0] / SPOT.width * s.pic.h), t.s).toBeLessThan(TOL); expect(t.b.x + t.b.w).toBeLessThanOrEqual(s.pic.x); });
  expect(s.gl.find(t => t.role === 'colTitle').rot).toBe(1);       // "Phage dilution" beside the side list now
  // the caption words them as the page shows them
  expect(await page.evaluate(() => _glWords(images[0]))).toBe('Rows (Phage dilution): tenfold dilutions 10⁰–10⁻⁷; columns (Strain): Salmonella enterica LT2, UTI89, E. coli B, ΔfhuA, BW25113, MG1655');
  // back, then mirrored: the columns are reversed with the picture
  await page.evaluate(() => { images[0].rotate = 0; render(); });
  expect(await toast(page)).toContain('back the right way round');
  await page.evaluate(() => { document.querySelector('#settings-0 [data-fliph]').click(); render(); });
  expect(await toast(page)).toContain('Panel A is mirrored — its row and column names are reversed with the picture');
  s = await at();
  s.gl.filter(t => t.role === 'col').forEach(t => expect(Math.abs(t.x - (s.pic.x + (1 - SPOT.col_centre_x_px[t.i] / SPOT.width) * s.pic.w)) / (SPOT.pitch_px[0] / SPOT.width * s.pic.w), t.s).toBeLessThan(TOL));
  s.gl.filter(t => t.role === 'row').forEach(t => expect(Math.abs(t.y - (s.pic.y + SPOT.row_centre_y_px[t.i] / SPOT.height * s.pic.h)) / (SPOT.pitch_px[1] / SPOT.height * s.pic.h), t.s).toBeLessThan(TOL));
  await page.evaluate(() => { images[0].flipH = false; render(); });
  // moved to another cell (two panels swapped), with rows that hug: the names go with their picture
  await page.setInputFiles('#file-input', path.join(FX, HOST.file));
  await page.waitForFunction(() => images.filter(Boolean).length === 2);
  const mv = await page.evaluate(() => { sv('cols', '2'); sv('panel-w', '520'); sc('auto-row-h', true); onLayoutChange(); render();
    const rel = () => { const i = images.findIndex(im => im && im.gridLabels), p = __pic(i); return { i, x: p.x, gl: figTextItems.filter(t => t.kind === 'gridlabel').map(t => [t.idx, +(t.x - p.x).toFixed(1), +(t.y - p.y).toFixed(1)]) }; };
    const a = rel(); swapImages(0, 1); render(); const b = rel();
    return { a, b, W: canvasLogicalW, H: canvasLogicalH, all: __gl().every(t => t.b.x >= 0 && t.b.y >= 0 && t.b.x + t.b.w <= canvasLogicalW && t.b.y + t.b.h <= canvasLogicalH) }; });
  expect(mv.a.i).toBe(0); expect(mv.b.i).toBe(1);
  expect(mv.b.x).toBeGreaterThan(mv.a.x + 300);
  expect(mv.b.gl.map(q => q.slice(1))).toEqual(mv.a.gl.map(q => q.slice(1)));
  expect(mv.b.gl.every(q => q[0] === 1)).toBe(true);
  expect(mv.all).toBe(true);
  // a linked inset magnifies part of the picture: the names stay with the whole picture
  const ins = await page.evaluate(() => { selectedPanel = 1; addLinkedInset(0.3, 0.3, 0.3, 0.3); render(); const k = images.find(im => im && im.insetOf != null); return { own: 'gridLabels' in k, parent: !!images.find(im => im && im.gridLabels) , n: figTextItems.filter(t => t.kind === 'gridlabel').length }; });
  expect(ins).toEqual({ own: false, parent: true, n: 16 });
  expect(errors).toEqual([]);
});

test('Replace image keeps the names and says so; a picture of another size is flagged in the toast, the dialog and the check until “Grid checked”', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await labelSpotTitre(page);
  const replace = async file => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => openReplaceImage(0))]); const n = await page.evaluate(() => (images[0]._replaced || []).length);
    await fc.setFiles(path.join(FX, file)); await page.waitForFunction(n => (images[0]._replaced || []).length > n, n); await page.waitForTimeout(150); };
  await replace(SPOT.file);
  expect(await toast(page)).toContain('row and column labels kept (6 × 8, on the same place in the picture)');
  expect(await page.evaluate(() => { render(); return [__gl().length, _glIssues(images[0], false).length]; })).toEqual([16, 0]);
  await replace(HOST.file);
  expect(await toast(page)).toContain('row and column labels kept, but the new picture is 1000×1200 px and the old one 1400×1000, so their grid may no longer sit on the rows and columns — check it in ▦ Label rows & columns…');
  const flagged = await page.evaluate(() => { render(); checkCompliance(); const e = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(e => e.querySelector('.c-label').textContent.trim() === 'Row and column labels'); const t = e.textContent; document.getElementById('info-modal-bg').remove(); return { t, n: __gl().length }; });
  expect(flagged.n).toBe(16);                                   // kept and still drawn
  expect(flagged.t).toContain('its picture is now 1000×1200 px and the grid was placed on one of 1400×1000 px');
  await page.evaluate(() => openGridLabels(0));
  await expect(page.locator('#gl-status')).toContainText('may no longer sit on the rows and columns');
  await page.locator('#gl-status').getByRole('button', { name: 'Grid checked' }).click();
  await expect(page.locator('#gl-status')).not.toContainText('may no longer sit');
  expect(await page.evaluate(() => [images[0].gridLabels.dims, _glIssues(images[0], false).length])).toEqual([[1000, 1200], 0]);
  // one undo step: the flag is back
  await page.evaluate(() => { undo(); render(); });
  expect(await page.evaluate(() => _glIssues(images[0], false).map(i => i.kind))).toEqual(['size']);
  expect(errors).toEqual([]);
});

// ── the panel letter ────────────────────────────────────────────────────────────────────
test('with row and column names on, the panel letter leaves the picture for the top left of the names, and reads on the page whatever the letter colour (phage2-04, phage6-04)', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  const L = () => page.evaluate(() => { render(); const t = figTextItems.find(q => q.kind === 'panel'), p = __pic(0); return { b: t.bbox, fill: t.fill, bg: !!t.bg, p, firstSpot: null }; });
  const off = await L();
  // without names it sits in the picture's corner, where the first spot of a tightly cropped plate is
  expect(off.b.x).toBeGreaterThanOrEqual(off.p.x); expect(off.b.y).toBeGreaterThanOrEqual(off.p.y);
  await labelSpotTitre(page);
  const on = await L();
  expect(on.b.x + on.b.w).toBeLessThan(on.p.x); expect(on.b.y + on.b.h).toBeLessThan(on.p.y);
  const gl = await page.evaluate(() => __gl());
  expect(on.b.x).toBeLessThanOrEqual(Math.min(...gl.map(t => t.b.x)) + 0.5);       // the block's left edge…
  expect(on.b.y).toBeLessThanOrEqual(Math.min(...gl.map(t => t.b.y)) + 0.5);       // …and its top
  gl.forEach(t => expect(t.b.x + t.b.w <= on.b.x || t.b.x >= on.b.x + on.b.w || t.b.y + t.b.h <= on.b.y || t.b.y >= on.b.y + on.b.h, t.s).toBe(true));
  // a white letter with no chip would vanish on the white margin: it is drawn dark there
  await page.evaluate(() => { sc('label-bg', false); sc('label-auto-color', false); sv('label-color', '#ffffff'); render(); });
  expect((await L()).fill).toBe('#000000');
  // and stays as chosen when it already reads on the page
  await page.evaluate(() => { sv('label-color', '#0a246a'); render(); });
  expect((await L()).fill).toBe('#0a246a');
  // the names themselves take the figure's text colour, never white on white
  expect(await page.evaluate(() => [...new Set(__gl().map(t => t.fill))])).toEqual(['#000000']);
  // only row names and only column names still give the letter its corner
  const only = await page.evaluate(() => { gridLabelsSetNames(0, 'col', []); gridLabelsSet(0, { colTitle: '' }); render(); const t = figTextItems.find(q => q.kind === 'panel').bbox, p = __pic(0); return t.y + t.h < p.y && t.x + t.w < p.x; });
  expect(only).toBe(true);
  expect(errors).toEqual([]);
});

// ── downstream ──────────────────────────────────────────────────────────────────────────
test('caption, alt text and metadata name the rows and columns; undo takes one action at a time; a saved session reopens the same', async ({ page, browser }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  const u0 = await page.evaluate(() => undoStack.length);
  await page.evaluate(() => openGridLabels(0));
  // typing with pauses in one box is one undo step
  await page.locator('#gl-rownames').pressSequentially('MG1655'); await page.waitForTimeout(600);
  await page.locator('#gl-rownames').pressSequentially('\nBW25113'); await page.waitForTimeout(600);
  expect(await page.evaluate(() => [undoStack.length, images[0].gridLabels.rowNames])).toEqual([u0 + 1, ['MG1655', 'BW25113']]);
  await page.locator('#gl-rownames').blur();
  expect(await page.evaluate(() => undoStack.length)).toBe(u0 + 1);
  await page.locator('#gl-done').click();
  await page.evaluate(() => { undo(); render(); });
  expect(await page.evaluate(() => [images[0].gridLabels === undefined, figTextItems.some(t => t.kind === 'gridlabel'), __pic(0).w])).toEqual([true, false, 640]);
  await page.evaluate(() => { redo(); render(); });
  expect(await page.evaluate(() => __gl().map(t => t.s))).toEqual(['MG1655', 'BW25113']);
  await page.evaluate(() => { undo(); render(); });
  await labelSpotTitre(page);
  const r = await page.evaluate(async () => {
    generateCaption(); const cap = gv('caption-out');
    await generateAltText(); const alt = _figAltText;
    const csv = __txt(await _captureDownload(() => exportCSV()));
    return { cap, alt, csv: csv.split('\n'), u: undoStack.length };
  });
  expect(r.cap).toContain('(A) Rows (Strain): MG1655, BW25113, ΔfhuA, E. coli B, UTI89, Salmonella enterica LT2; columns (Phage dilution): tenfold dilutions 10⁰–10⁻⁷.');
  expect(r.alt).toContain('Panel A is a grid of 6 rows by 8 columns, named along its edges.');
  expect(r.csv[0]).toMatch(/,DisplayRange,RowColLabels$/);
  expect(r.csv[1]).toContain('Rows (Strain): MG1655, BW25113, ΔfhuA, E. coli B, UTI89, Salmonella enterica LT2; columns (Phage dilution): tenfold dilutions 10⁰–10⁻⁷');
  // "tenfold" is said only of a series that steps by ten; other lists are listed, hundredfold is hundredfold
  expect(await page.evaluate(() => [['10^{0}', '10^{-2}', '10^{-4}'], ['neat', '10^{-1}', '10^{-2}', '10^{-3}'], ['1', '1:2', '1:4', '1:8'], ['10^{0}', '10^{-1}', '10^{-3}'], ['1', '2', '3', '4'], ['A', 'B', 'C', 'D']]
    .map(n => { const d = _glDilution(n); return d ? `${d.word} ${d.from}–${d.to}` : _glListWords({ names: n, rev: false }); })))
    .toEqual(['100-fold 10⁰–10⁻⁴', 'tenfold neat–10⁻³', 'twofold 1–1:8', '10⁰, 10⁻¹, 10⁻³', '1–4', 'A–D']);
  // each dialog action was one step: names, title, fill, title, four insets (Columns was already 8: no step)
  expect(r.u).toBe(u0 + 8);
  // a saved session reopens with the names where they were
  const S = await page.evaluate(() => JSON.stringify(serializeSession(true)));
  const here = await page.evaluate(() => { render(); return __gl().map(t => [t.s, t.role, t.i, +t.x.toFixed(1), +t.y.toFixed(1), t.rot]); });
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors2 = await loadApp(p2);
  await p2.evaluate(HELPERS);
  await p2.evaluate(S => applySession(JSON.parse(S), { origin: 'file' }), S);
  await p2.waitForFunction(() => images.length === 1 && images[0].img && panelBounds.some(b => b.dw > 0));
  expect(await p2.evaluate(() => { render(); return __gl().map(t => [t.s, t.role, t.i, +t.x.toFixed(1), +t.y.toFixed(1), t.rot]); })).toEqual(here);
  // a record from a file in another shape is put in order, not drawn from as it is
  expect(await p2.evaluate(() => { images[0].gridLabels = { rows: '3', cols: 2, rowNames: ['x', 7, null], colNames: 'oops' }; render(); return [images[0].gridLabels.rows, images[0].gridLabels.rowNames, images[0].gridLabels.colNames, images[0].gridLabels.rect]; }))
    .toEqual([3, ['x', '7'], [], { x0: 0, y0: 0, x1: 1, y1: 1 }]);
  expect(errors2).toEqual([]);
  await p2.close();
  expect(errors).toEqual([]);
});

test('the names are real text in the PDF and the PowerPoint, with italics and superscripts, and the TIFF and PNG draw them', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await page.selectOption('#target-journal', 'nature');
  await page.evaluate(ink => { sv('panel-w', '640'); sv('panel-h', '460'); sc('axis-auto-color', false); sv('axis-color', ink); onLayoutChange(); __setWidth(183); }, INK);
  await labelSpotTitre(page);
  const r = await page.evaluate(async () => {
    const pdf = new TextDecoder('latin1').decode((await _captureDownload(() => doExport('pdf'))).data);
    const z = await __zip((await _captureDownload(() => exportPPTX())).data);
    const slide = new TextDecoder().decode(z[Object.keys(z).find(n => /ppt\/slides\/slide1\.xml$/.test(n))]);
    const tiff = (await _captureDownload(() => doExport('tiff'))).data;
    // the PDF's own raster must not carry the names a second time: the PNG has them as pixels
    const png = await __pixels((await _captureDownload(() => doExport('png'))).data);
    return { pdf: ['(MG1655) Tj', '(Salmonella enterica) Tj', '(Strain) Tj', '(Phage dilution) Tj'].map(s => pdf.includes(s)), oblique: /Helvetica-Oblique/.test(pdf), symbol: /\/BaseFont \/Symbol/.test(pdf),
      sup: (pdf.match(/\(10\) Tj [^\n]*?Ts [^\n]*?Tj/g) || []).length,
      slide: { names: ['MG1655', 'BW25113', 'UTI89', 'Strain', 'Phage dilution'].map(s => slide.includes(`<a:t>${s}</a:t>`)), italic: /<a:rPr[^>]* i="1"[^>]*>(?:(?!<a:t>).)*<a:t>Salmonella enterica<\/a:t>/.test(slide), sup: (slide.match(/baseline="\d+"/g) || []).length },
      tiff: [tiff[0], tiff[1], tiff.length > 10000], ink: __ink(png, { x: 0, y: 0, w: 0, h: 0 }).n };
  });
  expect(r.pdf).toEqual([true, true, true, true]);
  expect(r.oblique).toBe(true);                // the species names are set in the italic face
  expect(r.symbol).toBe(true);                 // the exponents' minus signs are typeset (Symbol), not left in the picture
  expect(r.sup).toBeGreaterThanOrEqual(8);     // eight exponents raised
  expect(r.slide.names).toEqual([true, true, true, true, true]);
  expect(r.slide.italic).toBe(true);
  expect(r.slide.sup).toBeGreaterThanOrEqual(8);
  expect(r.tiff).toEqual([0x49, 0x49, true]);
  expect(r.ink).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});

// ── freeform ────────────────────────────────────────────────────────────────────────────
test('freeform: a popped-out picture keeps its names, they move and resize with it, they are text in every export, and the picture’s own menu opens the dialog', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await labelSpotTitre(page);
  const grid = await page.evaluate(() => { render(); const p = __pic(0); return { n: __gl().length, rel: __gl().map(t => [t.s, +(t.x - p.x).toFixed(0), +(t.y - p.y).toFixed(0)]), letter: (() => { const b = figTextItems.find(t => t.kind === 'panel').bbox; return [Math.round(b.x - p.x), Math.round(b.y - p.y)]; })() }; });
  await page.evaluate(() => convertGridToFreeform());
  await page.waitForFunction(() => layoutMode === 'freeform' && freeformElements.some(e => e.type === 'image' && e._imgEl));
  const ff = await page.evaluate(() => { render(); const el = freeformElements.find(e => e.type === 'image'), fu = _ffFurniture(el);
    return { has: !!el.gridLabels, texts: freeformElements.filter(e => e.type === 'text').map(e => e.text), rel: fu.grid.map(t => [_rtText(t.str), +(t.x - el.x).toFixed(0), +(t.y - el.y).toFixed(0)]),
      letter: [Math.round((fu.label.bg ? fu.label.bg.x : fu.label.x) - el.x), Math.round((fu.label.bg ? fu.label.bg.y : fu.label.y) - el.y)], recorded: figTextItems.filter(t => t.kind === 'gridlabel').length }; });
  expect(ff.has).toBe(true);
  expect(ff.texts).toEqual([]);                 // not flattened into loose text objects: the picture draws them itself
  expect(ff.rel).toEqual(grid.rel);             // in the same places around the picture
  expect(ff.letter).toEqual(grid.letter);       // and the letter in the same corner outside it
  expect(ff.recorded).toBe(16);
  // move and enlarge the picture: every name goes with its row or column
  const mv = await page.evaluate(() => { const el = freeformElements.find(e => e.type === 'image'); const a = _ffFurniture(el).grid.map(t => [t.x - el.x, t.y - el.y, t.gl.role]);
    el.x += 70; el.y += 40; const w0 = el.w, h0 = el.h; sv('fm-canvas-w', '1600'); sv('fm-canvas-h', '1200'); el.w *= 1.5; el.h *= 1.5; render();
    const b = _ffFurniture(el).grid.map(t => [t.x - el.x, t.y - el.y, t.gl.role]);
    return { a, b, fs: [...new Set(_ffFurniture(el).grid.map(t => t.fs))].length }; });
  mv.a.forEach((p, i) => { if (p[2] === 'row') expect(mv.b[i][1]).toBeCloseTo(p[1] * 1.5, 0); if (p[2] === 'col') expect(mv.b[i][0]).toBeCloseTo(p[0] * 1.5, 0); });
  // exports
  const ex = await page.evaluate(async () => {
    sv('export-svg-mode', 'flat'); const flat = __txt(await _captureDownload(() => exportSVG('f', 150, document.getElementById('fig-canvas'))));
    sv('export-svg-mode', 'layered'); const lay = __txt(await _captureDownload(() => exportSVG('f', 150, document.getElementById('fig-canvas'))));
    const pdf = new TextDecoder('latin1').decode((await _captureDownload(() => doExport('pdf'))).data);
    const z = await __zip((await _captureDownload(() => exportPPTX())).data), slide = new TextDecoder().decode(z[Object.keys(z).find(n => /ppt\/slides\/slide1\.xml$/.test(n))]);
    generateCaption(); checkCompliance();
    const row = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), text: e.textContent })).find(x => x.label === 'Row and column labels');
    document.getElementById('info-modal-bg').remove();
    return { flat: ['>MG1655<', '>Phage dilution<', '<tspan font-style="italic">E. coli</tspan>'].map(s => flat.includes(s)), lay: ['>MG1655<', '>Phage dilution<'].map(s => lay.includes(s)),
      pdf: pdf.includes('(MG1655) Tj'), slide: slide.includes('<a:t>MG1655</a:t>'), cap: gv('caption-out'), row, sizes: _figTextSizes().filter(t => t.kind === 'gridlabel').length };
  });
  expect(ex.flat).toEqual([true, true, true]); expect(ex.lay).toEqual([true, true]); expect(ex.pdf).toBe(true); expect(ex.slide).toBe(true);
  expect(ex.cap).toContain('Rows (Strain): MG1655');
  expect(ex.row.text).toContain('every name is drawn beside its own row or column');
  expect(ex.sizes).toBe(16);                    // measured by the Text size row
  // the picture's own right-click menu opens the dialog; a change there is one undo step
  const c = await page.evaluate(() => { const el = freeformElements.find(e => e.type === 'image'), r = document.getElementById('ann-canvas').getBoundingClientRect(), k = r.width / canvasLogicalW; return [r.left + (el.x + el.w / 2) * k, r.top + (el.y + el.h / 2) * k]; });
  await page.mouse.click(c[0], c[1], { button: 'right' });
  await page.locator('#panel-ctx-menu').getByText('Label rows & columns…').click();
  await expect(dlg(page).locator('h3')).toContainText('Label rows & columns — picture');
  await page.selectOption('#gl-rowside', 'right');
  const right = await page.evaluate(() => { render(); const el = freeformElements.find(e => e.type === 'image'); return _ffFurniture(el).grid.filter(t => t.gl.role === 'row').every(t => t.x >= el.x + el.w); });
  expect(right).toBe(true);
  await page.locator('#gl-done').click();
  // Undo twice: the side, then (the moves above were made without undo steps) the pop-out's own step brings the grid back with its names
  const back = await page.evaluate(() => { undo(); render(); const el = freeformElements.find(e => e.type === 'image');
    const side = el && el.gridLabels ? el.gridLabels.rowSide : null; undo(); render();
    return { side, mode: layoutMode, names: __gl().filter(t => t.role === 'row').map(t => t.s), n: __gl().length }; });
  expect(back.side).toBe('left');
  expect(back.mode).toBe('grid');
  expect(back.names).toEqual(SPOT.row_names.map(s => s.replace(/\*/g, '')));
  expect(back.n).toBe(16);
  expect(errors).toEqual([]);
});

// ── the legend key ──────────────────────────────────────────────────────────────────────
test('the legend key is unchanged by the names: standalone file, key on the figure and text starter, even when a row is named like a coloured sample', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  const csv = 'Time (min),MG1655,BW25113,UTI89\n' + [0, 10, 20, 30].map(t => [t, 0.1 + t * 0.01, 0.1 + t * 0.008, 0.1 + t * 0.004].join(',')).join('\n');
  await page.evaluate(([T, n]) => addFiles([new File([T], n, { type: 'text/csv' })]), [csv, 'growth.csv']);
  await page.waitForFunction(() => images.filter(p => p && p.type === 'chart').length === 1);
  await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
  await page.evaluate(() => { sv('cols', '2'); sv('rows', '1'); onLayoutChange(); setKeyOnFigure(true); render(); });
  const key = () => page.evaluate(async () => { render();
    const svg = __txt(await _captureDownload(() => doExport('svg', { key: true }))), png = (await _captureDownload(() => doExport('png', { key: true }))).data;
    const ch = images.find(p => p && p.type === 'chart'); const st = _chartStatsCached(ch);
    const P = await __pixels(png);          // the pixels: the file's own text chunk quotes the caption, which now names the rows
    return { rows: _figureKey().map(k => [k.name, k.color, k.marker, k.line]), svg, png: P.w + 'x' + P.h + ':' + Array.from(P.d).join(','), text: document.getElementById('key-text').value,
      placed: _keyTextItems.map(t => [t.str, t.fill]), series: (st.series || []).map(s => [s.name, s.color]) }; });
  const a = await key();
  expect(a.rows.map(k => k[0])).toEqual(expect.arrayContaining(['MG1655', 'BW25113', 'UTI89']));
  await page.evaluate(() => { selectedPanel = 0; _notePanelPick(0); });
  await labelSpotTitre(page);                    // its rows include MG1655, BW25113 and UTI89
  const b = await key();
  expect(b.rows).toEqual(a.rows);
  expect(b.svg).toBe(a.svg);
  expect(b.png).toBe(a.png);
  expect(b.text).toBe(a.text);
  expect(b.placed).toEqual(a.placed);
  expect(b.series).toEqual(a.series);
  // the names are plain labels in the figure's text colour, not in a sample's colour
  const fills = await page.evaluate(() => [...new Set(__gl().map(t => t.fill))]);
  expect(fills).toEqual(['#000000']);
  expect(errors).toEqual([]);
});

// ── type ────────────────────────────────────────────────────────────────────────────────
test('names take the figure’s font and text size and titles its heading size, in points, through a font change, a size change and a width change', async ({ page }) => {
  const errors = await loadApp(page);
  await addPicture(page);
  await labelSpotTitre(page);
  const read = () => page.evaluate(() => { render(); const k = _physFacts().ptPerPx, g = __gl(); const pt = r => [...new Set(g.filter(t => r.test(t.role)).map(t => +(t.fs * k).toFixed(1)))], fam = [...new Set(g.map(t => t.font.replace(/^.*px /, '')))];
    return { name: pt(/^(row|col)$/), title: pt(/Title$/), fam, text: +gv('text-pt'), axis: +gv('axis-pt') }; });
  let s = await read();
  expect(s.name).toEqual([s.text]); expect(s.title).toEqual([+(+s.axis).toFixed(1)]);
  await page.evaluate(() => { _ensureFontOption('Georgia,serif'); sv('label-font', 'Georgia,serif'); sv('axis-font', 'Georgia,serif'); sv('text-pt', '6'); sv('axis-pt', '9'); render(); });
  s = await read();
  expect(s).toMatchObject({ name: [6], title: [9], fam: ['Georgia,serif'] });
  await page.evaluate(() => __setWidth(89));
  s = await read();
  expect(s).toMatchObject({ name: [6], title: [9] });
  await page.evaluate(() => __setWidth(183));
  s = await read();
  expect(s).toMatchObject({ name: [6], title: [9] });
  expect(errors).toEqual([]);
});
