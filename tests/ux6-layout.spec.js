// @ts-check
// Usability round 6, group `layout`: a compliance fix button never leaves the figure worse
// (Chart room, Move tags, the legend key's place at a fixed printed width), the report after
// a fix reads the settled figure, the printed-width toast, ⌘K journals and span, files dropped
// anywhere, Restore after a tutorial, named undo steps, and the polish around them. Each test
// drives the path the tester took and fails on the build they tested (7599310).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadApp, seedPanels } = require('./helpers');

test.use({ viewport: { width: 1440, height: 900 } });

const FX = path.join(__dirname, 'fixtures', 'ux5');
const read = f => fs.readFileSync(path.join(FX, f), 'utf8');
const HELPERS = `
  window.__rows = () => [...document.querySelectorAll('#info-modal-bg .compliance-row')].map(e => ({
    label: e.querySelector('.c-label').textContent.trim(), icon: e.querySelector('.c-icon').textContent.trim(),
    text: e.textContent.replace(/\\s+/g, ' ').trim(), fixes: [...e.querySelectorAll('button')].map(b => b.textContent.trim()) }));
  window.__row = (l) => { checkCompliance(); const r = __rows().find(r => r.label === l) || null; __close(); return r; };
  window.__close = () => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); };
  window.__toast = () => (document.getElementById('toast') || {}).textContent || '';
  window.__cells = () => _gridPlacements().filter(p => p.im).map(p => p.im.label + '@' + p.r + ',' + p.c).join(' ');
`;
const settle = (page, ms = 200) => page.waitForTimeout(ms);
const toast = page => page.evaluate(() => document.getElementById('toast').textContent);

// A chart from a CSV, through the real import path and the chart dialog's Apply.
async function addChart(page, name, text) {
  const n0 = await page.evaluate(() => images.filter(p => p && p.type === 'chart').length);
  await page.evaluate(([T, n]) => addFiles([new File([T], n, { type: 'text/csv' })]), [text, name]);
  await page.waitForFunction(n0 => images.filter(p => p && p.type === 'chart').length > n0, n0);
  return page.locator('#chart-modal');
}
// Cell lengths by condition, plotted as a beeswarm per condition: its legend names the same
// two groups as its X axis (the tester's chart E).
const LENGTHS = 'condition,replicate,cell,length_um\n' + Array.from({ length: 24 }, (_, i) =>
  `${i < 12 ? 'untreated' : 'cephalexin'},R${1 + (i % 3)},${i + 1},${(i < 12 ? 3 : 11) + ((i * 7) % 5) * 0.4}`).join('\n');
async function beeswarm(page) {
  const m = await addChart(page, 'cell_length_um.csv', LENGTHS);
  await m.locator('#chart-kind').selectOption({ label: 'Beeswarm (dots)' });
  await m.locator('#chart-xcol').selectOption({ label: 'condition' });
  await m.getByRole('button', { name: 'Apply' }).click();
  await expect(m).toBeHidden();
}

// ── newcomer6-10: the report after a fix read the figure before the key had moved ─────
test('newcomer6-10: a report run straight after a layout change measures the figure once the key has taken its new place', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 4);
  const m = await addChart(page, 'swim_diameters_mm.csv', read('swim_diameters_mm.csv'));
  await m.getByRole('button', { name: 'Apply' }).click();
  await page.evaluate(() => {
    images.forEach((im, i) => { if (im.type !== 'chart') im.lut = i < 2 ? ['green', 'magenta'][i] : 'none'; });
    images.find(p => p.type === 'chart').colSpan = 2;
    sv('cols', '3'); sv('rows', '2'); sv('panel-w', '300'); sv('panel-h', '200'); onLayoutChange();
    applyPreset('nature'); sv('export-width-mm', '183'); render(); sv('key-where', 'auto'); setKeyOnFigure(true);
  });
  await settle(page);
  await page.evaluate(() => { const s = document.getElementById('export-width-mm'); s._wasMm = _physFacts().wMm; s.value = '89'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await settle(page, 300);
  const m0 = await page.evaluate(() => ['m-right', 'm-btm'].map(gv).join('/'));
  expect(m0).not.toBe('16/16');                                     // the key took a strip
  // a third row frees a cell for the key: the report drawn now is of the figure as it settles
  const now = await page.evaluate(() => { sv('rows', '3'); onLayoutChange(); checkCompliance();
    const r = __rows().find(r => r.label === 'Chart room'); return { m: ['m-right', 'm-btm'].map(gv).join('/'), row: r ? r.text : '' }; });
  await settle(page, 400);
  const later = await page.evaluate(() => { __close(); checkCompliance(); const r = __rows().find(r => r.label === 'Chart room'); __close();
    return { m: ['m-right', 'm-btm'].map(gv).join('/'), row: r ? r.text : '' }; });
  expect(later.m).not.toBe(m0);                                     // the key did move
  expect(now.m).toBe(later.m);
  expect(now.row).toBe(later.row);
  expect(errors).toEqual([]);
});

// ── fluor6-10: Chart room's span reflowed a structured grid ─────────────────────────────
test('fluor6-10: Chart room offers to hide a legend that repeats the X groups first; its span button is refused when it would move other panels', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 9);
  await beeswarm(page);
  await page.evaluate(() => {
    const i = images.findIndex(p => p.type === 'chart'); const [c] = images.splice(i, 1); images.splice(4, 0, c);
    images.forEach((im, k) => { im.label = String.fromCharCode(65 + k); });
    sv('cols', '5'); sv('rows', '2'); onLayoutChange(); applyPreset('asm'); render();
  });
  await settle(page);
  const row = await page.evaluate(() => { checkCompliance(); return __rows().find(r => r.label === 'Chart room'); });
  expect(row.fixes).toEqual(['Hide E’s legend (it repeats the X groups)', 'Give E a taller cell']);
  const cells0 = await page.evaluate(() => __cells());
  const u0 = await page.evaluate(() => [undoStack.length, redoStack.length]);
  // the span would push J to a third row: taken back, said, no undo step
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Give E a taller cell' }).click();
  await settle(page);
  expect(await page.evaluate(() => __cells())).toBe(cells0);
  expect(await page.evaluate(() => [undoStack.length, redoStack.length, gi('rows')])).toEqual([...u0, 2]);
  expect(await toast(page)).toMatch(/^Not changed: “Give E a taller cell” would have left the figure worse — J moved to other cells/);
  // the legend button: one undo step, nothing moves, and the row is gone
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Hide E’s legend (it repeats the X groups)' }).click();
  await settle(page);
  expect(await page.evaluate(() => images.find(p => p.type === 'chart').chart.style.showLegend)).toBe(false);
  expect(await page.evaluate(() => __cells())).toBe(cells0);
  expect(await page.evaluate(() => __rows().map(r => r.label))).not.toContain('Chart room');
  await page.evaluate(() => { __close(); undo(); });
  expect(await toast(page)).toMatch(/^Undone: hide chart legend/);
  expect(await page.evaluate(() => images.find(p => p.type === 'chart').chart.style.showLegend)).toBe(true);
  expect(errors).toEqual([]);
});

// ── blot6-08: a bigger cell that breaks the journal's height; Row labels and hidden panels ─
test('blot6-08: Give … a bigger cell is refused when it would take the figure past the journal’s height', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 11);
  const m = await addChart(page, 'swim_diameters_mm.csv', read('swim_diameters_mm.csv'));
  await m.getByRole('button', { name: 'Apply' }).click();
  await page.evaluate(() => { sv('cols', '3'); sv('rows', '4'); sv('panel-h', '400'); onLayoutChange(); applyPreset('nature'); sv('export-width-mm', '89'); _syncPhysReadout(); render(); });
  await settle(page);
  const h0 = await page.evaluate(() => _physFacts().hMm);
  const row = await page.evaluate(() => __row('Chart room'));
  expect(row && row.fixes.some(f => /^Give [Ll] a (taller|wider|bigger) cell$/.test(f))).toBe(true);
  // (what the old button did: one more row for F, past Nature's 170 mm)
  const would = await page.evaluate(() => { const s = snapshotState(); _ckChartRoom(); render(); const h = _physFacts().hMm; restoreState(s); undoStack.pop(); render(); return h; });
  expect(would).toBeGreaterThan(170);
  expect(h0).toBeLessThanOrEqual(170);
  await page.evaluate(() => { checkCompliance(); [...document.querySelectorAll('#info-modal-bg .compliance-row button')].find(b => /^Give [Ll] a/.test(b.textContent)).click(); __close(); });
  expect(await page.evaluate(() => [gi('rows'), Math.round(_physFacts().hMm)])).toEqual([4, Math.round(h0)]);
  expect(await toast(page)).toMatch(/the figure \d+ mm tall, over Nature’s 170 mm/);
  // without a journal height to keep, the row it adds has no "Row 5" heading beside the chart
  await page.evaluate(() => { sc('show-row-labels', true); onLayoutChange(); setAxisLabels('row', ['WT', 'ΔfliC', 'Δmot', 'ΔcheY']); sv('target-journal', 'none'); _lastPresetName = ''; render(); _ckFix('ckchartroom'); });
  expect(await page.evaluate(() => [gi('rows'), axisLabelValues('row').slice(0, 5)])).toEqual([5, ['WT', 'ΔfliC', 'Δmot', 'ΔcheY', '']]);
  expect(errors).toEqual([]);
});

test('blot6-08: ticking Row labels with hidden panels keeps every shown panel in the grid', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 5);
  await page.evaluate(() => { sv('cols', '2'); sv('rows', '2'); onLayoutChange(); images[1].excluded = true; renderImgList(); render(); });
  expect(await page.evaluate(() => _gridPlacements().unplaced)).toBe(0);
  await page.locator('#show-row-labels').check({ force: true });
  await settle(page);
  // leaving B's cell blank would push a panel out of the 2 × 2 grid: Auto closes up, and says why
  expect(await page.evaluate(() => [_gridPlacements().unplaced, _hiddenLeavesGap()])).toEqual([0, false]);
  expect(await page.evaluate(() => document.getElementById('hidden-gap-note').textContent)).toMatch(/leaving gaps would push panels out of the grid/);
  // with room for the gap, Auto keeps it (the round-2 behaviour)
  await page.evaluate(() => { sv('rows', '3'); onLayoutChange(); render(); });
  expect(await page.evaluate(() => _hiddenLeavesGap())).toBe(true);
  expect(errors).toEqual([]);
});

// ── fluor6-11 / fluor5-03: Move tags put them on the scale bars ─────────────────────────
test('fluor6-11: the tag fix takes the corner with the fewest overlaps — never the edge where the scale bars are', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  // a 5 × 2 merge figure under EMBO J, calibrated, scale bars at the bottom right, two long typed tags
  await page.evaluate(async () => {
    const mk = (g) => { const c = document.createElement('canvas'); c.width = 200; c.height = 200; const x = c.getContext('2d'); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, 0, 200, 200); return c.toDataURL(); };
    for (let i = 0; i < 10; i++) { const src = mk(20 + i * 5); await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, 'cell' + i + '.png'); r(); }; im.src = src; }); }
    sv('cols', '5'); sv('rows', '2'); onLayoutChange();
    const L = ['blue', 'magenta', 'green'];
    images.forEach((im, i) => { const k = i % 5; if (k < 3) im.lut = L[k]; else if (k === 3) { im.lut = 'blue';
      im.channels = [{ img: images[1].img, src: images[1].src, lut: 'magenta', name: 'm.tif', blackPt: 0, whitePt: 255 }, { img: images[2].img, src: images[2].src, lut: 'green', name: 'g.tif', blackPt: 0, whitePt: 255 }]; }
      im.umPerPx = 0.1; im.sbOn = true; im.sbUm = 5; });
    sv('key-names', JSON.stringify({ blue: 'DAPI', magenta: 'mScarlet-Parkin', green: 'mito-GFP' }));
    sc('tag-channels', true); sc('show-labels', true);
    applyPreset('embo'); images[3].tag = 'DAPI mScarlet-Parkin mito-GFP merge'; images[8].tag = 'DAPI mScarlet-Parkin mito-GFP merge'; render();
  });
  await settle(page);
  const cost = p => page.evaluate((p) => { const was = gv('tag-pos'); sv('tag-pos', p); _ckSettle(true); const r = { o: _ckTextOver().pairs.length, sb: _scaleBarsNotDrawn().length }; sv('tag-pos', was); _ckSettle(true); return r; }, p);
  const before = await cost('tr'), bottom = await cost('br');
  expect(before.o).toBeGreaterThan(0);
  expect(bottom.o).toBeGreaterThan(before.o);           // the old button's move: tags onto the scale-bar labels
  const row = await page.evaluate(() => __row('Text over text'));
  expect(row.fixes).toEqual(['Move tags to a clear corner']);
  await page.evaluate(() => { checkCompliance(); [...document.querySelectorAll('#info-modal-bg .compliance-row button')].find(b => b.textContent.trim() === 'Move tags to a clear corner').click(); __close(); });
  const after = await page.evaluate(() => { _ckSettle(true); return { pos: gv('tag-pos'), o: _ckTextOver().pairs.length, sb: _scaleBarsNotDrawn().length }; });
  expect(after).toEqual({ pos: 'tl', o: 0, sb: 0 });
  expect(await toast(page)).toMatch(new RegExp(`^Tags moved to the top left of each panel — ${before.o} overlaps before, none now`));
  // when no corner is better, nothing moves and no step is recorded
  const u = await page.evaluate(() => undoStack.length);
  await page.evaluate(() => { _ckTextOverFix(); });
  expect(await page.evaluate(() => [gv('tag-pos'), undoStack.length])).toEqual(['tl', u]);
  expect(await toast(page)).toMatch(/^The tags stay where they are/);
  expect(errors).toEqual([]);
});

// ── fluor6-12: the key in Free space shrank a fixed-width figure ────────────────────────
test('fluor6-12: at a journal’s fixed width, Free space puts the key under a full grid — the panels keep their printed size', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 15);
  await page.evaluate(() => {
    sv('cols', '5'); sv('rows', '3'); onLayoutChange();
    images.forEach((im, i) => { im.lut = ['green', 'magenta', 'blue'][i % 3]; });
    applyPreset('asm'); render();
  });
  await settle(page);
  const w0 = await page.evaluate(() => { const b = panelBounds[0]; return b.w * _physFacts().wMm / canvasLogicalW; });
  const t = await page.evaluate(() => { sv('key-where', 'auto'); setKeyOnFigure(true); return __toast(); });
  await settle(page, 300);
  const r = await page.evaluate(() => ({ right: +gv('m-right'), btm: +gv('m-btm'), w: panelBounds[0].w * _physFacts().wMm / canvasLogicalW }));
  expect(r.right).toBe(16);
  expect(r.btm).toBeGreaterThan(16);
  expect(r.w).toBeCloseTo(w0, 1);
  expect(t).toMatch(/bottom margin grew/);
  expect(errors).toEqual([]);
});

// ── newcomer4-04: a key in an empty cell sat in the margin, not with the panels ─────────
test('newcomer4-04: a key placed in an empty cell keeps inside the panel block’s edges', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 5);
  await page.evaluate(() => { sv('cols', '3'); sv('rows', '2'); onLayoutChange(); images.forEach((im, i) => { im.lut = ['green', 'magenta'][i % 2]; }); render();
    sv('key-where', 'auto'); setKeyOnFigure(true); });
  await settle(page, 300);
  const g = await page.evaluate(() => { const k = annotations.find(a => a.type === 'legend'), W = canvasLogicalW, H = canvasLogicalH;
    const P = panelBounds.filter(b => images[b.idx]);
    return { kx: k.xf * W, kr: k.xf * W + k._w, ky: k.yf * H, kb: k.yf * H + k._h, pl: Math.min(...P.map(b => b.x)), pr: Math.max(...P.map(b => b.x + b.w)),
      pt: Math.min(...P.map(b => b.y)), pb: Math.max(...P.map(b => b.y + b.h)), right: +gv('m-right') }; });
  expect(g.right).toBe(16);                                         // in the empty cell, no margin grown
  expect(g.kx).toBeGreaterThanOrEqual(g.pl - 0.5);
  expect(g.kr).toBeLessThanOrEqual(g.pr + 0.5);
  expect(g.kb).toBeLessThanOrEqual(g.pb + 0.5);
  expect(errors).toEqual([]);
});

// ── newcomer6-15: the printed-width toast went missing ──────────────────────────────────
test('newcomer6-15: Printed width 183 → 89 → 183 → 89 mm chosen in the select says each time that text grows against the pictures', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  await page.evaluate(() => { applyPreset('nature'); sv('export-width-mm', '183'); render(); _cmdpGoto('export-width-mm'); });
  await settle(page);
  const sel = page.locator('#export-width-mm');
  const seen = [];
  // the first change as a person makes it; the next two while the select keeps focus, as
  // keyboard arrows or a script change it (no new focus or pointer event reaches it)
  await sel.selectOption('89'); await settle(page, 150); seen.push(await toast(page));
  for (const v of ['183', '89']) {
    await page.evaluate(v => { document.getElementById('toast').textContent = ''; const s = document.getElementById('export-width-mm'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    await settle(page, 150); seen.push(await toast(page)); }
  expect(seen[0]).toMatch(/^Printed width 183 → 89 mm: text keeps its point size, so it is 2\.06× larger against the pictures now/);
  expect(seen[2]).toMatch(/^Printed width 183 → 89 mm: text keeps its point size/);
  expect(errors).toEqual([]);
});

// ── newcomer6-05: ⌘K and clinical journals ──────────────────────────────────────────────
test('newcomer6-05: ⌘K finds clinical and Nature-family journals by name or abbreviation, says there is no preset, and changes nothing', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  const top = q => page.evaluate((q) => { openCmdPalette(); _cmdpRender(q); const t = _cmdpFiltered.slice(0, 2).map(c => c.label); closeCmdPalette(); return t; }, q);
  for (const [q, re] of [['nejm', /no preset for The New England Journal of Medicine/], ['lancet', /no preset for The Lancet/], ['jama', /no preset for JAMA/],
    ['j invest dermatol', /no preset for Journal of Investigative Dermatology/], ['british journal of dermatology', /no preset for British Journal of Dermatology/],
    ['jaad', /no preset for Journal of the American Academy of Dermatology/], ['cell reports medicine', /no preset for Cell Reports Medicine/],
    ['nature medicine', /no preset for Nature Medicine/]]) {
    expect((await top(q))[0], q).toMatch(re);
  }
  // a miss that reads like a journal lists the journals FigureLab knows first
  expect((await top('annals of clinical dermatology'))[0]).toMatch(/^Journal: other journals/);
  const u0 = await page.evaluate(() => [undoStack.length, gv('target-journal')]);
  await page.locator('body').click({ position: { x: 700, y: 5 } });
  await page.keyboard.press('Control+k'); await page.locator('#cmdp-input').fill('nature medicine'); await page.keyboard.press('Enter');
  expect(await page.evaluate(() => [undoStack.length, gv('target-journal')])).toEqual(u0);
  await expect(page.locator('#toast')).toContainText('no Nature Medicine preset');
  await expect(page.locator('#toast')).toContainText('The nearest preset is Nature');
  await page.keyboard.press('Control+k'); await page.locator('#cmdp-input').fill('nejm'); await page.keyboard.press('Enter');
  await expect(page.locator('#toast')).toContainText('choose None / general here and set Export › Printed width');
  expect(errors).toEqual([]);
});

// ── newcomer6-06: files dropped on the welcome card did nothing ─────────────────────────
async function dropOn(page, sel, name, text, type) {
  return page.evaluate(([sel, name, text, type]) => {
    const t = document.querySelector(sel); const dt = new DataTransfer(); dt.items.add(new File([text], name, { type }));
    const r = t.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 10, clientY: r.top + 10 };
    t.dispatchEvent(new DragEvent('dragenter', o)); const over = new DragEvent('dragover', o); t.dispatchEvent(over);
    const ov = document.getElementById('win-drop-ov'), shown = !!ov && ov.style.display !== 'none';
    const d = new DragEvent('drop', o); t.dispatchEvent(d);
    return { overPrevented: over.defaultPrevented, dropPrevented: d.defaultPrevented, shown };
  }, [sel, name, text, type]);
}
test('newcomer6-06: a file dropped on the welcome card or the canvas area is added, never opened by the browser in place of the figure', async ({ page }) => {
  const errors = await loadApp(page);
  const r = await dropOn(page, '#empty-state .es-drop', 'grosor.csv', read('swim_diameters_mm.csv'), 'text/csv');
  expect(r).toEqual({ overPrevented: true, dropPrevented: true, shown: true });
  await page.waitForFunction(() => images.some(p => p && p.type === 'chart'));
  await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
  // onto the canvas area, once there is a figure
  const r2 = await dropOn(page, '#canvas-wrap', 'more.csv', read('swim_diameters_mm.csv'), 'text/csv');
  expect(r2.dropPrevented).toBe(true);
  await page.waitForFunction(() => images.filter(p => p && p.type === 'chart').length === 2);
  // the sidebar box adds it once, not twice
  await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
  await dropOn(page, '#drop-zone', 'third.csv', read('swim_diameters_mm.csv'), 'text/csv');
  await page.waitForFunction(() => images.filter(p => p && p.type === 'chart').length >= 3);
  await settle(page, 300);
  expect(await page.evaluate(() => images.filter(p => p && p.type === 'chart').length)).toBe(3);
  expect(await page.evaluate(() => { const o = document.getElementById('win-drop-ov'); return !o || o.style.display === 'none'; })).toBe(true);
  expect(errors).toEqual([]);
});

// ── blot6-09: ⌘K span with another section open; ISSUES: its hint hid the no-cell warning ─
test('blot6-09: ⌘K span opens Images and focuses Col span from any section; a span that pushes a panel out still says so', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 4);
  await page.evaluate(() => { sv('cols', '2'); sv('rows', '2'); onLayoutChange(); render();
    document.querySelectorAll('aside.sidebar details').forEach(d => { d.open = false; }); _cmdpGoto('export-width-mm'); selectedPanel = 0; });
  await settle(page, 200);
  await page.locator('body').click({ position: { x: 700, y: 5 } });
  await page.evaluate(() => { selectedPanel = 0; });
  await page.keyboard.press('Control+k'); await page.locator('#cmdp-input').fill('span'); await page.keyboard.press('Enter');
  await settle(page, 300);
  expect(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('f-colspan'))).toBe(true);
  await page.keyboard.type('2'); await page.keyboard.press('Tab');
  await settle(page, 300);
  expect(await page.evaluate(() => images[0].colSpan)).toBe(2);
  await expect(page.locator('#toast')).toContainText('has no cell in the 2 × 2 grid');
  expect(errors).toEqual([]);
});

// ── newcomer6-14: ⌘Z after Restore my figure brought the tutorial back ──────────────────
test('newcomer6-14: after Restore my figure, Ctrl+Z undoes the author’s own last change, not the restore', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  await page.evaluate(() => { pushUndo(); images[0].label = 'X'; logAction('relabel', {}); renderImgList(); render(); });
  const mine = await page.evaluate(() => undoStack.length);
  page.once('dialog', d => d.accept());
  await page.evaluate(async () => { await startTutorial('channels'); });
  await page.waitForSelector('#tour-ov');
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirm-modal-bg')).toContainText('Ctrl+Z then undoes your own last change');
  await page.locator('#cm-ok').click();
  await settle(page);
  expect(await page.evaluate(() => [images.length, images[0].label, undoStack.length])).toEqual([2, 'X', mine]);
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => [images.length, images[0].label])).toEqual([2, 'A']);
  expect(errors).toEqual([]);
});

// ── fluor6-17: undo toasts that name no step ────────────────────────────────────────────
test('fluor6-17: Ctrl+Z names Balance margins, Move tags and a side-panel control', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(HELPERS);
  await seedPanels(page, 4);
  await page.evaluate(() => { sv('m-left', '200'); sv('m-right', '16'); sv('export-width-mm', '89'); onLayoutChange(); render(); checkCompliance();
    _auditFix('ckbalance'); __close(); undo(); });
  expect(await toast(page)).toMatch(/^Undone: balance margins \(/);
  await page.evaluate(() => { _cmdpGoto('cols'); });
  await page.locator('#cols').fill('3'); await page.locator('#cols').press('Tab');
  await settle(page, 100);
  await page.evaluate(() => undo());
  expect(await toast(page)).toMatch(/^Undone: columns \(/i);
  expect(errors).toEqual([]);
});

// ── fluor6-13: the inset's "first free cell" was far from its parent, unsaid ────────────
test('fluor6-13: Add linked inset… names where the first free cell is', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 5);
  await page.evaluate(() => { sv('cols', '3'); sv('rows', '2'); onLayoutChange(); render(); selectedPanel = 0; pickInsetRegion(); });
  await settle(page);
  const t = await page.locator('#inset-place option[value="free"]').textContent();
  expect(t).toBe('in the first free cell: after E, row 2 (no panel moves)');
  expect(errors).toEqual([]);
});

// ── phage6-09: the ruler CSV stated the panel's size at export, not when the ends were placed
test('phage6-09: the rulers CSV gives the source px per figure px the ends were placed with', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 4);
  const r = await page.evaluate(() => {
    sv('cols', '2'); sv('rows', '2'); onLayoutChange(); images[0].umPerPx = 0.5; images[0].colSpan = 2; images[0].rowSpan = 2; sv('rows', '3'); onLayoutChange(); render();
    const b = panelBounds.find(p => p.idx === 0), W = canvasLogicalW, H = canvasLogicalH;
    annotations.push({ type: 'ruler', xf: (b.x + b.w * 0.3) / W, yf: (b.y + b.h * 0.5) / H, x2f: (b.x + b.w * 0.6) / W, y2f: (b.y + b.h * 0.5) / H, width: 1 });
    _rulerBind(annotations[annotations.length - 1]);
    const placed = _panelSourceMap(b, images[0]).kx;
    images[0].colSpan = 1; images[0].rowSpan = 1; onLayoutChange(); render();
    const now = _panelSourceMap(panelBounds.find(p => p.idx === 0), images[0]).kx;
    const csv = _rulerCSV().split('\n'); const hi = csv.findIndex(l => l.startsWith('Ruler,')); const head = csv[hi].split(','), row = csv[hi + 1].split(',');
    return { placed, now, col: +row[head.indexOf('Source px per figure px')] };
  });
  expect(r.now).toBeGreaterThan(r.placed * 1.5);
  expect(r.col).toBeCloseTo(r.placed, 2);
  expect(errors).toEqual([]);
});

// ── phage6-16: the repro log after reopening a session ──────────────────────────────────
test('phage6-16: a saved session carries the figure’s log; a gene map’s region is logged', async ({ page, browser }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 2);
  const S = await page.evaluate(() => { applyPreset('plos'); return JSON.stringify(serializeSession(true)); });
  const p2 = await browser.newPage();
  const errors2 = await loadApp(p2);
  await p2.evaluate((S) => applySession(JSON.parse(S), { origin: 'file' }), S);
  await p2.waitForFunction(() => images.length === 2);
  const acts = await p2.evaluate(() => reproLog.map(e => e.action + (e.name ? ':' + e.name : '')));
  expect(acts).toContain('preset:plos');
  expect(acts.filter(a => a.startsWith('addImage')).length).toBe(2);
  await p2.close();
  // a gene map's region is in its log line
  const src = fs.readFileSync(path.join(FX, 'Tq4_complete_genome_features.gb'), 'utf8');
  await page.evaluate(([T]) => addFiles([new File([T], 'Tq4.gb', { type: 'text/plain' })]), [src]);
  await page.waitForFunction(() => images.some(p => p && p.type === 'genemap'));
  await page.waitForFunction(() => document.getElementById('genemap-modal') && document.getElementById('genemap-modal').classList.contains('open'));
  await page.locator('#gm-from').fill('1000'); await page.locator('#gm-to').fill('9000');
  await page.locator('#genemap-modal').getByRole('button', { name: /^Apply/ }).click();
  await settle(page);
  expect(await page.evaluate(() => reproLog.filter(e => e.action === 'genemapEdit').pop().region)).toBe('1000-9000');
  expect(errors).toEqual([]);
  expect(errors2).toEqual([]);
});

// ── newcomer2-18: the toolbar took a quarter of a phone's height ────────────────────────
test('newcomer2-18: on a 390 px phone the toolbar is one row, and ⋯ More opens the rest', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await loadApp(page);
  const h = await page.evaluate(() => document.getElementById('canvas-toolbar').getBoundingClientRect().height);
  expect(h).toBeLessThan(110);
  await expect(page.getByRole('button', { name: 'Export TIFF' })).toBeHidden();
  await page.locator('#tb-more').click();
  await expect(page.getByRole('button', { name: 'Export TIFF' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

// ── charts4-05: brackets squeezed the plot with no word in the chart dialog ─────────────
test('charts4-05: the chart dialog says when the figure draws its plot squeezed', async ({ page }) => {
  const errors = await loadApp(page);
  await seedPanels(page, 4);
  const m = await addChart(page, 'swim_diameters_mm.csv', read('swim_diameters_mm.csv'));
  await m.getByRole('button', { name: 'Apply' }).click();
  await page.evaluate(() => { images.find(p => p.type === 'chart').colSpan = 2; sv('cols', '3'); sv('rows', '2'); sv('panel-w', '300'); sv('panel-h', '200'); onLayoutChange();
    applyPreset('nature'); sv('export-width-mm', '89'); render(); });
  await settle(page);
  const squeezed = await page.evaluate(() => { const r = _chartFitRow(); return !!(r && /its plot is/.test(r.note)); });
  expect(squeezed).toBe(true);
  await page.evaluate(() => openDataPanelEditor(images.findIndex(p => p && p.type === 'chart')));
  await expect(page.locator('#chart-fig-note')).toBeVisible();
  await expect(page.locator('#chart-fig-note')).toContainText(/In the figure \([\d.]+ × [\d.]+ mm\) the plot is [\d.]+ mm tall/);
  expect(errors).toEqual([]);
});
