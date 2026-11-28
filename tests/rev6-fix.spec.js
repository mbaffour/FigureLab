// @ts-check
// Review of round 6 (findings rev6-01 … rev6-16): an independent reviewer read the round-6
// changes and confirmed sixteen defects with probe scripts. Each test here follows one
// finding, drives the app's own controls where the finding is about them, and fails on the
// round-6 build (f33c109).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const FX6 = path.join(__dirname, 'fixtures', 'ux6-import');
const modal = page => page.locator('#chart-modal');
const status = page => modal(page).locator('#chart-delim-info');
const apply = async page => { await modal(page).getByRole('button', { name: 'Apply', exact: true }).click(); await expect(modal(page)).toBeHidden(); };
const TOASTS = `window.__toasts = []; { const o = window.toast; window.toast = (m, k) => { window.__toasts.push(String(m)); return o(m, k); }; }`;
const lastToast = page => page.evaluate(() => window.__toasts[window.__toasts.length - 1] || '');
// Add files as bytes through the app's own file path (as a drop does).
async function addBytes(page, files) {
  await page.evaluate(async (L) => {
    const out = [];
    for (const [b, name, type] of L) {
      if (type === 'image/png') { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 30, 20);
        out.push(new File([await new Promise(r => c.toBlob(r, 'image/png'))], name, { type })); }
      else out.push(new File([new Uint8Array(b)], name, { type }));
    }
    await addFiles(out);
  }, files.map(([b, name, type]) => [b ? [...b] : null, name, type || 'text/csv']));
}
const chartRows = (page, k = -1) => page.evaluate(k => { const L = images.filter(p => p && p.type === 'chart'); const el = L[k < 0 ? L.length + k : k];
  return el.chart.data.rows.map(r => r[0]); }, k);
const draftRows = page => page.evaluate(() => _chartDraft.data.rows.map(r => r[0]));
const closeDialog = page => page.evaluate(() => { if (document.getElementById('chart-modal').classList.contains('open')) applyChartModal(); });

// ── rev6-01 (blocker): a last row named SE, CV, Median, Mean … is a sample unless the table is a FlowJo export or the row IS that statistic ─
test('rev6-01: samples named SE, CV, Median and Mean stay samples; a FlowJo table still leaves out its Mean/SD rows, says so, and "Keep … as samples" puts them back', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  const T = rows => Buffer.from(rows.map(r => r.join(',')).join('\n') + '\n');
  const cases = [
    ['biofilm_species.csv', [['Species', 'rep1', 'rep2', 'rep3'], ['SA', 0.9, 1.1, 1.0], ['PA', 2.1, 2.2, 1.9], ['EC', 0.2, 0.3, 0.25], ['SE', 1.5, 1.4, 1.6]], ['SA', 'PA', 'EC', 'SE']],
    ['stain_od.csv', [['Stain', 'OD590'], ['Safranin', 0.4], ['Congo red', 0.7], ['Crystal', 0.5], ['CV', 1.9]], ['Safranin', 'Congo red', 'Crystal', 'CV']],
    ['dose.csv', [['Dose', 'Response'], ['Low', 1.2], ['High', 3.4], ['Median', 2.3]], ['Low', 'High', 'Median']],
    ['region.csv', [['Region', 'Count'], ['NW', 12], ['NE', 15], ['SW', 9], ['SE', 22]], ['NW', 'NE', 'SW', 'SE']],
    // a row that IS the column mean, under a plain table: a summary, said, and one click back
    ['with_mean.csv', [['Strain', 'OD'], ['A', 1.0], ['B', 2.0], ['C', 3.0], ['Mean', 2.0]], ['A', 'B', 'C']],
  ];
  for (const [name, rows, want] of cases) {
    await addBytes(page, [[T(rows), name]]);
    await expect(modal(page)).toBeVisible();
    expect(await draftRows(page), name).toEqual(want);
    await closeDialog(page);
  }
  await expect(page.locator('#chart-modal')).toBeHidden();
  // FlowJo export (".fcs" sample names, "| Freq. of Parent" headers): Mean and SD left out, said, with the button
  await addBytes(page, [[fs.readFileSync(path.join(FX6, 'FlowJo_spleen_CD4_Treg_table.csv')), 'FlowJo_spleen_CD4_Treg_table.csv']]);
  await expect(modal(page)).toBeVisible();
  expect((await draftRows(page)).length).toBe(8);
  await expect(status(page)).toContainText('2 summary rows below the samples (Mean, SD) left out');
  const keep = modal(page).getByRole('button', { name: 'Keep Mean and SD as samples' });
  await expect(keep).toBeVisible();
  await keep.click();
  expect((await draftRows(page)).slice(-2)).toEqual(['Mean', 'SD']);
  await expect(status(page)).not.toContainText('summary row');
  await expect(keep).toBeHidden();
  expect(await page.locator('#chart-data-ta').inputValue()).toContain('Mean\t57.93');
  // another cell corrected in the data box: the kept rows stay
  const ta = await page.locator('#chart-data-ta').inputValue();
  await page.locator('#chart-data-ta').fill(ta.replace('62.97', '63.01'));
  await page.waitForTimeout(600);
  expect((await draftRows(page)).length).toBe(10);
  await apply(page);
  expect((await chartRows(page)).length).toBe(10);
  // undo / redo, and a session round trip keep the choice
  const S = await page.evaluate(() => JSON.stringify(serializeSession(true)));
  await page.evaluate(S => applySession(JSON.parse(S), { origin: 'file' }), S);
  await page.waitForTimeout(500);
  expect((await chartRows(page)).length).toBe(10);
  await page.evaluate(() => { const i = images.findIndex(p => p && p.type === 'chart' && /FlowJo/.test(p.chart.data.sourceName || '')); openDataPanelEditor(i); });
  const ta2 = await page.locator('#chart-data-ta').inputValue();
  await page.locator('#chart-data-ta').fill(ta2.replace('65.61', '65.62'));
  await page.waitForTimeout(600);
  expect((await draftRows(page)).length).toBe(10);
  await apply(page);
  expect((await chartRows(page)).length).toBe(10);
  expect(errors).toEqual([]);
});

test('rev6-01: a chart from an older session that drew a FlowJo table\'s Mean and SD as bars keeps all ten when one cell is corrected; a drop with pictures offers "Keep … as samples" on its toast (one undo step)', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  const flow = fs.readFileSync(path.join(FX6, 'FlowJo_spleen_CD4_Treg_table.csv'));
  // A session as 7599310 wrote it: the chart's rows hold Mean and SD; there is no summary field.
  await addBytes(page, [[flow, 'FlowJo_spleen_CD4_Treg_table.csv']]);
  await expect(modal(page)).toBeVisible();
  await modal(page).getByRole('button', { name: 'Keep Mean and SD as samples' }).click();
  await apply(page);
  const S = await page.evaluate(() => { const s = JSON.parse(JSON.stringify(serializeSession(true)));
    const strip = o => { if (!o || typeof o !== 'object') return; if (o.chart && o.chart.data) { delete o.chart.data.keepSummary; delete o.chart.data.summary; delete o.chart.data.summaryRows; } Object.values(o).forEach(strip); };
    strip(s); return JSON.stringify(s); });
  expect(S).not.toContain('keepSummary');
  await page.evaluate(S => applySession(JSON.parse(S), { origin: 'file' }), S);
  await page.waitForTimeout(500);
  expect((await chartRows(page)).length).toBe(10);
  await page.evaluate(() => { const i = images.findIndex(p => p && p.type === 'chart'); openDataPanelEditor(i); });
  const ta = await page.locator('#chart-data-ta').inputValue();
  await page.locator('#chart-data-ta').fill(ta.replace('62.97', '63.01'));
  await page.waitForTimeout(600);
  await expect(status(page)).not.toContainText('summary row');
  await apply(page);
  expect(await chartRows(page)).toEqual(expect.arrayContaining(['Mean', 'SD']));
  expect((await chartRows(page)).length).toBe(10);
  // A drop that also holds a picture adds the chart without its dialog: the toast carries the way back.
  await page.evaluate(() => { images.length = 0; render(); });
  await addBytes(page, [[null, 'blot.png', 'image/png'], [flow, 'FlowJo_spleen_CD4_Treg_table.csv']]);
  await page.waitForFunction(() => images.some(p => p && p.type === 'chart'));
  await expect(modal(page)).toBeHidden();
  expect((await chartRows(page)).length).toBe(8);
  const btn = page.locator('#toast').getByRole('button', { name: 'Keep Mean and SD as samples' });
  await expect(btn).toBeVisible();
  const u0 = await page.evaluate(() => undoStack.length);
  await btn.click();
  expect((await chartRows(page)).slice(-2)).toEqual(['Mean', 'SD']);
  expect(await page.evaluate(() => undoStack.length)).toBe(u0 + 1);
  expect(await lastToast(page)).toContain('Mean and SD kept as samples');
  await page.evaluate(() => undo());
  expect((await chartRows(page)).length).toBe(8);
  expect(errors).toEqual([]);
});

// ── rev6-03 (hard, regression) and rev6-12: UTF-16 files, and an honest note on a guessed 8-bit encoding ─
test('rev6-03/12: UTF-16 (LE and BE with a byte-order mark, LE without) .csv/.tsv read as written with no encoding note; a Mac Roman CSV reads its accents and says Mac Roman; the Windows-1252 note asks to check the accents', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  const T = 'Strain\tConc (µg/mL)\r\nCafé\t4.5\r\nNiño\t2.25\r\nSeñal\t9\r\n';
  const be = s => { const b = Buffer.from(s, 'utf16le'); for (let i = 0; i < b.length; i += 2) { const t = b[i]; b[i] = b[i + 1]; b[i + 1] = t; } return b; };
  const cases = [
    ['u16le.csv', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(T, 'utf16le')])],
    ['u16be.tsv', Buffer.concat([Buffer.from([0xfe, 0xff]), be(T)])],
    ['u16le_nobom.csv', Buffer.from(T, 'utf16le')],
  ];
  for (const [name, buf] of cases) {
    await addBytes(page, [[buf, name, name.endsWith('.tsv') ? 'text/tab-separated-values' : 'text/csv']]);
    await expect(modal(page)).toBeVisible();
    const d = await page.evaluate(() => ({ cols: _chartDraft.data.columns, rows: _chartDraft.data.rows, enc: _chartDraft.data.encoding || null }));
    expect(d.cols, name).toEqual(['Strain', 'Conc (µg/mL)']);
    expect(d.rows, name).toEqual([['Café', 4.5], ['Niño', 2.25], ['Señal', 9]]);
    expect(d.enc, name).toBe(null);
    await expect(status(page)).not.toContainText('UTF-8');
    expect(await lastToast(page)).not.toContain('Windows-1252');
    await closeDialog(page);
  }
  // Excel for Mac "CSV (Macintosh)": é 0x8E, ñ 0x96, ó 0x97, µ 0xB5
  const MR = { 'é': 0x8e, 'ñ': 0x96, 'ó': 0x97, 'µ': 0xb5 };
  const mac = s => Buffer.from([...s].map(c => MR[c] != null ? MR[c] : c.charCodeAt(0)));
  await addBytes(page, [[mac('Cepa,Concentración (µg/mL)\nCafé,4.5\nNiño,2.25\nSeñal,9\n'), 'mac.csv']]);
  await expect(modal(page)).toBeVisible();
  let d = await page.evaluate(() => ({ cols: _chartDraft.data.columns, rows: _chartDraft.data.rows.map(r => r[0]) }));
  expect(d).toEqual({ cols: ['Cepa', 'Concentración (µg/mL)'], rows: ['Café', 'Niño', 'Señal'] });
  await expect(status(page)).toContainText('not UTF-8: read as Mac Roman');
  await expect(status(page)).toContainText('check the accented letters');
  expect(await lastToast(page)).toContain('read as Mac Roman');
  await closeDialog(page);
  // Windows-1252 (é 0xE9, ñ 0xF1, ó 0xF3): read as 1252, and the note no longer promises the accents
  await addBytes(page, [[Buffer.from('Cepa,Concentración (µg/mL)\nCafé,4.5\nNiño,2.25\nSeñal,9\n', 'latin1'), 'win.csv']]);
  await expect(modal(page)).toBeVisible();
  d = await page.evaluate(() => ({ cols: _chartDraft.data.columns, rows: _chartDraft.data.rows.map(r => r[0]) }));
  expect(d).toEqual({ cols: ['Cepa', 'Concentración (µg/mL)'], rows: ['Café', 'Niño', 'Señal'] });
  await expect(status(page)).toContainText('not UTF-8: read as Windows-1252');
  await expect(status(page)).toContainText('check the accented letters');
  await expect(status(page)).not.toContainText('stay as written');
  expect(errors).toEqual([]);
});

// ── rev6-04 (hard): right-aligned text (row labels horizontal, intensity-bar numbers) ends at its x in both SVG exports ─
test('rev6-04: "Row labels horizontal" and the intensity-bar numbers are right-aligned in the plain and the layered SVG, where the canvas draws them', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 200; c.height = 150; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 200, 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#ccc'); x.fillStyle = g; x.fillRect(0, 0, 200, 150);
      const src = c.toDataURL('image/png'); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, `p${i}.png`); res(); }; img.src = src; }); }
    sv('cols', 2); sc('show-row-labels', true); onLayoutChange();
  });
  const rf = page.locator('#row-label-inputs input');
  await rf.nth(0).fill('IP: FLAG'); await rf.nth(1).fill('Input');
  await page.evaluate(() => { images[0].lut = 'fire'; images[0].cbar = true; sc('row-labels-horiz', true); onLayoutChange(); render(); });
  const its = await page.evaluate(() => { render(); return figTextItems.filter(t => t.align === 'right').map(t => ({ str: String(t.str), x0: t.bbox.x, x1: t.bbox.x + t.bbox.w })); });
  expect(its.map(t => t.str)).toEqual(expect.arrayContaining(['IP: FLAG', 'Input', '255']));
  const W = await page.evaluate(() => canvasLogicalW);
  for (const mode of ['flat', 'layered']) {
    const svg = await page.evaluate(async (mode) => { sv('export-svg-mode', mode); const f = await _captureDownload(() => exportSVG(getExportName('svg'), getExportDPI(), document.getElementById('fig-canvas'))); return new TextDecoder().decode(f.data); }, mode);
    const B = await page.evaluate((svg) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; d.innerHTML = svg; document.body.appendChild(d);
      const el = d.querySelector('svg'); const vbw = el.viewBox.baseVal.width;
      const out = [...el.querySelectorAll('text')].map(t => { const b = t.getBBox(), M = el.getCTM().inverse().multiply(t.getCTM());
        const xs = [b.x, b.x + b.width].map(x => M.a * x + M.c * b.y + M.e); return { str: t.textContent, x0: Math.min(...xs), x1: Math.max(...xs) }; });
      d.remove(); return { out, vbw }; }, svg);
    const k = B.vbw / W;
    for (const it of its) {
      const b = B.out.find(q => q.str === it.str);
      expect(b, `${mode}: ${it.str}`).toBeTruthy();
      expect(Math.abs(b.x1 - it.x1 * k), `${mode}: right edge of “${it.str}”`).toBeLessThan(1.5);
      expect(Math.abs(b.x0 - it.x0 * k), `${mode}: left edge of “${it.str}”`).toBeLessThan(1.5);
    }
  }
  expect(errors).toEqual([]);
});

// ── rev6-02 (hard): Auto-detect on a bar close to the picture's tone, on a backing box: the bar, or nothing and why — never the box ─
async function scanPicture(page, kind) {
  await page.evaluate(async (kind) => {
    const W = 2000, H = 1400, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    let seed = 4242; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const dark = /fluor/.test(kind);
    x.fillStyle = dark ? 'rgb(8,8,8)' : 'rgb(238,232,238)'; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 2600; k++) { x.fillStyle = dark ? `rgb(0,${60 + rnd() * 190 | 0},${rnd() * 40 | 0})` : `rgb(${150 + rnd() * 60 | 0},${60 + rnd() * 60 | 0},${140 + rnd() * 50 | 0})`;
      x.beginPath(); x.ellipse(rnd() * W, rnd() * H, 5 + rnd() * 14, 4 + rnd() * 9, rnd() * 3, 0, 6.3); x.fill(); }
    const len = 300, bh = 10, pad = 24, bx = W - 120 - len, by = H - 110;
    const black = /blackbox/.test(kind), boxC = black ? '#000' : '#fff', ink = black ? '#fff' : '#000';
    x.fillStyle = boxC; x.fillRect(bx - pad, by - 46, len + 2 * pad, 46 + bh + 14);
    if (/striped/.test(kind)) for (let i = 0; i < len; i += 8) { x.fillStyle = '#000'; x.fillRect(bx + i, by, 4, bh); x.fillStyle = '#b4b4b4'; x.fillRect(bx + i + 4, by, 4, bh); }
    else { x.fillStyle = ink; x.fillRect(bx, by, len, bh); }
    x.font = 'bold 30px Arial'; x.textAlign = 'center'; x.fillStyle = ink; x.fillText('100 µm', bx + len / 2, by - 10);
    const url = cv.toDataURL('image/png'), img = new Image(); await new Promise(r => { img.onload = r; img.src = url; });
    images.length = 0; _commitImage(img, url, 'scan_' + kind + '.png'); render();
  }, kind);
}
test('rev6-02: a scanner\'s black bar on a white box over a dark fluorescence scan, and a white bar on a black box over a light picture, measure 300 px (not the box\'s 348); a box with no measurable bar is refused and said', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  for (const kind of ['fluor-whitebox', 'he-blackbox', 'he-whitebox']) {
    await scanPicture(page, kind);
    await page.evaluate(() => autoDetectScaleBar(0));
    const m = page.locator('#sbdetect-modal');
    await expect(m, kind).toContainText('300 px long');
    await m.locator('.sbd-pick', { hasText: /^100 µm$/ }).click();
    expect(await page.evaluate(() => images[0].umPerPx), kind).toBeCloseTo(100 / 300, 3);
    await page.evaluate(() => { const d = document.getElementById('sbdetect-modal'); if (d) d.remove(); });
  }
  await scanPicture(page, 'fluor-whitebox-striped');
  await page.evaluate(() => autoDetectScaleBar(0));
  await expect(page.locator('#sbdetect-modal')).toHaveCount(0);
  expect(await lastToast(page)).toContain('A label box was found in the bottom half of the image, but not a bar inside it that could be measured');
  expect(await page.evaluate(() => images[0].umPerPx || null)).toBe(null);
  expect(errors).toEqual([]);
});
