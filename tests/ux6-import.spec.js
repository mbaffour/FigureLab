// @ts-check
// Usability round 6 — reading data files: a BMG MARS plate-reader export, a FlowJo table
// with Mean/SD rows, a Gen5 ELISA plate layout, per-mouse and per-cell long tables, NA and
// n.d. cells, paired before–after values, a vehicle dose on a log x axis, a Windows-1252
// CSV from Excel, Esc in the Chart dialog, and GenBank genes with only a locus tag. Each
// test follows a tester's finding (phage6-NN, charts6-NN, newcomer6-NN, fluor6-08,
// freeform6-12) with the testers' own files (tests/fixtures/ux6-import), through the
// app's own controls, and checks what the chart draws and what the toast, status line,
// caption and source data say. Each fails on the build they tested (7599310).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const FX = path.join(__dirname, 'fixtures', 'ux6-import');
const bytes = f => [...fs.readFileSync(path.join(FX, f))];
const modal = page => page.locator('#chart-modal');
const status = page => modal(page).locator('#chart-delim-info');
const apply = async page => { await modal(page).getByRole('button', { name: 'Apply', exact: true }).click(); await expect(modal(page)).toBeHidden(); };
const ZIP = `
  window.__zip = async (bytes) => {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
    let p = 0;
    while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) {
      const size = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl));
      const at = p + 30 + nl + el, raw = bytes.subarray(at, at + size);
      out.push({ name, data: (dv.getUint16(p + 8, true) === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw) });
      p = at + size;
    }
    return out;
  };
  window.__pkg = async () => { const z = await _captureDownload(() => exportSubmissionPackage()); const files = {};
    (await __zip(z.data)).forEach(e => { files[e.name] = /\\.(png|tiff?|pdf)$/i.test(e.name) ? '(binary)' : new TextDecoder().decode(e.data); }); return files; };
`;
const pkg = page => page.evaluate(() => __pkg());
const sourceData = async page => Object.entries(await pkg(page)).filter(([k]) => k.startsWith('source-data/')).map(([, v]) => v).join('\n');
// Every toast the app shows, in order.
const TOASTS = `window.__toasts = []; { const o = window.toast; window.toast = (m, k) => { window.__toasts.push(String(m)); return o(m, k); }; }`;
const lastToast = page => page.evaluate(() => window.__toasts[window.__toasts.length - 1] || '');
// Add the tester's file, as its bytes, through the app's own file path (as a drop does).
async function add(page, file, { withImage = false, expectChart = true } = {}) {
  const n0 = await page.evaluate(() => images.filter(p => p && (p.type === 'chart' || p.type === 'genemap')).length);
  await page.evaluate(async ([b, name, img]) => {
    const files = [new File([new Uint8Array(b)], name, { type: /\.(gb|gbk)$/.test(name) ? '' : 'text/csv' })];
    if (img) { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 30, 20);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')); files.unshift(new File([blob], 'HE_P03_control_20x.png', { type: 'image/png' })); }
    await addFiles(files);
  }, [bytes(file), file, withImage]);
  if (expectChart) await page.waitForFunction(n0 => images.filter(p => p && (p.type === 'chart' || p.type === 'genemap')).length > n0, n0);
}
const chart = (page, k = -1) => page.evaluate(k => { const L = images.filter(p => p && p.type === 'chart'); const el = L[k < 0 ? L.length + k : k]; el._chartKey = ''; el._chartStat = null;
  const ch = el.chart, c = ch.data.columns; return { kind: ch.kind, x: c[ch.mapping.xCol ?? 0], y: (ch.mapping.yCols || []).map(i => c[i]), series: ch.mapping.seriesCol == null ? null : c[ch.mapping.seriesCol], layout: ch.mapping.layout, wells: ch.mapping.wells || null, paired: !!ch.mapping.paired, cols: c, rows: ch.data.rows.length, name: el.name, ytitle: ch.axes.y.title, xtitle: ch.axes.x.title }; }, k);
const caption = page => page.evaluate(() => { images.forEach(p => { if (p && p.type === 'chart') { p._chartKey = ''; p._chartStat = null; } }); render(); return _captionText(); });
const plotted = (page, k = -1) => page.evaluate(k => { const L = images.filter(p => p && p.type === 'chart'); const el = L[k < 0 ? L.length + k : k]; el._chartKey = ''; el._chartStat = null; return _chartPlotted(el).rows; }, k);

// ── phage6-01 (hard): a BMG CLARIOstar MARS table export, as the reader wrote it ─────────
test('phage6-01: a BMG MARS export (settings lines, wells down the rows, Content, "1 h 15 min") is read as a line of every well against time, grouped by Content; the blank is one click away and the means match the truth', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS); await page.evaluate(ZIP);
  await add(page, 'Odo3_KP01_lysis_CLARIOstar_20261117.csv');
  await expect(modal(page)).toBeVisible();
  const c = await chart(page);
  expect(c.kind).toBe('line');
  expect(c.x).toBe('Time (h)');
  expect(c.y).toEqual(['A01', 'A02', 'A03', 'B01', 'B02', 'B03', 'C01', 'C02', 'C03', 'D01', 'D02', 'D03', 'E01', 'E02', 'E03']);
  expect(c.rows).toBe(49);
  expect(c.wells).toEqual({ by: 'content', blank: null });
  expect(c.ytitle).toBe('Absorbance (600 nm)');
  const t = await lastToast(page);
  expect(t).toContain('line chart of 15 columns against Time (h)');
  expect(t).toContain('a BMG MARS table export; 11 instrument lines above the table skipped');
  expect(t).toContain('the wells ran down the rows: turned to one column per well');
  await expect(status(page)).toContainText('read as time, in hours');
  // the Plate wells row offers the Content groups and the blank
  await expect(modal(page).locator('#chart-wells-wrap')).toBeVisible();
  await expect(modal(page).locator('#chart-wells-by')).toHaveValue('content');
  await modal(page).locator('#chart-wells-blank').selectOption({ label: 'subtract Blank B' });
  await apply(page);
  // every blank-subtracted mean against the truth (times in minutes in the truth file)
  const T = JSON.parse(fs.readFileSync(path.join(FX, 'bmg_truth.json'), 'utf8'));
  const P = await plotted(page);
  let checked = 0;
  for (const [g, G] of Object.entries(T.groups)) {
    const rows = P.filter(r => r.skey === g).sort((a, b) => a.x - b.x);
    expect(rows.length).toBe(T.times_min.length);
    rows.forEach((r, i) => { expect(r.x * 60).toBeCloseTo(T.times_min[i], 6); expect(r.n).toBe(3); expect(r.mean).toBeCloseTo(G.mean[i], 5); checked++; });
  }
  expect(checked).toBe(196);
  const cap = await caption(page);
  expect(cap).toContain('Replicate wells averaged by the Content the reader file gives them; blank-subtracted: the mean of A01, A02, A03');
  // the data box read back on Apply is the same table: not "edited"
  expect(cap).toContain('Data from Odo3_KP01_lysis_CLARIOstar_20261117.csv.');
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await apply(page);
  expect(await caption(page)).not.toContain('edited in FigureLab');
  const csv = await sourceData(page);
  expect(csv).toContain('# Plate wells: replicate wells averaged by the Content');
  // the same file without the settings lines reads the same
  await add(page, 'Odo3_KP01_lysis_CLARIOstar_noheader.csv');
  const c2 = await chart(page);
  expect([c2.kind, c2.x, c2.y.length, c2.rows]).toEqual(['line', 'Time (h)', 15, 49]);
  expect(errors).toEqual([]);
});

// ── phage6-02: ⇄ Replace from file… guesses afresh as a fresh add does ─────────────────
test('phage6-02: ⇄ Replace from file… with a plate export re-detects it — Line, Plate wells row — as adding the file does', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await add(page, 'cytokines_missing_values.csv');
  expect((await chart(page)).kind).toBe('groupedBar');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), modal(page).getByRole('button', { name: '⇄ Replace from file…' }).click()]);
  await chooser.setFiles(path.join(FX, 'Odo3_KP01_lysis_transposed_min_A1.csv'));
  await expect(status(page)).toContainText('Odo3_KP01_lysis_transposed_min_A1.csv');
  await expect(modal(page).locator('#chart-kind')).toHaveValue('line');
  await expect(modal(page).locator('#chart-wells-wrap')).toBeVisible();
  await expect(modal(page).locator('#chart-wells-lbl')).toHaveText('Plate wells (15: A1–E3)');
  expect(await lastToast(page)).toContain('new columns: guessed afresh as a line chart of 15 columns against Time (min)');
  await apply(page);
  const c = await chart(page);
  expect([c.kind, c.x, c.y.length]).toEqual(['line', 'Time (min)', 15]);
  // charts6-15: the panel takes the new file's name, in Images and PANEL_HISTORY
  expect(c.name).toBe('Odo3_KP01_lysis_transposed_min_A1.csv');
  await expect(page.locator('#img-list')).toContainText('Odo3_KP01_lysis_transposed_min_A1.csv');
  expect(errors).toEqual([]);
});

// ── charts6-15: provenance after ⇄ Replace from file ───────────────────────────────────
test('charts6-15: after ⇄ Replace from file… the Images row, figure-metadata.csv and PANEL_HISTORY name the new file', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'FlowJo_spleen_CD4_Treg_table.csv'); await apply(page);
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), modal(page).getByRole('button', { name: '⇄ Replace from file…' }).click()]);
  await chooser.setFiles(path.join(FX, 'FlowJo_spleen_CD4_Treg_table_v2.csv'));
  await expect(status(page)).toContainText('_v2.csv');
  await apply(page);
  const files = await pkg(page);
  const meta = Object.entries(files).find(([k]) => /figure-metadata\.csv$/.test(k))[1];
  const hist = Object.entries(files).find(([k]) => /PANEL_HISTORY/.test(k))[1];
  expect(meta).toContain('FlowJo_spleen_CD4_Treg_table_v2.csv');
  expect(meta).not.toMatch(/FlowJo_spleen_CD4_Treg_table\.csv/);
  expect(hist).toMatch(/source: FlowJo_spleen_CD4_Treg_table_v2\.csv/);
  await expect(page.locator('#img-list')).toContainText('FlowJo_spleen_CD4_Treg_table_v2.csv');
  expect(errors).toEqual([]);
});

// ── newcomer6-01 (hard) + newcomer6-02: a clinical long table from Excel (Spanish) ──────
test('newcomer6-01/02: grosor_epidermico.csv (Windows-1252, semicolons, an age column) with a picture is a bar of thickness by group, age named to tick, accents read', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS); await page.evaluate(ZIP);
  await add(page, 'grosor_epidermico.csv', { withImage: true });
  const c = await chart(page);
  expect(c.kind).toBe('bar');
  expect(c.x).toBe('Grupo');
  expect(c.y).toEqual(['Grosor epidérmico (µm)']);
  expect(c.cols).toEqual(['Grupo', 'Paciente', 'Grosor epidérmico (µm)', 'Edad (años)']);
  const t = await page.evaluate(() => window.__toasts.find(m => /added to the grid as panels/.test(m)) || '');
  expect(t).toContain('bar chart of Grosor epidérmico (µm) by Grupo (also in the file: Edad (años) — tick it under Y columns to chart it)');
  expect(t).not.toContain('�');
  // the dialog's status line says how the file was read and what was left out
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await expect(status(page)).toContainText('not UTF-8: read as Windows-1252');
  await expect(status(page)).toContainText('also in the file: Edad (años) — not plotted');
  // X column changed: an X title naming the old X column goes with it (the tester's line
  // chart had X = Grosor titled "Grosor epidérmico (µm)"); a title of one's own stays
  await modal(page).locator('#chart-kind').selectOption('line');
  await modal(page).locator('#chart-xcol').selectOption({ label: 'Grosor epidérmico (µm)' });
  await modal(page).locator('#chart-xtitle').fill('Grosor epidérmico (µm)');
  await modal(page).locator('#chart-kind').selectOption('bar');
  await modal(page).locator('#chart-xcol').selectOption({ label: 'Grupo' });
  await expect(modal(page).locator('#chart-xtitle')).toHaveValue('');
  await modal(page).locator('#chart-xtitle').fill('Patient group');
  await modal(page).locator('#chart-xcol').selectOption({ label: 'Paciente' });
  await expect(modal(page).locator('#chart-xtitle')).toHaveValue('Patient group');
  await modal(page).locator('#chart-xcol').selectOption({ label: 'Grupo' });
  await apply(page);
  const csv = await sourceData(page);
  expect(csv).toContain('Grupo,Paciente,Grosor epidérmico (µm),Edad (años)');
  expect(csv).not.toContain('�');
  expect(await caption(page)).toContain('Bar chart of Grosor epidérmico (µm) against Patient group for Control, Psoriasis leve');
  expect(errors).toEqual([]);
});

// ── newcomer6-07: a CSV alone — the toast says what it drew ───────────────────────────
test('newcomer6-07: a CSV dropped alone says what chart it drew, as a drop with pictures does', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await add(page, 'ELISA_IL6_concentrations.csv');
  expect(await lastToast(page)).toMatch(/^Imported 16 rows from ELISA_IL6_concentrations\.csv — chart panel A in the grid: grouped bar chart of IL6_pg_ml by genotype and stimulus/);
  expect(errors).toEqual([]);
});

// ── newcomer6-03: Esc in the Chart dialog asks before throwing edits away ─────────────
test('newcomer6-03: Esc with unapplied changes asks Apply / Discard; Esc again goes back; unchanged, Esc just closes', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'ELISA_IL6_concentrations.csv'); await apply(page);
  const open = () => page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  const confirm = page.locator('#confirm-modal-bg');
  // nothing changed: Esc closes at once
  await open(); await expect(modal(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal(page)).toBeHidden(); await expect(confirm).toHaveCount(0);
  // a change: Esc asks
  await open();
  await modal(page).locator('#chart-kind').selectOption('beeswarm');
  await modal(page).locator('#chart-ytitle').fill('IL-6 (pg/mL)');
  await page.keyboard.press('Escape');
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText('Apply your changes to chart A?');
  // Esc on the question: back to the dialog, the edits still there
  await page.keyboard.press('Escape');
  await expect(confirm).toHaveCount(0);
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).locator('#chart-ytitle')).toHaveValue('IL-6 (pg/mL)');
  // × asks too; Apply keeps them
  await modal(page).getByRole('button', { name: 'Close' }).click();
  await confirm.getByRole('button', { name: 'Apply' }).click();
  await expect(modal(page)).toBeHidden();
  let c = await chart(page);
  expect([c.kind, c.ytitle]).toEqual(['beeswarm', 'IL-6 (pg/mL)']);
  // Discard drops them
  await open(); await modal(page).locator('#chart-kind').selectOption('bar');
  await page.keyboard.press('Escape');
  await confirm.getByRole('button', { name: 'Discard' }).click();
  await expect(modal(page)).toBeHidden();
  c = await chart(page);
  expect(c.kind).toBe('beeswarm');
  // the Apply button stays in view at the dialog's foot
  await open();
  await expect(modal(page).getByRole('button', { name: 'Apply', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

// ── fluor6-08: a per-cell long table is a dot plot by condition, not a line against cell ─
test('fluor6-08: condition, replicate, cell, length_um is a dot plot of length by condition; the cell number is an index', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'cell_length_um.csv');
  const c = await chart(page);
  expect([c.kind, c.x, c.y, c.series]).toEqual(['beeswarm', 'condition', ['length_um'], null]);
  const P = await plotted(page);
  expect(P.map(r => [r.x, r.n])).toEqual([['untreated', 137], ['cephalexin', 127]]);
  await expect(status(page)).not.toContainText('not used');
  expect(errors).toEqual([]);
});

// ── charts6-01: FlowJo table: Mean/SD rows left out; samples grouped by name in one click ─
test('charts6-01: a FlowJo table export leaves out its Mean and SD rows and says so; "Group samples by name" pools WT and KO', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await add(page, 'FlowJo_spleen_CD4_Treg_table.csv');
  const c = await chart(page);
  expect(c.rows).toBe(8);
  expect(await lastToast(page)).toContain('2 summary rows below the samples (Mean, SD) left out');
  await expect(status(page)).toContainText('2 summary rows below the samples (Mean, SD) left out');
  let P = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); return _chartPlotted({ ...el, chart: _chartDraft }).rows.map(r => r.x); });
  expect(P).not.toContain('Mean'); expect(P).not.toContain('SD');
  const btn = modal(page).getByRole('button', { name: /Group samples by name: WT \(4\), KO \(4\)/ });
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(modal(page).locator('#chart-merge-note')).toContainText('WT: Spleen_WT_1.fcs, Spleen_WT_2.fcs, Spleen_WT_3.fcs, Spleen_WT_4.fcs (n = 4)');
  await apply(page);
  const rows = await plotted(page);
  const treg = rows.filter(r => /Foxp3/.test(r.skey));
  expect(treg.map(r => [r.x, r.n])).toEqual([['WT', 4], ['KO', 4]]);
  expect(treg[0].mean).toBeCloseTo((11.75 + 12.01 + 11.93 + 11.24) / 4, 6);
  expect(errors).toEqual([]);
});

// ── charts6-02: a Gen5 ELISA endpoint plate is said to be a plate, not drawn ──────────
test('charts6-02: a BioTek Gen5 endpoint export (96-well grid + standard curve) is named a plate layout — no bar chart of the header lines', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  await add(page, 'ELISA_IL6_plate1_Gen5.csv', { expectChart: false });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => images.filter(p => p && p.type === 'chart').length)).toBe(0);
  const t = await lastToast(page);
  // (feat-fits: the plate is no longer turned away — the Plate dialog opens on it, and still
  // nothing is charted from the header lines; tests/feat-fits.spec.js follows it from there)
  expect(t).toContain('is a plate from BioTek Gen5 (rows A–H × columns 1–12, read 450)');
  expect(t).toContain('mark the blanks and samples in the Plate dialog');
  await expect(page.locator('#elisa-modal')).toBeVisible();
  expect(errors).toEqual([]);
});

// ── charts6-03: a per-replicate ID column is not the x ─────────────────────────────────
test('charts6-03: sample/mouse ID columns are not X: ELISA by genotype and stimulus, no "not used" warning for the IDs', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'ELISA_IL6_concentrations.csv');
  const c = await chart(page);
  expect([c.kind, c.x, c.series, c.y]).toEqual(['groupedBar', 'genotype', 'stimulus', ['IL6_pg_ml']]);
  await expect(status(page)).not.toContainText('not used');
  const P = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); return _chartPlotted(el).rows.map(r => [r.x, r.skey, r.n]); });
  expect(P).toContainEqual(['WT', 'unstim', 4]); expect(P).toContainEqual(['KO', 'LPS', 4]);
  expect(errors).toEqual([]);
});

// ── charts6-04: NA, n.d., blanks are missing values: the columns are values, and it is said ─
test('charts6-04: NA, n.d. and blank cells: the value columns are guessed, the missing cells counted in the status line, caption and source data', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'cytokines_missing_values.csv');
  const c = await chart(page);
  expect([c.x, c.y]).toEqual(['genotype', ['IFNg_pg_ml', 'IL17A_pg_ml']]);
  await expect(status(page)).toContainText('6 missing values (2 blank, 2 NA, 2 n.d.) left out — not counted as 0');
  await apply(page);
  const P = await plotted(page);
  const n = (x, s) => P.find(r => r.x === x && r.skey === s).n;
  expect([n('WT', 'IFNg_pg_ml'), n('WT', 'IL17A_pg_ml'), n('KO', 'IFNg_pg_ml'), n('KO', 'IL17A_pg_ml')]).toEqual([4, 3, 4, 3]);
  const cap = await caption(page);
  expect(cap).toContain('6 missing values (2 blank, 2 NA, 2 n.d.) left out — not counted as 0; n.d. (often below detection) is left out, not drawn at 0; n counts only the values given.');
  expect(await sourceData(page)).toContain('# Missing: 6 missing values (2 blank, 2 NA, 2 n.d.) left out');
  expect(errors).toEqual([]);
});

// ── charts6-05: paired (before–after) values joined by a line per donor ─────────────────
test('charts6-05: donor × condition is guessed a paired dot plot — each donor\'s two values joined — and the caption and source data say so', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'PBMC_IFNg_CD8_paired.csv');
  const c = await chart(page);
  expect([c.kind, c.layout, c.paired, c.y]).toEqual(['beeswarm', 'columns', true, ['Unstimulated', 'anti-CD3/CD28']]);
  await expect(modal(page).locator('#chart-paired')).toBeVisible();
  await expect(modal(page).locator('#chart-paired')).toBeChecked();
  await apply(page);
  const joins = () => page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); el._chartKey = ''; el._chartStat = null; const L = [];
    _chartDraw(el, { rect() {}, poly() {}, circle() {}, text() {}, line(x1, y1, x2, y2, c) { if (c === '#8a8a8a') L.push([x1, y1, x2, y2]); } }); return L; });
  const L = await joins();
  expect(L.length).toBe(6);
  expect(L.every(([x1, , x2]) => x2 > x1)).toBe(true);
  // the higher value after stimulation for every donor: every line rises (y down on screen)
  expect(L.every(([, y1, , y2]) => y2 < y1)).toBe(true);
  expect(await caption(page)).toContain('Lines join the values of each donor (paired).');
  expect(await sourceData(page)).toContain('# Paired: each row is one donor; its values in the 2 group columns are joined by a line');
  // unticking the box draws the two groups without the lines
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).locator('#chart-paired').uncheck();
  await apply(page);
  expect((await joins()).length).toBe(0);
  expect(errors).toEqual([]);
});

// ── charts6-06: a 0-nM dose on log X: said in the caption and the source data ──────────
test('charts6-06: log X with a vehicle (0 nM) row — the caption says the x axis is logarithmic and that the x = 0 values are left out; so do the source data', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'IL2_release_antiPD1_dose.csv');
  await modal(page).locator('#chart-xlog').check();
  await apply(page);
  const cap = await caption(page);
  expect(cap).toContain(', x axis on a log scale');
  expect(cap).toContain('3 values at x ≤ 0 (x = 0) are left out of the plot — a log x axis has no place for them.');
  const csv = await sourceData(page);
  expect(csv).toContain('# Log X axis: 3 values at x ≤ 0 (x = 0) are left out of the plot');
  expect(csv).toContain('X axis log10');
  expect(errors).toEqual([]);
});

// ── ISSUES (round 5): the log-axis floor is written one way ─────────────────────────────
test('ISSUES r5: the log-axis floor is written the same way on the chart and in the caption', async ({ page }) => {
  const errors = await loadApp(page);
  // the charts guide's kill curve (R5.4): the note read "(10¹)", the caption "(10)"
  const T = fs.readFileSync(path.join(__dirname, 'fixtures', 'ux5', 'timekill_zeros.csv'), 'utf8');
  await page.evaluate(T => addFiles([new File([T], 'timekill_zeros.csv', { type: 'text/csv' })]), T);
  await expect(modal(page)).toBeVisible();
  await modal(page).locator('#chart-ylog').check();
  await apply(page);
  const note = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); el._chartKey = ''; const T = [];
    _chartDraw(el, { rect() {}, poly() {}, line() {}, circle() {}, text(t) { T.push(String(t)); } }); return T.find(t => /axis floor/.test(t)) || ''; });
  const cap = await caption(page);
  const a = /axis floor \(([^)]+)\)/.exec(note)[1], b = /axis floor \(([^)]+)\)/.exec(cap)[1];
  expect(a).toBe(b);
  expect(errors).toEqual([]);
});

// ── freeform6-12 + phage6-05: GenBank genes with only a locus tag ────────────────────────
test('freeform6-12: genes with only /locus_tag and /product="hypothetical protein" are labelled by their locus tags', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'vps_I_cluster_hypothetical.gb');
  const names = await page.evaluate(() => images.find(p => p && p.type === 'genemap').map.features.map(f => f.name));
  expect(names).toContain('VC0919'); expect(names).toContain('VC0922');
  expect(names).not.toContain('hypothetical protein');
  expect(names).toContain('vpsU');
  const cap = await page.evaluate(() => _dataCaption(images.find(p => p && p.type === 'genemap')));
  expect(cap).not.toContain('hypothetical protein');
  expect(errors).toEqual([]);
});

test('phage6-05: a RefSeq contig — informative products kept, hypothetical ones by locus tag, the prophage by its mobile_element_type, and Label features by › locus tag relabels all', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'KP01_contig4_prophage_PKO1.gbk');
  const gm = page.locator('#genemap-modal');
  await expect(gm).toBeVisible();
  const feats = () => page.evaluate(() => images.find(p => p && p.type === 'genemap').map.features);
  let F = await feats();
  const at = s => F.find(f => f.start === s);
  expect(at(61204).name).toBe('prophage PKO1');
  expect(at(61384).name).toBe('int');                                        // /gene
  expect(at(63068).name).toBe('KPO_RS12225');                                // hypothetical → locus tag
  expect(F.filter(f => f.name === 'hypothetical protein').length).toBe(0);
  expect(F.some(f => /tape measure/.test(f.name))).toBe(true);               // an informative product stays
  await expect(gm.locator('#gm-labelby-wrap')).toBeVisible();
  await gm.locator('#gm-labelby').selectOption('locus');
  await gm.getByRole('button', { name: 'Apply' }).click();
  F = await feats();
  const genes = F.filter(f => f.type === 'cds');
  expect(genes.length).toBeGreaterThan(100);
  expect(genes.every(f => /^KPO_RS\d+$/.test(f.name))).toBe(true);
  expect(await page.evaluate(() => images.find(p => p && p.type === 'genemap').map.style.labelBy)).toBe('locus');
  expect(errors).toEqual([]);
});

// ── phage6-01, other MARS layouts: split Well Row / Well Col, times in seconds, a second block ─
test('phage6-01 (MARS variants): "Well Row, Well Col", a numeric "Time [s]" row and a second block beside the first — the first block read, the second said', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(TOASTS);
  const rowsOf = ['A', 'B', 'C'], n = 8;
  const head = ['Well Row', 'Well Col', 'Content', ...Array.from({ length: n }, (_, i) => `Raw Data (600) ${i + 1}`), ...Array.from({ length: n }, (_, i) => `Blank corrected based on Raw Data (600) ${i + 1}`)];
  const time = ['', '', 'Time [s]', ...Array.from({ length: n }, (_, i) => String(i * 900)), ...Array.from({ length: n }, (_, i) => String(i * 900))];
  const lines = ['User: USER', 'Test Name: OD600', 'Absorbance', '', head.join(','), time.join(',')];
  rowsOf.forEach((r, ri) => [1, 2].forEach(c => lines.push([r, c, ri === 0 ? 'Blank B' : `Sample X${ri}`, ...Array.from({ length: n }, (_, i) => (0.1 + ri * 0.01 * i).toFixed(4)), ...Array.from({ length: n }, () => '9.9999')].join(','))));
  await page.evaluate(T => addFiles([new File([T], 'mars_split.csv', { type: 'text/csv' })]), lines.join('\r\n'));
  await expect(modal(page)).toBeVisible();
  const c = await chart(page);
  expect([c.kind, c.x, c.y, c.rows]).toEqual(['line', 'Time (min)', ['A01', 'A02', 'B01', 'B02', 'C01', 'C02'], n]);
  const P = await page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); return _chartPlotted({ ...el, chart: _chartDraft }).rows; });
  expect(P.filter(r => r.skey === 'Sample X2').map(r => r.x)).toEqual([0, 15, 30, 45, 60, 75, 90, 105]);
  expect(Math.max(...P.map(r => r.mean))).toBeLessThan(1);           // the 9.9999 block is not averaged in
  await expect(status(page)).toContainText('only the first block read (“Raw Data (600)”): “Blank corrected based on Raw Data (600)” left out');
  expect(errors).toEqual([]);
});

// ── phage6-01: a plate's Content names are that chart's own ─────────────────────────────
test('phage6-01: "Sample X1" shown as KP-01 in one plate chart does not rename Sample X1 of another plate', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'Odo3_KP01_lysis_CLARIOstar_20261117.csv');
  await modal(page).locator('#chart-names [data-key="Sample X1"] input[type=text]').fill('KP-01');
  await apply(page);
  await add(page, 'Odo3_KP01_lysis_CLARIOstar_noheader.csv'); await apply(page);
  const d = await page.evaluate(() => images.filter(p => p && p.type === 'chart').map(el => _chartDisp(el.chart, 'Sample X1')));
  expect(d).toEqual(['KP-01', 'Sample X1']);
  expect(errors).toEqual([]);
});

// ── charts6-03: a unique column that is no ID stays the groups; an ID is said ───────────
test('charts6-03: a column of distinct names that is no ID (antibiotics) stays X; an ID column skipped is named on the status line', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(T => addFiles([new File([T], 'mic.csv', { type: 'text/csv' })]), 'antibiotic,class,MIC\nampicillin,beta-lactam,4\ncefotaxime,beta-lactam,0.25\nciprofloxacin,quinolone,0.03\nlevofloxacin,quinolone,0.06\ngentamicin,aminoglycoside,1');
  await expect(modal(page)).toBeVisible();
  expect((await chart(page)).x).toBe('antibiotic');
  await apply(page);
  await add(page, 'ELISA_IL6_concentrations.csv');
  await expect(status(page)).toContainText('sample names each row once: read as the replicates’ ID, not a group');
  expect(errors).toEqual([]);
});

// ── newcomer6-02 through ⇄ Replace from file, and charts6-02 pasted into the data box ─────
test('newcomer6-02/charts6-02: ⇄ Replace from file… reads a Windows-1252 file too; a Gen5 plate pasted into the data box is named a plate layout', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'ELISA_IL6_concentrations.csv');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), modal(page).getByRole('button', { name: '⇄ Replace from file…' }).click()]);
  await chooser.setFiles(path.join(FX, 'grosor_epidermico.csv'));
  await expect(status(page)).toContainText('not UTF-8: read as Windows-1252');
  expect((await page.evaluate(() => _chartDraft.data.columns))).toContain('Grosor epidérmico (µm)');
  await modal(page).locator('#chart-data-ta').fill(fs.readFileSync(path.join(FX, 'ELISA_IL6_plate1_Gen5.csv'), 'utf8'));
  await expect(status(page)).toContainText('⚠ This is a plate layout from BioTek Gen5');
  await expect(status(page)).not.toContainText('Windows-1252');
  expect(errors).toEqual([]);
});

// ── after a reload: the new settings come back ─────────────────────────────────────────
test('reload: a replaced chart\'s file name, a BMG chart\'s Content grouping, a paired chart and a gene map\'s Label by come back with the session', async ({ page }) => {
  const errors = await loadApp(page);
  await add(page, 'Odo3_KP01_lysis_CLARIOstar_20261117.csv'); await apply(page);
  await add(page, 'PBMC_IFNg_CD8_paired.csv'); await apply(page);
  await add(page, 'FlowJo_spleen_CD4_Treg_table.csv');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), modal(page).getByRole('button', { name: '⇄ Replace from file…' }).click()]);
  await chooser.setFiles(path.join(FX, 'FlowJo_spleen_CD4_Treg_table_v2.csv'));
  await expect(status(page)).toContainText('_v2.csv');
  await apply(page);
  await add(page, 'vps_I_cluster_hypothetical.gb');
  const gm = page.locator('#genemap-modal');
  await gm.locator('#gm-labelby').selectOption('product');
  await gm.getByRole('button', { name: 'Apply' }).click();
  const snap = () => page.evaluate(() => ({
    charts: images.filter(p => p && p.type === 'chart').map(el => ({ name: el.name, wells: el.chart.mapping.wells || null, content: !!(el.chart.data.instrument && el.chart.data.instrument.content), paired: _chartPaired(el.chart) })),
    map: (m => ({ labelBy: m.style.labelBy, q: (m.gbQuals || []).length, names: m.features.map(f => f.name) }))(images.find(p => p && p.type === 'genemap').map) }));
  const before = await snap();
  expect(before.map.names).toContain('hypothetical protein');
  await page.evaluate(() => autosaveNow());
  await page.reload();
  await page.waitForFunction(() => typeof render === 'function' && typeof _commitImage === 'function');
  await page.locator('div', { hasText: /Recover unsaved session/ }).last().locator('.btn-primary').click();
  await page.waitForFunction(() => images.filter(p => p && (p.type === 'chart' || p.type === 'genemap')).length === 4);
  const after = await snap();
  expect(after).toEqual(before);
  expect(after.charts.map(c => c.name)).toContain('FlowJo_spleen_CD4_Treg_table_v2.csv');
  expect(after.charts[0].wells).toEqual({ by: 'content', blank: null });
  expect(after.charts[1].paired).toBe(true);
  expect(after.map.labelBy).toBe('product');
  expect(errors).toEqual([]);
});
