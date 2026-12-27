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
