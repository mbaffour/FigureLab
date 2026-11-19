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
