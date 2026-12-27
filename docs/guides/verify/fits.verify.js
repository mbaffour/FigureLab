// Verifies Tasks 9 and 10 of docs/guides/charts.md through the visible UI: a dose–response table gets a
// four-parameter logistic fit in the Chart dialog (EC50 with its 95 % interval, in the dialog,
// the caption, Methods and the source data), a table cut short gets no EC50, and a plate
// reader's endpoint plate is marked in the Plate dialog and becomes a standard curve and a
// concentrations chart. The inputs are generated here from curves whose parameters are known,
// so every number the app gives is checked against the truth it was made from.
//   NODE_PATH=tests/node_modules node docs/guides/verify/fits.verify.js
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const { step, expect, btn } = L;

// ---- inputs and their truth --------------------------------------------------------------
const hill = (x, b, t, m, h) => x > 0 ? b + (t - b) / (1 + Math.pow(x / m, -h)) : b;
const rnd = L.rng(20261128);
// a dose–response: EC50 2.5 nM, Hill 1.2, 5 → 80, three replicates with a little noise
const DR = { bottom: 5, top: 80, ec50: 2.5, hill: 1.2 };
const doses = [0, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100, 300];
const drRows = doses.map(d => [d, ...[0, 1, 2].map(() => +(hill(d, DR.bottom, DR.top, DR.ec50, DR.hill) + L.gauss(rnd) * 1.2).toFixed(2))]);
const drCsv = 'agonist_nM,Rep1,Rep2,Rep3\n' + drRows.map(r => r.join(',')).join('\n') + '\n';
const drShort = 'agonist_nM,Rep1,Rep2,Rep3\n' + drRows.filter(r => r[0] <= 1).map(r => r.join(',')).join('\n') + '\n';
// a plate: standards 800 ÷ 2 down rows A–G of columns 1–2, H1–H2 buffer; four samples in duplicate
const SC = { bottom: 0.06, top: 3.1, ec50: 150, hill: 1.1 };
const stdConc = [800, 400, 200, 100, 50, 25, 12.5];
const SAMPLES = { 'ctrl 1': 30, 'ctrl 2': 42, 'LPS 1': 310, 'LPS 2': 520 };   // true pg/mL in the well
const od = c => +hill(c, SC.bottom, SC.top, SC.ec50, SC.hill).toFixed(4);
const grid = 'ABCDEFGH'.split('').map((r, i) => {
  const row = Array(12).fill(0.045);
  row[0] = row[1] = i < 7 ? od(stdConc[i]) : SC.bottom;
  if (i < 4) { const c = Object.values(SAMPLES)[i]; row[2] = od(c); row[3] = od(c); }
  if (i === 4) { row[2] = row[3] = od(5); }                                      // a sample under the lowest standard
  return r + ',' + row.join(',') + ',450';
});
const plateCsv = ['Software Version,3.11.19', '', 'Plate Number,Plate 1', 'Reader Type:,Synergy H1', '', 'Procedure Details', 'Plate Type,96 WELL PLATE', 'Read,Absorbance Endpoint', '', 'Results', '',
  ',1,2,3,4,5,6,7,8,9,10,11,12,', ...grid, ''].join('\n');

(async () => {
  const T = await L.start('fits');
  const p = T.page;
  const inp = path.join(T.out, 'inputs');
  const file = (n, text) => { const f = path.join(inp, n); fs.writeFileSync(f, text); return f; };
  const chart = p.locator('#chart-modal'), plate = p.locator('#elisa-modal');
  const dropZone = () => p.getByText('Drop or click to add images');
  const out = () => chart.locator('#chart-crv-out').innerText();
  const num = (re, s) => { const m = re.exec(s); if (!m) throw new Error(`no ${re} in: ${s}`); return +m[1]; };

  await step(T, '1.1 Drop the dose table: it becomes a line chart of the mean of the replicate columns, and the Chart dialog opens', async () => {
    await L.pickFiles(T, dropZone(), [file('agonist_dose.csv', drCsv)]);
    await chart.waitFor({ state: 'visible' });
    const t = await L.toasts(T);
    expect(/Imported 10 rows from agonist_dose\.csv — chart panel A in the grid: line chart of the mean of Rep1, Rep2, Rep3 against agonist_nM/.test(t), 'toast: ' + t);
    return t;
  });
  await step(T, '1.2 Tick log X, then Dose–response fit (4PL): the EC50 with its 95 % CI, the Hill slope, top, bottom, R² and n appear under the box', async () => {
    await chart.getByLabel('log X').check();
    await chart.getByLabel('Dose–response fit (4PL)').check();
    await p.waitForTimeout(300);
    const s = await out();
    const ec = num(/EC50 = ([\d.]+) nM/, s), lo = num(/95 % CI ([\d.]+)–/, s), hi = num(/95 % CI [\d.]+–([\d.]+)\)/, s);
    expect(Math.abs(ec - DR.ec50) / DR.ec50 < 0.08, `EC50 ${ec} vs true ${DR.ec50}`);
    expect(lo < DR.ec50 && DR.ec50 < hi, `the true EC50 ${DR.ec50} is outside the interval ${lo}–${hi}`);
    expect(Math.abs(num(/Hill slope ([\d.]+)/, s) - DR.hill) < 0.15 && /n = 30/.test(s), s);
    expect(/fitted to every replicate value, not the means; the 3 values at dose 0 are in the fit \(a log X cannot show them\); the fitted curve replaces the line joining the means/.test(s), s);
    await L.shot(T, 'fits-dialog', chart.locator('.modal'));
    return s.split('\n').slice(0, 2).join(' / ');
  });
  await step(T, '1.3 mark EC50, Apply: "Chart updated"; the curve is drawn with a dashed drop line', async () => {
    await chart.getByLabel('mark EC50').check();
    await chart.getByRole('button', { name: 'Apply' }).click(); await p.waitForTimeout(500);
    const t = await L.toasts(T);
    expect(/Chart updated/.test(t), 'toast: ' + t);
    await L.shot(T, 'fits-chart', p.locator('#fig-canvas'));
    return t;
  });
  await step(T, '1.4 Export › ✦ Generate Caption and Write Methods: the EC50 in the caption, the model, weighting and version in Methods', async () => {
    await L.openSection(T, 'Export');
    await btn(T, '✦ Generate Caption').click(); await p.waitForTimeout(400);
    const cap = await p.locator('#caption-out').inputValue();
    expect(/Curve: four-parameter logistic fit to the individual values \(replicates are not averaged\); EC50 = [\d.]+ nM \(95 % CI [\d.]+–[\d.]+\), Hill slope [\d.]+, R² = 0\.\d+, n = 30\. The 3 values at dose 0 are in the fit, though the log axis cannot show them\. The dashed drop line marks the EC50\./.test(cap), cap);
    await p.locator('button[onclick^="writeMethodsParagraph("]').click(); await p.waitForTimeout(400);
    const m = await p.locator('#methods-out').inputValue();
    expect(/Dose–response curves \(chart A\) were fitted in FigureLab v[\d.]+ with the four-parameter logistic model y = bottom \+ \(top − bottom\)\/\(1 \+ \(x\/EC50\)\^\(−Hill slope\)\), by unweighted least squares/.test(m), m);
    const key = await p.locator('#key-text').inputValue();
    expect(/filled circles, solid fitted curve/.test(key), 'legend text: ' + key);
    return cap.match(/EC50 = [^,]+/)[0] + ' · key: ' + key;
  });
  await step(T, '1.5 The submission package\'s source data hold the parameter table', async () => {
    const f = await L.download(T, () => p.locator('button[onclick="exportSubmissionPackage()"]').click(), /\.zip$/);
    const name = L.zipList(f).find(n => /^source-data\/.*agonist_dose.*\.csv$/.test(n) || /^source-data\/A\.csv$/.test(n)) || L.zipList(f).find(n => /^source-data\//.test(n));
    const csv = L.zipRead(f, name).toString('utf8');
    expect(/# Curve fit \(FigureLab v/.test(csv) && /\nseries,model,status,midpoint,value,ci95_low,ci95_high,hill_slope/.test(csv), csv.slice(-600));
    const row = csv.split('\n').find(l => /,4PL,ok,EC50,/.test(l));
    expect(row, 'no fitted row');
    const v = +row.split(',')[4];
    expect(Math.abs(v - DR.ec50) / DR.ec50 < 0.08, `EC50 ${v}`);
    return `${name}: ${row.split(',').slice(0, 7).join(',')}`;
  });
  await step(T, '2.1 A table cut before the upper plateau: no EC50 is given, in the dialog and in ✓ Check journal compliance', async () => {
    await L.pickFiles(T, dropZone(), [file('agonist_low_doses.csv', drShort)]);
    await chart.waitFor({ state: 'visible' });
    await chart.getByLabel('log X').check();
    await chart.getByLabel('Dose–response fit (4PL)').check(); await p.waitForTimeout(300);
    const s = await out();
    expect(/⚠ (no EC50 is given|not fitted): /.test(s) && !/EC50 = /.test(s), s);
    await chart.getByRole('button', { name: 'Apply' }).click(); await p.waitForTimeout(400);
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click(); await p.waitForTimeout(500);
    const row = await p.locator('#info-modal-bg .compliance-row', { hasText: 'Curve fits' }).innerText();
    expect(/B: (no EC50 is given|not fitted): /.test(row), row);
    await p.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); });
    return s.split('\n')[0].slice(0, 200);
  });
  await step(T, '3.1 Drop a plate reader\'s endpoint plate: the Plate dialog opens on the grid', async () => {
    await L.toasts(T);
    await L.pickFiles(T, dropZone(), [file('IL6_plate_Gen5.csv', plateCsv)]);
    await plate.waitFor({ state: 'visible' });
    const t = await L.toasts(T);
    expect(/“IL6_plate_Gen5\.csv” is a plate from BioTek Gen5 \(rows A–H × columns 1–12, read 450\) — mark the standards, blanks and samples in the Plate dialog/.test(t), 'toast: ' + t);
    return t;
  });
  const sel = async (a, z) => { await plate.locator(`[data-well=${a}]`).click(); if (z) await plate.locator(`[data-well=${z}]`).click({ modifiers: ['Shift'] }); };
  await step(T, '3.2 Select A1–G2, first 800, ÷ 2, Standards; H1–H2, Blank', async () => {
    await plate.locator('#elisa-unit').fill('pg/mL');
    await sel('A1', 'G2');
    await plate.getByLabel('First standard concentration').fill('800');
    await plate.getByRole('button', { name: 'Standards', exact: true }).click();
    const t1 = await L.toasts(T);
    expect(/A1–G2 \(14 wells\) marked as standards: 800 in row A, ÷ 2 each row down to 12\.5 pg\/mL \(7 concentrations, 2 wells each\)/.test(t1), t1);
    await sel('H1', 'H2');
    await plate.getByRole('button', { name: 'Blank', exact: true }).click();
    const s = await plate.locator('#elisa-out').innerText();
    expect(/Standard curve \(4PL, 14 wells, 12\.5–800 pg\/mL\): midpoint 1[45]\d pg\/mL/.test(s) && /Blank: mean of 2 wells \(0\.060\) subtracted from every well/.test(s), s);
    return t1;
  });
  await step(T, '3.3 Select A3–D4, name the four samples, Samples; E3–E4 as a fifth: each concentration is the true one, and the well under the standards gets none', async () => {
    await sel('A3', 'D4');
    await plate.getByLabel('Sample name').fill(Object.keys(SAMPLES).join(', '));
    await plate.getByRole('button', { name: 'Samples', exact: true }).click();
    await sel('E3', 'E4');
    await plate.getByLabel('Sample name').fill('trace');
    await plate.getByRole('button', { name: 'Samples', exact: true }).click();
    const rows = await plate.locator('#elisa-samples tr[data-sample]').evaluateAll(L => L.map(tr => tr.innerText.replace(/\s+/g, ' ').trim()));
    for (const [n, c] of Object.entries(SAMPLES)) { const r = rows.find(x => x.startsWith(n + ' ')); expect(r, 'no row for ' + n);
      const v = num(/1 ([\d.]+) ± /, r); expect(Math.abs(v - c) / c < 0.01, `${n}: ${v} vs true ${c}`); }
    const tr = rows.find(x => x.startsWith('trace '));
    expect(/⚠ every well out of range, not reported: below the lowest standard \(< 12\.5 pg\/mL\)/.test(tr), tr);
    await L.shot(T, 'fits-plate', plate.locator('.modal'));
    return rows.join(' | ').slice(0, 300);
  });
  await step(T, '3.4 Make the charts: the standard curve and the samples are two panels; marking again updates both', async () => {
    await plate.getByRole('button', { name: 'Make the charts' }).click(); await p.waitForTimeout(600);
    const t = await L.toasts(T);
    expect(/Plate read: the standard curve \(14 wells, R² [\d.]+\) is panel C and 5 samples are panel D — 2 of 10 sample wells out of range, not reported/.test(t), 'toast: ' + t);
    await L.cmdk(T, 'elisa');
    await plate.waitFor({ state: 'visible' });
    expect((await plate.locator('#elisa-apply').innerText()) === 'Update the charts', 'button');
    await sel('E3', 'E4');
    await plate.getByRole('button', { name: 'Clear', exact: true }).click();
    await plate.getByRole('button', { name: 'Update the charts' }).click(); await p.waitForTimeout(600);
    const t2 = await L.toasts(T);
    expect(/Plate marked again — both charts updated: the standard curve \(14 wells, R² [\d.]+\) is panel C and 4 samples are panel D$/.test(t2.split(' | ').pop()), 'toast: ' + t2);
    await L.shot(T, 'fits-plate-charts', p.locator('#fig-canvas'));
    return t2.split(' | ').pop();
  });
  await L.finish(T);
})();
