// @ts-check
// Fixes for the review of the five gel features (overlay on the figure, lane editing by
// hand, Rf anchors, replicate summary, linear-range check): one test per finding, each
// failing on the build before its fix.
//
// Every gel is synthesised in the page, as in gel.spec.js: rectangular lanes holding bands
// with a Gaussian row profile of known amplitude, so volumes are in the ratio of the
// amplitudes. Controls are driven through the dialog where the finding was about the
// dialog; toasts are recorded, since most findings were about nothing being said.
const { test, expect } = require('@playwright/test');
const { loadApp } = require('./helpers');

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
    const clip = spec.clip != null ? spec.clip : 255, floor = spec.floor || 0;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), id = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const sg = model(i + 0.5, j + 0.5), n = spec.noise ? (rnd() - 0.5) * 2 * spec.noise : 0;
      const v = spec.pol === 'dark' ? spec.bg - sg + n : spec.bg + sg + n;
      const g = Math.max(floor, Math.min(clip, Math.round(v))), k = (j * W + i) * 4;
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
};
async function setup(page) {
  const errors = await loadApp(page);
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.evaluate(GEN);
  return errors;
}
const make = (page, spec) => page.evaluate(s => window.__gelMake(s), spec);
// The toasts shown since the last call.
const toasts = (page) => page.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const said = async (page) => (await toasts(page)).map(t => t.m).join(' | ');
const openGel = async (page, idx) => { await page.evaluate(i => openGelAnalysis(i), idx || 0); await page.waitForSelector('#gel-modal-bg'); };
// A button of the lane dialog, by its visible text.
async function clickGel(page, text) { await page.locator('#gel-modal-bg button', { hasText: text }).first().click(); await page.waitForTimeout(60); }
const pickLane = async (page, li) => { await page.selectOption('#gel-prof-lane', String(li)); await page.waitForTimeout(40); };

// Lanes 50 px wide on a 100 px pitch (4 lanes) or a 90 px pitch (6 lanes).
const lanes4 = (bandsOf) => [0, 1, 2, 3].map(k => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: bandsOf(k) }));
const lanes6 = (bandsOf) => [0, 1, 2, 3, 4, 5].map(k => ({ x0: 30 + 90 * k, x1: 80 + 90 * k, bands: bandsOf(k) }));
const blot4 = (bandsOf, extra) => Object.assign({ w: 420, h: 200, pol: 'dark', bg: 230, noise: 2, lanes: lanes4(bandsOf) }, extra || {});
const centres = (page, idx) => page.evaluate(i => images[i].gelAnalysis.lanes.map(L => Math.round((L.x0 + L.x1) / 2)), idx || 0);

// ── Lane editing by hand ─────────────────────────────────────────────────────

test('gel-01: a lane edit never leaves the loading control paired by the old lane order', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(() => [{ y: 100, s: 4, amp: 100 }], { name: 'target.png' }));
  await make(page, blot4(k => [{ y: 100, s: 4, amp: [40, 80, 120, 160][k] }], { name: 'loading.png' }));
  await openGel(page, 0);
  await page.selectOption('#gel-lc', '1'); await page.waitForTimeout(100);
  const read = () => page.evaluate(() => { const im = images[0], a = im.gelAnalysis; return {
    paired: !!a.loading, dropped: a.loadingDropped || null,
    rows: _gelRows(a, im).map(r => ({ x: Math.round((r.x0 + r.x1) / 2), normLC: r.normLC, lcVol: r.lcVol })),
    csv: gelCSV(0).split('\n').find(l => /^# Loading/.test(l)),
    banner: document.getElementById('gel-banner').textContent }; });
  const before = await read();
  const b155 = before.rows.find(r => r.x === 155);
  expect(b155.normLC).toBeGreaterThan(0);
  await toasts(page);
  await clickGel(page, '✕ Delete lane');                       // the profile lane is lane 1
  const after = await read(), t = await said(page);
  // The remaining lanes are not divided by their neighbours' loading values: the pairing is
  // dropped, and the toast, the dialog and the CSV all say so.
  expect(after.paired).toBe(false);
  expect(after.rows.every(r => r.normLC == null && r.lcVol == null)).toBe(true);
  expect(after.dropped.by).toBe('lanes');
  expect(t).toMatch(/Lane 1 deleted — 3 lanes now; lanes 2–4 are now lanes 1–3/);
  expect(t).toMatch(/Loading control dropped: panel B has 4 lanes .* and this panel has 3/);
  expect(after.banner).toMatch(/Loading control dropped when the lanes were edited/);
  expect(after.csv).toBe('# Loading control: none');
  // Nothing is printed on the figure from the dropped pairing.
  expect(await page.evaluate(() => gelPlaceValues(0, 'normLC'))).toBe(false);
  // With the same lane taken off the loading blot, picking it again pairs lane for lane:
  // the lane at x = 155 is divided by the loading lane at x = 155, as before the edits.
  await page.evaluate(() => { runGelAnalysis(1); gelDeleteLane(1, 0); });
  await page.selectOption('#gel-lc', '1'); await page.waitForTimeout(100);
  const again = await read(), a155 = again.rows.find(r => r.x === 155);
  expect(again.paired).toBe(true);
  expect(Math.abs(a155.normLC - b155.normLC) / b155.normLC).toBeLessThan(0.01);
  expect(Math.abs(a155.lcVol - b155.lcVol) / b155.lcVol).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test('gel-02: ＋ Add lane, ⊟ Split and ⊞ Merge keep the reference and ladder on their lane, or drop them and say so', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 600, h: 300, pol: 'dark', bg: 230, noise: 2,
    lanes: lanes6(() => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: 100 }, { y: 240, s: 4, amp: 100 }]) });
  await openGel(page, 0);
  await page.selectOption('#gel-ref', '1');
  await page.selectOption('#gel-ladder-lane', '1');
  await page.fill('#gel-ladder-sizes', '100,50,25');
  await clickGel(page, 'Fit');
  const state = () => page.evaluate(() => { const a = images[0].gelAnalysis, c = i => i == null || !a.lanes[i] ? null : Math.round((a.lanes[i].x0 + a.lanes[i].x1) / 2);
    return { n: a.lanes.length, refX: c(a.refLane), ladX: a.ladder ? c(a.ladder.lane) : null, slope: a.ladder && a.ladder.fit ? a.ladder.fit.slope : null,
      refShown: document.getElementById('gel-ref').selectedOptions[0].textContent }; });
  const s0 = await state();
  expect([s0.refX, s0.ladX]).toEqual([145, 145]);
  await pickLane(page, 2); await clickGel(page, '✕ Delete lane');
  await toasts(page);
  await clickGel(page, '＋ Add lane');                         // goes into the gap lane 3 left: it is lane 3 again
  const s1 = await state(), t1 = await said(page);
  expect(s1.n).toBe(6);
  expect([s1.refX, s1.ladX]).toEqual([145, 145]);              // not moved onto the new lane (x = 235)
  expect(s1.refShown).toBe('lane 2');
  expect(Math.abs(s1.slope - s0.slope)).toBeLessThan(1e-9);    // the ladder was not re-fitted on another lane's bands
  expect(t1).toMatch(/Lane added as lane 3 .*— 6 lanes now; lanes 3–5 are now lanes 4–6/);
  // Split the reference/ladder lane: which half is it? Neither is chosen for the user.
  await pickLane(page, 1); await clickGel(page, '⊟ Split lane');
  const s2 = await state(), t2 = await said(page);
  expect([s2.n, s2.refX, s2.ladX]).toEqual([7, null, null]);
  expect(t2).toMatch(/lane 2 was the reference lane and is now two lanes — pick the reference lane again/);
  expect(t2).toMatch(/lane 2 was the ladder lane and is now two lanes/);
  // Merge: a reference on the right-hand lane stays on the merged lane, and is said to.
  await page.selectOption('#gel-ref', '2');                    // the right half
  await pickLane(page, 1); await clickGel(page, '⊞ Merge with next');
  const s3 = await state(), t3 = await said(page);
  expect([s3.n, s3.refX]).toEqual([6, 145]);
  expect(t3).toMatch(/Lanes 2 and 3 merged into lane 2/);
  expect(t3).toMatch(/the reference lane is the same lane, now lane 2/);
  // Delete the reference lane itself: dropped, and said.
  await pickLane(page, 1); await clickGel(page, '✕ Delete lane');
  const s4 = await state(), t4 = await said(page);
  expect(s4.refX).toBe(null);
  expect(t4).toMatch(/lane 2 was the reference lane — no reference lane is set now/);
  expect(errors).toEqual([]);
});

test('gel-15: every lane button says what it did or why it cannot; no overlapping, sliver or zero lanes', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(() => [{ y: 60, s: 4, amp: 80 }, { y: 150, s: 4, amp: 80 }]));
  await openGel(page, 0);
  await toasts(page);
  await pickLane(page, 3); await clickGel(page, '⊞ Merge with next');
  expect(await said(page)).toMatch(/Lane 4 is the last lane — there is no lane to its right/);
  await pickLane(page, 1); await clickGel(page, '⊟ Split lane');
  expect(await said(page)).toMatch(/Lane 2 split into lanes 2 and 3 at x 155.*— 5 lanes now; lanes 3–4 are now lanes 4–5/);
  await pickLane(page, 1); await clickGel(page, '⊞ Merge with next');
  expect(await said(page)).toMatch(/Lanes 2 and 3 merged into lane 2.*— 4 lanes now; lanes 4–5 are now lanes 3–4/);
  // ＋ Add lane on a gel whose gaps (50 px, and 30/40 px margins) are no wider than a lane:
  // a new lane fills a gap, and never lies over a neighbour.
  for (let k = 0; k < 6; k++) await clickGel(page, '＋ Add lane');
  const t = await toasts(page);
  const L = await page.evaluate(() => images[0].gelAnalysis.lanes.map(l => [l.x0, l.x1, l.bands.length]));
  let over = 0; for (let i = 1; i < L.length; i++) over = Math.max(over, L[i - 1][1] - L[i][0]);
  expect(over).toBeLessThanOrEqual(0);                         // no column is in two lanes
  expect(L.filter(l => l[2] > 0).length).toBe(4);              // no band is measured twice
  expect(t.some(x => /Lane added as lane \d+ \(x \d+–\d+/.test(x.m))).toBe(true);
  expect(t[t.length - 1].m).toMatch(/No room for another lane: the widest gap is \d+ px/);
  expect(t[t.length - 1].t).toBe('warn');
  // ⊟ Split stops at a quarter of the usual lane width.
  await page.evaluate(() => { while (undoStack.length > 1 && images[0].gelAnalysis.lanes.length !== 4) undo(); _gelRefresh(); });
  expect((await centres(page)).length).toBe(4);
  await toasts(page);
  for (let k = 0; k < 6; k++) { await pickLane(page, 0); await clickGel(page, '⊟ Split lane'); }
  const w = await page.evaluate(() => Math.min(...images[0].gelAnalysis.lanes.map(l => l.x1 - l.x0)));
  expect(w).toBeGreaterThanOrEqual(12);
  expect(await said(page)).toMatch(/too narrow to split \(each half needs at least \d+ px/);
  // ✕ Delete lane names the lane each time, and stops at the last one.
  for (let k = 0; k < 12; k++) { await pickLane(page, 0); await clickGel(page, '✕ Delete lane'); }
  expect(await page.evaluate(() => images[0].gelAnalysis.lanes.length)).toBe(1);
  const d = await said(page);
  expect(d).toMatch(/Lane 1 deleted — \d+ lanes now/);
  expect(d).toMatch(/This is the only lane/);
  expect(errors).toEqual([]);
});

test('gel-20: ⊟ Split and ⊞ Merge keep a band deleted by hand deleted, and say which hand edits they could not keep', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(() => [{ y: 60, s: 4, amp: 80 }, { y: 150, s: 4, amp: 80 }]));
  await openGel(page, 0);
  const lane = (li) => page.evaluate(i => images[0].gelAnalysis.lanes[i].bands.map(b => Math.round(b.yc)), li);
  await page.evaluate(() => { const a = images[0].gelAnalysis, bi = a.lanes[1].bands.findIndex(b => Math.abs(b.yc - 60) < 6); gelDeleteBand(0, 1, bi); });
  expect(await lane(1)).toEqual([150]);
  await toasts(page);
  await pickLane(page, 1); await clickGel(page, '⊟ Split lane');
  expect(await lane(1)).toEqual([150]); expect(await lane(2)).toEqual([150]);
  expect(await said(page)).toMatch(/1 band you had deleted in lane 2 was deleted again; 1 band you had deleted in lane 3 was deleted again/);
  await pickLane(page, 1); await clickGel(page, '⊞ Merge with next');
  expect(await lane(1)).toEqual([150]);
  expect(await said(page)).toMatch(/1 band you had deleted in lane 2 was deleted again/);
  expect(await page.evaluate(() => images[0].gelAnalysis.deleted.length)).toBe(1);   // remembered once, not once per half
  // A band added by hand cannot be re-made on another width: it goes, and the toast says so.
  await page.evaluate(() => gelAddBand(0, 2, 110));
  expect(await page.evaluate(() => images[0].gelAnalysis.lanes[2].bands.some(b => b.manual))).toBe(true);
  await toasts(page);
  await pickLane(page, 2); await clickGel(page, '⊞ Merge with next');
  const t = await toasts(page);
  expect(t[0].m).toMatch(/1 band added or re-edged by hand was not kept in lane 3 — its bands are as detected over the new width: redo it/);
  expect(t[0].t).toBe('warn');
  expect(errors).toEqual([]);
});

// ── Rf anchors ───────────────────────────────────────────────────────────────

// Four lanes: a dose band at y = 80 and a constant band at y = 200, on a 300 px crop.
const rfBlot = () => ({ w: 420, h: 300, pol: 'dark', bg: 240, noise: 2,
  lanes: lanes4(k => [{ y: 80, s: 4, amp: [40, 80, 120, 160][k] }, { y: 200, s: 4, amp: 200 }]) });
// Which band (by its row) each lane's charted volume is.
const charted = (page) => page.evaluate(() => { const im = images[0], a = im.gelAnalysis, T = _gelChartTable([im.id], 'volume');
  return { chosen: T.chosen[0], rows: T.rows.map(r => { const li = +String(r[0]).replace(/\D/g, '') - 1, b = a.lanes[li].bands.find(x => Math.abs(x.volume - r[1]) < 1); return b ? Math.round(b.yc) : null; }) }; });

test('gel-03: setting or clearing Rf anchors changes the Rf that is reported, never which band is charted or deleted', async ({ page }) => {
  const errors = await setup(page);
  await make(page, rfBlot());
  await openGel(page, 0);
  // Band to chart: lane 1 band 2, the y = 200 band.
  const opt = await page.evaluate(() => [...document.getElementById('gel-chart-band').options].find(o => /lane 1 band 2/.test(o.textContent)).value);
  await page.selectOption('#gel-chart-band', opt);
  expect((await charted(page)).rows).toEqual([200, 200, 200, 200]);
  await toasts(page);
  await page.fill('#gel-rf-well', '0'); await page.fill('#gel-rf-front', '40'); await clickGel(page, 'Set');
  const c1 = await charted(page), t1 = await said(page);
  expect(c1.rows).toEqual([200, 200, 200, 200]);               // it used to become the y = 80 band
  expect(c1.chosen).toMatch(/the band at Rf 1\.67 \(picked in the dialog\)/);   // named in the reported Rf: 200/120
  expect(t1).toMatch(/Rf is now measured from the well \(0 % of the crop height\) to the dye front \(40 %\)/);
  expect(t1).toMatch(/The bands picked, the ladder sizes and every volume are unchanged/);
  expect(t1).toMatch(/4 bands lie outside that span/);         // the y = 200 bands: Rf above 1 is said
  // The dialog still shows the pick, and the table and the CSV report (y − well)/(front − well).
  const ui = await page.evaluate(() => { const im = images[0], a = im.gelAnalysis, sel = document.getElementById('gel-chart-band');
    const row = gelCSV(0).split('\n').filter(l => /^\d/.test(l)).map(l => l.split(',')).find(c => c[0] === '1' && Math.abs(+c[7] - 200) < 3);
    return { picked: sel.selectedOptions[0].textContent, csvRf: +row[8], yc: +row[7], stored: a.chartBand.rf, sy: a.frame.sy, sh: a.frame.sh,
      well: a.rfAnchor.well, front: a.rfAnchor.front, fitKey: a.rfAnchor.v }; });
  expect(ui.picked).toMatch(/lane 1 band 2, at Rf 1\.6/);
  expect(Math.abs(ui.csvRf - (ui.yc - ui.well) / (ui.front - ui.well))).toBeLessThan(1e-5);
  expect(Math.abs(ui.stored - (ui.yc - ui.sy) / ui.sh)).toBeLessThan(0.01);   // the pick itself is kept crop-relative
  // A band deleted by hand is deleted again at its own place by ↻ Re-detect, anchors or not,
  // and the anchors are still there afterwards.
  await page.selectOption('#gel-chart-band', '');
  await page.evaluate(() => { const a = images[0].gelAnalysis; gelDeleteBand(0, 0, a.lanes[0].bands.findIndex(b => Math.abs(b.yc - 80) < 6)); });
  await toasts(page);
  await clickGel(page, '↻ Re-detect');
  const after = await page.evaluate(() => ({ lane1: images[0].gelAnalysis.lanes[0].bands.map(b => Math.round(b.yc)), anchored: _gelRfAnchored(images[0].gelAnalysis) }));
  expect(after.lane1).toEqual([200]);                          // the y = 200 band used to go, and y = 80 come back
  expect(after.anchored).toBe(true);
  expect(await said(page)).toMatch(/1 band you had deleted was found again and deleted again \(lane 1 at Rf 0\.67\)/);
  await clickGel(page, 'Clear');
  expect(await said(page)).toMatch(/Rf is crop-relative again/);
  expect(await page.evaluate(() => images[0].gelAnalysis.lanes[0].bands.map(b => Math.round(b.yc)))).toEqual([200]);
  expect(errors).toEqual([]);
});

test('gel-03: a session saved before the fix opens with the band it showed (stored positions converted once)', async ({ page }) => {
  const errors = await setup(page);
  await make(page, rfBlot());
  const r = await page.evaluate(async () => {
    runGelAnalysis(0);
    const a = images[0].gelAnalysis, fr = a.frame, well = fr.sy + 0.1 * fr.sh, front = fr.sy + 0.9 * fr.sh;
    // As the build before the fix stored them: positions read against the anchors.
    const old = y => (y - well) / (front - well);
    a.rfAnchor = { well, front };
    a.chartBand = { rf: old(200), kda: null };
    const s = JSON.parse(JSON.stringify(serializeSession()));
    images = []; render();
    applySession(s, { silent: true });
    await new Promise(res => { const t = () => (images[0] && images[0].img && images[0].img.complete) ? res() : setTimeout(t, 20); t(); });
    const b = images[0].gelAnalysis, T = _gelChartTable([images[0].id], 'volume');
    const y = T.rows.map(row => { const li = +String(row[0]).replace(/\D/g, '') - 1, band = b.lanes[li].bands.find(x => Math.abs(x.volume - row[1]) < 1); return band ? Math.round(band.yc) : null; });
    return { v: b.rfAnchor.v, rf: b.chartBand.rf, want: (200 - fr.sy) / fr.sh, y, reported: _gelRfOut(b, b.chartBand.rf), wasReported: old(200) };
  });
  expect(r.v).toBe(2);
  expect(Math.abs(r.rf - r.want)).toBeLessThan(1e-9);
  expect(r.y).toEqual([200, 200, 200, 200]);
  expect(Math.abs(r.reported - r.wasReported)).toBeLessThan(1e-9);
  expect(errors).toEqual([]);
});

test('gel-14: the Rf anchor fields refuse what they cannot use, say what Set and Clear did, and never show stale numbers', async ({ page }) => {
  const errors = await setup(page);
  await make(page, rfBlot());
  await openGel(page, 0);
  const st = () => page.evaluate(() => { const a = images[0].gelAnalysis; return { anchor: a.rfAnchor ? [a.rfAnchor.well, a.rfAnchor.front] : null,
    fields: [document.getElementById('gel-rf-well').value, document.getElementById('gel-rf-front').value], basis: document.getElementById('gel-rf-basis').textContent.trim() }; });
  await toasts(page);
  await page.fill('#gel-rf-well', ''); await page.fill('#gel-rf-front', '80'); await clickGel(page, 'Set');
  expect((await st()).anchor).toBe(null);                      // a blank well was taken as 0 %
  expect(await said(page)).toMatch(/Type the well as a % of the crop height, from the top \(0–100\)/);
  await page.fill('#gel-rf-well', '90'); await page.fill('#gel-rf-front', '10'); await clickGel(page, 'Set');
  expect((await st()).anchor).toBe(null);                      // Rf would run backwards
  expect(await said(page)).toMatch(/The well \(90 %\) is below the dye front \(10 %\)/);
  expect(await page.evaluate(() => gelSetRfAnchor(0, 1.5, -0.2))).toBe(false);   // was clamped to 100 / 0 and set
  expect(await said(page)).toMatch(/The well \(150 %\) is outside the crop — type a value from 0 to 100/);
  // Enter in a field sets; the toast says what Rf is measured between now.
  await page.fill('#gel-rf-well', '10'); await page.fill('#gel-rf-front', '90'); await page.press('#gel-rf-front', 'Enter');
  const on = await st();
  expect(on.anchor).toEqual([30, 270]);
  expect(on.basis).toMatch(/Rf: well→front/);
  expect(await said(page)).toMatch(/Rf is now measured from the well \(10 % of the crop height\) to the dye front \(90 %\)/);
  // Undo, and Clear: the fields are emptied with the anchors.
  await clickGel(page, '↶ Undo');
  expect(await st()).toMatchObject({ anchor: null, fields: ['', ''], basis: '· Rf: crop-relative' });
  await page.evaluate(() => { redo(); _gelRefresh(); });
  expect((await st()).fields).toEqual(['10', '90']);
  await toasts(page);
  await clickGel(page, 'Clear');
  expect(await st()).toMatchObject({ anchor: null, fields: ['', ''], basis: '· Rf: crop-relative' });
  expect(await said(page)).toMatch(/Rf is crop-relative again/);
  await clickGel(page, 'Clear');
  expect(await said(page)).toMatch(/No Rf anchors are set/);
  expect(errors).toEqual([]);
});

// ── Replicate summary ────────────────────────────────────────────────────────

// The replicate CSV as the app would save it, or null when it refuses.
// (The download is caught here rather than with _captureDownload, which silences the toast.)
const savedText = (page, expr) => page.evaluate(async (e) => { const od = window.dl; let url = null; window.dl = (u) => { url = u; };
  try { await (0, eval)(e); } finally { window.dl = od; } return url ? await (await fetch(url)).text() : null; }, expr);
const repCSV = (page, idx) => savedText(page, `exportGelReplicateCSV(${idx})`);
const csvRows = csv => csv.split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split(','));
// Replicate blots: a target band at y = 70 (fold 1 : 0.5 : 1.5 : 0.75) and a constant band at y = 170.
const repBlot = (T, name) => ({ w: 400, h: 240, pol: 'dark', bg: 230, noise: 2, name,
  lanes: [0, 1, 2, 3].map(k => ({ x0: 40 + 85 * k, x1: 90 + 85 * k, bands: [{ y: 70, s: 4, amp: T[k] }, { y: 170, s: 4, amp: 90 }] })) });

test('gel-12: the replicate summary pools only blots charted at the same band, with the same lanes and reference lane, and names the band', async ({ page }) => {
  const errors = await setup(page);
  // In blot A the target is the larger band of lane 1; in blot B, a weaker exposure, the other band is.
  await make(page, repBlot([100, 50, 150, 75], 'rep1.png'));
  await make(page, repBlot([80, 40, 120, 60], 'rep2.png'));
  for (const i of [0, 1]) { await openGel(page, i); await page.selectOption('#gel-ref', '0'); await page.evaluate(() => closeGelAnalysis()); }
  await openGel(page, 0); await toasts(page);
  await clickGel(page, '⬇ Replicate summary CSV');
  const t0 = await toasts(page);
  // Left on auto the two blots are charted at different bands: refused, with where each is.
  expect(t0[0].t).toBe('warn');
  expect(t0[0].m).toMatch(/Cannot summarise replicates: the blots are not charted at the same band — Panel A at Rf 0\.29 \(the largest band in reference lane 1\); Panel B at Rf 0\.71/);
  expect(t0[0].m).toMatch(/Pick the band under Band to chart in each blot/);
  expect(await repCSV(page, 0)).toBe(null);
  // Blot B's Band to chart picked at the target: now they agree, and the file says which band each column is.
  await page.evaluate(() => { closeGelAnalysis(); const r = _gelRows(images[1].gelAnalysis, images[1]).find(q => q.laneIdx === 0 && Math.abs(q.yc - 70) < 6); gelSetChartBand(1, r.rf); });
  const csv = await repCSV(page, 0);
  expect(csv).toMatch(/^# Band: Panel A: the band at Rf 0\.29 \(the largest band in reference lane 1\); Panel B: the band at Rf 0\.29 \(picked in the dialog\)$/m);
  expect(csv).toMatch(/^# Replicates \(n = 2\): Panel A, Panel B$/m);
  // Independent of the app: the target band's fold-change from the band volumes themselves.
  const V = await page.evaluate(() => images.map(im => im.gelAnalysis.lanes.map(L => L.bands.slice().sort((p, q) => p.yc - q.yc)[0].volume)));
  const rows = csvRows(csv);
  [0, 1, 2, 3].forEach(li => {
    const v = V.map(b => b[li] / b[0]), m = (v[0] + v[1]) / 2, sd = Math.sqrt(((v[0] - m) ** 2 + (v[1] - m) ** 2) / 1);
    expect(+rows[li][1]).toBe(2);
    expect(Math.abs(+rows[li][2] - m)).toBeLessThan(2e-5);
    expect(Math.abs(+(rows[li][3] || 0) - sd)).toBeLessThan(2e-5);
  });
  expect(Math.abs(+rows[1][2] - 0.5)).toBeLessThan(0.02);       // lane 2 is half of lane 1 in both blots (it read 0.752)
  // A blot relative to another lane is no replicate of this one: left out and named.
  await page.evaluate(() => gelSetRefLane(1, 2));
  await toasts(page);
  expect(await repCSV(page, 0)).toBe(null);
  expect(await said(page)).toMatch(/only Panel A qualifies — left out: Panel B \(relative to lane 3, not lane 1\)/);
  // Nor is a blot with another number of lanes (it was pooled with lane 4 at n = 1).
  await page.evaluate(() => { gelSetRefLane(1, 0); gelDeleteLane(1, 3); });
  await toasts(page);
  expect(await repCSV(page, 0)).toBe(null);
  expect(await said(page)).toMatch(/left out: Panel B \(3 sample lanes, not 4\)/);
  // With a third blot that does match, the summary is made and the file names the one left out.
  await make(page, repBlot([110, 55, 165, 82], 'rep3.png'));
  await page.evaluate(() => { runGelAnalysis(2); gelSetRefLane(2, 0); });
  const csv3 = await repCSV(page, 0);
  expect(csv3).toMatch(/^# Replicates \(n = 2\): Panel A, Panel C$/m);
  expect(csv3).toMatch(/^# Left out \(not replicates of this blot\): Panel B \(3 sample lanes, not 4\)$/m);
  expect(csvRows(csv3).every(r => +r[1] === 2)).toBe(true);
  // Bands picked by hand in every blot at different places are taken as the same band, and the file says so.
  await page.evaluate(() => { const at = (i, y) => _gelRows(images[i].gelAnalysis, images[i]).find(q => q.laneIdx === 0 && Math.abs(q.yc - y) < 6).rf; gelSetChartBand(0, at(0, 70)); gelSetChartBand(2, at(2, 170)); });
  const csv4 = await repCSV(page, 0);
  expect(csv4).toMatch(/^# WARNING: the band was picked by hand at different positions \(Panel A at Rf 0\.29 \(picked in the dialog\); Panel C at Rf 0\.71 \(picked in the dialog\)\) and is taken to be the same band in every blot$/m);
  expect(errors).toEqual([]);
});

test('gel-12 (older code): a blot with no ladder keeps its lane 1 when another blot\'s ladder is lane 1', async ({ page }) => {
  const errors = await setup(page);
  const L = (bands) => [0, 1, 2, 3, 4].map(k => ({ x0: 30 + 80 * k, x1: 80 + 80 * k, bands: bands(k) }));
  await make(page, { w: 440, h: 300, pol: 'dark', bg: 230, noise: 2, name: 'x.png',
    lanes: L(k => k === 0 ? [{ y: 60, s: 4, amp: 90 }, { y: 150, s: 4, amp: 90 }, { y: 240, s: 4, amp: 90 }] : [{ y: 150, s: 4, amp: 60 + 10 * k }]) });
  await make(page, { w: 440, h: 300, pol: 'dark', bg: 230, noise: 2, name: 'y.png', lanes: L(k => [{ y: 150, s: 4, amp: 60 + 10 * k }]) });
  const r = await page.evaluate(() => { runGelAnalysis(0); gelSetLadder(0, 0, '100,50,25'); runGelAnalysis(1);
    const T = _gelChartTable([images[0].id, images[1].id], 'volume'), one = _gelChartTable([images[0].id], 'volume');
    return { rows: T.rows, one: one.rows.map(q => q[0]), y1: images[1].gelAnalysis.lanes[0].bands[0].volume }; });
  expect(r.rows.map(q => q[0])).toEqual(['Lane 1', 'Lane 2', 'Lane 3', 'Lane 4', 'Lane 5']);
  expect(r.rows[0][1]).toBe('');                                // the ladder lane of the first blot is no sample
  expect(Math.abs(r.rows[0][2] - r.y1)).toBeLessThan(1);        // the other blot's lane 1 is, and was dropped
  expect(r.one).toEqual(['Lane 2', 'Lane 3', 'Lane 4', 'Lane 5']);   // a blot on its own still leaves its ladder lane out
  expect(errors).toEqual([]);
});

// ── ↻ Re-detect and what was set by hand ─────────────────────────────────────

// Lane 1 is a faint streak; lanes 2–5 are samples with two bands each.
const streakBlot = () => ({ w: 520, h: 300, pol: 'dark', bg: 240, noise: 2,
  lanes: [{ x0: 30, x1: 80, bands: [{ y: 150, s: 4, amp: 40 }] }].concat([120, 60, 30, 90].map((amp, k) => ({ x0: 130 + 100 * k, x1: 180 + 100 * k, bands: [{ y: 80, s: 4, amp }, { y: 200, s: 4, amp: 100 }] }))) });
const gelState = (page) => page.evaluate(() => { const im = images[0], a = im.gelAnalysis, c = i => i == null || !a.lanes[i] ? null : Math.round((a.lanes[i].x0 + a.lanes[i].x1) / 2);
  return { n: a.lanes.length, xs: a.lanes.map((L, i) => c(i)), refX: c(a.refLane), anchored: _gelRfAnchored(a), bands: a.lanes.map(L => L.bands.map(b => Math.round(b.yc))),
    rfShown: [document.getElementById('gel-rf-well'), document.getElementById('gel-rf-front')].map(e => e ? e.value : null), banner: (document.getElementById('gel-banner') || {}).textContent || '' }; });

test('gel-04: ↻ Re-detect keeps a deleted lane deleted, the reference on its lane and the Rf anchors — or names what it could not keep', async ({ page }) => {
  const errors = await setup(page);
  await make(page, streakBlot());
  await openGel(page, 0);
  expect((await gelState(page)).n).toBe(5);
  await pickLane(page, 0); await clickGel(page, '✕ Delete lane');           // the streak
  await page.selectOption('#gel-ref', '0');                                 // the first sample, x = 155
  await page.fill('#gel-rf-well', '10'); await page.fill('#gel-rf-front', '90'); await clickGel(page, 'Set');
  // A band deleted by hand BEFORE the lanes are renumbered again must stay with its lane.
  await page.evaluate(() => { const a = images[0].gelAnalysis; gelDeleteBand(0, 2, a.lanes[2].bands.findIndex(b => Math.abs(b.yc - 80) < 6)); });
  await toasts(page);
  await clickGel(page, '↻ Re-detect');
  const s1 = await gelState(page), t1 = await said(page);
  expect(s1.n).toBe(4);                                                     // the streak came back as lane 1
  expect(s1.xs).toEqual([155, 255, 355, 455]);
  expect(s1.refX).toBe(155);                                                // the reference moved onto the streak (x = 55)
  expect(s1.anchored).toBe(true);                                           // the anchors were dropped, the fields still showing them
  expect(s1.rfShown).toEqual(['10', '90']);
  expect(s1.bands[2]).toEqual([200]);                                       // the hand deletion is still in the lane at x = 355
  expect(t1).toMatch(/The lanes you edited by hand were kept \(the lane at x \d+–\d+ deleted\)/);
  expect(s1.banner).toMatch(/Lanes edited by hand: the lane at x \d+–\d+ deleted/i);
  // A lane count typed in Lanes asks for other lanes: the hand edits cannot be kept, and are named.
  await page.fill('#gel-nlanes', '5');
  await clickGel(page, '↻ Re-detect');
  const s2 = await gelState(page), t2 = await toasts(page);
  expect(s2.n).toBe(5);
  expect(t2[0].t).toBe('warn');
  expect(t2[0].m).toMatch(/⚠ NOT carried over: lane edits made by hand \(the lane at x \d+–\d+ deleted\) — the lanes are as detected with the lane count typed/);
  expect(s2.refX).toBe(155);                                                // found again by where it is, not by its old number
  expect(s2.anchored).toBe(true);
  expect(errors).toEqual([]);
});

test('gel-04: after a crop change the edited lane count is not forced on the new crop, and the lost lane edits and anchors are said', async ({ page }) => {
  const errors = await setup(page);
  await make(page, streakBlot());
  await openGel(page, 0);
  await pickLane(page, 0); await clickGel(page, '✕ Delete lane');
  await page.fill('#gel-rf-well', '10'); await page.fill('#gel-rf-front', '90'); await clickGel(page, 'Set');
  await page.evaluate(() => { closeGelAnalysis(); images[0].cropT = 20; render(); });   // the well row (y = 30) is now above the crop
  await toasts(page);
  await openGel(page, 0);                                                   // re-analyses the stale panel
  const s = await gelState(page), t = await said(page);
  expect(s.n).toBe(5);                                                      // as detected — not "4 lanes kept as before", evenly pitched
  expect(s.xs).toEqual([55, 155, 255, 355, 455]);
  expect(t).not.toMatch(/lanes kept as before/);
  expect(t).toMatch(/⚠ NOT carried over: lane edits made by hand \(the lane at x \d+–\d+ deleted\) — the lanes are as detected on the new crop/);
  expect(t).toMatch(/the Rf anchors \(well and dye front\) were set on the old crop and are not carried over — Rf is crop-relative again/);
  expect(s.anchored).toBe(false);
  expect(s.rfShown).toEqual(['', '']);
  expect(errors).toEqual([]);
});

// ── Values, boxes, lane numbers and MW labels on the figure ──────────────────

// What is on the figure for a panel, left to right, and what the table gives for the same metric.
const onFigure = (page, key) => page.evaluate((key) => { const im = images[0], a = im.gelAnalysis;
  const v = annotations.filter(x => x.gelVal && x.blotPanel === im.id).sort((p, q) => p.gelSrc[0] - q.gelSrc[0] || p.gelSrc[1] - q.gelSrc[1]);
  return { texts: v.map(x => x.text), boxes: annotations.filter(x => x.gelBox && x.blotPanel === im.id).length,
    bands: a ? a.lanes.reduce((s, L) => s + L.bands.length, 0) : 0,
    table: a && key ? _gelRows(a, im).filter(r => r[key] != null).map(r => _fmtBarVal(r[key])) : [] }; }, key || '');
// The compliance report's rows for a journal: {label: [icon, note]}.
const ckRows = (page, as) => page.evaluate((as) => { render(); checkCompliance(as ? { as } : undefined);
  const o = {}; document.querySelectorAll('#info-modal-bg .compliance-row').forEach(e => { o[e.querySelector('.c-label').textContent] = [e.querySelector('.c-icon').textContent, e.querySelector('.c-note').textContent]; });
  { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); } return o; }, as || '');

test('gel-05: values and boxes placed on the figure follow the analysis, in the same undo step', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(k => [{ y: 100, s: 4, amp: [60, 120, 30, 90][k] }]));
  await openGel(page, 0);
  await page.selectOption('#gel-ref', '0');
  await page.selectOption('#gel-val-metric', 'relRef');
  await clickGel(page, '▣ Place values on bands'); await clickGel(page, '▭ Place lane/band boxes');
  const f0 = await onFigure(page, 'relRef');
  expect(f0.texts).toEqual(f0.table);
  expect(f0.texts[0]).toBe('1');
  // One label is dragged, another deleted by hand.
  const at0 = await page.evaluate(() => { const v = annotations.filter(x => x.gelVal).sort((p, q) => p.gelSrc[0] - q.gelSrc[0]);
    const was = [v[2].xf, v[2].yf, v[2].text.length];
    v[2].xf += 0.01; v[2].yf += 0.02; annotations = annotations.filter(x => x !== v[3]); return was; });
  await toasts(page);
  await page.selectOption('#gel-ref', '1');
  const f1 = await onFigure(page, 'relRef'), t1 = await said(page);
  expect(f1.table[1]).toBe('1');
  expect(f1.texts).toEqual(f1.table.slice(0, 3));              // the figure went on printing 1 / 2 / 0.506 / 1.51
  expect(t1).toMatch(/The “÷ reference lane” values placed on panel A were updated \(3\)/);
  const at1 = await page.evaluate(() => { const v = annotations.filter(x => x.gelVal).sort((p, q) => p.gelSrc[0] - q.gelSrc[0])[2]; return [v.xf, v.yf, v.text.length]; });
  expect(at1[2]).toBe(at0[2]);                                  // 0.506 → 0.253: as wide, so it sits where it was dragged to
  expect(Math.abs(at1[0] - at0[0] - 0.01)).toBeLessThan(1e-9);  // the dragged label keeps its offset from its band
  expect(Math.abs(at1[1] - at0[1] - 0.02)).toBeLessThan(1e-9);
  // One undo step takes the reference lane and the numbers back together.
  await page.evaluate(() => { undo(); });
  const fu = await onFigure(page, 'relRef');
  expect(await page.evaluate(() => images[0].gelAnalysis.refLane)).toBe(0);
  expect(fu.texts).toEqual(fu.table.slice(0, 3));
  expect(fu.texts[0]).toBe('1');
  await page.evaluate(() => { redo(); _gelRefresh(); });
  // A lane deleted: one box per band, each value under its own band.
  await pickLane(page, 0); await clickGel(page, '✕ Delete lane');
  const f2 = await onFigure(page, 'relRef'), t2 = await said(page);
  expect(f2.boxes).toBe(f2.bands);
  expect(f2.bands).toBe(3);
  expect(f2.texts).toEqual(f2.table.slice(0, 2));
  expect(t2).toMatch(/the band boxes on panel A were redrawn \(3, 4 before\)/);
  // What an export prints is what the table says.
  const svg = await savedText(page, `exportSVG('p', 300, document.getElementById('fig-canvas'))`);
  const nums = [...svg.matchAll(/<text[^>]*>([\d.]+)<\/text>/g)].map(m => m[1]);
  expect(nums).toEqual(f2.texts);
  // After a crop change the analysis is stale, and so is what was placed from it: the row says so …
  await page.evaluate(() => { closeGelAnalysis(); images[0].cropT = 10; render(); });
  expect((await ckRows(page)).Densitometry[1]).toMatch(/the 2 values and 3 band boxes placed on the figure are of the analysis before the crop changed/);
  // … and the re-analysis updates them.
  // (The lane deleted by hand is back — lane edits are not carried to a new crop — and gets its
  // value and box; the reference lane is found again where it is; the label deleted by hand stays off.)
  await openGel(page, 0);
  const f3 = await onFigure(page, 'relRef');
  expect(f3.bands).toBe(4);
  expect(f3.table[1]).toBe('1');
  expect(f3.texts).toEqual(f3.table.slice(0, 3));
  expect(f3.boxes).toBe(4);
  expect((await ckRows(page)).Densitometry[1]).not.toMatch(/placed on the figure/);
  // No reference lane: no band carries the value, and the labels are taken off, not left.
  await toasts(page);
  await page.selectOption('#gel-ref', '');
  expect((await onFigure(page, 'relRef')).texts).toEqual([]);
  expect(await said(page)).toMatch(/values placed on panel A were taken off the figure: no band carries that value now/);
  expect(errors).toEqual([]);
});

test('gel-06, gel-07: placed values are not lane numbers or MW labels — no compliance row passes because of them', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 230, noise: 2,
    lanes: lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [60, 120, 30, 90][k] }]) });
  await openGel(page, 0);
  const before = await ckRows(page, 'elife');
  expect(before['MW markers'][0]).toBe('⚠');
  expect(before['MW markers'][1]).toMatch(/A: no molecular-weight labels recognised/);
  await page.selectOption('#gel-val-metric', 'volume');
  await clickGel(page, '▣ Place values on bands'); await clickGel(page, '▭ Place lane/band boxes');
  expect((await onFigure(page)).texts.length).toBe(8);
  const after = await ckRows(page, 'elife');
  // Two values under one lane are a column of numbers: the row read "8 labelled markers ✓".
  expect(after['MW markers']).toEqual(before['MW markers']);
  // No row that warned or failed passes once values and boxes are on the figure.
  const better = Object.keys(before).filter(k => /[⚠✗]/.test(before[k][0]) && after[k] && after[k][0] === '✓');
  expect(better).toEqual([]);
  // The same with fold-changes, where a value reads exactly "1".
  await page.selectOption('#gel-ref', '0'); await page.selectOption('#gel-val-metric', 'relRef'); await clickGel(page, '▣ Place values on bands');
  expect((await ckRows(page, 'elife'))['MW markers']).toEqual(before['MW markers']);
  // ▦ Place lane numbers replaced "its" whole numbers — the values that happened to be whole.
  await toasts(page);
  await clickGel(page, '▦ Place lane numbers');
  expect(await said(page)).toMatch(/^Placed 4 lane numbers/);
  const f = await onFigure(page, 'relRef');
  expect(f.texts.length).toBe(8);
  expect(f.texts).toEqual(f.table);
  expect(await page.evaluate(() => _s1Reasons(images[0]))).toEqual(['lane labels', 'densitometry values', 'band boxes']);
  expect(errors).toEqual([]);
});

test('gel-08: value labels are readable on a light-on-dark blot and on a dark-on-light one — the same two colours on screen and in every export', async ({ page }) => {
  const errors = await setup(page);
  const lanes = lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [60, 120, 30, 90][k] }]);
  await make(page, { w: 420, h: 240, pol: 'light', bg: 15, noise: 2, name: 'fluor.png', lanes });   // light bands on black
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 235, noise: 2, name: 'stain.png', lanes });    // dark bands on white
  await page.evaluate(() => { runGelAnalysis(0); runGelAnalysis(1); gelPlaceValues(0, 'pctLane'); gelPlaceValues(1, 'pctLane'); });
  const r = await page.evaluate(async () => {
    const of = i => annotations.filter(x => x.gelVal && x.blotPanel === images[i].id);
    const c = renderExportCanvas(300), s = c.width / canvasLogicalW, cx = c.getContext('2d');
    // the darkest and the lightest pixel of a label's box in the exported bitmap
    const lum = v => { const d = cx.getImageData(Math.round(v.xf * canvasLogicalW * s), Math.round(v.yf * canvasLogicalH * s), Math.round(22 * s), Math.round(13 * s)).data;
      let mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4) { const L = (d[i] + d[i + 1] + d[i + 2]) / 3; if (L < mn) mn = L; if (L > mx) mx = L; } return [Math.round(mn), Math.round(mx)]; };
    const svgCap = await _captureDownload(() => exportSVG('p', 300, document.getElementById('fig-canvas')));
    const svg = new TextDecoder().decode(svgCap.data);
    const texts = [...svg.matchAll(/<text[^>]*fill="(#[0-9a-f]{6})"[^>]*stroke="([^"]+)"[^>]*>\d+%<\/text>/g)].map(m => m[1] + ' ' + m[2]);
    let url = null; const realDl = window.dl; window.dl = (u, n) => { if (String(n).endsWith('.pptx')) url = u; };
    await exportPPTX(); window.dl = realDl;
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer()), dv = new DataView(bytes.buffer); let p = 0, slide = '';
    while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) { const size = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl)), at = p + 30 + nl + el, raw = bytes.subarray(at, at + size);
      if (name === 'ppt/slides/slide1.xml') slide = new TextDecoder().decode(dv.getUint16(p + 8, true) === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw);
      p = at + size; }
    const shapes = [...slide.matchAll(/<p:sp>.*?<\/p:sp>/gs)].map(m => m[0]).filter(x => /densitometry value/.test(x));
    return { A: of(0).map(v => [v.color, v.haloColor, v.halo]), B: of(1).map(v => [v.color, v.haloColor, v.halo]), lumA: of(0).map(lum), lumB: of(1).map(lum), svg: [...new Set(texts)].sort(),
      pptx: { n: shapes.length, colours: [...new Set(shapes.map(x => (x.match(/<a:srgbClr val="([0-9A-Fa-f]{6})"/) || [])[1]))].sort(), named: shapes.filter(x => /name="Panel [AB]: densitometry value/.test(x)).length } };
  });
  expect(r.A.length).toBe(8);
  // On the black blot: white letters in a dark outline (they were black in a black outline, luminance 0–17).
  expect(new Set(r.A.map(String))).toEqual(new Set(['#ffffff,rgba(0,0,0,0.85),true']));
  expect(new Set(r.B.map(String))).toEqual(new Set(['#000000,rgba(255,255,255,0.9),true']));
  r.lumA.forEach(l => expect(l[1]).toBeGreaterThan(200));       // white glyph pixels in the exported bitmap
  r.lumB.forEach(l => expect(l[0]).toBeLessThan(60));           // black glyph pixels on the light blot
  // The vector export and PowerPoint carry the same letters' colour (PowerPoint text has no outline).
  expect(r.svg).toEqual(['#000000 rgba(255,255,255,0.9)', '#ffffff rgba(0,0,0,0.85)']);
  expect(r.pptx.n).toBe(16);
  expect(r.pptx.named).toBe(16);
  expect(r.pptx.colours.map(c => c.toUpperCase())).toEqual(['000000', 'FFFFFF']);
  // The blot inverted afterwards: the letters were chosen for what it showed then, and the report says so.
  await page.evaluate(() => { images[0].invert = true; render(); });
  expect((await ckRows(page)).Densitometry[1]).toMatch(/A: the values placed on the figure have white letters, chosen for the blot as it was displayed when they were placed, and are hard to read on it now/);
  await page.evaluate(() => gelPlaceValues(0, 'pctLane'));
  expect(await page.evaluate(() => [...new Set(annotations.filter(x => x.gelVal && x.blotPanel === images[0].id).map(v => v.color))])).toEqual(['#000000']);
  expect((await ckRows(page)).Densitometry[1]).not.toMatch(/hard to read/);
  expect(errors).toEqual([]);
});

test('gel-17: the marks placed on a blot go with it when the panel is deleted or its analysis removed, and come back with undo', async ({ page }) => {
  const errors = await setup(page);
  const lanes = lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [60, 120, 30, 90][k] }]);
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 230, noise: 2, name: 'blot.png', lanes });
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 200, noise: 2, name: 'other.png', lanes: [] });
  const tied = () => page.evaluate(() => annotations.filter(x => x.blotPanel != null).length);
  await page.evaluate(() => { runGelAnalysis(0); gelPlaceValues(0, 'volume'); gelPlaceBoxes(0); gelPlaceLaneNumbers(0); });
  expect(await tied()).toBe(20);
  await toasts(page);
  await page.evaluate(() => removePanelAt(0));
  expect(await tied()).toBe(0);                                // 20 marks stayed, over the other picture
  expect(await said(page)).toMatch(/Panel A removed, with the 8 densitometry values, 8 band boxes and 4 lane numbers placed on it/);
  await page.evaluate(() => undo());
  expect(await tied()).toBe(20);
  expect(await page.evaluate(() => images.length)).toBe(2);
  // ✕ Remove analysis takes what was placed from the analysis (the lane numbers are the user's to keep).
  await page.evaluate(() => { render(); gelRemoveAnalysis(0); });
  expect(await page.evaluate(() => annotations.filter(x => x.gelVal || x.gelBox).length)).toBe(0);
  expect(await page.evaluate(() => annotations.filter(x => x.laneNo).length)).toBe(4);
  expect(await said(page)).toMatch(/Lane analysis removed from panel A, with its 8 densitometry values and 8 band boxes/);
  expect(errors).toEqual([]);
});

test('gel-18: a lane edit renumbers the lane numbers on the figure and marks the MW labels of a deleted ladder lane stale', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 600, h: 300, pol: 'dark', bg: 230, noise: 3,
    lanes: lanes6(k => [{ y: 60, s: 4, amp: 100 }, { y: 130, s: 4, amp: [60, 120, 30, 90, 150, 45][k] }, { y: 220, s: 4, amp: 70 }]) });
  await openGel(page, 0);
  await page.selectOption('#gel-ladder-lane', '5'); await page.fill('#gel-ladder-sizes', '100,50,25'); await clickGel(page, 'Fit');
  await clickGel(page, '▦ Place lane numbers'); await clickGel(page, '↕ Place MW labels');
  const nums = () => page.evaluate(() => { const im = images[0], a = im.gelAnalysis, M = _gelFigMap(0);
    const n = annotations.filter(x => x.laneNo).sort((p, q) => p.xf - q.xf);
    // each number centred on its lane (its text is 0.58 em wide per character)
    return { texts: n.map(x => x.text), off: Math.max(...n.map((x, i) => Math.abs(x.xf * M.W + x.text.length * x.fontSize * 0.58 / 2 - M.fx((a.lanes[i].x0 + a.lanes[i].x1) / 2)))), lanes: a.lanes.length }; });
  await toasts(page);
  await pickLane(page, 1); await clickGel(page, '✕ Delete lane');
  const n1 = await nums();
  expect(n1.texts).toEqual(['1', '2', '3', '4', '5']);         // five lanes stood under six numbers
  expect(n1.off).toBeLessThan(0.5);
  expect(await said(page)).toMatch(/the lane numbers on panel A were placed again: 1–5/);
  // The ladder lane deleted: its MW labels cannot be on a ladder band any more.
  await pickLane(page, 4); await clickGel(page, '✕ Delete lane');
  const mw = await page.evaluate(() => annotations.filter(x => x.mw).map(x => [x.text, !!x.mwStale]));
  expect(mw).toEqual([['100', true], ['50', true], ['25', true]]);
  const t2 = await toasts(page);
  expect(t2[0].t).toBe('warn');
  expect(t2[0].m).toMatch(/MW labels 100, 50 and 25 of panel A not moved: no ladder lane is set now — they are marked stale/);
  expect((await ckRows(page)).Densitometry[1]).toMatch(/MW labels 100, 50 and 25 were placed on a ladder that has changed since/);
  // Numbers typed over by hand are the user's: left as they are, and said.
  await page.evaluate(() => { const n = annotations.filter(x => x.laneNo).sort((p, q) => p.xf - q.xf); n[0].text = 'M'; });
  await pickLane(page, 3); await clickGel(page, '✕ Delete lane');
  expect(await page.evaluate(() => annotations.filter(x => x.laneNo).length)).toBe(4);
  expect(await said(page)).toMatch(/the lane numbers on panel A were typed over by hand and are left as they are — 3 lanes now: check them/);
  expect(errors).toEqual([]);
});

test('gel-19: a saturated band\'s volume is not printed on the figure, and the toast says why each band was left blank', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 520, h: 300, pol: 'dark', bg: 230, noise: 2,
    lanes: [[100, 60], [100, 120], [100, 30], [100, 320], [100, 90]].map(([p, q], k) => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: [{ y: 60, s: 4, amp: p }, { y: 150, s: 4, amp: q }, { y: 240, s: 4, amp: 70 }] })) });
  await openGel(page, 0);
  await page.selectOption('#gel-val-metric', 'volume'); await toasts(page);
  await clickGel(page, '▣ Place values on bands');
  const t = await toasts(page);
  const r = await page.evaluate(() => { const im = images[0], rows = _gelRows(im.gelAnalysis, im), sat = rows.filter(q => q.saturated), labels = annotations.filter(x => x.gelVal);
    return { bands: rows.length, placed: labels.length, sat: sat.length, printed: sat.filter(q => labels.some(l => l.text === _fmtBarVal(q.volume))).length }; });
  expect(r).toEqual({ bands: 15, placed: 14, sat: 1, printed: 0 });   // 140321, an underestimate, was printed with the rest
  expect(t[0].t).toBe('warn');
  expect(t[0].m).toMatch(/Placed 14 "volume" values on panel A — 1 band left blank: 1 saturated \(clipped, so its volume is an underestimate\)/);
  await page.selectOption('#gel-ladder-lane', '4'); await page.fill('#gel-ladder-sizes', '100,50,25'); await clickGel(page, 'Fit');
  await page.selectOption('#gel-val-metric', 'kda'); await toasts(page);
  await clickGel(page, '▣ Place values on bands');
  // The ladder's own bands, not "saturated or no partner".
  expect(await said(page)).toMatch(/Placed 12 "kDa" values on panel A — 3 bands left blank: 3 in the ladder lane \(the ladder’s own bands\)/);
  expect(errors).toEqual([]);
});

test('gel-05: values placed by the earlier build are updated too, and a saved session keeps which band each label is for', async ({ page }) => {
  const errors = await setup(page);
  await make(page, blot4(k => [{ y: 100, s: 4, amp: [60, 120, 30, 90][k] }]));
  const r = await page.evaluate(async () => {
    runGelAnalysis(0); gelSetRefLane(0, 0); gelPlaceValues(0, 'relRef');
    // As the earlier build wrote them: black, the default outline, nothing about their band.
    annotations = annotations.map(x => x.gelVal ? { type: 'text', xf: x.xf, yf: x.yf, text: x.text, fontSize: 12, color: '#000000', halo: true, blotPanel: x.blotPanel, gelVal: true, gelMetric: 'relRef' } : x);
    const s = JSON.parse(JSON.stringify(serializeSession()));
    images = []; annotations = []; render();
    applySession(s, { silent: true });
    await new Promise(res => { const t = () => (images[0] && images[0].img && images[0].img.complete) ? res() : setTimeout(t, 20); t(); });
    render();
    const opened = annotations.filter(x => x.gelVal).map(x => x.text);
    gelSetRefLane(0, 1);
    const im = images[0], now = annotations.filter(x => x.gelVal).sort((p, q) => p.xf - q.xf);
    const want = _gelRows(im.gelAnalysis, im).map(q => _fmtBarVal(q.relRef));
    // saved again and opened: the labels still know their bands, so the next change updates them in place
    const s2 = JSON.parse(JSON.stringify(serializeSession()));
    images = []; annotations = []; render();
    applySession(s2, { silent: true });
    await new Promise(res => { const t = () => (images[0] && images[0].img && images[0].img.complete) ? res() : setTimeout(t, 20); t(); });
    render();
    const v = annotations.filter(x => x.gelVal).sort((p, q) => p.xf - q.xf); const y0 = v[0].yf; v[0].yf += 0.03;
    gelSetRefLane(0, 2);
    const im2 = images[0], last = annotations.filter(x => x.gelVal).sort((p, q) => p.xf - q.xf);
    return { opened, now: now.map(x => x.text), want, halo: [...new Set(now.map(x => x.haloColor))], src: now.every(x => Array.isArray(x.gelSrc)),
      last: last.map(x => x.text), want2: _gelRows(im2.gelAnalysis, im2).map(q => _fmtBarVal(q.relRef)), kept: last[0].yf - y0 };
  });
  expect(r.opened[0]).toBe('1');
  expect(r.now).toEqual(r.want);
  expect(r.now[1]).toBe('1');
  expect(r.halo).toEqual(['rgba(255,255,255,0.9)']);
  expect(r.src).toBe(true);
  expect(r.last).toEqual(r.want2);
  expect(Math.abs(r.kept - 0.03)).toBeLessThan(1e-9);
  expect(errors).toEqual([]);
});

// ── Linear-range check ───────────────────────────────────────────────────────

// A dilution series: one band per lane at y = 90, amplitudes as given.
const series = (amps, extra) => Object.assign({ w: 60 + 80 * amps.length, h: 180, pol: 'dark', bg: 250, noise: 1,
  lanes: amps.map((amp, i) => ({ x0: 30 + 80 * i, x1: 70 + 80 * i, bands: [{ y: 90, s: 4, amp }] })) }, extra || {});
const lin = (page, idx) => page.evaluate(i => images[i].gelAnalysis.linearity || null, idx || 0);

test('gel-09: a top lane a third below proportional is named — each lane is tested against the lanes with less loaded, not against a line it pulls down', async ({ page }) => {
  const errors = await setup(page);
  await make(page, series([20, 40, 80, 104]));                 // the top lane at 65 % of what 1:2:4:8 predicts
  await make(page, series([10, 20, 40, 80, 160, 200]));        // the top lane at 62 %
  await make(page, series([20, 40, 80, 160]));                 // proportional
  await make(page, series([20, 36, 60, 88, 112]));             // saturating from lane 3 on
  await page.evaluate(() => { for (let i = 0; i < 4; i++) runGelAnalysis(i); });
  await toasts(page);
  const run = async (i, loads) => { const ok = await page.evaluate(([i, l]) => gelLinearityCheck(i, l), [i, loads]); return { ok, L: await lin(page, i), t: (await toasts(page))[0] }; };
  // Independent of the app: the top lane against the through-origin line of the others, from the band volumes.
  const devTop = (i, loads) => page.evaluate(([i, loads]) => { const v = images[i].gelAnalysis.lanes.map(L => L.bands[0].volume), n = v.length - 1;
    let sxy = 0, sx2 = 0; for (let k = 0; k < n; k++) { sxy += loads[k] * v[k]; sx2 += loads[k] * loads[k]; }
    return 100 * (v[n] - sxy / sx2 * loads[n]) / (sxy / sx2 * loads[n]); }, [i, loads]);
  const a = await run(0, '1,2,4,8');
  expect(a.L.offHi).toEqual([4]);                               // it was "R² = 0.823 over 4 lanes", no lane named
  expect(Math.abs(a.L.off[0].dev - await devTop(0, [1, 2, 4, 8]))).toBeLessThan(0.06);
  expect(a.L.off[0].dev).toBeLessThan(-30);
  expect(a.L.linTo).toBe(3);
  expect(a.t.t).toBe('warn');
  expect(a.t.m).toMatch(/^Linearity of panel A, the band at Rf 0\.50 \(the largest band on the blot\), loads 1, 2, 4, 8: lane 4 falls 3\d % below the line through the lanes with less loaded — saturating, out of the linear range; linear up to lane 3 \(R² = 1\.000 over 3 lanes\)/);
  const b = await run(1, '1,2,4,8,16,32');
  expect(b.L.offHi).toEqual([6]);
  expect(Math.abs(b.L.off[0].dev - await devTop(1, [1, 2, 4, 8, 16, 32]))).toBeLessThan(0.06);
  const c = await run(2, '1,2,4,8');
  expect(c.L.good).toBe(true);
  expect(c.L.offHi).toEqual([]);
  expect(c.t.t).toBe('ok');
  expect(c.t.m).toMatch(/loads 1, 2, 4, 8: linear across the series \(R² = (1\.000|0\.99\d) over 4 lanes\)$/);
  const d = await run(3, '1,2,4,8,16');
  expect(d.L.offHi).toEqual([3, 4, 5]);
  expect(d.L.linTo).toBe(2);
  expect(d.t.m).toMatch(/lanes 3, 4 and 5 fall \d+ %, \d+ %, \d+ % below the line through the lanes with less loaded .* linear up to lane 2 \(2 lanes, too few for an R²\)/);
  // The through-origin slope and R² over the whole series are as before (they agreed with an independent fit).
  const fit = await page.evaluate(() => { const v = images[0].gelAnalysis.lanes.map(L => L.bands[0].volume), x = [1, 2, 4, 8];
    const k = x.reduce((s, q, i) => s + q * v[i], 0) / x.reduce((s, q) => s + q * q, 0), m = v.reduce((s, q) => s + q, 0) / 4;
    return { k, r2: 1 - v.reduce((s, q, i) => s + (q - k * x[i]) ** 2, 0) / v.reduce((s, q) => s + (q - m) ** 2, 0) }; });
  expect(Math.abs(a.L.k - fit.k) / fit.k).toBeLessThan(1e-9);
  expect(Math.abs(a.L.r2 - fit.r2)).toBeLessThan(1e-9);
  expect(errors).toEqual([]);
});

test('gel-10: an entry of the loads that cannot be read is named, never dropped; 0 leaves a lane out', async ({ page }) => {
  const errors = await setup(page);
  await make(page, series([20, 40, 80, 160]));
  await page.evaluate(() => runGelAnalysis(0));
  await toasts(page);
  const run = async (loads) => { const ok = await page.evaluate(l => gelLinearityCheck(0, l), loads); const L = await lin(page); return { ok, loads: L && L.loads, good: L && L.good, t: await said(page) }; };
  const x = await run('1,2,x,4,8');                             // read as 1,2,4,8: "linear across the series"
  expect(x.ok).toBe(false);
  expect(x.t).toBe('Entry 3 of the loads, “x”, is not a number');
  const dc = await run('0,5 1 2 4');                            // read as 5,1,2,4
  expect(dc.ok).toBe(false);
  expect(dc.t).toMatch(/^“0,5” can be read two ways \(a decimal comma, or two loads\) — write decimals with a point/);
  expect((await run('1,2,,8')).t).toBe('Entry 3 of the loads is empty — type 0 for a lane to leave out');
  expect((await run('1,2,-4,8')).t).toBe('Entry 3 of the loads, “-4”, is not a number above 0 (type 0 for a lane to leave out)');
  expect((await run('1,2,4')).t).toMatch(/^Give one relative amount per sample lane: 3 typed for 4 sample lanes \(the ladder lane is not counted; type 0 for a lane to leave out\)/);
  expect(await lin(page)).toBe(null);                           // nothing was stored by a refused check
  const z = await run('1,2,0,8');                               // "3 typed for 4"
  expect(z.ok).toBe(true);
  expect(z.loads).toEqual([1, 2, 0, 8]);
  expect(z.t).toMatch(/linear across the series \(R² = \S+ over 3 lanes\); lane 3 left out \(load 0\)/);
  const u = await run('0.5 1 2 4µg');                           // a unit on an entry is read past
  expect(u.loads).toEqual([0.5, 1, 2, 4]);
  expect(u.good).toBe(true);
  expect(errors).toEqual([]);
});

test('gel-11: with the ladder in lane 1 the check names lanes as the dialog numbers them', async ({ page }) => {
  const errors = await setup(page);
  // lane 1 a three-band ladder; lanes 2–5 a 1:2:4:8 series whose lane 4 is clipped
  await make(page, { w: 460, h: 240, pol: 'dark', bg: 230, noise: 2, floor: 20,
    lanes: [{ x0: 30, x1: 70, bands: [{ y: 50, s: 4, amp: 90 }, { y: 120, s: 4, amp: 90 }, { y: 190, s: 4, amp: 90 }] }]
      .concat([25, 50, 320, 110].map((amp, i) => ({ x0: 110 + 80 * i, x1: 150 + 80 * i, bands: [{ y: 120, s: 4, amp }] }))) });
  await openGel(page, 0);
  await page.selectOption('#gel-ladder-lane', '0'); await page.fill('#gel-ladder-sizes', '100,50,25'); await clickGel(page, 'Fit');
  expect(await page.evaluate(() => images[0].gelAnalysis.lanes.map((L, i) => L.bands.some(b => b.saturated) ? i + 1 : 0).filter(Boolean))).toEqual([4]);
  await toasts(page);
  await page.fill('#gel-lin-loads', '1,2,4,8'); await clickGel(page, '⟂ Check linear range');
  const t = await said(page), L = await lin(page);
  expect(L.clipped).toEqual([4]);
  expect(t).toMatch(/; the band in lane 4 has clipped pixels/);  // it said "lane Lane 5 have clipped pixels"
  expect(t).not.toMatch(/lane Lane|lanes Lane/);
  expect(L.loads).toEqual([1, 2, 4, 8]);                         // four loads for the four sample lanes, the ladder not counted
  expect(errors).toEqual([]);
});

test('gel-22, gel-23: the check names the band it tested, its result stays in the dialog, the CSV and Methods, and it is made again when the analysis changes', async ({ page }) => {
  const errors = await setup(page);
  // a 1:2:4:8 dose band at y = 150 under a constant, stronger band at y = 60 — the one charted on "auto"
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 240, noise: 1,
    lanes: lanes4(k => [{ y: 60, s: 4, amp: 150 }, { y: 150, s: 4, amp: [15, 30, 60, 120][k] }]) });
  await openGel(page, 0); await toasts(page);
  // The controls can be found and used from the keyboard.
  const ctl = await page.evaluate(() => { const li = document.getElementById('gel-lin-loads'), vm = document.getElementById('gel-val-metric'), bt = [...document.querySelectorAll('#gel-modal-bg button')].find(b => /Check linear range/.test(b.textContent));
    return { label: (document.querySelector('label[for="gel-lin-loads"]') || {}).textContent, aria: li.getAttribute('aria-label'), title: !!li.title, metric: vm.getAttribute('aria-label'), button: bt.title.length > 40 }; });
  expect(ctl).toEqual({ label: 'Loads', aria: 'Relative amount loaded in each sample lane, in lane order', title: true, metric: 'Value to print beneath each band', button: true });
  await page.fill('#gel-lin-loads', '1,2,4,8'); await page.press('#gel-lin-loads', 'Enter');
  const t1 = await toasts(page);
  // The constant band was tested, and the toast read "R² = -7958496.831 over 4 lanes — lane Lane 4 fall ≥15% below the line".
  expect(t1[0].t).toBe('warn');
  expect(t1[0].m).toMatch(/^Linearity of panel A, the band at Rf 0\.25 \(the largest band on the blot\), loads 1, 2, 4, 8: not a dilution series — its volume changes ×1(\.0\d?)? from the least to the most loaded lane, for ×8 in load/);
  expect(t1[0].m).toMatch(/the band tested is the one under Band to chart — pick the series’ band there/);
  expect(t1[0].m).not.toMatch(/R² = -/);
  const shown = () => page.evaluate(() => { const e = document.getElementById('gel-lin-result'); return e.style.display === 'none' ? '' : e.textContent; });
  expect(await shown()).toMatch(/^⚠ Linear range — the band at Rf 0\.25 .*not a dilution series/);
  // The dose band picked under Band to chart: the check is made again on it, and says so.
  const opt = await page.evaluate(() => [...document.getElementById('gel-chart-band').options].find(o => /lane 1 band 2/.test(o.textContent)).value);
  await page.selectOption('#gel-chart-band', opt);
  expect(await said(page)).toMatch(/the linear-range check was made again: the band at Rf 0\.63 \(picked in the dialog\), loads 1, 2, 4, 8: linear across the series \(R² = \S+ over 4 lanes\)/i);
  const L = await lin(page);
  expect(L.good).toBe(true);
  expect(L.r2).toBeGreaterThan(0.99);                           // the stored R² stayed at −7953424 after the band was changed
  expect(await shown()).toMatch(/^✓ Linear range — the band at Rf 0\.63 \(picked in the dialog\), loads 1, 2, 4, 8: linear across the series/);
  const out = await page.evaluate(() => ({ csv: gelCSV(0).split('\n').find(l => /^# Linear range/.test(l)) || '', methods: _gelMethodsSentences(images.filter(Boolean)).join(' ') }));
  expect(out.csv).toMatch(/^# Linear range \(dilution series\): the band at Rf 0\.63 \(picked in the dialog\), loads 1, 2, 4, 8: linear across the series/);
  expect(out.methods).toMatch(/Proportionality of signal to the amount loaded was checked on the dilution series of this blot \(relative loads 1, 2, 4, 8\) for the band at Rf 0\.63, against a line through the origin: band volume was proportional to load across the series \(R² = \S+, 4 lanes\)\./);
  // Reopened, the dialog shows the loads and the result again; one undo step takes the check back.
  await page.evaluate(() => closeGelAnalysis()); await openGel(page, 0);
  expect(await page.inputValue('#gel-lin-loads')).toBe('1,2,4,8');
  expect(await shown()).toMatch(/^✓ Linear range/);
  // A lane deleted: four loads no longer fit three lanes — cleared, and said.
  await toasts(page);
  await pickLane(page, 3); await clickGel(page, '✕ Delete lane');
  expect(await said(page)).toMatch(/the linear-range check was cleared: give one relative amount per sample lane: 4 typed for 3 sample lanes .* — ⟂ Check linear range again/);
  expect(await lin(page)).toBe(null);
  expect(await shown()).toBe('');
  expect(await page.inputValue('#gel-lin-loads')).toBe('');
  expect(await page.evaluate(() => /Proportionality/.test(_gelMethodsSentences(images.filter(Boolean)).join(' ')))).toBe(false);
  await clickGel(page, '↶ Undo');
  expect((await lin(page)).good).toBe(true);
  expect(await page.inputValue('#gel-lin-loads')).toBe('1,2,4,8');
  // A check stored by the earlier build (loads only, no band) is made again at the next change.
  await page.evaluate(() => { const a = images[0].gelAnalysis; a.linearity = { loads: [1, 2, 4, 8], k: 1, r2: -5, n: 4, offHi: ['Lane 4'], when: 1 }; gelSetRefLane(0, 0); });
  const L2 = await lin(page);
  expect(L2.good).toBe(true);
  expect(L2.text).toBe('1,2,4,8');
  expect(errors).toEqual([]);
});


// ── Downstream: key, legend, Methods, package, ⌘K; flips and turns ───────────

test('gel-21: the band boxes\' colours are in the figure key, the legend text and the caption, as the boxes are drawn', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 230, noise: 2,
    lanes: lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [60, 120, 30, 320][k] }]) });   // lane 4's lower band is clipped
  expect(await page.evaluate(() => { runGelAnalysis(0); return _figureKey().length; })).toBe(0);
  await page.evaluate(() => gelPlaceBoxes(0));
  const r = await page.evaluate(async () => {
    const drawn = [...new Set(annotations.filter(a => a.gelBox).map(a => a.color))];
    const rows = _figureKey().map(k => [k.name, k.color, k.marker, k.fill]);
    // the standalone key file, and the key placed on the figure, list the same rows in the same colours
    const svg = new TextDecoder().decode((await _captureDownload(() => doExport('svg', { key: true }))).data);
    return { drawn, rows, text: _keyText(), svgHasBoth: drawn.every(c => svg.toLowerCase().includes(c)), svgNames: ['Band region measured', 'Saturated band (not quantified)'].every(n => svg.includes(n)), cap: _captionText() };
  });
  expect(r.drawn).toEqual(['#f5c542', '#e05d5d']);
  expect(r.rows).toEqual([['Band region measured', '#f5c542', 'square', 'open'], ['Saturated band (not quantified)', '#e05d5d', 'square', 'open']]);
  expect(r.text).toBe('Band region measured (yellow, box); Saturated band (not quantified) (red, box).');
  expect(r.svgHasBoth).toBe(true);
  expect(r.svgNames).toBe(true);
  expect(r.cap).toBe('(A) Panel A. Yellow boxes mark the region measured for each band; red boxes mark saturated bands, which were not quantified.');
  // Recoloured by hand, the key follows the boxes; removed, their rows go.
  const again = await page.evaluate(() => { annotations.forEach(a => { if (a.gelBox && !a.gelSat) a.color = '#3a7bd5'; }); const k = _figureKey().map(q => q.color); gelRemoveOverlay(0); return { k, after: _figureKey().length }; });
  expect(again.k).toEqual(['#3a7bd5', '#e05d5d']);
  expect(again.after).toBe(0);
  expect(errors).toEqual([]);
});

test('gel-13: caption, alt text, Methods, the submission package and ⌘K know the values, the boxes, the replicate summary and the lane tools', async ({ page }) => {
  test.setTimeout(120000);   // builds the submission package and every text; 20–24 s on CI, over the 30 s default under load
  const errors = await setup(page);
  const mk = (amps, name) => ({ w: 520, h: 300, pol: 'dark', bg: 230, noise: 2, name,
    lanes: amps.map((amp, k) => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: [{ y: 80, s: 4, amp }, { y: 200, s: 4, amp: 50 }] })) });
  await make(page, mk([60, 120, 30, 90, 150], 'rep1.png')); await make(page, mk([66, 110, 33, 99, 150], 'rep2.png'));
  const zipNames = (bytes) => { const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; for (let p = 0; p + 30 < bytes.length;) { if (dv.getUint32(p, true) !== 0x04034b50) break;
    const cs = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true); out.push(new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nl))); p += 30 + nl + el + cs; } return out; };
  const state = () => page.evaluate(async () => { const cap = await _captureDownload(() => exportSubmissionPackage());
    return { caption: _captionText(), alt: (() => { sv('caption-out', ''); return _buildStructuralAltText(); })(), methods: _gelMethodsSentences(images.filter(Boolean)).join(' '), zip: cap ? Array.from(cap.data) : [] }; });
  await page.evaluate(() => { runGelAnalysis(0); runGelAnalysis(1); gelSetRefLane(0, 0); gelSetRefLane(1, 0); });
  const s0 = await state();
  expect(s0.methods).not.toMatch(/replicate|printed beneath/);          // nothing is claimed before it is done
  expect(zipNames(Uint8Array.from(s0.zip)).filter(n => /replicate/.test(n))).toEqual([]);
  await page.evaluate(() => { gelPlaceValues(0, 'relRef'); gelPlaceBoxes(0); });
  await toasts(page);
  expect(await page.evaluate(() => exportGelReplicateCSV(0))).toBe(true);
  expect(await said(page)).toMatch(/^Replicate summary: 5 lanes × 2 blots \(mean ± SEM\) saved; Methods now states it and the submission package includes it — Panel A: the band at Rf 0\.27/);
  const s1 = await state();
  expect(s1.caption).toBe('(A) Panel A. Numbers beneath the bands: band volume relative to the same band in lane 1. Yellow boxes mark the region measured for each band. (B) Panel B.');
  expect(s1.alt).toMatch(/Panel A has densitometry values printed beneath its bands \(band volume relative to the same band in lane 1\) and boxes around the bands measured\./);
  expect(s1.methods).toMatch(/The numbers printed beneath the bands in the figure are band volume relative to the same band in lane 1\. Yellow boxes mark the region measured for each band in the figure\./);
  expect(s1.methods).toMatch(/Band volume relative to lane 1 is reported as mean ± SEM of n = 2 replicate blots \(Panel A, Panel B; Panel A: the band at Rf 0\.27 [^;]*; Panel B: the band at Rf 0\.27 [^)]*\)\); SD is sample \(n − 1\) and SEM = SD\/√n\./);
  expect(zipNames(Uint8Array.from(s1.zip))).toContain('source-data/panel_A-replicate-densitometry.csv');
  // The summary no longer holds (blot B is relative to another lane now): Methods and the package drop it.
  await page.evaluate(() => gelSetRefLane(1, 2));
  const s2 = await state();
  expect(s2.methods).not.toMatch(/replicate blots/);
  expect(zipNames(Uint8Array.from(s2.zip)).filter(n => /replicate/.test(n))).toEqual([]);
  // ⌘K finds each of the tools by what it does.
  const found = await page.evaluate(() => { const find = q => CMD_REGISTRY.filter(c => (c.label + ' ' + (c.keys || '') + ' ' + (c.phrases || []).join(' ')).toLowerCase().includes(q)).map(c => c.label);
    return ['replicate summary', 'linear range', 'dye front', 'place values', 'band boxes', 'split lane', 'merge lane', 'add lane', 'delete lane'].map(q => [q, find(q).filter(l => /⫼ Lanes & bands/.test(l)).length]); });
  found.forEach(([q, n]) => expect([q, n]).toEqual([q, 1]));
  // … and each is the first thing its own words find, while the general words still find what they found.
  const first = await page.evaluate(() => ['replicate summary', 'linear range', 'dye front', 'place values', 'band boxes', 'split lane', 'merge lanes', 'densitometry', 'blot labels', 'lanes'].map(q => { _cmdpRender(q); return (_cmdpFiltered[0] || {}).label; }));
  first.slice(0, 7).forEach(l => expect(l).toMatch(/⫼ Lanes & bands/));
  expect(first[7]).toMatch(/^Analyse lanes & bands/);
  expect(first[8]).toMatch(/^Lane table/);
  expect(first[9]).toMatch(/^Analyse lanes & bands/);
  expect(errors).toEqual([]);
});

test('gel-16: flipping or turning a blot carries its values, boxes and lane numbers with it, and a later change of layout does not misplace them', async ({ page }) => {
  const errors = await setup(page);
  await make(page, { w: 420, h: 240, pol: 'dark', bg: 230, noise: 2,
    lanes: lanes4(k => [{ y: 60, s: 4, amp: 100 }, { y: 150, s: 4, amp: [70, 140, 90, 110][k] }]) });
  await page.evaluate(() => { runGelAnalysis(0); gelSetRefLane(0, 0); gelPlaceValues(0, 'relRef'); gelPlaceBoxes(0); gelPlaceLaneNumbers(0); render(); });
  // Where every mark is, and — independently of the app's arithmetic — whether each box still has its band in it.
  const look = () => page.evaluate(() => { render(); const W = canvasLogicalW, H = canvasLogicalH, cv = document.getElementById('fig-canvas'), cx = cv.getContext('2d'), s = cv.width / W;
    const lum = (x, y) => { const d = cx.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data; return (d[0] + d[1] + d[2]) / 3; };
    const boxes = annotations.filter(a => a.gelBox).map(a => [(a.xf + a.x2f) / 2 * W, (a.yf + a.y2f) / 2 * H]);
    return { n: annotations.length, off: annotations.filter(a => a.xf < 0 || a.xf > 1 || a.yf < 0 || a.yf > 1).length, onBand: boxes.filter(([x, y]) => lum(x, y) < 195).length,
      pts: annotations.map(a => [a.xf, a.yf, a.x2f == null ? 0 : a.x2f, a.y2f == null ? 0 : a.y2f]),
      vals: annotations.filter(a => a.gelVal).sort((p, q) => p.gelSrc[0] - q.gelSrc[0] || p.gelSrc[1] - q.gelSrc[1]).map(a => [a.text, Math.round(a.xf * W)]) }; });
  const p0 = await look();
  expect(p0).toMatchObject({ n: 20, off: 0, onBand: 8 });
  await page.locator('[data-fliph]').first().evaluate(el => el.click()); await page.waitForTimeout(300);
  const p1 = await look();
  expect(p1.off).toBe(0);                                       // all of them were thrown thousands of px off the canvas
  expect(p1.onBand).toBe(8);                                    // each box is round its own band of the mirrored picture
  expect(p1.vals.map(v => v[0])).toEqual(p0.vals.map(v => v[0]));
  expect(p1.vals[0][1]).toBeGreaterThan(p1.vals[7][1]);         // lane 1's values are on the right now
  // Flipped back, every mark is where it was.
  await page.locator('[data-fliph]').first().evaluate(el => el.click()); await page.waitForTimeout(300);
  const p2 = await look();
  expect(Math.max(...p2.pts.flat().map((v, i) => Math.abs(v - p0.pts.flat()[i])))).toBeLessThan(1e-6);
  // A quarter turn: on the canvas, each box round its band.
  await page.locator('[data-rot="cw"]').first().evaluate(el => el.click()); await page.waitForTimeout(300);
  const p3 = await look();
  expect(p3.off).toBe(0);
  expect(p3.onBand).toBe(8);
  await page.evaluate(() => undo()); await page.waitForTimeout(200);
  // A session saved by the build before this one, its blot flipped (the pins record no orientation): unflipping carries the marks.
  await page.locator('[data-fliph]').first().evaluate(el => el.click()); await page.waitForTimeout(300);
  await page.evaluate(() => { annotations.forEach(a => { if (a.pin && a.pin.g) delete a.pin.g.o; }); render(); });
  await page.locator('[data-fliph]').first().evaluate(el => el.click()); await page.waitForTimeout(300);
  const p4 = await look();
  expect(p4.off).toBe(0);
  expect(p4.onBand).toBe(8);
  expect(Math.max(...p4.pts.flat().map((v, i) => Math.abs(v - p0.pts.flat()[i])))).toBeLessThan(1e-6);
  // The layout changes after the values were placed, then the analysis: each value is put under its band where the band is now.
  const under = await page.evaluate(() => { sv('m-left', 90); sv('m-top', 60); onLayoutChange(); render(); gelSetRefLane(0, 1);
    const M = _gelFigMap(0), a = images[0].gelAnalysis;
    return Math.max(...annotations.filter(x => x.gelVal).map(x => { const tw = x.text.length * x.fontSize * 0.58; return Math.max(Math.abs(x.xf * M.W + tw / 2 - M.fx(x.gelAt[0])), Math.abs(x.yf * M.H - 3 - M.fy(x.gelAt[1]))); })); });
  expect(under).toBeLessThan(0.75);
  expect((await look()).onBand).toBe(8);
  expect(errors).toEqual([]);
});


test('gel-13: the legend and Methods say what the printed numbers are for every value, with each kind of loading control', async ({ page }) => {
  test.setTimeout(120000);   // builds the submission package and every text; 20–24 s on CI, over the 30 s default under load
  const errors = await setup(page);
  const mk = (amps, name, lad) => ({ w: 520, h: 300, pol: 'dark', bg: 230, noise: 2, name,
    lanes: amps.map((amp, k) => ({ x0: 30 + 100 * k, x1: 80 + 100 * k, bands: lad && k === 0 ? [{ y: 60, s: 4, amp: 90 }, { y: 140, s: 4, amp: 90 }, { y: 230, s: 4, amp: 90 }] : [{ y: 110, s: 4, amp }, { y: 200, s: 4, amp: 50 }] })) });
  await make(page, mk([90, 120, 30, 90, 150], 'target.png', true)); await make(page, mk([80, 80, 82, 78, 80], 'loading.png', true));
  const r = await page.evaluate(async () => {
    runGelAnalysis(0); runGelAnalysis(1); gelSetLadder(0, 0, '100,50,25'); gelSetLadder(1, 0, '100,50,25'); gelSetRefLane(0, 1);
    const out = [];
    const each = async (how) => { for (const m of Object.keys(GEL_VAL_METRICS)) {
      if (!gelPlaceValues(0, m)) { out.push([how, m, 'refused']); continue; }
      const placed = annotations.find(x => x.gelVal).gelMetric;
      const cap = await _captureDownload(() => exportSubmissionPackage());
      out.push([how, placed, _gelValWords(images[0].gelAnalysis, placed), _captionText(), _gelMethodsSentences(images.filter(Boolean)).join(' '), !!(cap && cap.data && cap.data.length > 1000)]); } };
    await each('none');
    gelSetLoading(0, 1, 'bands'); await each('bands');
    gelSetLoading(0, 1, 'total'); await each('total');
    gelSetLoading(0, 1, 'target'); await each('target');
    return out;
  });
  const seen = {};
  for (const [how, m, words, cap, meth, zip] of r) {
    if (words === 'refused') continue;
    seen[how + ':' + m] = words;
    expect(words, how + ' ' + m).not.toBe('');
    expect(cap, how + ' ' + m).toContain(`Numbers beneath the bands: ${words}.`);
    expect(meth, how + ' ' + m).toContain(`The numbers printed beneath the bands in the figure are ${words}.`);
    expect(zip, how + ' ' + m).toBe(true);
  }
  expect(seen['none:volume']).toBe('band volume (background-subtracted integrated signal, arbitrary units)');
  expect(seen['none:pctLane']).toBe('each band as a percentage of its lane’s total band signal');
  expect(seen['none:kda']).toBe('apparent molecular weight in kDa, estimated from the ladder');
  expect(seen['none:relRef']).toBe('band volume relative to the same band in lane 2');
  expect(seen['bands:normLC']).toBe('band volume divided by the loading control in panel B');
  expect(seen['bands:normLCRef']).toBe('band volume divided by the loading control in panel B, relative to lane 2');
  expect(seen['total:normLC']).toBe('band volume divided by total protein in panel B');
  expect(seen['total:normLCRef']).toBe('band volume divided by total protein in panel B, relative to lane 2');
  expect(seen['target:normLC']).toMatch(/^band volume divided by the same lane’s .+ signal \(a phospho\/total ratio\)$/);
  expect(seen['target:normLCRef']).toMatch(/^band volume divided by the same lane’s .+ signal \(a phospho\/total ratio\), relative to lane 2$/);
  expect(errors).toEqual([]);
});
