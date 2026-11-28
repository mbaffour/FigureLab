// @ts-check
// Curve fits for dose–response tables (and, further down, ELISA standard curves from a plate).
// The round-6 testers brought an IL-2 release table against anti-PD-1 dose and a Gen5 ELISA
// plate; FigureLab drew the points and named the plate, and could fit neither. These tests
// drive the Chart dialog's "Dose–response fit (4PL)" with the testers' own files and with
// tables written for the purpose (tests/fixtures/feat-fits), and compare every number the app
// shows or exports with scipy.optimize.curve_fit (fixtures/feat-fits/truth.json, written by
// make_truth.py): EC50 within 0.5 %, its interval within 3 %, the other parameters within 1 %.
// Each test fails on the build before the feature (f33c109): the controls and the fit are new.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const FXD = path.join(__dirname, 'fixtures');
const TRUTH = JSON.parse(fs.readFileSync(path.join(FXD, 'feat-fits', 'truth.json'), 'utf8'));
const truth = id => TRUTH.cases.find(c => c.id === id).scipy;
const TOL = TRUTH.tolerance;
const modal = page => page.locator('#chart-modal');
const out = page => modal(page).locator('#chart-crv-out');
const apply = async page => { await modal(page).getByRole('button', { name: 'Apply', exact: true }).click(); await expect(modal(page)).toBeHidden(); };
const close = (a, b, rel) => Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-12);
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
    (await __zip(z.data)).forEach(e => { files[e.name] = /\\.(png|tiff?|pdf|pptx)$/i.test(e.name) ? '(binary)' : new TextDecoder().decode(e.data); }); return files; };
  window.__toasts = []; { const o = window.toast; window.toast = (m, k) => { window.__toasts.push(String(m)); return o(m, k); }; }
  // everything a chart draws, as the calls it makes
  window.__drawn = (k) => { const L = (layoutMode === 'freeform' ? freeformElements : images).filter(p => p && p.type === 'chart'); const el = L[k == null || k < 0 ? L.length - 1 : k];
    el._chartKey = ''; el._chartStat = null; const D = { poly: [], line: [], circle: [], text: [] };
    _chartDraw(el, { rect() {}, poly(p, s, f, w) { D.poly.push({ n: p.length, stroke: s, w }); }, line(x1, y1, x2, y2, s, w, d) { D.line.push({ x1, y1, x2, y2, stroke: s, w, dash: d || null }); },
      circle(x, y, r, f, s) { D.circle.push({ x, y, r, fill: f }); }, text(t) { D.text.push(String(t)); } }); return D; };
`;
// Add a fixture file through the app's own file path (as a drop does); the Chart dialog opens.
async function add(page, rel) {
  const b = [...fs.readFileSync(path.join(FXD, rel))];
  const n0 = await page.evaluate(() => images.filter(p => p && p.type === 'chart').length);
  await page.evaluate(async ([b, name]) => { await addFiles([new File([new Uint8Array(b)], name, { type: 'text/csv' })]); }, [b, path.basename(rel)]);
  await page.waitForFunction(n0 => images.filter(p => p && p.type === 'chart').length > n0, n0);
  await expect(modal(page)).toBeVisible();
}
const caption = page => page.evaluate(() => { images.forEach(p => { if (p && p.type === 'chart') { p._chartKey = ''; p._chartStat = null; } }); render(); return _captionText(); });
// The parameter table of a chart's source-data CSV in the submission package: [{series, status, value, …}]
async function paramTable(page) {
  const files = await page.evaluate(() => __pkg());
  const csv = Object.entries(files).filter(([k]) => k.startsWith('source-data/')).map(([, v]) => v).join('\n');
  const L = csv.split('\n'), h = L.findIndex(l => l.startsWith('series,model,status,'));
  if (h < 0) return { csv, rows: [] };
  const head = L[h].split(','), rows = [];
  for (let i = h + 1; i < L.length && L[i].trim() && !L[i].startsWith('#'); i++) {
    const cells = L[i].match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
    rows.push(Object.fromEntries(head.map((k, j) => [k, cells[j] ?? ''])));
  }
  return { csv, rows };
}
function expectFit(row, t) {
  expect(close(+row.value, t.ec50, TOL.ec50_rel), `EC50 ${row.value} vs scipy ${t.ec50}`).toBe(true);
  expect(close(+row.ci95_low, t.ci_lo, TOL.ci_rel), `CI low ${row.ci95_low} vs ${t.ci_lo}`).toBe(true);
  expect(close(+row.ci95_high, t.ci_hi, TOL.ci_rel), `CI high ${row.ci95_high} vs ${t.ci_hi}`).toBe(true);
  expect(close(+row.hill_slope, t.hill, TOL.others_rel), `Hill ${row.hill_slope} vs ${t.hill}`).toBe(true);
  expect(close(+row.top, t.top, TOL.others_rel), `top ${row.top} vs ${t.top}`).toBe(true);
  expect(Math.abs(+row.bottom - t.bottom) <= TOL.others_rel * Math.abs(t.top - t.bottom), `bottom ${row.bottom} vs ${t.bottom}`).toBe(true);
  expect(close(+row.r2, t.r2, TOL.others_rel)).toBe(true);
  expect(+row.n_values).toBe(t.n);
  expect(+row.dof).toBe(t.dof);
}

// ── the numbers, every truth case ───────────────────────────────────────────────────────────
test('the fit agrees with scipy on every well-conditioned case (EC50 ≤ 0.5 %, CI ≤ 3 %, the rest ≤ 1 %) and gives no number for the ill-conditioned ones', async ({ page }) => {
  const errors = await loadApp(page);
  const R = await page.evaluate(cases => cases.map(c => { const o = c.options || {};
    const f = _crvFit4(c.x, c.y, { bottom0: o.bottom === 0, top100: o.top === 100, slope1: o.hill === 1 });
    return { id: c.id, status: f.status, code: f.code, why: f.why, ec50: f.ec50, lo: f.ciLo, hi: f.ciHi, hill: f.hill, top: f.top, bottom: f.bottom, r2: f.r2, n: f.n, dof: f.dof, what: f.what }; }), TRUTH.cases);
  for (const c of TRUTH.cases) {
    const f = R.find(r => r.id === c.id), t = c.scipy;
    if (c.expect === 'ok') {
      expect(f.status, c.id).toBe('ok');
      expectFit({ value: f.ec50, ci95_low: f.lo, ci95_high: f.hi, hill_slope: f.hill, top: f.top, bottom: f.bottom, r2: f.r2, n_values: f.n, dof: f.dof }, t);
      expect(f.what, c.id).toBe(t.rising ? 'EC50' : 'IC50');
    } else if (c.expect === 'flagged') expect(['flag', 'none'], c.id).toContain(f.status);
    else expect(f.status, c.id).toBe('none');
    if (f.status !== 'ok') expect(f.why.length, c.id).toBeGreaterThan(20);
  }
  // Student's t, against scipy.stats.t.ppf(0.975, dof)
  const tq = await page.evaluate(ds => ds.map(d => _crvT975(+d)), Object.keys(TRUTH.t975));
  Object.values(TRUTH.t975).forEach((v, i) => expect(close(tq[i], v, 1e-7)).toBe(true));
  // which case is which: an incomplete curve is drawn but given no midpoint; flat data and two doses are not fitted
  expect(R.find(r => r.id === 'incomplete')).toMatchObject({ status: 'flag', code: 'ci' });
  expect(R.find(r => r.id === 'flat')).toMatchObject({ status: 'none', code: 'flat' });
  expect(R.find(r => r.id === 'two_doses')).toMatchObject({ status: 'none', code: 'few' });
  expect(errors).toEqual([]);
});

// ── the testers' table, through the dialog ──────────────────────────────────────────────────
test('IL-2 release against anti-PD-1 dose: tick the fit, and the EC50 with its 95 % CI is in the dialog, the caption and the source data — fitted to the 30 replicate values, dose 0 included, whatever the axis', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'ux6-import/IL2_release_antiPD1_dose.csv');
  await expect(modal(page).locator('#chart-crv-opts')).toBeHidden();
  await modal(page).locator('#chart-xlog').check();
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await expect(modal(page).locator('#chart-crv-opts')).toBeVisible();
  await expect(out(page).locator('[data-crv=ok]')).toHaveCount(1);
  await expect(out(page)).toContainText('EC50 = 1.28 nM (95 % CI 1.04–1.57)');
  await expect(out(page)).toContainText('Hill slope 1.04 · top 60.4 · bottom 7.94 · R² 0.989 · n = 30');
  await expect(out(page)).toContainText('fitted to every replicate value, not the means');
  await expect(out(page)).toContainText('the 3 values at dose 0 are in the fit (a log X cannot show them)');
  await expect(out(page)).toContainText('the fitted curve replaces the line joining the means');
  await apply(page);
  const cap = await caption(page);
  expect(cap).toContain('Curve: four-parameter logistic fit to the individual values (replicates are not averaged); EC50 = 1.28 nM (95 % CI 1.04–1.57), Hill slope 1.04, R² = 0.989, n = 30.');
  expect(cap).toContain('The 3 values at dose 0 are in the fit, though the log axis cannot show them.');
  expect(cap).not.toContain('⚠');
  const { csv, rows } = await paramTable(page);
  expect(csv).toContain('# Curve fit (FigureLab v');
  expect(csv).toContain('y = bottom + (top - bottom) / (1 + (x / EC50)^(-hill)); unweighted least squares on log10(EC50)');
  expect(csv).toContain('doses in nM');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ model: '4PL', status: 'ok', midpoint: 'EC50', n_doses: '10', n_at_dose_0: '3' });
  expectFit(rows[0], truth('il2_antiPD1'));
  // the note on the figure no longer says the dose-0 values were omitted outright
  expect((await page.evaluate(() => __drawn())).text.join('|')).toContain('3 values at x ≤0 not drawn (log axis), in the fit');
  // a linear x axis draws the dose-0 points; the fit does not change with the axis
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).locator('#chart-xlog').uncheck();
  await expect(out(page)).toContainText('EC50 = 1.28 nM (95 % CI 1.04–1.57)');
  await expect(out(page)).not.toContainText('a log X cannot show them');
  await apply(page);
  expectFit((await paramTable(page)).rows[0], truth('il2_antiPD1'));
  expect(errors).toEqual([]);
});

// ── a falling curve is an IC50; the constraints; the three-parameter fit ───────────────────
test('a falling curve is named IC50 with a negative Hill slope; bottom = 0, top = 100 and slope = 1 each match scipy with that parameter fixed, and the caption and Methods say what was fixed', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'feat-fits/viability_drugX_uM.csv');
  await modal(page).locator('#chart-xlog').check();
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await expect(out(page)).toContainText('IC50 = 0.824 µM (95 % CI 0.749–0.906)');
  await expect(out(page)).toContainText('Hill slope −1.35');
  await apply(page);
  let t = await paramTable(page);
  expect(t.rows[0].midpoint).toBe('IC50');
  expectFit(t.rows[0], truth('viability_free'));
  expect(await caption(page)).toContain('IC50 = 0.824 µM (95 % CI 0.749–0.906), Hill slope −1.35');
  const reopen = () => page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  // bottom = 0 and top = 100 (normalised data)
  await reopen();
  await modal(page).getByLabel('bottom = 0').check();
  await modal(page).getByLabel('top = 100').check();
  await apply(page);
  t = await paramTable(page);
  expectFit(t.rows[0], truth('viability_bottom0_top100'));
  expect(t.rows[0]).toMatchObject({ bottom: '0', top: '100', bottom_se: '', top_se: '', dof: '28' });
  expect(await caption(page)).toContain('Curve: four-parameter logistic (bottom fixed at 0 and top fixed at 100) fit to the individual values');
  let meth = await page.evaluate(() => generateMethodsParagraph());
  expect(meth).toContain('The fit had the bottom fixed at 0 and the top fixed at 100.');
  // top = 100 alone
  await reopen();
  await modal(page).getByLabel('bottom = 0').uncheck();
  await apply(page);
  expectFit((await paramTable(page)).rows[0], truth('viability_top100'));
  // slope = 1 with both plateaus fixed: one free parameter, the slope −1 for a falling curve
  await reopen();
  await modal(page).getByLabel('bottom = 0').check();
  await modal(page).getByLabel('slope = 1 (3PL)').check();
  await apply(page);
  t = await paramTable(page);
  expectFit(t.rows[0], truth('viability_slope1_bottom0_top100'));
  expect(t.rows[0]).toMatchObject({ model: '3PL', hill_slope: '-1', hill_se: '', midpoint: 'IC50' });
  meth = await page.evaluate(() => generateMethodsParagraph());
  expect(meth).toContain('the Hill slope fixed at ±1 (a three-parameter fit)');
  expect(errors).toEqual([]);
});

// ── ill-conditioned data are said, never given a number ────────────────────────────────────
test('an incomplete curve is drawn but given no EC50 — said in the dialog, the caption, the compliance check and the source data; flat data and two doses are not fitted and no curve is drawn', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  // 1. cut at 10 nM, before any upper plateau
  await add(page, 'feat-fits/incomplete_antiCTLA4_to_10nM.csv');
  await modal(page).locator('#chart-xlog').check();
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await modal(page).getByLabel('mark EC50').check();
  await expect(out(page).locator('[data-crv=flag]')).toHaveCount(1);
  await expect(out(page)).toContainText('⚠ no EC50 is given: the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0): the values do not span the transition. The curve is drawn as fitted');
  await expect(out(page)).not.toContainText('EC50 =');
  await apply(page);
  let cap = await caption(page);
  expect(cap).toContain('[⚠ no EC50 is given — the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0): the values do not span the transition; the curve is drawn as fitted.]');
  expect(cap).not.toContain('EC50 =');
  expect(cap).not.toContain('drop line');                       // no marker for a midpoint that is not given
  let d = await page.evaluate(() => __drawn());
  expect(d.poly.filter(p => p.n > 100)).toHaveLength(1);         // the curve is drawn …
  expect(d.line.filter(l => l.dash && l.dash.join() === '3,3')).toHaveLength(0);   // … with no EC50 marker
  let t = await paramTable(page);
  expect(t.rows[0]).toMatchObject({ status: 'no_midpoint', midpoint: '', value: '', ci95_low: '', ci95_high: '' });
  expect(t.rows[0].note).toContain('reaches past the highest dose tested');
  expect(+t.rows[0].hill_slope).toBeGreaterThan(0);              // the curve as drawn is still given
  let row = await page.evaluate(() => _crvComplianceRow());
  expect(row).toMatchObject({ label: 'Curve fits', ok: false, warn: true });
  expect(row.note).toContain('A: no EC50 is given: the 95 % confidence interval of the midpoint');
  // the alt text and Methods name the curve but give no number for it
  const alt = await page.evaluate(() => { const c = gv('caption-out'); sv('caption-out', ''); const a = _buildStructuralAltText(); sv('caption-out', c); return a; });
  expect(alt).toContain('Chart A has a fitted dose–response curve (no EC50 given, the values do not place its midpoint).');
  expect(alt).not.toContain('EC50 =');
  const meth0 = await page.evaluate(() => generateMethodsParagraph());
  expect(meth0).toContain('incomplete_antiCTLA4_to_10nM (chart A): no EC50 reported — the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0)');
  expect(meth0).not.toContain('EC50 =');
  // the row is in the report ✓ Check opens, as a warning
  const shown = await page.evaluate(() => { checkCompliance(); const r = [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => e.textContent).find(t => /Curve fits/.test(t)) || ''; const m = document.getElementById('info-modal-bg'); if (m) m.remove(); return r; });
  expect(shown).toContain('no EC50 is given: the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0)');
  // 2. no dose–response at all
  await add(page, 'feat-fits/flat_response_nM.csv');
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await expect(out(page).locator('[data-crv=none]')).toHaveCount(1);
  await expect(out(page)).toContainText('⚠ not fitted: no dose–response in these values: the curve fits them no better than a flat line (F test against the mean, P = 0.74). No curve is drawn.');
  await apply(page);
  d = await page.evaluate(() => __drawn());
  expect(d.poly).toHaveLength(0);                                // neither a curve nor the joining line
  expect(d.circle.length).toBeGreaterThanOrEqual(7);             // the points stay
  cap = await caption(page);
  expect(cap).toContain('not fitted — no dose–response in these values');
  expect(cap).toContain('no curve is drawn.]');
  // 3. two doses
  await add(page, 'feat-fits/two_doses_nM.csv');
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await expect(out(page)).toContainText('⚠ not fitted: 2 doses cannot place 4 fitted parameters (at least 5 are needed — or fix bottom at 0, top at 100 or the slope). No curve is drawn.');
  await apply(page);
  t = await paramTable(page);
  expect(t.csv.match(/,not_fitted,/g)).toHaveLength(2);
  expect(t.csv.match(/,no_midpoint,/g)).toHaveLength(1);
  expect(t.csv).not.toMatch(/,ok,(EC50|IC50),/);
  row = await page.evaluate(() => _crvComplianceRow());
  expect(row.warn).toBe(true);
  expect(row.note).toContain('not fitted: 2 doses cannot place 4 fitted parameters');
  expect(errors).toEqual([]);
});

// ── what is drawn, and the key ─────────────────────────────────────────────────────────────
test('the curve is drawn smoothly in each series\' colour in place of the joining line, the EC50 marker only when asked; the chart\'s legend, the standalone key, the key on the figure and the legend text show a fitted series as points on a line and an unfitted one as points', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'feat-fits/two_strains_tidy.csv');
  await modal(page).locator('#chart-xlog').check();
  // before the fit: a line through the means of each series
  await apply(page);
  let d = await page.evaluate(() => __drawn());
  expect(d.poly.map(p => [p.n, p.stroke])).toEqual([[7, '#000000'], [7, '#e69f00']]);
  expect(await page.evaluate(() => _figureKey().map(k => [k.name, k.line, k.marker, k.desc]))).toEqual([['WT', 'solid', 'none', 'solid line'], ['R42K', 'solid', 'none', 'solid line']]);
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await expect(out(page)).toContainText('WT — IC50 = 1.27 µM (95 % CI 1.09–1.48)');
  await expect(out(page)).toContainText('R42K — ⚠ not fitted: no dose–response in these values');
  await apply(page);
  d = await page.evaluate(() => __drawn());
  // WT: one smooth curve (not a 7-point line); R42K: no line at all; both keep their points
  expect(d.poly).toHaveLength(1);
  expect(d.poly[0].stroke).toBe('#000000');
  expect(d.poly[0].n).toBeGreaterThan(150);
  expect(d.circle.filter(c => c.fill === '#000000').length).toBeGreaterThanOrEqual(7);
  expect(d.circle.filter(c => c.fill === '#e69f00').length).toBeGreaterThanOrEqual(7);
  expect(d.line.filter(l => l.dash && l.dash.join() === '3,3')).toHaveLength(0);
  // the chart's own legend: a line under WT's point, none under R42K's
  const legendLines = d.line.filter(l => l.y1 === l.y2 && !l.dash && Math.abs(l.x2 - l.x1) > 10 && Math.abs(l.x2 - l.x1) < 20);
  expect(legendLines.map(l => l.stroke)).toEqual(['#000000']);
  // the key: one row per series — WT a solid line with its filled circle, R42K the circle alone
  const key = await page.evaluate(() => _figureKey().map(k => ({ name: k.name, color: k.color, line: k.line || null, marker: k.marker, fill: k.fill, desc: k.desc })));
  expect(key).toEqual([
    { name: 'WT', color: '#000000', line: 'solid', marker: 'circle', fill: 'filled', desc: 'filled circles, solid fitted curve' },
    { name: 'R42K', color: '#e69f00', line: null, marker: 'circle', fill: 'filled', desc: 'filled circles' }]);
  const r = await page.evaluate(async () => {
    const pick = svg => ({ names: [...svg.matchAll(/dominant-baseline="central">([^<]*)<\/text>/g)].map(m => m[1]),
      lines: [...svg.matchAll(/<line [^>]*stroke="(#[0-9a-f]{6})"/g)].map(m => m[1]), circles: [...svg.matchAll(/<circle [^>]*fill="(#[0-9a-f]{6})"/g)].map(m => m[1]) });
    const standalone = pick(new TextDecoder().decode((await _captureDownload(() => doExport('svg', { key: true }))).data));
    const text = document.getElementById('key-text').value;
    setKeyOnFigure(true); render();
    const placed = annotations.filter(a => a.type === 'legend').length;
    const fig = new TextDecoder().decode((await _captureDownload(() => exportSVG('t', 150, document.getElementById('fig-canvas')))).data);
    return { standalone, text, placed, figHasNames: ['WT', 'R42K'].map(n => fig.includes('>' + n + '<')), text2: document.getElementById('key-text').value, rows2: _figureKey().map(k => [k.name, k.line || null, k.marker]) };
  });
  expect(r.standalone.names).toEqual(['WT', 'R42K']);
  expect(r.standalone.lines).toEqual(['#000000']);               // a line for the fitted series only
  expect(r.standalone.circles).toEqual(['#000000', '#e69f00']);
  expect(r.text).toBe('WT (black, filled circles, solid fitted curve); R42K (orange, filled circles).');
  expect(r.placed).toBe(1);
  expect(r.figHasNames).toEqual([true, true]);
  expect(r.text2).toBe(r.text);                                  // placing the key changes none of it
  expect(r.rows2).toEqual([['WT', 'solid', 'circle'], ['R42K', null, 'circle']]);
  // mark EC50: one dashed drop line, at the fitted IC50, explained in the caption — not a key row
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).getByLabel('mark EC50').check();
  await apply(page);
  d = await page.evaluate(() => __drawn());
  const drops = d.line.filter(l => l.dash && l.dash.join() === '3,3');
  expect(drops).toHaveLength(1);
  expect(drops[0].stroke).toBe('#000000');
  expect(drops[0].x1).toBe(drops[0].x2);
  expect(await caption(page)).toContain('The dashed drop line marks the IC50.');
  expect(await page.evaluate(() => _figureKey().length)).toBe(2);
  expect(errors).toEqual([]);
});

// ── it stays with the figure: undo, redo, a saved session ───────────────────────────────────
test('the fit is one undo step, comes back with redo and with a saved session, and reaches the SVG, the layered SVG, the PDF and the PowerPoint', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'ux6-import/IL2_release_antiPD1_dose.csv');
  await modal(page).locator('#chart-xlog').check();
  await apply(page);
  const fitOf = () => page.evaluate(() => { const el = images.find(p => p && p.type === 'chart'); return { ...(el.chart.fit || {}) }; });
  const curve = async () => (await page.evaluate(() => __drawn())).poly.filter(p => p.n > 100).length;
  expect(await curve()).toBe(0);
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await modal(page).getByLabel('mark EC50').check();
  await apply(page);
  expect(await fitOf()).toMatchObject({ curve: true, mark: true });
  expect(await curve()).toBe(1);
  await page.evaluate(() => undo());
  expect((await fitOf()).curve).toBeFalsy();
  expect(await curve()).toBe(0);
  expect(await caption(page)).not.toContain('EC50');
  await page.evaluate(() => redo());
  expect(await fitOf()).toMatchObject({ curve: true, mark: true });
  expect(await caption(page)).toContain('EC50 = 1.28 nM');
  // exports: the curve is a vector polyline in the SVG (plain and layered); the PDF and PPTX are written
  const ex = await page.evaluate(async () => {
    const txt = c => new TextDecoder().decode(c.data), cv = document.getElementById('fig-canvas');
    const long = s => [...s.matchAll(/<polyline points="([^"]+)"/g)].map(m => m[1].trim().split(/\s+/).length).filter(n => n > 100).length;
    sv('export-svg-mode', 'flat');
    const svg = txt(await _captureDownload(() => exportSVG('t', 300, cv)));
    const out = { svg: long(svg), dash: /stroke-dasharray="3 3"/.test(svg) };
    sv('export-svg-mode', 'layered');
    out.layered = long(txt(await _captureDownload(() => exportSVG('t', 300, cv))));
    const pdf = await _captureDownload(() => doExport('pdf')); out.pdf = pdf ? pdf.data.length : 0;
    const ppt = await _captureDownload(() => exportPPTX()); out.pptx = ppt ? ppt.data.length : 0;
    const png = await _captureDownload(() => doExport('png')); out.png = png ? png.data.length : 0;
    const tif = await _captureDownload(() => doExport('tiff')); out.tiff = tif ? tif.data.length : 0;
    return out;
  });
  expect(ex.svg).toBe(1);
  expect(ex.dash).toBe(true);
  expect(ex.layered).toBe(1);
  expect(ex.pdf).toBeGreaterThan(1000);
  expect(ex.pptx).toBeGreaterThan(1000);
  expect(ex.png).toBeGreaterThan(1000);
  expect(ex.tiff).toBeGreaterThan(1000);
  // a saved session brings the fit back
  const saved = await page.evaluate(() => JSON.stringify(serializeSession(false)));
  expect(saved).toContain('"curve":true');
  await page.reload();
  await page.waitForFunction(() => typeof render === 'function' && typeof _commitImage === 'function');
  await page.evaluate(ZIP);
  await page.evaluate(async s => { await applySession(JSON.parse(s)); }, saved);
  await page.waitForFunction(() => images.some(p => p && p.type === 'chart'));
  expect(await fitOf()).toMatchObject({ curve: true, mark: true });
  expect(await curve()).toBe(1);
  expect(await caption(page)).toContain('EC50 = 1.28 nM (95 % CI 1.04–1.57)');
  expect(errors).toEqual([]);
});

// ── Methods, alt text, the scripts, ⌘K, and the straight-line fit ──────────────────────────
test('Methods name the model, the weighting and the version; the alt text and the Python and R scripts carry the fit; ⌘K finds it; the straight-line fit and the dose–response fit are one choice', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'ux6-import/IL2_release_antiPD1_dose.csv');
  await modal(page).locator('#chart-xlog').check();
  await apply(page);
  expect(await page.evaluate(() => generateMethodsParagraph())).not.toContain('logistic');
  // ⌘K: the command opens this chart's dialog with the fit ticked
  await page.locator('#cmd-btn').click();
  await page.locator('#cmdp-input').fill('ec50');
  await expect(page.locator('#cmdp-list li').first()).toContainText('Fit a dose–response curve (EC50 / IC50, 4PL)…');
  await page.keyboard.press('Enter');
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).locator('#chart-crv')).toBeChecked();
  expect(await page.evaluate(() => __toasts[__toasts.length - 1])).toBe('Dose–response fit (4PL) ticked in the Chart dialog — the table under it gives each EC50 or IC50; Apply keeps it');
  // one choice: ticking the straight line unticks the dose–response fit, and back
  await modal(page).locator('#chart-fit').check();
  await expect(modal(page).locator('#chart-crv')).not.toBeChecked();
  await modal(page).locator('#chart-crv').check();
  await expect(modal(page).locator('#chart-fit')).not.toBeChecked();
  await apply(page);
  const ver = await page.evaluate(() => APP_VERSION);
  const meth = await page.evaluate(() => generateMethodsParagraph());
  expect(meth).toContain(`Dose–response curves (chart A) were fitted in FigureLab v${ver} with the four-parameter logistic model y = bottom + (top − bottom)/(1 + (x/EC50)^(−Hill slope)), by unweighted least squares (Levenberg–Marquardt) with log10 of the midpoint as the fitted parameter, to every individual value (replicates were not averaged before fitting); values at dose 0 were kept in the fit`);
  expect(meth).toContain('The 95 % confidence interval of each EC50 is the asymptotic interval of its log10');
  // a figure of charts alone still gets its Methods paragraph written
  await page.evaluate(() => writeMethodsParagraph());
  expect(await page.evaluate(() => document.getElementById('methods-out').value)).toContain('four-parameter logistic model');
  // alt text: from the figure's structure when there is no caption, from the caption when there is
  expect(await page.evaluate(() => { sv('caption-out', ''); return _buildStructuralAltText(); })).toContain('Chart A has a fitted dose–response curve (EC50 = 1.28 nM).');
  // the scripts draw the curve FigureLab drew, from its parameters
  const py = await page.evaluate(() => _chartPythonSnippet(images.find(p => p && p.type === 'chart'), 0));
  expect(py).toContain('fits_0 = {  # series: (bottom, top, midpoint, hill)');
  expect(py).toMatch(/"IL2_release_antiPD1_dose": \(7\.94\d+, 60\.4\d+, 1\.28\d+, 1\.03\d+\),/);
  expect(py).toContain('ax0.plot(xr, b + (t - b) / (1 + (xr / m) ** (-h))');
  const R = await page.evaluate(() => _chartRSnippet(images.find(p => p && p.type === 'chart'), 0));
  expect(R).toContain('geom_line(data = curve_0, aes(x = x, y = mean, colour = series), inherit.aes = FALSE)');
  expect(R).toMatch(/mid = c\(1\.28\d+\)/);
  expect(errors).toEqual([]);
});

// ═══ ELISA from a plate ════════════════════════════════════════════════════════════════════
// The round-6 tester's BioTek Gen5 endpoint export (ux6-import/ELISA_IL6_plate1_Gen5.csv): a
// 96-well grid and a Standard Curve block. Which wells hold which sample is not in the file;
// the tester's own table (ELISA_IL6_concentrations.csv) matches duplicates side by side, WT in
// columns 3–4 and KO in 5–6, unstimulated in rows A–D and LPS in E–H. Each well's
// concentration is compared with the same read-off on scipy's fit (truth.json › elisa, within
// 0.5 %), and each sample's mean with the tester's table (within 6 %: the tester's values
// scatter up to 5.7 % around any fit of these standards — make_truth.py prints it).
const EL = TRUTH.elisa;
const plate = page => page.locator('#elisa-modal');
const pout = page => plate(page).locator('#elisa-out');
async function dropPlate(page) {
  const b = [...fs.readFileSync(path.join(FXD, 'ux6-import', 'ELISA_IL6_plate1_Gen5.csv'))];
  await page.evaluate(async b => { await addFiles([new File([new Uint8Array(b)], 'ELISA_IL6_plate1_Gen5.csv', { type: 'text/csv' })]); }, b);
  await expect(plate(page)).toBeVisible();
}
// click the first well, shift-click the far corner
const sel = async (page, a, z) => { await plate(page).locator(`[data-well=${a}]`).click(); if (z) await plate(page).locator(`[data-well=${z}]`).click({ modifiers: ['Shift'] }); };
async function markSamples(page, a, z, name, { dil, rep } = {}) {
  await sel(page, a, z);
  await plate(page).getByLabel('Sample name').fill(name);
  if (dil != null) await plate(page).getByLabel('Sample dilution factor').fill(String(dil));
  if (rep) await plate(page).getByLabel('How the replicate wells of a sample lie').selectOption(rep);
  await plate(page).getByRole('button', { name: 'Samples', exact: true }).click();
}
const LAYOUT = [['A3', 'D4', 'WT unstim'], ['E3', 'H4', 'WT LPS'], ['A5', 'D6', 'KO unstim'], ['E5', 'H6', 'KO LPS']];
const lastToast = page => page.evaluate(() => __toasts[__toasts.length - 1] || '');
// a plate chart's table: [{Sample, Well, conc, flag}] for the samples, [[conc, od]] for the standards
const plateChart = (page, role) => page.evaluate(role => { const el = images.find(p => p && p.type === 'chart' && p.chart.plateRole === role); if (!el) return null;
  const ch = el.chart; return { label: _rtText(formatLabel(el.label)), kind: ch.kind, cols: ch.data.columns, rows: ch.data.rows, xlog: !!ch.axes.x.log, fit: { ...ch.fit }, error: ch.error, points: !!ch.style.showPoints, xt: ch.axes.x.title, yt: ch.axes.y.title, src: ch.data.sourceName }; }, role);

test('a Gen5 endpoint plate dropped on the window opens the Plate dialog with the file\'s standards marked; marking the samples makes a standard-curve chart and a concentrations chart whose numbers match scipy and the tester\'s table', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await dropPlate(page);
  expect(await lastToast(page)).toBe('“ELISA_IL6_plate1_Gen5.csv” is a plate from BioTek Gen5 (rows A–H × columns 1–12, read 450) — its Standard Curve block gave 16 standard wells and their concentrations; mark the blanks and samples in the Plate dialog to fit the standard curve and read the concentrations');
  expect(await page.evaluate(() => images.filter(Boolean).length)).toBe(0);            // nothing is drawn until the wells are marked
  await expect(plate(page).locator('#elisa-file')).toContainText('ELISA_IL6_plate1_Gen5.csv · BioTek Gen5 · read 450 · 8 × 12 wells · 16 standard wells and their concentrations read from the file’s Standard Curve block');
  await expect(plate(page).locator('td[data-role=std]')).toHaveCount(16);
  await expect(plate(page).locator('[data-well=A1]')).toContainText('2.808');
  await expect(plate(page).locator('[data-well=A1]')).toContainText('S 1000');
  await expect(plate(page).locator('[data-well=G2]')).toContainText('S 15.6');
  await expect(pout(page).locator('[data-elisa=fit]')).toContainText('Standard curve (4PL, 16 wells, 15.6–1000): midpoint 183 · Hill slope 1.08 · top 3.24 · bottom 0.0456 · R² 0.9999');
  await expect(pout(page)).toContainText('No samples yet');
  await plate(page).locator('#elisa-unit').fill('pg/mL');
  for (const [a, z, n] of LAYOUT) await markSamples(page, a, z, n);
  expect(await lastToast(page)).toBe('E5–H6 (8 wells) marked as 4 samples (KO LPS 1 … KO LPS 4), 2 wells each, dilution × 1');
  await expect(plate(page).locator('td[data-role=smp]')).toHaveCount(32);
  await expect(plate(page).locator('#elisa-samples tr[data-sample]')).toHaveCount(16);
  await expect(plate(page).locator('#elisa-samples tr[data-sample="WT LPS 3"]')).toContainText('G3, G4');
  await expect(plate(page).locator('#elisa-samples tr[data-sample="WT LPS 3"]')).toContainText('456 ± 1.41 pg/mL (n = 2)');
  await plate(page).getByRole('button', { name: 'Make the charts' }).click();
  await expect(plate(page)).toBeHidden();
  expect(await lastToast(page)).toBe('Plate read: the standard curve (16 wells, R² 0.9999) is panel A and 16 samples are panel B');
  // the standard curve: a scatter on log X with the fit on, every standard well a point
  const A = await plateChart(page, 'std');
  expect(A).toMatchObject({ label: 'A', kind: 'scatter', xlog: true, xt: 'Concentration (pg/mL)', yt: 'Absorbance (450 nm)', src: 'ELISA_IL6_plate1_Gen5.csv' });
  expect(A.fit.curve).toBe(true);
  expect(A.rows).toHaveLength(16);
  expect(A.rows[0]).toEqual([1000, 2.808]);
  // the samples: mean ± SD of each sample's wells with the points shown, in the order they were marked
  const B = await plateChart(page, 'smp');
  expect(B).toMatchObject({ label: 'B', kind: 'bar', error: 'sd', points: true, yt: 'Concentration (pg/mL)' });
  expect(B.cols).toEqual(['Sample', 'Well', 'Absorbance (450 nm)', 'Dilution', 'Concentration (pg/mL)', 'Out of range']);
  expect(B.rows).toHaveLength(32);
  expect([...new Set(B.rows.map(r => r[0]))].slice(0, 5)).toEqual(['WT unstim 1', 'WT unstim 2', 'WT unstim 3', 'WT unstim 4', 'WT LPS 1']);
  for (const r of B.rows) { expect(close(r[4], EL.wells[r[1]], 0.005), `${r[1]}: ${r[4]} vs scipy ${EL.wells[r[1]]}`).toBe(true); expect(r[5]).toBe(''); }
  // against the tester's own concentrations, sample by sample
  const nameOf = s => s.replace(/^(WT|KO)_(unstim|LPS)_(\d)$/, '$1 $2 $3');
  for (const t of EL.samples) { const v = B.rows.filter(r => r[0] === nameOf(t.sample)).map(r => r[4]);
    expect(v).toHaveLength(2); const m = (v[0] + v[1]) / 2;
    expect(close(m, t.scipy_mean, 0.005)).toBe(true);
    expect(Math.abs(m - t.tester) / t.tester, `${t.sample}: ${m} vs the tester's ${t.tester}`).toBeLessThan(0.06); }
  // the standard curve's parameters in the source data are scipy's
  const { csv, rows } = await paramTable(page);
  expectFit(rows[0], truth('elisa_il6_standards'));
  expect(csv).toContain('# Plate: ELISA_IL6_plate1_Gen5.csv (BioTek Gen5, read 450); 16 standard wells; no blank subtracted');
  expect(csv).toContain('# Concentration = the dose at which the standard curve (4PL: bottom 0.04558');
  expect(csv).toContain('WT unstim 1,A3,0.313,1,20.2139,');
  // caption, Methods, compliance, key
  const cap = await caption(page);
  expect(cap).toContain('EC50 = 183 pg/mL (95 % CI 178–189), Hill slope 1.08, R² = 0.9999, n = 16.');
  expect(cap).toContain('Standards: 16 wells (A1–H2) of the plate.');
  expect(cap).toContain('Bars show the mean ± SD (n−1); dots, individual replicates; n = 2 per bar.');
  expect(cap).toContain('Concentrations were read off the plate’s four-parameter logistic standard curve (A), standards 15.6–1000 pg/mL, and multiplied by each sample’s dilution factor; bars are the wells of each sample.');
  expect(cap).not.toContain('⚠');
  const meth = await page.evaluate(() => generateMethodsParagraph());
  expect(meth).toContain('Concentrations in chart B were read off a four-parameter logistic standard curve (chart A) fitted as above to the 16 standard wells of ELISA_IL6_plate1_Gen5.csv (BioTek Gen5, 450) (15.6–1000 pg/mL, with the 0 standard; R² = 0.9999), each well on its own, and multiplied by the sample’s dilution factor; wells reading outside the range of the standards were given no concentration.');
  const row = await page.evaluate(() => _crvComplianceRow());
  expect(row).toMatchObject({ label: 'Curve fits', ok: true });
  expect(row.note).toContain('B: 32 sample wells inside the standards (15.6–1000 pg/mL) ✓');
  expect((await page.evaluate(() => _figureKey().map(k => [k.name, k.line || null, k.marker])))[0]).toEqual(['Standards', 'solid', 'circle']);
  // one undo step takes both charts away
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => images.filter(Boolean).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('sample wells outside the standards, or past a plateau of the curve, get no concentration and say why — in the dialog, the table, the caption, the compliance check and the source data; a dilution factor multiplies the value and the limits', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await dropPlate(page);
  await plate(page).locator('#elisa-unit').fill('pg/mL');
  // with the file's standards as they are: empty wells read inside the curve but far below the lowest standard,
  // and one reads under the curve's lower plateau, where no concentration exists
  await markSamples(page, 'A7', 'A8', 'empty', { rep: 'one' });
  await markSamples(page, 'B8', null, 'under the floor', { rep: 'one' });
  // a real sample at a 1:5 dilution
  await markSamples(page, 'E3', 'E4', 'WT LPS 1', { dil: 5, rep: 'one' });
  expect(await lastToast(page)).toBe('E3, E4 (2 wells) marked as sample WT LPS 1 (2 wells), dilution × 5');
  const compute = () => page.evaluate(() => { const c = _elisaCompute(_elisa.plate); return { hi: c.hi, lo: c.lo, fit: { bottom: c.fit.bottom, top: c.fit.top, ec50: c.fit.ec50, hill: c.fit.hill }, s: Object.fromEntries(c.samples.map(s => [s.name, { n: s.n, mean: s.mean, out: s.out, flags: s.wells.map(q => q.flag), od: s.wells.map(q => q.od) }])) }; });
  let C = await compute();
  expect(C.s['empty']).toMatchObject({ n: 0, out: 2, flags: ['below the lowest standard (< 15.6 pg/mL)', 'below the lowest standard (< 15.6 pg/mL)'] });
  expect(C.s['under the floor'].od[0]).toBeLessThan(C.fit.bottom);
  expect(C.s['under the floor']).toMatchObject({ n: 0, out: 1, flags: ['at or past the curve’s lower plateau (< 15.6 pg/mL)'] });
  // × 5: five times the concentration scipy reads for these wells at dilution 1 — and the limits are × 5 too
  expect(C.s['WT LPS 1'].n).toBe(2);
  expect(close(C.s['WT LPS 1'].mean, 5 * (EL.wells.E3 + EL.wells.E4) / 2, 0.005)).toBe(true);
  await markSamples(page, 'A9', null, 'diluted empty', { dil: 5, rep: 'one' });
  expect((await compute()).s['diluted empty'].flags).toEqual(['below the lowest standard (< 78.2 pg/mL)']);
  await expect(plate(page).locator('#elisa-samples tr[data-sample="empty"]')).toContainText('⚠ every well out of range, not reported: below the lowest standard (< 15.6 pg/mL)');
  // the top standard marked as a sample instead: the highest standard is now 500, and these wells read above it
  await markSamples(page, 'A1', 'A2', 'too strong', { dil: 1, rep: 'one' });
  C = await compute();
  expect(C.hi).toBe(500);
  expect(C.s['too strong']).toMatchObject({ n: 0, out: 2, flags: ['above the highest standard (> 500 pg/mL)', 'above the highest standard (> 500 pg/mL)'] });
  await expect(plate(page).locator('#elisa-samples tr[data-sample="too strong"]')).toContainText('⚠ every well out of range, not reported: above the highest standard (> 500 pg/mL)');
  const nOut = Object.values(C.s).reduce((s, q) => s + q.out, 0);
  expect(nOut).toBe(6);
  await plate(page).getByRole('button', { name: 'Make the charts' }).click();
  expect(await lastToast(page)).toContain('5 samples are panel B — 6 of 8 sample wells out of range, not reported');
  const B = await plateChart(page, 'smp');
  const by = n => B.rows.filter(r => r[0] === n);
  expect(by('too strong').map(r => [r[4], r[5]])).toEqual([['', 'above the highest standard (> 500 pg/mL)'], ['', 'above the highest standard (> 500 pg/mL)']]);
  expect(by('empty').map(r => [r[4], r[5]])).toEqual(C.s['empty'].flags.map(f => ['', f]));
  expect(by('under the floor')[0][4]).toBe('');
  expect(by('WT LPS 1').map(r => r[3])).toEqual([5, 5]);
  expect(by('WT LPS 1').every(r => r[4] > 1500 && r[5] === '')).toBe(true);
  // the chart draws no bar for them, and the caption names every well and why
  const d = await page.evaluate(() => { const el = images.find(p => p && p.chart && p.chart.plateRole === 'smp'); el._chartKey = ''; el._chartStat = null; return _chartStatsCached(el).groups.map(g => [g.cat, g.bars[0].missing, g.bars[0].n]); });
  expect(d).toEqual([['empty', true, 0], ['under the floor', true, 0], ['WT LPS 1', false, 2], ['diluted empty', true, 0], ['too strong', true, 0]]);
  const cap = await caption(page);
  expect(cap).toContain('[⚠ 6 of 8 sample wells read outside the standard curve and are given no concentration: empty (A7 ');
  expect(cap).toContain('too strong (A1 above the highest standard (> 500 pg/mL); A2 above the highest standard (> 500 pg/mL)). Nothing is extrapolated — dilute or concentrate these samples and run them again.]');
  expect(cap).not.toContain('missing value');
  const row = await page.evaluate(() => _crvComplianceRow());
  expect(row).toMatchObject({ ok: false, warn: true });
  expect(row.note).toContain('B: 6 of 8 sample wells read outside the standard curve and are not reported (the caption names them)');
  const { csv } = await paramTable(page);
  expect(csv).toContain('has no concentration and says why under "Out of range" (6 of 8 wells)');
  expect(csv).toContain('too strong,A1,2.808,1,,above the highest standard (> 500 pg/mL)');
  // with no standards left, nothing is read at all
  await page.evaluate(() => _elisaCommand());
  await expect(plate(page)).toBeVisible();
  await sel(page, 'A1', 'H2');
  await plate(page).getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(pout(page)).toContainText('⚠ No standards yet');
  await plate(page).getByRole('button', { name: 'Update the charts' }).click();
  expect(await lastToast(page)).toBe('Mark the standard wells first: select them, type the first concentration and the dilution factor, press Standards');
  await expect(plate(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('marking the wells again rewrites both charts in one undo step: blanks subtract from every well without moving a concentration, a typed standard series matches scipy, and the plate comes back with a saved session', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await dropPlate(page);
  await plate(page).locator('#elisa-unit').fill('pg/mL');
  for (const [a, z, n] of LAYOUT) await markSamples(page, a, z, n);
  await plate(page).getByRole('button', { name: 'Make the charts' }).click();
  const B0 = await plateChart(page, 'smp');
  // the Chart dialog of a plate chart says where its table comes from, and opens the plate
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.chart && p.chart.plateRole === 'std')));
  await expect(modal(page).locator('#chart-link-note')).toContainText('From the plate ELISA_IL6_plate1_Gen5.csv (its standard wells): marking the wells again rewrites this table and its partner chart.');
  await expect(modal(page).locator('#chart-crv-b0')).toBeDisabled();      // the samples are read off the free four-parameter curve
  await modal(page).getByRole('button', { name: '✎ Plate layout…' }).click();
  await expect(modal(page)).toBeHidden();
  await expect(plate(page)).toBeVisible();
  await expect(plate(page).locator('td[data-role=smp]')).toHaveCount(32);
  // 1. column 12 as blanks
  await plate(page).locator('th[data-col="11"]').click();
  await expect(plate(page).locator('#elisa-sel')).toHaveText('Selected: A12–H12 (8 wells)');
  await plate(page).getByRole('button', { name: 'Blank', exact: true }).click();
  await expect(pout(page)).toContainText('Blank: mean of 8 wells (0.048) subtracted from every well.');
  await plate(page).getByRole('button', { name: 'Update the charts' }).click();
  expect(await lastToast(page)).toBe('Plate marked again — both charts updated: the standard curve (16 wells, R² 0.9999) is panel A and 16 samples are panel B');
  expect(await page.evaluate(() => images.filter(p => p && p.type === 'chart').length)).toBe(2);
  let A = await plateChart(page, 'std'), B = await plateChart(page, 'smp');
  expect(A.yt).toBe('Absorbance (450 nm), blank subtracted');
  expect(close(A.rows[0][1], 2.808 - EL.blank_col12.blank, 1e-6)).toBe(true);
  for (const r of B.rows) expect(close(r[4], EL.blank_col12.wells[r[1]], 0.005)).toBe(true);
  B.rows.forEach((r, i) => expect(close(r[4], B0.rows[i][4], 1e-4)).toBe(true));       // a constant shift moves no concentration
  let t = await paramTable(page);
  expectFit(t.rows[0], EL.blank_col12.scipy);
  expect(t.csv).toContain('blank = mean of 8 wells (A12–H12) = 0.048, subtracted from every well');
  expect(await caption(page)).toContain('Standards: 16 wells (A1–H2) of the plate; the mean of 8 blank wells (A12–H12) was subtracted from every well.');
  // one undo step: both charts are as before the re-marking
  await page.evaluate(() => undo());
  A = await plateChart(page, 'std'); B = await plateChart(page, 'smp');
  expect(A.rows[0]).toEqual([1000, 2.808]);
  expect(B.rows).toEqual(B0.rows);
  await page.evaluate(() => redo());
  expect((await plateChart(page, 'std')).yt).toBe('Absorbance (450 nm), blank subtracted');
  // 2. the standards typed as a series (1000 ÷ 2 down rows A–G), H1–H2 as the blank instead of column 12
  await page.locator('#cmd-btn').click();
  await page.locator('#cmdp-input').fill('elisa');
  await expect(page.locator('#cmdp-list li').first()).toContainText('ELISA: standard curve and concentrations from a plate…');
  await page.keyboard.press('Enter');
  await expect(plate(page)).toBeVisible();
  await plate(page).locator('th[data-col="11"]').click();
  await plate(page).getByRole('button', { name: 'Clear', exact: true }).click();
  await sel(page, 'A1', 'G2');
  await plate(page).getByRole('button', { name: 'Standards', exact: true }).click();
  expect(await lastToast(page)).toBe('Type the first standard’s concentration (the highest, as a number above 0) before pressing Standards');
  await plate(page).getByLabel('First standard concentration').fill('1000');
  await plate(page).getByRole('button', { name: 'Standards', exact: true }).click();
  expect(await lastToast(page)).toBe('A1–G2 (14 wells) marked as standards: 1000 in row A, ÷ 2 each row down to 15.6 pg/mL (7 concentrations, 2 wells each)');
  await expect(plate(page).locator('[data-well=G1]')).toHaveAttribute('title', 'G1: 0.268 — standard, 15.625 pg/mL');
  await sel(page, 'H1', 'H2');
  await plate(page).getByRole('button', { name: 'Blank', exact: true }).click();
  await plate(page).getByRole('button', { name: 'Update the charts' }).click();
  B = await plateChart(page, 'smp');
  // (on this curve scipy reads well C6 at 15.54 pg/mL, under the lowest standard, 15.625: FigureLab gives it no concentration)
  let under = 0;
  for (const r of B.rows) { const v = EL.typed_series.wells[r[1]];
    if (v < EL.typed_series.standards_range[0]) { under++; expect([r[1], r[4], r[5]]).toEqual([r[1], '', 'below the lowest standard (< 15.6 pg/mL)']); }
    else expect(close(r[4], v, 0.005), `${r[1]}: ${r[4]} vs scipy ${v}`).toBe(true); }
  expect(under).toBe(1);
  t = await paramTable(page);
  expectFit(t.rows[0], EL.typed_series.scipy);
  expect(+t.rows[0].n_at_dose_0).toBe(0);
  // 3. a saved session brings the plate back, and ⌘K › ELISA opens it as it was marked
  const saved = await page.evaluate(() => JSON.stringify(serializeSession(false)));
  await page.reload();
  await page.waitForFunction(() => typeof render === 'function' && typeof _commitImage === 'function');
  await page.evaluate(ZIP);
  await page.evaluate(async s => { await applySession(JSON.parse(s)); }, saved);
  await page.waitForFunction(() => images.filter(p => p && p.type === 'chart').length === 2);
  expect((await plateChart(page, 'smp')).rows).toEqual(B.rows);
  await page.evaluate(() => _elisaCommand());
  await expect(plate(page)).toBeVisible();
  await expect(plate(page).locator('td[data-role=std]')).toHaveCount(14);
  await expect(plate(page).locator('td[data-role=blank]')).toHaveCount(2);
  await expect(plate(page).locator('td[data-role=smp]')).toHaveCount(32);
  await expect(plate(page).locator('#elisa-apply')).toHaveText('Update the charts');
  await expect(plate(page).locator('#elisa-unit')).toHaveValue('pg/mL');
  expect(errors).toEqual([]);
});

test('on the freeform canvas a plate makes two chart objects; a plate pasted into a chart\'s data box, or read with ⇄ Replace from file, is sent to the Plate dialog in words; a file with no plate grid says what was looked for', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await page.evaluate(() => { document.getElementById('layout-mode').value = 'freeform'; setLayoutMode('freeform'); });
  await dropPlate(page);
  await markSamples(page, 'E3', 'H4', 'WT LPS');
  await plate(page).getByRole('button', { name: 'Make the charts' }).click();
  const ff = await page.evaluate(() => freeformElements.filter(e => e && e.type === 'chart').map(e => [e.chart.plateRole, e.chart.kind, e.chart.data.rows.length, e.label]));
  expect(ff).toEqual([['std', 'scatter', 16, 'ELISA_IL6_plate1_Gen5.csv — standard curve'], ['smp', 'bar', 8, 'ELISA_IL6_plate1_Gen5.csv — samples']]);
  expect((await page.evaluate(() => __drawn(0))).poly.filter(p => p.n > 100)).toHaveLength(1);
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => freeformElements.filter(e => e && e.type === 'chart').length)).toBe(0);
  // back in the grid: an ordinary chart cannot take a plate, and says where a plate goes
  await page.evaluate(() => { document.getElementById('layout-mode').value = 'grid'; setLayoutMode('grid'); });
  await add(page, 'ux6-import/ELISA_IL6_concentrations.csv');
  await modal(page).locator('#chart-data-ta').fill(fs.readFileSync(path.join(FXD, 'ux6-import', 'ELISA_IL6_plate1_Gen5.csv'), 'utf8'));
  await expect(modal(page).locator('#chart-delim-info')).toContainText('⚠ This is a plate layout from BioTek Gen5 (an endpoint read: rows A–H × columns 1–12, with a standard curve), not a table this chart can take — drop the file on the window (or ⌘K › ELISA) to mark its standards, blanks and samples, fit the standard curve and chart the concentrations');
  await modal(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  // ⌘K › ELISA with no plate in the figure asks for a file; one without a grid is refused in words
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => _elisaCommand())]);
  await chooser.setFiles(path.join(FXD, 'ux6-import', 'IL2_release_antiPD1_dose.csv'));
  await page.waitForFunction(() => /holds no plate grid/.test(__toasts[__toasts.length - 1] || ''));
  expect(await lastToast(page)).toBe('IL2_release_antiPD1_dose.csv holds no plate grid FigureLab can find: it looks for a row “,1,2,3 …” over rows A, B, C … (a plate reader’s endpoint export, such as BioTek Gen5’s Results block)');
  await expect(plate(page)).toBeHidden();
  expect(errors).toEqual([]);
});

// ── the key follows the series, and every placed copy of it is the standalone one ───────────
// The placed key is drawn on the figure, in the plain and layered SVG and on the PowerPoint
// slide by separate exporters; the package carries the key file and its words. A renamed and
// recoloured fitted series must reach all of them, and the figure's raster formats must carry
// the curve (they differ with the fit on and off).
test('a fitted series renamed and recoloured after Apply: the curve, the standalone key, the key placed in the SVG, the layered SVG and the PowerPoint, the package\'s key and the legend text all follow it; the PNG carries the curve', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await add(page, 'feat-fits/two_strains_tidy.csv');
  await modal(page).locator('#chart-xlog').check();
  await apply(page);
  // the exported PNG's pixels before the fit (TIFF and PDF are written from the same redraw; their
  // files carry a date, so only the PNG is compared pixel for pixel)
  const raster = () => page.evaluate(async () => { const d = await _captureDownload(() => doExport('png'));
    const bm = await createImageBitmap(new Blob([d.data], { type: 'image/png' })), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
    const x = c.getContext('2d'); x.drawImage(bm, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data;
    let h = 7; for (let i = 0; i < px.length; i += 4) h = (h * 31 + px[i] * 65536 + px[i + 1] * 256 + px[i + 2]) >>> 0; return c.width + 'x' + c.height + ':' + h; });
  const off = await raster();
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await modal(page).getByLabel('Dose–response fit (4PL)').check();
  await apply(page);
  const on = await raster(), again = await raster();
  expect(again, 'the PNG export is the same twice').toBe(on);
  expect(on, 'the PNG carries the curve').not.toBe(off);
  // rename WT and give it another colour, figure-wide (Look › Sample colours / names)
  await page.evaluate(() => { sv('sample-names', JSON.stringify({ WT: 'Wild type' })); setSampleColour('WT', '#0072b2'); });
  await page.waitForFunction(() => /Wild type/.test(document.getElementById('key-text').value));
  const d = await page.evaluate(() => __drawn());
  expect(d.poly.filter(p => p.n > 100).map(p => p.stroke)).toEqual(['#0072b2']);
  expect(await page.evaluate(() => _figureKey().map(k => [k.name, k.color, k.line || null, k.marker, k.desc]))).toEqual([
    ['Wild type', '#0072b2', 'solid', 'circle', 'filled circles, solid fitted curve'], ['R42K', '#e69f00', null, 'circle', 'filled circles']]);
  const text = await page.evaluate(() => document.getElementById('key-text').value);
  expect(text).toBe('Wild type (blue, filled circles, solid fitted curve); R42K (orange, filled circles).');
  expect(await caption(page)).toContain('Wild type, IC50 = 1.27 µM (95 % CI 1.09–1.48)');
  const r = await page.evaluate(async () => {
    const txt = c => new TextDecoder().decode(c.data), cv = document.getElementById('fig-canvas');
    // every key swatch: line strokes and circle fills, in order
    const marks = s => ({ lines: [...s.matchAll(/<line [^>]*stroke="(#[0-9a-f]{6})"/g)].map(m => m[1]), circles: [...s.matchAll(/<circle [^>]*fill="(#[0-9a-f]{6})"/g)].map(m => m[1]) });
    // what placing the key adds to a figure SVG: the multiset difference of its marks and words
    const added = (a, b) => { const out = {}; for (const k of ['lines', 'circles']) { const left = [...a[k]]; out[k] = b[k].filter(x => { const i = left.indexOf(x); if (i >= 0) { left.splice(i, 1); return false; } return true; }); } return out; };
    const words = s => [...s.matchAll(/>([^<>]+)<\/text>/g)].map(m => m[1]);
    const wordsAdded = (a, b) => { const left = [...a]; return b.filter(x => { const i = left.indexOf(x); if (i >= 0) { left.splice(i, 1); return false; } return true; }); };
    const std = txt(await _captureDownload(() => doExport('svg', { key: true })));
    const o = { standalone: marks(std), standaloneNames: words(std) };
    for (const mode of ['flat', 'layered']) {
      sv('export-svg-mode', mode); setKeyOnFigure(false); render();
      const a = txt(await _captureDownload(() => exportSVG('t', 150, cv)));
      setKeyOnFigure(true); render();
      const b = txt(await _captureDownload(() => exportSVG('t', 150, cv)));
      o[mode] = { ...added(marks(a), marks(b)), names: wordsAdded(words(a), words(b)) };
    }
    // the PowerPoint slide: the key's swatches as a picture and each name as text beside it
    const ppt = await _captureDownload(() => exportPPTX());
    const slide = (await __zip(ppt.data)).filter(e => /^ppt\/slides\/slide\d+\.xml$/.test(e.name)).map(e => new TextDecoder().decode(e.data)).join('');
    o.pptx = { swatches: (slide.match(/name="Key swatches"/g) || []).length, names: [...slide.matchAll(/name="Key: ([^"]+)"/g)].map(m => m[1]) };
    const files = await __pkg();
    o.pkgKeyTxt = Object.entries(files).filter(([k]) => /-key\.txt$/.test(k)).map(([, v]) => v.trim());
    const ks = Object.entries(files).find(([k]) => /-key\.svg$/.test(k));
    o.pkgKeySvg = ks ? marks(ks[1]) : null;
    return o;
  });
  expect(r.standalone).toEqual({ lines: ['#0072b2'], circles: ['#0072b2', '#e69f00'] });
  expect(r.standaloneNames).toEqual(['Wild type', 'R42K']);
  for (const mode of ['flat', 'layered']) {
    expect(r[mode].lines, mode).toEqual(r.standalone.lines);
    expect(r[mode].circles, mode).toEqual(r.standalone.circles);
    expect(r[mode].names, mode).toEqual(['Wild type', 'R42K']);
  }
  expect(r.pptx).toEqual({ swatches: 1, names: ['Wild type', 'R42K'] });
  expect(r.pkgKeyTxt).toEqual([text]);
  expect(r.pkgKeySvg).toEqual(r.standalone);
  expect(errors).toEqual([]);
});

// The plate's two charts in one key: the standard curve is one row (its points and the fitted
// curve), each sample a bar row; the standalone key, the key on the figure and the words agree.
test('a plate\'s standard curve and samples share the figure\'s key: the standards are one row of points on the fitted curve, each sample a bar, the same in the standalone key, the placed key and the legend text', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await dropPlate(page);
  await markSamples(page, 'A3', 'B4', 'WT');
  await plate(page).getByRole('button', { name: 'Make the charts' }).click();
  await expect(plate(page)).toBeHidden();
  const r = await page.evaluate(async () => {
    render();
    const rows = _figureKey().map(k => [k.name, k.color, k.line || null, k.marker, k.desc]);
    const marks = s => ({ names: [...s.matchAll(/dominant-baseline="central">([^<]*)<\/text>/g)].map(m => m[1]), lines: [...s.matchAll(/<line [^>]*stroke="(#[0-9a-f]{6})"/g)].map(m => m[1]) });
    const std = marks(new TextDecoder().decode((await _captureDownload(() => doExport('svg', { key: true }))).data));
    const text = document.getElementById('key-text').value;
    setKeyOnFigure(true); render();
    return { rows, std, text, text2: document.getElementById('key-text').value, placed: annotations.filter(a => a.type === 'legend').length, rows2: _figureKey().map(k => [k.name, k.color, k.line || null, k.marker, k.desc]) };
  });
  expect(r.rows).toEqual([
    ['Standards', '#000000', 'solid', 'circle', 'filled circles, solid fitted curve'],
    ['WT 1', '#e69f00', null, 'square', 'filled bars'],
    ['WT 2', '#56b4e9', null, 'square', 'filled bars']]);
  expect(r.std).toEqual({ names: ['Standards', 'WT 1', 'WT 2'], lines: ['#000000'] });
  expect(r.text).toBe('Standards (black, filled circles, solid fitted curve); WT 1 (orange, filled bars); WT 2 (sky blue, filled bars).');
  expect(r.placed).toBe(1);
  expect(r.text2).toBe(r.text);
  expect(r.rows2).toEqual(r.rows);
  expect(errors).toEqual([]);
});

// Where the fit cannot apply, it says so: no chart at all, or a chart whose X is categories.
test('⌘K › dose–response fit with no chart says what to drop; on a bar chart of categories the fit box is not offered and ⌘K says a numeric X is needed', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(ZIP);
  await page.evaluate(() => _crvCommand());
  expect(await page.evaluate(() => __toasts[__toasts.length - 1])).toBe('No chart to fit yet: drop a table with a dose column and its replicate columns (CSV) on the window, then tick Dose–response fit (4PL) in its dialog');
  await add(page, 'ux6-import/ELISA_IL6_concentrations.csv');
  expect(await page.evaluate(() => _chartDraft.kind)).toBe('groupedBar');
  await expect(modal(page).locator('#chart-crv')).toBeHidden();
  await apply(page);
  expect(await page.evaluate(() => images.filter(p => p && p.type === 'chart').length)).toBe(1);
  await page.evaluate(() => _crvCommand());
  expect(await page.evaluate(() => __toasts[__toasts.length - 1])).toBe('A dose–response fit needs doses on a numeric X: set Chart type to Scatter (or Line) with the dose column as X, then tick Dose–response fit (4PL)');
  expect(await page.evaluate(() => !!(_chartDraft && _chartDraft.fit && _chartDraft.fit.curve))).toBe(false);
  expect(errors).toEqual([]);
});
