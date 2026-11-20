// @ts-check
// Usability round 6 — sample names and colours: chart legends under the plot, replicate
// columns named after their file, a renamed group, key rows for RGB pictures, Nature's panel
// letters, format marks in text outputs, and the colour words of captions. Each test follows
// a tester's finding (phage6-NN, charts6-NN, newcomer6-NN, fluor6-NN, freeform6-NN) through
// the app's own controls, and checks what the export, key, caption or compliance check says.
// Each fails on the build they tested (7599310).
const { test, expect } = require('@playwright/test');
const { loadApp } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const modal = page => page.locator('#chart-modal');
const apply = async page => { await modal(page).getByRole('button', { name: 'Apply' }).click(); await expect(modal(page)).toBeHidden(); };
async function drop(page, name, text) {
  const n0 = await page.evaluate(() => images.filter(p => p && p.type === 'chart').length);
  await page.evaluate(([T, n]) => addFiles([new File([T], n, { type: 'text/csv' })]), [text, name]);
  await page.waitForFunction(n0 => images.filter(p => p && p.type === 'chart').length > n0, n0);
  await expect(modal(page)).toBeVisible();
}
const openChart = async (page, k = 0) => { await page.evaluate(k => openDataPanelEditor(images.indexOf(images.filter(p => p && p.type === 'chart')[k])), k); await expect(modal(page)).toBeVisible(); };

// Four lysis curves with names long enough that a journal width puts the legend under the plot.
const LYSIS = 'Time (min),KP-01 R3,KP-01 R3 + Odo3 (MOI 0.1),KP-01 R3 + Odo3 (MOI 1),KP-01 R3 + Odo3 (MOI 10)\n' +
  [0, 10, 20, 30, 40, 50, 60].map(t => [t, 0.1 + t * 0.01, 0.1 + t * 0.008, 0.1 + t * 0.005, 0.1 + t * 0.002].join(',')).join('\n');

// What the exported SVG and PNG show at each legend entry: the swatch's stroke/fill in the SVG
// just before the entry's name, and the PNG's pixel at the middle of the swatch.
async function legendOut(page) {
  return page.evaluate(async () => {
    const el = images.find(q => q && q.type === 'chart'); el._chartKey = '';
    // where the chart's own drawing puts each name and the mark before it
    const ops = []; _chartDraw(el, { rect() {}, poly() {}, circle(x, y, r, f, s) { ops.push({ k: 'c', x, y, f, s }); }, line(x1, y1, x2, y2, c) { ops.push({ k: 'l', x: (x1 + x2) / 2, y: y1, c }); }, text(s, x, y) { ops.push({ k: 't', s: String(s), x, y }); } });
    const stat = _chartStatsCached(el), list = stat.series || stat.boxes;
    const svg = new TextDecoder().decode((await _captureDownload(() => exportSVG('t', 300, document.getElementById('fig-canvas')))).data);
    const c = renderExportCanvas(300), k = c.width / canvasLogicalW, pb = panelBounds.find(b => images[b.idx] === el), s = pb.w / el.w;
    const ctx = c.getContext('2d');
    return list.map(ser => {
      const ti = ops.findIndex(o => o.k === 't' && o.s === String(ser.name) && o.x < el.w * 0.5 && o.y > el.h * 0.6);   // the under-plot entry
      const mark = ti > 0 ? ops[ti - 1] : null;
      const j = svg.indexOf('>' + ser.name + '</text>'), before = svg.slice(Math.max(0, j - 700), j);
      const lastEl = before.slice(before.lastIndexOf('<line') > before.lastIndexOf('<circle') ? before.lastIndexOf('<line') : before.lastIndexOf('<circle'));
      const svgCol = (/(?:stroke|fill)="(#[0-9a-f]{6})"/i.exec(lastEl.startsWith('<line') ? lastEl : (/fill="(#[0-9a-f]{6})"/i.exec(lastEl) ? lastEl : '')) || [])[1] || '';
      let px = null;
      if (mark) { const d = ctx.getImageData(Math.round((pb.x + mark.x * s) * k), Math.round((pb.y + mark.y * s) * k), 1, 1).data; px = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''); }
      return { name: ser.name, color: ser.color.toLowerCase(), under: ti > 0, mark: mark && (mark.c || mark.f), svg: svgCol.toLowerCase(), px };
    });
  });
}
const near = (a, b) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = h(a), B = h(b); return A.every((v, i) => Math.abs(v - B[i]) < 40); };

test('phage6-03: a legend a journal width moves under the plot keeps each series colour — exported SVG and PNG', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'Odo3_KP01_lysis.csv', LYSIS);
  await modal(page).locator('#chart-points').check().catch(() => {});
  await apply(page);
  await page.selectOption('#target-journal', 'asm');
  const out = await legendOut(page);
  expect(out.length).toBe(4);
  for (const o of out) {
    expect(o.under, `${o.name} is in the legend under the plot`).toBe(true);
    expect(String(o.mark).toLowerCase(), `${o.name}: its legend mark`).toBe(o.color);
    expect(o.svg, `${o.name}: the SVG swatch`).toBe(o.color);
    expect(near(o.px, o.color), `${o.name}: the PNG pixel ${o.px} at its swatch is ${o.color}`).toBe(true);
  }
  expect(new Set(out.map(o => o.svg)).size).toBe(4);
  expect(errors).toEqual([]);
});

test('charts6-10: a beeswarm legend under the plot draws filled dots in the series colours', async ({ page }) => {
  const errors = await loadApp(page);
  const csv = 'Unstimulated (no antibody control),anti-CD3/CD28 (plate-bound 1 µg/mL)\n' + [[1.2, 8.1], [1.5, 9.4], [0.9, 7.7], [1.1, 8.8], [1.4, 10.2]].map(r => r.join(',')).join('\n');
  await drop(page, 'IFNg_CD8.csv', csv);
  await modal(page).locator('#chart-kind').selectOption('beeswarm');
  await modal(page).locator('#chart-layout').selectOption('columns');
  await apply(page);
  await page.selectOption('#target-journal', 'nature');
  const out = await legendOut(page);
  expect(out.length).toBe(2);
  for (const o of out) {
    expect(o.under, `${o.name} is in the legend under the plot`).toBe(true);
    expect(String(o.mark).toLowerCase(), `${o.name}: its dot is filled with its colour`).toBe(o.color);
  }
  expect(out[0].color).not.toBe(out[1].color);
  expect(errors).toEqual([]);
});

// ── newcomer6-11, charts6-14: Nature's panel letters are 8 pt bold upright lower-case ──────
// Nature, "Preparing figures — our specifications" (research-figure-guide.nature.com, read
// 19 Nov 2026): panels "labelled with 8-pt bold, upright (not italic) and lowercase a, b, c";
// "Maximum text size for all other text is 7-pt and the minimum is 5-pt".
const ROWS = `window.__rows = () => [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({ label: e.querySelector('.c-label').textContent.trim(), ok: e.textContent.trim()[0], text: e.textContent.replace(/\\s+/g, ' ').trim() }));`;
async function seedGrid(page, n = 4) {
  await page.evaluate(async n => { for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.width = c.height = 100; const x = c.getContext('2d'); x.fillStyle = `rgb(${40 * i},90,90)`; x.fillRect(0, 0, 100, 100); const src = c.toDataURL();
    await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, 'p' + i + '.png'); r(); }; im.src = src; }); } render(); }, n);
}
const check = async page => { await page.evaluate(ROWS); await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); checkCompliance(); }); return page.evaluate(() => __rows()); };

test('newcomer6-11 / charts6-14: the Nature preset sets 8 pt bold upright a b c letters, and the check passes them and fails 7 pt A B C', async ({ page }) => {
  const errors = await loadApp(page);
  await seedGrid(page);
  await page.locator('#label-italic').check();
  await page.selectOption('#target-journal', 'nature');
  const set = await page.evaluate(() => ({ fmt: gv('label-format'), pt: +gv('label-pt'), bold: gc('label-bold'), italic: gc('label-italic'),
    drawn: _figTextSizes().filter(t => t.kind === 'panel').map(t => +(t.fs * _physFacts().ptPerPx).toFixed(2)) }));
  expect(set).toEqual({ fmt: 'abc', pt: 8, bold: true, italic: false, drawn: [8, 8, 8, 8] });
  let rows = await check(page);
  const ts = rows.find(r => r.label === 'Text size'), pl = rows.find(r => r.label === 'Panel letters');
  expect(ts.ok, ts.text).toBe('✓');
  expect(ts.text).toMatch(/Nature: 5–7 pt \(panel letters 8 pt\)/);
  expect(pl.ok, pl.text).toBe('✓');
  // the letter size the newcomer typed back to the old 7 pt, and A B C: both are flagged, and Fix letters restores the rule
  await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); });
  await page.locator('#label-format').selectOption('ABC');
  await page.evaluate(() => { sv('label-pt', '7'); document.getElementById('label-pt').dispatchEvent(new Event('change', { bubbles: true })); render(); });
  rows = await check(page);
  const pl2 = rows.find(r => r.label === 'Panel letters'), ts2 = rows.find(r => r.label === 'Text size');
  expect(pl2.ok).toBe('✗');
  expect(pl2.text).toMatch(/upper-case \(A B C\), 7\.0 pt/);
  expect(ts2.ok).toBe('✗');
  await page.locator('#info-modal-bg .compliance-row', { hasText: 'Panel letters' }).getByRole('button', { name: 'Fix letters' }).click();
  const after = await page.evaluate(() => ({ fmt: gv('label-format'), drawn: _figTextSizes().filter(t => t.kind === 'panel').map(t => +(t.fs * _physFacts().ptPerPx).toFixed(2)) }));
  expect(after).toEqual({ fmt: 'abc', drawn: [8, 8, 8, 8] });
  // EMBO's own rule (upper-case bold Helvetica) is unchanged
  await page.selectOption('#target-journal', 'embo');
  expect(await page.evaluate(() => gv('label-format'))).toBe('ABC');
  expect(errors).toEqual([]);
});

// ── charts6-09: replicate-column charts are named after their file, not all "Mean" ───────
const fs = require('fs'), path = require('path');
const FX = path.join(__dirname, 'fixtures', 'ux6-names');
const read = f => fs.readFileSync(path.join(FX, f), 'utf8');
const keyRows = page => page.evaluate(() => { images.forEach(p => { if (p && p.type === 'chart') { p._chartKey = ''; p._chartStat = null; } }); render(); return _figureKey().filter(r => r.kind === 'series').map(r => ({ name: _rtText(String(r.name)), color: String(r.color).toLowerCase() })); });

test('charts6-09: two Rep1–Rep3 files are two samples — renaming one leaves the other, and paper_style.json carries no "Mean"', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'IL2_release_antiPD1_dose.csv', read('IL2_release_antiPD1_dose.csv'));
  const box = modal(page).locator('#chart-names input[type=text]');
  await expect(box).toHaveCount(1);
  await box.fill('anti-PD-1');
  await apply(page);
  await drop(page, 'IL2_release_antiCTLA4_dose.csv', read('IL2_release_antiCTLA4_dose.csv'));
  // the second file's series arrives under its own name, not already "anti-PD-1"
  await expect(box).toHaveCount(1);
  expect(await box.inputValue()).not.toBe('anti-PD-1');
  await box.fill('anti-CTLA-4');
  await apply(page);
  const rows = await keyRows(page);
  expect(rows.map(r => r.name).sort()).toEqual(['anti-CTLA-4', 'anti-PD-1']);
  expect(rows[0].color).not.toBe(rows[1].color);
  const cap = await page.evaluate(() => _captionText());
  expect(cap).not.toMatch(/anti-PD-1 \(nM\) \(values: anti-CTLA-4\)/);
  // the series' data names are the file names
  const keys = await page.evaluate(() => images.filter(p => p && p.type === 'chart').map(el => _chartStatsCached(el).series.map(s => s.key || s.name)));
  expect(JSON.stringify(keys)).toMatch(/IL2_release_antiPD1_dose/);
  expect(JSON.stringify(keys)).toMatch(/IL2_release_antiCTLA4_dose/);
  // Look › Sample colours › Save as paper_style.json
  const json = await page.evaluate(async () => { const d = await _captureDownload(() => saveSampleColoursStyle()); return JSON.parse(new TextDecoder().decode(d.data)); });
  expect(Object.keys(json.settings.sample_names || {})).not.toContain('Mean');
  expect(json.settings.sample_names).toMatchObject({ IL2_release_antiPD1_dose: 'anti-PD-1', IL2_release_antiCTLA4_dose: 'anti-CTLA-4' });
  expect(errors).toEqual([]);
});

// ── charts6-08: a name typed in a group's Category order row renames the whole group ─────
test('charts6-08: renaming a group made of four samples renames all four in one Apply, and its bracket stays on n = 4', async ({ page }) => {
  const errors = await loadApp(page);
  const csv = read('flow_spleen_tidy_v2.csv').split('\n').filter(Boolean).map(l => l.split(',').filter((_, i) => i !== 1 && i !== 4).join(',')).join('\n');
  await drop(page, 'flow_spleen_tidy_v2.csv', csv);
  // each sample's Category order row, shown as its genotype: three groups of four
  const cat = k => modal(page).locator(`#chart-names [data-key="${k}"]`).last().locator('input[type=text]');
  const keys = await page.evaluate(() => _chartStats({ chart: _chartDraft, w: 300, h: 200 }).catKeys.map(String));
  expect(keys.length).toBe(12);
  for (const k of keys) { await cat(k).fill(/_WT_/.test(k) ? 'WT' : /_Het_/.test(k) ? 'Het' : 'KO'); }
  const sig = modal(page).locator('#chart-sig-list');
  await sig.locator('xpath=..').getByRole('button', { name: '+ Add' }).click();
  const r0 = sig.locator('> div').nth(0);
  await r0.locator('select').nth(0).selectOption({ label: 'WT' });
  await r0.locator('select').nth(1).selectOption({ label: 'KO' });
  await r0.locator('input[type=text]').fill('p = 0.0003');
  await apply(page);
  await openChart(page);
  const groups = await page.evaluate(() => _chartStats({ chart: _chartDraft, w: 300, h: 200 }).catKeys.map(String));
  expect(groups.length).toBe(3);
  const koKey = groups.find(k => /_KO_/.test(k));
  await cat(koKey).fill('Il2ra^{Δ/Δ}');
  await apply(page);
  const st = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); el._chartKey = ''; el._chartStat = null; const s = _chartStatsCached(el);
    return { cats: s.categories.map(c => _rtText(String(c))), n: s.groups.map(g => g.bars[0].n), sig: (el.chart.sig || el.chart.annotations || []).length }; });
  expect(st.cats.sort()).toEqual(['Het', 'Il2raΔ/Δ', 'WT'].sort());
  expect(st.n).toEqual([4, 4, 4]);
  // the bracket's p-value is drawn between WT and the renamed group of four
  const cap = await page.evaluate(() => _captionText());
  expect(cap).not.toMatch(/\bKO\b/);
  expect(errors).toEqual([]);
});

// ── charts6-13 / freeform6-14: one plain spelling of a superscripted name everywhere ──────
test('charts6-13 / freeform6-14: VpsR^{D59E} and Il2ra^{Δ/Δ} are written one way in the caption, key text, Sample colours and source data', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'cdiGMP.csv', 'strain,Rep1,Rep2,Rep3\nWT,10,11,12\nVpsR_D59E,22,25,21\nIl2ra_KO,5,6,4\n');
  await modal(page).locator('#chart-names [data-key="VpsR_D59E"] input[type=text]').first().fill('VpsR^{D59E}');
  await modal(page).locator('#chart-names [data-key="Il2ra_KO"] input[type=text]').first().fill('Il2ra^{Δ/Δ}');
  await apply(page);
  const out = await page.evaluate(() => {
    const el = images.find(p => p && p.type === 'chart'); _sampleColoursRender();
    const P = _chartPlotted(el);
    return { cap: _captionText(), key: _keyText(_figureKey()),
      sc: document.getElementById('sample-colours-list').innerText, src: P.rows.map(r => _rtText(String(r.x))).join(' | ') };
  });
  for (const [where, t] of Object.entries(out)) {
    expect(t, where).toContain('VpsRD59E');
    expect(t, where).toContain('Il2raΔ/Δ');
    expect(t, where).not.toMatch(/\^\(|VpsR\(D59E\)/);
  }
  // a power of a number keeps its caret: 10^{min}
  expect(await page.evaluate(() => _rtText('10^{min}'))).toBe('10^(min)');
  expect(errors).toEqual([]);
});

// ── charts6-18: the merge note gives the n that is plotted ──────────────────────────────
test('charts6-18: KO shown as Het — the note says 2 names, n = 6 values, the n the chart plots', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'treg_tidy.csv', read('treg_tidy.csv'));
  await modal(page).locator('#chart-names [data-key="KO"] input[type=text]').first().fill('Het');
  const note = await modal(page).locator('#chart-merge-note').textContent();
  expect(note).toMatch(/Het: KO, Het \(2 names, n = 6 values\)/);
  await apply(page);
  const n = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); const st = _chartStatsCached(el); const i = st.categories.findIndex(c => _rtText(String(c)) === 'Het'); return st.groups[i].bars[0].n; });
  expect(n).toBe(6);
  expect(errors).toEqual([]);
});

// ── charts6-07: an RGB merge gets no key row coloured from a stain named in its file ─────
// A red-and-green merge (green B220 over most of it, red CD3 in spots) with no lookup table.
async function addRgb(page, name) {
  await page.evaluate(async name => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 40; i++) { x.fillStyle = 'rgb(30,230,40)'; x.beginPath(); x.arc((i * 37) % 160, (i * 53) % 160, 9, 0, 7); x.fill(); }
    for (let i = 0; i < 8; i++) { x.fillStyle = 'rgb(200,20,20)'; x.beginPath(); x.arc((i * 71 + 20) % 160, (i * 29 + 40) % 160, 4, 0, 7); x.fill(); }
    const src = c.toDataURL('image/png');
    await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, name); r(); }; im.src = src; }); render();
  }, name);
}
test('charts6-07: Spleen_WT_B220-AF488_CD3-AF594_20x.png is not keyed "CD3-AF594 (green)"; the check names it', async ({ page }) => {
  const errors = await loadApp(page);
  await addRgb(page, 'Spleen_WT_B220-AF488_CD3-AF594_20x.png');
  await addRgb(page, 'Spleen_KO_CD3-AF594_20x.png');
  const key = await page.evaluate(() => ({ rows: _figureKey().map(r => `${r.name} (${r.words || _colourName(r.color)})`), text: _keyText(_figureKey()) }));
  expect(key.rows.join('; ')).not.toMatch(/CD3-AF594|B220/);
  expect(key.text).not.toMatch(/CD3-AF594 \(green\)/);
  const rows = await check(page);
  const kc = rows.find(r => r.label === 'Legend key colours');
  expect(kc, 'a Legend key colours row').toBeTruthy();
  expect(kc.ok).toBe('⚠');
  expect(kc.text).toMatch(/panel A has no key row: its file name names 2 stains/);
  expect(kc.text).toMatch(/panel B has no key row: it is drawn in green, not the colour of CD3-AF594/);
  // a one-stain picture in that stain's colour is still keyed from its file name (freeform2-13)
  await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 80, 80); x.fillStyle = 'rgb(20,220,40)'; x.fillRect(10, 10, 50, 50);
    const src = c.toDataURL(); await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, 'AcrB-msfGFP_1.png'); r(); }; im.src = src; }); render(); });
  expect(await page.evaluate(() => _keyText(_figureKey()))).toMatch(/AcrB-msfGFP \(green\)/);
  expect(errors).toEqual([]);
});

// ── charts6-11: different samples in one colour are flagged, and one button separates them ─
test('charts6-11: CD4+ and Unstimulated both black in the key — the check says so and "Give each its own colour" fixes it', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'cd.csv', 'population,Rep1,Rep2,Rep3\nCD4+,60,62,58\nCD8+,30,31,29\n');
  await apply(page);
  await drop(page, 'ifn.csv', 'Unstimulated,anti-CD3/CD28\n1,8\n1.2,9\n0.9,7\n');
  await modal(page).locator('#chart-kind').selectOption('beeswarm');
  await modal(page).locator('#chart-layout').selectOption('columns');
  // the colour a lab style or an earlier figure gave it: black, as CD4+ is
  await modal(page).locator('#chart-names [data-key="Unstimulated"] input[type=color]').first().evaluate(e => { e.value = '#000000'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await apply(page);
  let rows = await check(page);
  const kc = rows.find(r => r.label === 'Legend key colours');
  expect(kc.ok).toBe('⚠');
  expect(kc.text).toMatch(/CD4\+, Unstimulated are all black in the key/);
  await page.locator('#info-modal-bg .compliance-row', { hasText: 'Legend key colours' }).getByRole('button', { name: 'Give each its own colour' }).click();
  const cols = await keyRows(page);
  expect(new Set(cols.map(r => r.color)).size).toBe(cols.length);
  rows = await check(page);
  expect(rows.find(r => r.label === 'Legend key colours')).toBeUndefined();
  // one undo step takes it back
  await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); undo(); });
  expect((await keyRows(page)).filter(r => r.color === '#000000').length).toBe(2);
  expect(errors).toEqual([]);
});

// ── fluor6-14 / fluor5-13: every single-channel panel names its colour; fluor6-16: alt text ─
test('fluor6-14: "(B) mNeonGreen (green)" and "(D) MAP2 (greyscale)"; fluor6-16: alt text keeps "(F) Phase contrast"', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(async () => {
    const mk = async (name, set) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#aaa'; x.fillRect(16, 16, 32, 32);
      const src = c.toDataURL(); await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, name); r(); }; im.src = src; }); Object.assign(images.filter(Boolean).slice(-1)[0], set); };
    await mk('neurons_DAPI.png', { lut: 'blue' });
    await mk('neurons_mNeonGreen.png', { lut: 'green' });
    await mk('neurons_FM4-64.png', { lut: 'magenta' });
    await mk('neurons_C4.png', { chan: 'MAP2' });
    render();
  });
  const cap = await page.evaluate(() => _captionText());
  expect(cap).toMatch(/\(B\) mNeonGreen \(green\)/);
  expect(cap).toMatch(/\(C\) FM4-64 \(magenta\)/);   // a named dye keeps its name (fluor6-09)
  expect(cap).toMatch(/\(D\) MAP2 \(greyscale\)/);
  const alt = await page.evaluate(() => _altCaptionSummary('(E) Merge of DAPI (blue) and GFP (green). (F) Phase contrast, 0.065 µm per pixel. Scale bars, 10 µm.'));
  expect(alt).toContain('(F) Phase contrast.');
  expect(alt).not.toContain('panel.');
  expect(errors).toEqual([]);
});

// ── charts6-12 / freeform6-13: the superscript advice fits where the superscript is ───────
test('charts6-12 / freeform6-13: a superscript in a sample name gets name advice under Nature, a log axis keeps the plain-numbers advice', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'cd.csv', 'population,Rep1,Rep2,Rep3\nCD4,60,62,58\nCD8,30,31,29\n');
  await modal(page).locator('#chart-names [data-key="CD4"] input[type=text]').first().fill('CD4^{+}');
  await apply(page);
  await page.selectOption('#target-journal', 'nature');
  let rows = await check(page);
  let ts = rows.find(r => r.label === 'Text size');
  expect(ts.text).toMatch(/CD4⁺/);
  expect(ts.text).not.toMatch(/plain numbers/);
  expect(ts.text).toMatch(/CD4\+ for CD4\^\{\+\} in a name/);
  // a log axis: the plain-numbers advice stays
  await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); });
  await drop(page, 'cfu.csv', 'Time (h),WT\n0,100000\n2,1000000\n4,10000000\n6,100000000\n');
  await apply(page);
  await page.evaluate(() => { const el = images.filter(p => p && p.type === 'chart')[1]; el.chart.kind = 'line'; el.chart.axes.y.log = true; el._chartKey = ''; el._chartStat = null;
    const a = images.filter(p => p && p.type === 'chart')[0]; a.chart.names = {}; sv('sample-names', ''); render(); });
  rows = await check(page);
  ts = rows.find(r => r.label === 'Text size');
  expect(ts.text).toMatch(/plain numbers/);
  expect(errors).toEqual([]);
});

// ── charts6-19: the package's PDF counts as an export; charts2-19: the PDF's fonts, plainly ─
test('charts6-19 / charts2-19: after the submission package the Export format row counts its PDF, and the Font row says the PDF does not embed fonts and what to do', async ({ page }) => {
  const errors = await loadApp(page);
  await seedGrid(page);
  await page.selectOption('#target-journal', 'nature');
  let rows = await check(page);
  expect(rows.find(r => r.label === 'Export format').text).toMatch(/not exported yet this session/);
  await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); });
  const z = await page.evaluate(async () => !!(await _captureDownload(() => exportSubmissionPackage())));
  expect(z).toBe(true);
  rows = await check(page);
  const ef = rows.find(r => r.label === 'Export format');
  expect(ef.ok, ef.text).toBe('✓');
  expect(ef.text).toMatch(/exported as .*PDF \(lossless\).* since the figure last changed/);
  const font = rows.find(r => r.label === 'Font');
  expect(font.text).toMatch(/does not embed them, so a preflight that asks for embedded fonts flags it: send the TIFF, or embed them in a PDF editor/);
  expect(errors).toEqual([]);
});

// ── newcomer6-12: a turned group name cut at the panel's edge is reported in Chart room ───
test('newcomer6-12: renaming a group to "Mild-to-moderate psoriasis" in a short chart — Chart room names the cut group name', async ({ page }) => {
  const errors = await loadApp(page);
  await drop(page, 'thickness.csv', 'group,Rep1,Rep2,Rep3\nHealthy control,55,60,52\nMild,130,140,120\nSevere psoriasis,290,300,280\n');
  await modal(page).locator('#chart-kind').selectOption('beeswarm');
  await apply(page);
  await page.evaluate(() => { sv('panel-h', 220); sv('panel-w', 300); render(); });
  await openChart(page);
  await modal(page).locator('#chart-names [data-key="Mild"] input[type=text]').first().fill('Mild-to-moderate psoriasis');
  await apply(page);
  const rows = await check(page);
  const cr = rows.find(r => r.label === 'Chart room');
  expect(cr, 'a Chart room row').toBeTruthy();
  expect(cr.text).toMatch(/group name “Mild-to-moderate psoriasis”, turned to fit, is cut at the panel’s edge/);
  expect(errors).toEqual([]);
});

// ── phage6-08: named rulers reach the caption and Methods ───────────────────────────────
test('phage6-08: zone diameters measured with named rulers are in the caption, and Methods says how they were measured', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#dda'; x.fillRect(0, 0, 400, 300);
    const src = c.toDataURL(); await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, 'KP01_MH_disk_20261115.jpg'); r(); }; im.src = src; });
    images[0].umPerPx = 50; images[0].captionNote = 'Disk diffusion, KP-01 on Mueller–Hinton agar'; render();
    const pb = panelBounds[0], map = _panelSourceMap(pb, images[0]), W = canvasLogicalW, H = canvasLogicalH;
    [['CIP5', 20, 120], ['GEN10', 60, 140], ['GEN10', 100, 150]].forEach(([n, y, x2]) => { pushUndo(); annotations.push({ type: 'ruler', xf: (map.dx + 20) / W, yf: (map.dy + y) / H, x2f: (map.dx + x2) / W, y2f: (map.dy + y) / H, color: '#fff', width: 2, rulerName: n }); _rulerBind(annotations[annotations.length - 1]); });
    render(); });
  const t = await page.evaluate(() => ({ cap: _captionText(), meth: generateMethodsParagraph() }));
  expect(t.cap).toMatch(/\(A\) Disk diffusion, KP-01 on Mueller–Hinton agar\..*CIP5 [\d.]+ mm \(n = 1\) and GEN10 [\d.]+ ± [\d.]+ mm \(mean ± SD, n = 2\)\./);
  expect(t.meth).toMatch(/Lengths in panel A \(CIP5 and GEN10\) were measured in FigureLab with a ruler/);
  expect(errors).toEqual([]);
});
