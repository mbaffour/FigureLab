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
