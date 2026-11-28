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
    // not a FlowJo export: rows named like statistics are drawn, even when their numbers could be one
    ['with_mean.csv', [['Strain', 'OD'], ['A', 1.0], ['B', 2.0], ['C', 3.0], ['Mean', 2.0]], ['A', 'B', 'C', 'Mean']],
    ['counts.csv', [['Species', 'count'], ['SA', 3], ['PA', 5], ['EC', 4], ['SE', 1]], ['SA', 'PA', 'EC', 'SE']],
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
  await closeDialog(page);
  // a Windows-1252 file with ™ and µ but no accented letter is not taken for Mac Roman
  await addBytes(page, [[Buffer.from([...'Kit,Conc (\xb5g/mL)\nQubit\x99,4.5\nNanoDrop,2.25\nPicoGreen,9\n'].map(c => c.charCodeAt(0))), 'kits.csv']]);
  await expect(modal(page)).toBeVisible();
  d = await page.evaluate(() => ({ cols: _chartDraft.data.columns, rows: _chartDraft.data.rows.map(r => r[0]) }));
  expect(d).toEqual({ cols: ['Kit', 'Conc (µg/mL)'], rows: ['Qubit™', 'NanoDrop', 'PicoGreen'] });
  await expect(status(page)).toContainText('read as Windows-1252');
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

// ── rev6-07 / rev6-11: a resolution tag alone is print resolution; an ImageJ file with no unit is unitless; unit words are whole words ─
function tiff8(w, h, desc, xres, resUnit) {
  const d = desc ? Buffer.concat([Buffer.from(desc, 'latin1'), Buffer.from([0])]) : null;
  const tags = [[256, 3, 1, w], [257, 3, 1, h], [258, 3, 1, 8], [259, 3, 1, 1], [262, 3, 1, 1]];
  if (d) tags.push([270, 2, d.length, 'DESC']);
  tags.push([273, 4, 1, 'DATA'], [277, 3, 1, 1], [278, 3, 1, h], [279, 4, 1, w * h]);
  if (xres) { tags.push([282, 5, 1, 'RES'], [283, 5, 1, 'RES']); if (resUnit != null) tags.push([296, 3, 1, resUnit]); }
  const ifd = 8, descOff = ifd + 2 + tags.length * 12 + 4, dl = d ? d.length + (d.length & 1) : 0, resOff = descOff + dl, dataOff = resOff + 8;
  const buf = Buffer.alloc(dataOff + w * h); buf.fill(90, dataOff);
  buf.write('II', 0, 'latin1'); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(tags.length, ifd);
  tags.forEach(([t, ty, c, v], k) => { const o = ifd + 2 + k * 12; buf.writeUInt16LE(t, o); buf.writeUInt16LE(ty, o + 2); buf.writeUInt32LE(c, o + 4);
    const val = v === 'DESC' ? descOff : v === 'DATA' ? dataOff : v === 'RES' ? resOff : v; if (ty === 3) buf.writeUInt16LE(val, o + 8); else buf.writeUInt32LE(val, o + 8); });
  if (d) d.copy(buf, descOff);
  if (xres) { const den = xres < 4000 ? 1e6 : 1; buf.writeUInt32LE(Math.round(xres * den), resOff); buf.writeUInt32LE(den, resOff + 4); }
  return buf;
}
test('rev6-07/11: a TIFF whose only scale is a resolution in px per cm (Photoshop\'s 300 dpi = 118.11 px/cm) arrives uncalibrated with the value said; an ImageJ description with no unit= line is unitless; "um2", "umol", "microinch" are not µm', async ({ page }) => {
  const errors = await loadApp(page);
  const ij = (unit, extra) => 'ImageJ=1.54f\n' + (unit == null ? '' : `unit=${unit}\n`) + (extra || '') + 'min=0.0\nmax=255.0\n';
  const X = 15.384615;
  const cases = [
    ['photoshop 300 dpi in cm', tiff8(32, 24, null, 118.11, 3), 0, /only a resolution tag, 118\.11 px per cm, which print programs write too — if it is the pixel size, 84\.67 µm\/px/],
    ['72 dpi in cm', tiff8(32, 24, null, 28.3465, 3), 0, /28\.3465 px per cm/],
    ['ImageJ, no unit line', tiff8(32, 24, ij(null), 300, 2), 0, /the ImageJ description names no unit \(300 px per unit\)/],
    ['ImageJ, no unit, tifffile default 1/1', tiff8(32, 24, ij(null), 1, 1), 0, /^$/],
    ['ImageJ um2', tiff8(32, 24, ij('um2'), X, 1), 0, /ImageJ unit “um2”/],
    ['ImageJ umol', tiff8(32, 24, ij('umol'), X, 1), 0, /ImageJ unit “umol”/],
    ['ImageJ microinch', tiff8(32, 24, ij('microinch'), 0.1, 1), 0, /ImageJ unit “microinch”/],
    // still read
    ['ImageJ um', tiff8(32, 24, ij('um'), X, 1), 0.065, /^$/],
    ['ImageJ \\u00B5m', tiff8(32, 24, ij('\\u00B5m'), X, 1), 0.065, /^$/],
    ['ImageJ micron', tiff8(32, 24, ij('micron'), X, 1), 0.065, /^$/],
    ['ImageJ mm', tiff8(32, 24, ij('mm'), X, 1), 65, /^$/],
    ['OME', tiff8(32, 24, '<OME><Image><Pixels PhysicalSizeX="0.25" PhysicalSizeXUnit="µm"/></Image></OME>', 118.11, 3), 0.25, /^$/],
  ];
  for (const [name, buf, um, unread] of cases) {
    const r = await page.evaluate(async b => { const d = await decodeTIFF(new Uint8Array(b)); return { um: d.umPerPx || 0, src: d.calibSource || '', unread: d.calibUnread || '' }; }, [...buf]);
    expect(r.um, name).toBeCloseTo(um, 4);
    expect(r.unread, name).toMatch(unread);
    if (!um) expect(r.src, name).toBe('');
  }
  expect(errors).toEqual([]);
});

// ── rev6-08: the letters Nature's rule set give way to the next journal's own, or to the author's ─
test('rev6-08: after Nature (a b c, 8 pt), PLOS, ASM, JBC and None give the author\'s upper-case letters back and say so; a size Nature set comes back under a journal with no size; a case chosen by hand under Nature stays', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await page.evaluate(async () => { for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 200; c.height = 150; const x = c.getContext('2d'); x.fillStyle = `rgb(${40 + i * 40},90,120)`; x.fillRect(0, 0, 200, 150);
    const src = c.toDataURL('image/png'); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, `p${i}.png`); res(); }; img.src = src; }); } render(); });
  const letters = () => page.evaluate(() => { render(); return { fmt: gv('label-format'), shown: figTextItems.filter(t => t.kind === 'panel').map(t => t.str).join(' '), pt: +gv('label-pt') }; });
  const journal = async v => { await page.locator('#target-journal').selectOption(v); await page.waitForTimeout(100); };
  expect((await letters()).fmt).toBe('ABC');
  for (const next of ['plos', 'asm', 'jbc', 'none']) {
    await journal('nature');
    expect((await letters()).shown, 'Nature').toBe('a b c d');
    await journal(next);
    const L = await letters();
    expect(L.fmt, next).toBe('ABC');
    expect(L.shown, next).toBe('A B C D');
    expect(await lastToast(page), next).toContain('your upper-case letters A B C again');
  }
  // the size Nature's rule set (8 pt) gives way to the one before it under ASM, which states none
  await journal('nature'); await journal('none');
  await page.evaluate(() => { const w = document.getElementById('export-width-mm'); w.value = '120'; w.dispatchEvent(new Event('change', { bubbles: true }));
    const l = document.getElementById('label-pt'); l.value = '11'; l.dispatchEvent(new Event('input', { bubbles: true })); l.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(200);
  expect((await letters()).pt).toBe(11);
  await journal('nature');
  expect((await letters()).pt).toBe(8);
  await journal('asm');
  expect((await letters()).pt).toBe(11);
  expect(await lastToast(page)).toContain('letters 11 pt again');
  // a case chosen by hand under Nature is the author's: PLOS keeps it
  await journal('nature');
  await page.locator('#label-format').selectOption('123');
  await journal('plos');
  expect((await letters()).fmt).toBe('123');
  // EMBO states upper-case: it sets it (and Nature after it sets lower-case again)
  await journal('nature'); await journal('embo');
  expect((await letters()).fmt).toBe('ABC');
  expect(errors).toEqual([]);
});

// ── rev6-09 / rev6-14: a fix the guard always takes back, or that can do nothing, is not offered again unchanged ─
const reportRow = (page, label) => page.evaluate((label) => { checkCompliance(); const r = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(r => r.querySelector('.c-label').textContent.trim() === label);
  const out = r ? { text: r.textContent.replace(/\s+/g, ' '), fixes: [...r.querySelectorAll('button')].map(b => b.textContent.trim()) } : null; const m = document.getElementById('info-modal-bg'); if (m) m.remove(); return out; }, label);
const pressFix = (page, label, btn) => page.evaluate(([label, btn]) => { checkCompliance(); const r = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(r => r.querySelector('.c-label').textContent.trim() === label);
  const b = r && [...r.querySelectorAll('button')].find(b => b.textContent.trim() === btn); if (!b) return false; b.click(); const m = document.getElementById('info-modal-bg'); if (m) m.remove(); render(); return true; }, [label, btn]);
test('rev6-09: at Nature\'s fixed width "Row labels horizontal" is taken back once, then the report offers "Row labels horizontal anyway" with its cost; pressing it writes them across in one undo step', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) { const c = document.createElement('canvas'); c.width = 600; c.height = 120; const x = c.getContext('2d'); x.fillStyle = '#ddd'; x.fillRect(0, 0, 600, 120); x.fillStyle = '#333'; for (let k = 0; k < 5; k++) x.fillRect(60 + k * 100, 50, 60, 12);
      const src = c.toDataURL('image/png'); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, `strip${i + 1}.png`); res(); }; img.src = src; }); }
    sv('cols', '1'); sv('panel-w', '400'); sv('panel-h', '80'); sc('show-row-labels', true); onLayoutChange(); setAxisLabels('row', ['IP: FLAG / blot: HA', 'IP: FLAG / blot: FLAG', 'Input / blot: tubulin']);
    applyPreset('nature'); sv('export-width-mm', '89'); _syncJournalFromControl(); render(); });
  let r = await reportRow(page, 'Text over text');
  expect(r.fixes).toEqual(['Row labels horizontal']);
  const u0 = await page.evaluate(() => undoStack.length);
  expect(await pressFix(page, 'Text over text', 'Row labels horizontal')).toBe(true);
  expect(await lastToast(page)).toContain('Not changed: “Row labels horizontal” would have left the figure worse — the pictures printed smaller');
  expect(await lastToast(page)).toContain('tick Arrange › Row labels horizontal yourself');
  expect(await page.evaluate(() => [gc('row-labels-horiz'), undoStack.length])).toEqual([false, u0]);
  r = await reportRow(page, 'Text over text');
  expect(r.fixes).toEqual(['Row labels horizontal anyway']);
  expect(r.text).toContain('written across, the row labels would leave the pictures printed smaller');
  expect(await pressFix(page, 'Text over text', 'Row labels horizontal anyway')).toBe(true);
  expect(await page.evaluate(() => [gc('row-labels-horiz'), undoStack.length])).toEqual([true, u0 + 1]);
  expect(await lastToast(page)).toMatch(/Row labels are written across now.* — the pictures print smaller \(.* → .* mm\)/);
  expect(await reportRow(page, 'Text over text')).toBe(null);
  // an edit offers the plain fix again
  await page.evaluate(() => undo());
  await page.evaluate(() => { pushUndo(); sv('panel-h', '82'); onLayoutChange(); render(); });
  expect((await reportRow(page, 'Text over text')).fixes).toEqual(['Row labels horizontal']);
  expect(errors).toEqual([]);
});
test('rev6-14: "Move tags to a clear corner" that finds no better corner is not offered again; the row says why and what to do', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = `rgb(${20 + i * 10},${20 + i * 12},${30 + i * 8})`; x.fillRect(0, 0, 400, 300);
      const src = c.toDataURL('image/png'); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, `GFP_field${i + 1}.png`); res(); }; img.src = src; }); }
    sv('cols', '2'); sv('panel-w', '220'); sv('panel-h', '110'); onLayoutChange();
    images.forEach(im => { im.umPerPx = 0.2; im.sbOn = true; im.sbUm = 10; im.tag = 'membrane dye FM4-64 + DAPI overlay'; });
    sc('sb-text', true); onLayoutChange(); render(); });
  let r = await reportRow(page, 'Text over text');
  expect(r.fixes).toEqual(['Move tags to a clear corner']);
  // the first press moves them to the best corner; the next finds none better
  expect(await pressFix(page, 'Text over text', 'Move tags to a clear corner')).toBe(true);
  expect(await lastToast(page)).toContain('Tags moved to the');
  expect((await reportRow(page, 'Text over text')).fixes).toEqual(['Move tags to a clear corner']);
  const u0 = await page.evaluate(() => undoStack.length);
  expect(await pressFix(page, 'Text over text', 'Move tags to a clear corner')).toBe(true);
  expect(await lastToast(page)).toContain('The tags stay where they are');
  expect(await page.evaluate(() => undoStack.length)).toBe(u0);
  r = await reportRow(page, 'Text over text');
  expect(r.fixes).toEqual([]);
  expect(r.text).toContain('“Move tags to a clear corner” found no corner with fewer overlaps that covers no scale bar: type a shorter tag');
  expect(errors).toEqual([]);
});

// ── rev6-10: two Auto insets on one picture take different corners; adding one never moves the first ─
test('rev6-10: two magnified insets on Auto take different corners, both clear of the scale bar; the first keeps its corner when the second is added, the same on every render', async ({ page }) => {
  const errors = await loadApp(page);
  const r = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#182028'; x.fillRect(0, 0, 800, 600); x.fillStyle = '#7c7'; x.fillRect(150, 150, 60, 40); x.fillStyle = '#c77'; x.fillRect(500, 200, 60, 40);
    const src = c.toDataURL(); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, 'field.png'); res(); }; img.src = src; });
    const im = images[0]; im.umPerPx = 0.1; im.sbOn = true; im.sbUm = 10; sc('sb-text', true); sv('panel-w', '500'); sv('panel-h', '375'); onLayoutChange(); render();
    const pb = panelBounds[0], W = canvasLogicalW, H = canvasLogicalH;
    const box = (fx, fy) => ({ type: 'inset', xf: (pb.x + pb.w * fx) / W, yf: (pb.y + pb.h * fy) / H, x2f: (pb.x + pb.w * (fx + 0.1)) / W, y2f: (pb.y + pb.h * (fy + 0.08)) / H, color: '#fff', width: 2, insetCorner: 'auto' });
    const g = a => { const G = _insetGeom(a, W, H); return { corner: G.corner, x: G.x, y: G.y, w: G.w, h: G.h }; };
    annotations.push(box(0.18, 0.24)); render(); const first = g(annotations[0]);
    annotations.push(box(0.62, 0.32)); render(); render();
    const both = annotations.map(g), again = []; for (let k = 0; k < 3; k++) { render(); again.push(annotations.map(a => _insetGeom(a, W, H).corner).join('/')); }
    return { first, both, again, sbDrawn: _scaleBarsNotDrawn().length };
  });
  const [a, b] = r.both;
  expect(a.corner).toBe(r.first.corner);
  expect(a.corner).not.toBe(b.corner);
  expect(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).toBe(false);
  expect(new Set(r.again).size).toBe(1);
  expect(r.sbDrawn).toBe(0);
  expect(errors).toEqual([]);
});

// ── rev6-20: an inset from a session older than the corner field stays bottom right ─
test('rev6-20: an inset saved with no corner field (builds before v3.6.1 drew it bottom right) opens bottom right, not on Auto', async ({ page }) => {
  const errors = await loadApp(page);
  const r = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; c.getContext('2d').fillRect(0, 0, 800, 600);
    const src = c.toDataURL(); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, 'field.png'); res(); }; img.src = src; });
    images[0].umPerPx = 0.1; images[0].sbOn = true; images[0].sbUm = 10; render();
    const pb = panelBounds[0], W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'inset', xf: (pb.x + pb.w * 0.2) / W, yf: (pb.y + pb.h * 0.2) / H, x2f: (pb.x + pb.w * 0.3) / W, y2f: (pb.y + pb.h * 0.3) / H, color: '#fff', width: 2 });
    const S = JSON.parse(JSON.stringify(serializeSession(true))); S.annotations.forEach(a => delete a.insetCorner);
    applySession(S, { origin: 'file' }); render();
    return { stored: annotations[0].insetCorner, corner: _insetGeom(annotations[0], canvasLogicalW, canvasLogicalH).corner };
  });
  expect(r).toEqual({ stored: 'br', corner: 'br' });
  expect(errors).toEqual([]);
});

// ── rev6-16: the heading size does not drift on save → open → save at a set printed width ─
test('rev6-16: a figure with row headings at a set printed width (120 mm) saves the same session after one and two round trips — the heading px size does not drift', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 400; c.height = 300; c.getContext('2d').fillRect(0, 0, 400, 300);
      const src = c.toDataURL(); await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, `f${i}.png`); res(); }; img.src = src; }); }
    sv('cols', '2'); sc('show-row-labels', true); sc('row-labels-horiz', true); onLayoutChange(); setAxisLabels('row', ['IP: FLAG', 'Input']);
    const w = document.getElementById('export-width-mm'); w.value = '120'; w.dispatchEvent(new Event('change', { bubbles: true }));
    const d = document.getElementById('export-dpi'); if (![...d.options].some(o => o.value === '150')) { const o = document.createElement('option'); o.value = '150'; o.textContent = '150'; d.appendChild(o); } d.value = '150';
    render(); });
  const save = () => page.evaluate(() => { render(); const s = JSON.parse(JSON.stringify(_withRawSave(() => serializeSession(true))));
    delete s.genTexts; delete s.captionText; delete s.methodsText; delete s.altText; delete s.savedAt; if (s.imageReuse) delete s.imageReuse.figUid; return JSON.stringify(s); });
  const open = s => page.evaluate(async s => { applySession(JSON.parse(s), { origin: 'file' }); await new Promise(r => setTimeout(r, 600)); render(); }, s);
  const s1 = await save(); await open(s1); const s2 = await save(); await open(s2); const s3 = await save();
  expect(s2).toBe(s1);
  expect(s3).toBe(s1);
  // a heading size typed in px (as a lab style or an older file sets it): its points follow it, and reopening keeps the px
  const ax = s => JSON.parse(s).style.axisFs;
  for (const px of ['31.88', '27.13', '19.37', '23.41', '17.07']) {
    await page.evaluate(px => { const e = document.getElementById('axis-fs'); e.value = px; e.dispatchEvent(new Event('input', { bubbles: true })); render(); render(); }, px);
    const a = await save(); expect(ax(a), px).toBe(px);
    await open(a); const b = await save(); expect(ax(b), px).toBe(px);
    await open(b); expect(await save(), px).toBe(b);
  }
  expect(errors).toEqual([]);
});

// ── rev6-05 / rev6-06 / rev6-15: Divide by after an autosave restore, on an older pairing, and an "except" pick that still sums two bands ─
const { ipHA, ipFLAG, tif, analysePair } = require('./fixtures/rev6/coip');
const t8 = (name, im) => { const px = im.px; // the same strip as an 8-bit TIFF
  const W = 760, H = im.H, tags = [[256, 3, 1, W], [257, 3, 1, H], [258, 3, 1, 8], [259, 3, 1, 1], [262, 3, 1, 1], [273, 4, 1, 'DATA'], [277, 3, 1, 1], [278, 3, 1, H], [279, 4, 1, W * H]];
  const ifd = 8, off = ifd + 2 + tags.length * 12 + 4, buf = Buffer.alloc(off + W * H);
  buf.write('II', 0, 'latin1'); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(tags.length, ifd);
  tags.forEach(([t, ty, c, v], k) => { const o = ifd + 2 + k * 12; buf.writeUInt16LE(t, o); buf.writeUInt16LE(ty, o + 2); buf.writeUInt32LE(c, o + 4); const val = v === 'DATA' ? off : v; if (ty === 3) buf.writeUInt16LE(val, o + 8); else buf.writeUInt32LE(val, o + 8); });
  for (let i = 0; i < px.length; i++) buf[off + i] = Math.min(255, Math.round(px[i] / 110)); return { name, mimeType: 'image/tiff', buffer: buf }; };
async function coipPair(page, make) {
  await page.setInputFiles('#file-input', [make('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1)), make('rep1_IP-antiFLAG_blot-FLAG.tif', ipFLAG(1))]);
  await page.waitForFunction(() => images.filter(Boolean).length === 2 && images.every(im => im.img && im.img.complete), null, { timeout: 150000 });
  await analysePair(page, 0, 1);
  await page.evaluate(() => openGelAnalysis(0));
  await page.selectOption('#gel-lc-mode', 'target'); await page.selectOption('#gel-lc', '1');
  await page.evaluate(() => chartFromDensitometry(0));
}
const lcMenu = page => page.locator('#gel-lc-band option').evaluateAll(os => os.map(o => [o.value, o.textContent]));
const densRow = page => page.evaluate(() => { checkCompliance(); const t = [...document.querySelectorAll('.compliance-row')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).find(t => /Charts from densitometry/.test(t)) || '';
  const m = document.getElementById('info-modal-bg'); if (m) m.remove(); return t; });
test('rev6-05: a 16-bit co-IP restored from the autosave (pictures, no native samples) takes a Divide by pick; a refused pick leaves the menu on the choice in force', async ({ page }) => {
  test.setTimeout(240000);
  const errors = await loadApp(page);
  await coipPair(page, tif);
  const S = await page.evaluate(() => JSON.stringify(serializeSession(true)));      // as autosaveNow writes it
  await page.evaluate(S => applySession(JSON.parse(S), { origin: 'file' }), S);
  await page.waitForFunction(() => { const P = images.filter(p => p && !p.type); return P.length === 2 && P.every(im => im.img && im.img.complete); });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => images.filter(p => p && !p.type).map(im => !!im.raw))).toEqual([false, false]);
  expect(await densRow(page)).toMatch(/✗.*pick the band to divide by under Divide by/);
  await page.evaluate(() => openGelAnalysis(0));
  const opts = await lcMenu(page), igg = opts.find(([v]) => /^x:0\.7/.test(v));
  expect(igg).toBeTruthy();
  await page.selectOption('#gel-lc-band', igg[0]);
  expect(await page.evaluate(() => images[0].gelAnalysis.loading.pick.kind)).toBe('except');
  expect(await densRow(page)).not.toMatch(/✗/);
  const rows = await page.evaluate(() => images.find(p => p && p.type === 'chart').chart.data.rows.map(r => r[1]));
  // rows: EV, WT (1), ΔPDZ, K212A, IgG — truth 0.12 and 0.55 relative to WT
  expect(rows[1]).toBe(1);
  expect(rows[2]).toBeGreaterThan(0.12 * 0.85); expect(rows[2]).toBeLessThan(0.12 * 1.15);
  expect(rows[3]).toBeGreaterThan(0.55 * 0.85); expect(rows[3]).toBeLessThan(0.55 * 1.15);
  // a pick the app refuses: the menu goes back to the choice in force
  await page.evaluate(() => { openGelAnalysis(0); window.__lf = _gelLoadingFrom; _gelLoadingFrom = () => ({ error: 'refused for the test' }); });
  await page.selectOption('#gel-lc-band', 'sum');
  expect(await page.locator('#gel-lc-band').inputValue()).toBe(igg[0]);
  await page.evaluate(() => { _gelLoadingFrom = window.__lf; });
  expect(errors).toEqual([]);
});
test('rev6-06 / rev6-15: an older 8-bit pairing lists the other blot\'s bands under Divide by straight away; "every band except" a band that leaves two others summed in a lane is flagged, the IgG pick is not', async ({ page }) => {
  test.setTimeout(240000);
  const errors = await loadApp(page);
  await coipPair(page, t8);
  // as an older build saved it: the pairing has no band places
  const S = await page.evaluate(() => { const s = JSON.parse(JSON.stringify(serializeSession(true))); const L = s.images[0].gelAnalysis.loading;
    delete L.sites; L.lanes.forEach(l => { delete l.sites; delete l.hit; }); return JSON.stringify(s); });
  await page.evaluate(S => applySession(JSON.parse(S), { origin: 'file' }), S);
  await page.waitForFunction(() => { const P = images.filter(p => p && !p.type); return P.length === 2 && P.every(im => im.img && im.img.complete); });
  await page.waitForTimeout(500);
  await page.evaluate(() => openGelAnalysis(0));
  const opts = await lcMenu(page);
  expect(opts.filter(([v]) => /^b:/.test(v)).length).toBeGreaterThanOrEqual(3);
  expect(opts.some(([v]) => /^x:0\.7/.test(v))).toBe(true);
  // every band except the bait at Rf 0.34: lane 4 (ΔPDZ, its bait at another size) still sums two bands
  const bait = opts.find(([v, t]) => /^x:/.test(v) && /lanes 3 and 5/.test(t));
  expect(bait).toBeTruthy();
  await page.selectOption('#gel-lc-band', bait[0]);
  const warn = await page.evaluate(() => _gelLoadPickWarn(images[0].gelAnalysis));
  expect(warn).toMatch(/lane 4 still holds bands at 2 other places .* so it is divided by their sum while other lanes are divided by one band/);
  expect(await page.evaluate(() => _chartSourceState(images.find(p => p && p.type === 'chart')).state)).toBe('check');
  expect(await densRow(page)).toMatch(/[✗⚠]/);
  // the IgG heavy chain left out: one band per lane, settled
  await page.evaluate(() => openGelAnalysis(0));
  const igg = (await lcMenu(page)).find(([v]) => /^x:0\.7/.test(v));
  await page.selectOption('#gel-lc-band', igg[0]);
  expect(await page.evaluate(() => _gelLoadPickWarn(images[0].gelAnalysis))).toBe('');
  expect(await page.evaluate(() => _chartSourceState(images.find(p => p && p.type === 'chart')).state)).toBe('linked');
  expect(errors).toEqual([]);
});

// ── rev6-13: a table guessed as paired has a one-click "Not paired"; a "Name" header alone is not an ID ─
test('rev6-13: Mouse 1…4 under WT and KO is drawn paired with a "Not paired" button on the import toast (in the dialog, and on a drop with pictures, one undo step); genes under a "Name" header are the groups, not replicate IDs', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  const csv = Buffer.from('Mouse,WT,KO\nMouse 1,10,3\nMouse 2,12,4\nMouse 3,9,2\nMouse 4,11,5\n');
  await addBytes(page, [[csv, 'mice.csv']]);
  await expect(modal(page)).toBeVisible();
  expect(await page.evaluate(() => _chartPaired(_chartDraft))).toBe(true);
  await page.locator('#toast').getByRole('button', { name: 'Not paired' }).click();
  expect(await page.evaluate(() => [_chartDraft.mapping.paired, gc('chart-paired')])).toEqual([false, false]);
  await apply(page);
  expect(await page.evaluate(() => images.find(p => p && p.type === 'chart').chart.mapping.paired)).toBe(false);
  // dropped with a picture: no dialog, the toast acts on the chart, one undo step
  await page.evaluate(() => { images.length = 0; render(); });
  await addBytes(page, [[null, 'field.png', 'image/png'], [csv, 'mice.csv']]);
  await page.waitForFunction(() => images.some(p => p && p.type === 'chart'));
  const isPaired = () => page.evaluate(() => _chartPaired(images.find(p => p && p.type === 'chart').chart));
  expect(await isPaired()).toBe(true);
  const u0 = await page.evaluate(() => undoStack.length);
  await page.locator('#toast').getByRole('button', { name: 'Not paired' }).click();
  expect(await isPaired()).toBe(false);
  expect(await page.evaluate(() => undoStack.length)).toBe(u0 + 1);
  await page.evaluate(() => undo());
  expect(await isPaired()).toBe(true);
  // genes under "Name", a pathway column: each gene is its own bar, not averaged per pathway
  await page.evaluate(() => { images.length = 0; render(); });
  await addBytes(page, [[Buffer.from('Name,Pathway,log2FC\nrecA,SOS,3.1\nlexA,SOS,2.2\nsulA,SOS,4.0\nompF,porin,-1.2\nompC,porin,0.4\nlamB,porin,-0.3\n'), 'genes.csv']]);
  await expect(modal(page)).toBeVisible();
  const g = await page.evaluate(() => { const c = _chartDraft.data.columns, m = _chartDraft.mapping; return { x: c[m.xCol ?? 0], ids: (m.idCols || []).map(i => c[i]) }; });
  expect(g.ids).not.toContain('Name');
  expect(errors).toEqual([]);
});
