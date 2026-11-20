// @ts-check
// Usability round 6, blot persona: a co-IP (IP anti-FLAG; blots anti-HA for the prey and
// anti-FLAG for the bait), its replicates on separate gels, and their linked chart. The
// strips are made here as the tester's generator made them (make_inputs.py): 16-bit, light
// bands on a dark background, six lanes (ladder, EV, WT, ΔPDZ, K212A, IgG control), the IgG
// heavy chain (50 kDa) in every IP lane, the bait at 78 kDa (68 kDa for ΔPDZ), the prey at
// 32 kDa. Truth: prey ÷ bait relative to WT = the co-IP efficiency (ΔPDZ 0.12, K212A 0.55
// in replicate 1); EV and IgG control hold no bait (n.d.).
const { test, expect } = require('@playwright/test');
const { loadApp } = require('./helpers');

// ── The strips ──────────────────────────────────────────────────
function rng(seed) { let s = seed >>> 0 || 1; const u = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  let spare = null; return { u, n() { if (spare != null) { const v = spare; spare = null; return v; } const a = u(), b = u(), r = Math.sqrt(-2 * Math.log(a)); spare = r * Math.sin(2 * Math.PI * b); return r * Math.cos(2 * Math.PI * b); } }; }
const W = 760, PITCH = 120, X0 = 80, HALF = 34;
const ymw = mw => 70 + (Math.log10(260) - Math.log10(mw)) / (Math.log10(260) - Math.log10(8)) * 640;
const LADDER = [[100, 1.0], [70, 2.2], [55, 1.0], [35, 1.0], [25, 1.1]];
// rows [top, bottom) of the full 760-row scan each strip is cut from
function make(bands, { top, bottom, seed = 1, gain = 1, bg = 1800, noise = 200, smileLane = null, smile = 0, blob = 0, x0 = X0 }) {
  const H = bottom - top, R = rng(seed), img = new Float64Array(W * H);
  const lp = (x, xc) => 1 / (1 + Math.exp((Math.abs(x - xc) - HALF) / 5 * 2.2));
  for (let r = 0; r < H; r++) { const y = r + top; for (let x = 0; x < W; x++) { let s = 0;
    for (const [li, mw, amp, sy] of bands) { const xc = x0 + PITCH * li; if (Math.abs(x - xc) > HALF + 25) continue;
      let ym = ymw(mw); if (smileLane === li) ym += smile * ((x - xc) / HALF) ** 2 - smile * 0.4;
      const d = (y - ym) / sy; if (Math.abs(d) > 8) continue; s += gain * amp * lp(x, xc) * Math.exp(-0.5 * d * d); }
    img[r * W + x] = bg + 900 * (x / W) + blob * Math.exp(-(((x - 600) / 220) ** 2 + ((y - 250) / 180) ** 2)) + s + R.n() * noise; } }
  const out = new Uint16Array(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(65535, Math.round(img[i]))); return { px: out, H };
}
const ladder = () => LADDER.map(([m, k]) => [0, m, 9000 * k, 4.0]);
const REP = {
  1: { B: [0, 1.00, 0.85, 1.10, 0], e: [null, 1.00, 0.12, 0.55, null] },
  2: { B: [0, 1.00, 0.95, 0.90, 0], e: [null, 1.00, 0.08, 0.45, null] },
  3: { B: [0, 1.00, 0.80, 1.05, 0], e: [null, 1.00, 0.10, 0.52, null] },
  low: { B: [0, 1.00, 0.30, 1.00, 0], e: [null, 1.00, 0.50, 0.50, null] },
};
const BG_PREY = { 1: 0.03, 5: 0.02 };
const truth = rep => REP[rep].e.slice(1, 4).map(v => v);   // WT, ΔPDZ, K212A rel WT
// The prey strip: ladder 55/35/25 in lane 1, the heavy chain, the prey, the light chain.
function ipHA(rep, o = {}) { const r = REP[rep], b = ladder();
  for (let li = 1; li <= 5; li++) { const i = li - 1, prey = r.e[i] != null ? r.e[i] * r.B[i] : (BG_PREY[li] || 0);
    b.push([li, 32, 14000 * prey, 4.2], [li, 50, 22000, 6.5], [li, 25, 15000, 5.0]); }
  return make(b, { top: 330, bottom: 540, seed: 600 + (+rep || 9), ...o }); }
// The bait strip: the bait (78 kDa, 68 for ΔPDZ) over the heavy chain; no ladder fitted.
function ipFLAG(rep, o = {}) { const r = REP[rep], b = ladder();
  for (let li = 1; li <= 5; li++) { const i = li - 1; if (r.B[i] > 0) b.push([li, li === 3 ? 68 : 78, 16000 * r.B[i], 4.2]); b.push([li, 50, 22000, 6.5]); }
  return make(b, { top: 225, bottom: 420, seed: 610 + (+rep || 9), ...o }); }
function tiff16({ px, H }) {
  const tags = [[256, 3, 1, W], [257, 3, 1, H], [258, 3, 1, 16], [259, 3, 1, 1], [262, 3, 1, 1], [273, 4, 1, 'DATA'], [277, 3, 1, 1], [278, 3, 1, H], [279, 4, 1, W * H * 2]];
  const ifd = 8, off = ifd + 2 + tags.length * 12 + 4, buf = Buffer.alloc(off + W * H * 2);
  buf.write('II', 0, 'latin1'); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(tags.length, ifd);
  tags.forEach(([t, ty, c, v], k) => { const o = ifd + 2 + k * 12; buf.writeUInt16LE(t, o); buf.writeUInt16LE(ty, o + 2); buf.writeUInt32LE(c, o + 4);
    const val = v === 'DATA' ? off : v; if (ty === 3) buf.writeUInt16LE(val, o + 8); else buf.writeUInt32LE(val, o + 8); });
  Buffer.from(px.buffer, px.byteOffset, px.byteLength).copy(buf, off); return buf; }
const tif = (name, im) => ({ name, mimeType: 'image/tiff', buffer: tiff16(im) });

// ── Driving the app ─────────────────────────────────────────────
async function addStrips(page, files) {
  await page.setInputFiles('#file-input', files);
  await page.waitForFunction(n => images.filter(Boolean).length === n && images.every(im => im.img && im.img.complete), files.length, { timeout: 150000 });
  await page.evaluate(() => { window.__T = []; const t = document.getElementById('toast');
    new MutationObserver(() => { const s = t.textContent; if (s && window.__T[window.__T.length - 1] !== s) window.__T.push(s); }).observe(t, { childList: true, subtree: true, characterData: true }); });
}
const toasts = page => page.evaluate(() => window.__T.splice(0).join(' ‖ '));
// Prey strip (even index) analysed with its ladder, reference lane 3 (WT), the prey band
// charted; the bait strip (odd index) analysed, nothing else.
async function analysePair(page, prey, bait) {
  await page.evaluate(([p, b]) => { runGelAnalysis(p); gelSetLadder(p, 0, '55, 35, 25'); gelSetRefLane(p, 2); runGelAnalysis(b);
    const a = images[p].gelAnalysis, L = a.lanes[2], k = L.bands.reduce((bi, x, i) => { const kd = _gelRows(a).find(r => r.laneIdx === 2 && r.bandIdx === i).kda; return Math.abs(kd - 32) < Math.abs(_gelRows(a).find(r => r.laneIdx === 2 && r.bandIdx === bi).kda - 32) ? i : bi; }, 0);
    gelSetChartBand(p, _gelRf(a, L.bands[k])); }, [prey, bait]);
}
const chartIdx = page => page.evaluate(() => images.findIndex(p => p && p.type === 'chart'));
const chartRows = page => page.evaluate(() => images.find(p => p && p.type === 'chart').chart.data.rows);
async function complianceRow(page, re) {
  return page.evaluate(src => { checkCompliance(); const re = new RegExp(src);
    const row = [...document.querySelectorAll('.compliance-row')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).find(t => re.test(t)) || '';
    const m = document.getElementById('info-modal-bg'); if (m) m.remove(); return row; }, re.source);
}
const near = (v, t, tol) => expect(Math.abs(v / t - 1)).toBeLessThan(tol);

test('blot6-01: a co-IP normalised to the bait blot divides by the band the user picks, not the lane sum with the IgG heavy chain — flagged until picked, the denominator shown per lane', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1)), tif('rep1_IP-antiFLAG_blot-FLAG.tif', ipFLAG(1))]);
  await analysePair(page, 0, 1);
  // The user's path: the prey strip's dialog › Loading control › the bait strip › Another target
  await page.evaluate(() => openGelAnalysis(0));
  await page.selectOption('#gel-lc-mode', 'target');
  await page.selectOption('#gel-lc', '1');
  const ban = await page.locator('#gel-banner').innerText();
  // The bait strip holds two bands in lanes 3–5: said, not summed silently
  expect(ban).toMatch(/⚠ lanes? 3–5 of .* holds? 2 bands/i);
  expect(ban).toMatch(/summed/);
  await page.evaluate(() => chartFromDensitometry(0));
  expect(await complianceRow(page, /Charts from densitometry/)).toMatch(/⚠|✗/);
  expect(await complianceRow(page, /Charts from densitometry/)).toMatch(/2 bands/);
  // Pick "every band except the one at" the heavy chain: the bait is divided by, in every lane
  await page.evaluate(() => openGelAnalysis(0));
  const opts = await page.locator('#gel-lc-band option').allInnerTexts();
  expect(opts.some(t => /every band \(summed\)/.test(t))).toBe(true);
  const hc = opts.find(t => /except the band at Rf 0\.7/.test(t));
  expect(hc).toBeTruthy();
  await page.selectOption('#gel-lc-band', { label: hc });
  // The table shows each lane's denominator
  const tb = await page.locator('#gel-table').innerText();
  expect(tb).toMatch(/÷ by/);
  await page.evaluate(() => chartFromDensitometry(0));
  const rows = await chartRows(page);
  const v = rows.map(r => r[1]);
  // lanes EV, WT, ΔPDZ, K212A, IgG: EV and IgG hold no bait → n.d.
  expect(v[0]).toBe(''); expect(v[4]).toBe('');
  near(v[1], 1, 1e-9);
  near(v[2], 0.12, 0.08); near(v[3], 0.55, 0.08);
  // Picking the bait band by position leaves ΔPDZ (68 kDa) n.d. and names it
  await page.evaluate(() => openGelAnalysis(0));
  const bait = (await page.locator('#gel-lc-band option').allInnerTexts()).find(t => /^Divide by the band at Rf 0\.3/.test(t));
  expect(bait).toBeTruthy();
  await page.selectOption('#gel-lc-band', { label: bait });
  expect(await page.locator('#gel-banner').innerText()).toMatch(/lanes? .*4.* (holds|hold) no band at/);
  // Methods, caption and the CSV say what the denominator is
  await page.selectOption('#gel-lc-band', { label: hc });
  const methods = await page.evaluate(() => _gelMethodsSentences([images[0]]).join(' '));
  expect(methods).toMatch(/every band of the paired lane except the one at Rf 0\.7/);
  expect(methods).not.toMatch(/summed band volume of the paired lane/);
  const csv = await page.evaluate(() => gelCSV(0));
  expect(csv).toMatch(/lane value = the summed volume of every band except the one at Rf 0\.7/);
  expect(csv.split('\n').find(l => /^lane,band/.test(l))).toMatch(/norm_denominator/);
  expect(await complianceRow(page, /Charts from densitometry/)).not.toMatch(/2 bands/);
  expect(errors).toEqual([]);
});

test('blot6-01: a mutant bait that IPs at 0.3 of WT — the lane sum gives 0.2 for 0.5; every band but the heavy chain gives 0.5; the bait blot\'s own Band to chart is the default', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('low_IP_HA.tif', ipHA('low')), tif('low_IP_FLAG.tif', ipFLAG('low'))]);
  await analysePair(page, 0, 1);
  const r = await page.evaluate(() => { gelSetLoading(0, 1, 'target'); chartFromDensitometry(0);
    const rows = () => images.find(p => p.type === 'chart').chart.data.rows.map(x => x[1]);
    const sum = rows(), S = images[0].gelAnalysis.loading.sites;
    gelSetLoadingBand(0, 'x:' + S.find(q => q.rf > 0.7).rf); chartFromDensitometry(0); const ex = rows();
    // Undo goes back to the sum; the bait strip's own Band to chart (the bait) is then the default
    undo(); gelSetLoadingBand(0, ''); gelSetChartBand(1, S.find(q => q.rf > 0.3 && q.rf < 0.4).rf); gelSetLoading(0, 1, 'target'); chartFromDensitometry(0);
    const a = images[0].gelAnalysis;
    return { sum, ex, auto: rows(), pick: a.loading.pick, multi: _gelLoadMulti(a), miss: _gelLoadMissText(a), cap: images.find(p => p.type === 'chart').chart.caption }; });
  expect(Math.abs(r.sum[2] - 0.5)).toBeGreaterThan(0.2);             // the old denominator: 0.2
  near(r.ex[2], 0.5, 0.06); near(r.ex[3], 0.5, 0.06);
  expect(r.pick.kind).toBe('band'); expect(r.pick.auto).toMatch(/Band to chart/);
  expect(r.multi).toBeNull();
  near(r.auto[3], 0.5, 0.06); expect(r.auto[2]).toBe('');            // ΔPDZ runs at 68 kDa: no band at the bait's place…
  expect(r.miss).toMatch(/lanes 2, 4 and 6 of panel B hold no band at Rf 0\.3\d \(lane 2: a band at Rf 0\.7\d; lane 4: bands at Rf 0\.4\d and Rf 0\.7\d; lane 6: a band at Rf 0\.7\d\)/);   // …and said, with what it holds
  expect(r.cap).toMatch(/÷ panel B: the band at Rf 0\.3\d/);
  expect(errors).toEqual([]);
});

test('blot6-02: hand edits on the other-target blot lost at ⇄ Replace — the chart, its dialog, the caption and compliance say so', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP_HA.tif', ipHA(1)), tif('rep1_IP_FLAG.tif', ipFLAG(1))]);
  await analysePair(page, 0, 1);
  // The tester's workaround: delete the heavy chain by hand on the bait strip, divide by the lane sum
  await page.evaluate(() => { const a = () => images[1].gelAnalysis;
    for (let li = 1; li <= 5; li++) { const bi = a().lanes[li].bands.findIndex(b => _gelRf(a(), b) > 0.7); gelDeleteBand(1, li, bi); }
    gelSetLoading(0, 1, 'target'); gelSetLoadingBand(0, 'sum'); chartFromDensitometry(0); });
  const ci = await chartIdx(page);
  expect(await page.evaluate(i => _chartSourceState(images[i]).state, ci)).toBe('linked');
  // ⇄ Replace the bait strip with a re-exposure
  const file = tif('rep1_IP_FLAG_reexposure.tif', ipFLAG(1, { gain: 1.4, seed: 671 }));
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => openReplaceImage(1))]);
  await fc.setFiles(file);
  await page.waitForFunction(n => images[1] && images[1].name === n && images[1].img && images[1].img.complete, file.name);
  await page.evaluate(() => { images[1].cropT = 4; render(); });     // re-levelled in the Crop Editor: a new crop
  await page.evaluate(i => openDataPanelEditor(i), ci);
  await page.click('#chart-link-note button:has-text("Update from densitometry")');
  const note = await page.locator('#chart-link-note').innerText();
  await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
  expect(await page.evaluate(() => images[1].gelAnalysis.editsLost != null)).toBe(true);
  expect(note).toMatch(/hand edits were not carried over/);
  expect(await page.evaluate(i => _chartSourceState(images[i]).state, ci)).toBe('check');   // ⚠ check the densitometry on the chart
  expect(await page.evaluate(() => { render(); return _captionText(); })).toMatch(/Check before submitting.*hand edits were not carried over/);
  expect(await complianceRow(page, /Charts from densitometry/)).toMatch(/hand edits were not carried over/);
  expect(errors).toEqual([]);
});

// Three replicate co-IPs, each on its own gel: prey strips at 0, 2, 4 and bait strips at 1, 3, 5,
// each prey ÷ its own bait (every band but the heavy chain), charted and pooled as "Prey/bait".
async function threeReps(page, extra = []) {
  await addStrips(page, [1, 2, 3].flatMap(r => [tif(`rep${r}_IP-antiFLAG_blot-HA.tif`, ipHA(r)), tif(`rep${r}_IP-antiFLAG_blot-FLAG.tif`, ipFLAG(r))]).concat(extra));
  for (const k of [0, 2, 4]) await analysePair(page, k, k + 1);
  await page.evaluate(() => { [0, 2, 4].forEach(k => { gelSetLoading(k, k + 1, 'target'); const S = images[k].gelAnalysis.loading.sites; gelSetLoadingBand(k, 'x:' + S.find(q => q.rf > 0.7).rf); });
    chartFromDensitometry(0); const el = images.find(p => p.type === 'chart'); el.chart.names = Object.assign({}, el.chart.names, Object.fromEntries(el.chart.data.columns.slice(1).map(c => [c, 'Prey/bait']))); el._chartKey = ''; render(); });
}
test('blot6-06: replicate blots pooled under one name but charted at different sizes, or divided by different things, are flagged and named', async ({ page }) => {
  const errors = await loadApp(page);
  const inHA = make(ladder().concat([1, 2, 3, 4, 5].flatMap(li => [[li, 32, 12000, 4.2], [li, 45, 1500, 4.0]])), { top: 330, bottom: 540, seed: 621 });
  await threeReps(page, [tif('rep1_input_blot-HA.tif', inHA)]);
  const ci = await chartIdx(page);
  const st = () => page.evaluate(i => { const s = _chartSourceState(images[i]); return { state: s.state, why: s.why || '' }; }, ci);
  let s0 = await st();
  expect(s0.state).toBe('linked');
  const v = await page.evaluate(i => _chartShape(images[i].chart, { dropped: 0 }).merged.series.length, ci);
  expect(v).toBe(1);
  // Panel C (replicate 2) charted at the light chain (25 kDa) instead of the prey
  await page.evaluate(() => { const a = images[2].gelAnalysis, R = _gelRows(a).find(r => r.laneIdx === 2 && Math.abs(r.kda - 25) < 2.5); gelSetChartBand(2, R.rf); });
  s0 = await st();
  expect(s0.state).toBe('check');
  expect(s0.why).toMatch(/“Prey\/bait” pools panel A, panel C and panel E as one sample \(mean ± SD\), but panel C is charted at 2\d\.\d kDa, the others at 3\d\.\d kDa/);
  expect(await complianceRow(page, /Charts from densitometry/)).toMatch(/panel C is charted at 2\d\.\d kDa/);
  await page.evaluate(() => { undo(); });
  expect((await st()).state).toBe('linked');
  // A typed Y title, then replicate 1 divided by its input strip instead of its bait
  await page.evaluate(i => { images[i].chart.axes.y.title = 'Prey / bait'; runGelAnalysis(6); gelSetLoading(0, 6, 'target'); }, ci);
  s0 = await st();
  expect(s0.state).toBe('check');
  expect(s0.why).toMatch(/they are divided by different things: panel A ÷ panel G, panel C ÷ panel D, panel E ÷ panel F/);
  // The typed-title warning says what changed instead of the same words twice
  expect(s0.why).toMatch(/the Y title “Prey \/ bait” was typed for “Band volume ÷ the other target, relative to lane 3”, and the values are now divided as follows: panel A ÷ panel G; panel C ÷ panel D \(the summed volume of every band except the one at Rf 0\.7\d\); panel E ÷ panel F/);
  expect(errors).toEqual([]);
});

const ZIPREAD = `window._zipRead = async (bytes) => {
  const dv = new DataView(bytes.buffer, bytes.byteOffset); const out = {}; let p = 0;
  while (p + 30 <= bytes.length && dv.getUint32(p, true) === 0x04034b50) {
    const csize = dv.getUint32(p + 18, true), nlen = dv.getUint16(p + 26, true), elen = dv.getUint16(p + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 30, p + 30 + nlen)), off = p + 30 + nlen + elen, raw = bytes.subarray(off, off + csize);
    out[name] = (dv.getUint16(p + 8, true) === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw);
    p = off + csize;
  }
  return out; };`;
test('blot6-05: hidden replicate blots a chart is drawn from go into S1, the source data and Methods, and are named by file, not by a letter the figure does not print', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await loadApp(page);
  await threeReps(page);
  // Hide replicates 2 and 3 with the eye icon
  for (const k of [2, 3, 4, 5]) await page.locator(`[data-eye="${k}"]`).click();
  const r = await page.evaluate(() => ({ s1: _s1Panels().map(im => im.name), ticked: _s1Panels().filter(_s1Selected).map(im => im.name) }));
  expect(r.s1).toEqual(expect.arrayContaining(['rep2_IP-antiFLAG_blot-HA.tif', 'rep2_IP-antiFLAG_blot-FLAG.tif', 'rep3_IP-antiFLAG_blot-HA.tif', 'rep3_IP-antiFLAG_blot-FLAG.tif']));
  expect(r.ticked.filter(n => /rep[23]/.test(n)).length).toBe(4);       // ticked: a chart is drawn from them
  // The S1 dialog lists them, ticked, and says why
  await page.evaluate(() => openS1Dialog());
  const list = await page.locator('#s1-list').innerText();
  expect(list).toMatch(/“rep2_IP-antiFLAG_blot-HA\.tif” \(hidden\)[\s\S]*hidden, but chart . is drawn from it/);
  await page.locator('#s1-cancel').click();
  // Methods and caption
  const cap = await page.evaluate(() => { render(); return _captionText(); });
  expect(cap).not.toMatch(/panels? [A-Z], [C-F]\b.*densitometry|densitometry, panels A, C, E/);
  expect(cap).toMatch(/densitometry of panel A, “rep2_IP-antiFLAG_blot-HA\.tif” \(hidden\) and “rep3_IP-antiFLAG_blot-HA\.tif” \(hidden\)|Densitometry of panels A, “rep2_IP-antiFLAG_blot-HA\.tif” \(hidden\), “rep3_IP-antiFLAG_blot-HA\.tif” \(hidden\)/);
  // The package: every quantified blot's densitometry, and S1 with six pages
  await page.evaluate(ZIPREAD);
  const pk = await page.evaluate(async () => { const cap = await _captureDownload(() => exportSubmissionPackage()); const files = await _zipRead(cap.data);
    const names = Object.keys(files); const meth = names.find(n => /methods\.txt$/.test(n));
    return { names: names.filter(n => n.startsWith('source-data/')), s1: names.filter(n => /S1|raw_images|uncropped/i.test(n)), meth: meth ? new TextDecoder().decode(files[meth]) : '' }; });
  for (const f of ['rep2_IP-antiFLAG_blot-HA', 'rep2_IP-antiFLAG_blot-FLAG', 'rep3_IP-antiFLAG_blot-HA', 'rep3_IP-antiFLAG_blot-FLAG'])
    expect(pk.names).toContain(`source-data/panel_${f}-densitometry.csv`);
  expect(pk.s1.length).toBeGreaterThan(0);
  expect(pk.meth).toMatch(/Band densitometry of “rep2_IP-antiFLAG_blot-HA\.tif” \(hidden\) was performed/);
  expect(errors).toEqual([]);
});

test('blot6-11 / blot5-11 / blot2-09: an unlettered strip with a row label is named by it in the stale note, Methods, the MW-label toast and its S1 page — never "panel 4", "panel ?" or "panel the … strip"', async ({ page }) => {
  const errors = await loadApp(page);
  const gapdh = make(ladder().concat([1, 2, 3, 4, 5].map(li => [li, 37, 15000 * [1, 0.72, 1.25, 0.9, 1.05][li - 1], 5.0])), { top: 330, bottom: 540, seed: 641 });
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1)), tif('rep1_input_blot-GAPDH.tif', gapdh)]);
  await page.evaluate(() => { sv('cols', '1'); sv('rows', '3'); sv('show-row-labels', true); onLayoutChange();
    images[1].label = ''; images[1].cropT = 1; render();
    const ins = [...document.querySelectorAll('#row-label-inputs input')]; ins[0].value = 'IP FLAG: HA'; ins[1].value = 'Input: GAPDH'; ins.forEach(i => i.dispatchEvent(new Event('input'))); render();
    runGelAnalysis(0); gelSetLadder(0, 0, '55, 35, 25'); gelSetRefLane(0, 2); runGelAnalysis(1); gelSetLadder(1, 0, '55, 35, 25'); gelPlaceMWLabels(1); gelSetLoading(0, 1, 'bands'); });
  const m = await page.evaluate(() => _gelMethodsSentences([images[0]]).join(' '));
  expect(m).toMatch(/normalised to the loading control in the Input: GAPDH strip, lanes paired by order/);
  expect(m).not.toMatch(/panel the /);
  await toasts(page);
  // Re-cropped: the stale note names the strip
  await page.evaluate(() => { images[1].cropT = 3; render(); });
  const why = await page.evaluate(() => _gelLoadingStale(images[0].gelAnalysis, images[0]));
  expect(why).toBe('the loading control, the Input: GAPDH strip, was re-cropped after it was measured');
  const tt = await page.evaluate(() => { runGelAnalysis(1); images[1].cropT = 5; render(); const prev = images[1].gelAnalysis; runGelAnalysis(1);
    annotations = annotations.map(x => x.mw && x.blotPanel === images[1].id ? { ...x, yf: x.yf + 0.05 } : x);
    return window.__T.join(' ‖ ') + ' ‖ ' + _gelMovedMWLabels(images[1], { cropKey: 'old', fp: null }, images[1].gelAnalysis); });
  expect(tt).toMatch(/MW labels? of the Input: GAPDH strip moved onto the new ladder/);
  expect(tt).not.toMatch(/panel \?|panel 2\b/);
  // S1 page title
  const t = await page.evaluate(() => { const c = _s1PageCanvas(images[1], { forPdf: true }); return (c._s1 && c._s1.title) || JSON.stringify(c.items || c._items || '').slice(0, 400); });
  expect(t).toMatch(/The Input: GAPDH strip — uncropped original/);
  expect(errors).toEqual([]);
});

test('blot6-07: an empty lane beside faint lanes on an uneven membrane — six lanes on the pitch, the faint lane not 140 px wide, and no advice to type 7 lanes', async ({ page }) => {
  const errors = await loadApp(page);
  const Lin = [1.00, 0.72, 1.25, 0.90, 1.05];
  const inFLAG = make(ladder().concat([2, 3, 4, 5].map(li => [li, li === 3 ? 68 : 78, 9000 * Lin[li - 1] * (li === 3 ? 0.9 : 1), 4.2])), { top: 225, bottom: 420, seed: 631, blob: 700, noise: 260 });
  await addStrips(page, [tif('rep1_input_blot-FLAG.tif', inFLAG)]);
  const r = await page.evaluate(() => { runGelAnalysis(0); const a = images[0].gelAnalysis; return { lanes: a.lanes.map(L => [L.x0, L.x1, !!L.inferred]), note: _gelLaneNote(a), wide: _gelWideLanes(a) }; });
  expect(r.lanes.length).toBe(6);
  expect(r.lanes[1][2]).toBe(true);                                    // the EV lane, inferred
  r.lanes.forEach(([x0, x1], i) => { const c = X0 + PITCH * i; expect(Math.abs((x0 + x1) / 2 - c)).toBeLessThan(12); expect(x1 - x0).toBeLessThan(110); });
  expect(r.wide).toEqual([]);
  expect(r.note).not.toMatch(/type 7 in Lanes/);
  expect(errors).toEqual([]);
});
test('blot6-04: a smiling reference lane — its curved band is flagged and its box widened, so the ratios to it are not 4% high', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1, { smileLane: 2, smile: 7 })), tif('straight.tif', ipHA(1))]);
  const r = await page.evaluate(() => [0, 1].map(i => { runGelAnalysis(i); gelSetLadder(i, 0, '55, 35, 25'); gelSetRefLane(i, 2);
    const R = _gelRows(images[i].gelAnalysis), at = (li, k) => R.find(q => q.laneIdx === li && Math.abs(q.kda - k) < k * 0.1);
    return { k212a: at(4, 32).relRef, dpdz: at(3, 32).relRef, hc: at(4, 50).relRef, curved: R.filter(q => q.curved).map(q => [q.lane, q.kda && Math.round(q.kda), q.curved]),
      table: (openGelAnalysis(i), document.getElementById('gel-table').innerText), csv: gelCSV(i) }; }));
  // The straight copy is the truth the smiling one must match
  expect(r[1].curved).toEqual([]);
  near(r[0].k212a, r[1].k212a, 0.02); near(r[0].hc, r[1].hc, 0.02);
  expect(r[0].curved.every(c => c[0] === 3)).toBe(true);
  expect(r[0].curved.length).toBeGreaterThanOrEqual(2);
  expect(r[0].table).toMatch(/curved \(smile [\d.]+ px\), box widened/);
  expect(r[0].csv).toMatch(/# Curved bands: lane 3 band \d/);
  expect(errors).toEqual([]);
});

test('blot6-12: the panel menu opened low in the window stays inside it — ✕ Remove panel can be clicked', async ({ page }) => {
  const errors = await loadApp(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1))]);
  await page.evaluate(() => showPanelMenu(0, 700, 860));
  const r = await page.evaluate(() => { const m = document.getElementById('panel-ctx-menu').getBoundingClientRect(); return { top: m.top, bottom: m.bottom, h: innerHeight }; });
  expect(r.bottom).toBeLessThanOrEqual(r.h);
  expect(r.top).toBeGreaterThanOrEqual(0);
  const rm = page.locator('#panel-ctx-menu').getByText('Remove panel');
  await expect(rm).toBeInViewport();
  expect(errors).toEqual([]);
});

test('phage6-11 / ISSUES: a journal preset sets lane tables to the headings and MW labels to the text size in points, and a narrower printed width keeps them there', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1)), tif('rep1_IP-antiFLAG_blot-FLAG.tif', ipFLAG(1))]);
  await page.evaluate(() => { sv('cols', '2'); sv('rows', '1'); onLayoutChange();
    images[0].laneTable = { rows: [{ name: '', cells: ['M', 'EV', 'WT', 'ΔPDZ', 'K212A', 'IgG'] }], lanes: 6, pos: 'above', fs: 13 };
    runGelAnalysis(0); gelSetLadder(0, 0, '55, 35, 25'); gelPlaceMWLabels(0); render(); });
  const pts = () => page.evaluate(() => { render(); const k = _physFacts().ptPerPx, T = (figTextItems || []).filter(t => t && t.kind === 'lanetable');
    // lt: the size set (drawn smaller only where a label must fit its lane, which Text size flags)
    return { lt: images[0].laneTable.fs * k, drawn: Math.max(...T.map(t => t.fs * k)), mw: Math.max(...annotations.filter(a => a.mw).map(a => a.fontSize * k)), head: +gv('axis-pt'), text: +gv('text-pt') }; });
  for (const j of ['plos', 'embo']) {
    await page.evaluate(j => applyPreset(j), j);
    const p = await pts();
    expect(Math.abs(p.lt - p.head)).toBeLessThan(0.15);          // PLOS: was 9.6 pt beside 8.8 pt headings
    expect(Math.abs(p.drawn - p.head)).toBeLessThan(0.15);
    expect(Math.abs(p.mw - p.text)).toBeLessThan(0.15);          // was 9.3 pt beside 7 pt text
  }
  // EMBO J at 180 mm, then 87 mm: lane table and MW labels keep their points
  const before = await pts();
  await page.evaluate(() => { const s = document.getElementById('export-width-mm'); s._wasMm = _physFacts().wMm;
    if (![...s.options].some(o => o.value === '87')) { const o = document.createElement('option'); o.value = '87'; o.textContent = '87 mm'; s.appendChild(o); }
    s.value = '87'; s.dispatchEvent(new Event('change')); });
  const after = await pts();
  expect(Math.abs(after.lt - before.lt)).toBeLessThan(0.15);       // was 4.3 pt, failing Text size
  expect(Math.abs(after.mw - before.mw)).toBeLessThan(0.15);
  expect(errors).toEqual([]);
});

test('blot6-10 / blot4-06: ⌘K finds the gene map as a protein domain map, and the dialog speaks aa as soon as the unit is switched', async ({ page }) => {
  const errors = await loadApp(page);
  for (const q of ['domain', 'protein', 'domain map', 'lollipop']) {
    const top = await page.evaluate(q => { _cmdpRender(q); return (_cmdpFiltered[0] || {}).label || ''; }, q);
    expect(top, q).toMatch(/gene map/i);
  }
  await page.evaluate(() => { _cmdpRender('domain map'); _cmdpFiltered[0].run(); });
  await page.waitForFunction(() => document.getElementById('gm-unit') && document.getElementById('gm-stat'));
  await page.selectOption('#gm-unit', 'aa');
  await page.fill('#gm-length', '620'); await page.locator('#gm-length').dispatchEvent('change');
  await page.evaluate(() => _genemapModalStat());
  const stat = await page.locator('#gm-stat').innerText();
  expect(stat).toMatch(/^620 aa/);
  expect(stat).not.toMatch(/bp/);
  expect(await page.locator('#gm-to-unit').innerText()).toBe('to (aa)');
  expect(errors).toEqual([]);
});

test('blot6-03: row labels longer than their strips overprint when turned — ✓ Check names it, and its button writes them across, beside the strips, clear of each other', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('a.tif', ipHA(1)), tif('b.tif', ipFLAG(1)), tif('c.tif', ipHA(2))]);
  await page.evaluate(() => { sv('cols', '1'); sv('rows', '3'); sv('panel-h', '60'); sv('show-row-labels', true); onLayoutChange();
    const ins = [...document.querySelectorAll('#row-label-inputs input')]; ['IP FLAG: HA', 'IP FLAG: FLAG', 'Input: GAPDH'].forEach((v, i) => { ins[i].value = v; ins[i].dispatchEvent(new Event('input')); }); render(); });
  const row = await complianceRow(page, /Text over text/);
  expect(row).toMatch(/row heading “IP FLAG: HA” and row heading “IP FLAG: FLAG”/);
  await page.evaluate(() => { checkCompliance(); });
  await page.locator('#info-modal-bg .compliance-row', { hasText: 'Text over text' }).locator('button', { hasText: 'Row labels horizontal' }).click();
  await page.evaluate(() => { const m = document.getElementById('info-modal-bg'); if (m) m.remove(); render(); });
  const r = await page.evaluate(() => { const R = figTextItems.filter(t => t.kind === 'row'), P = panelBounds.map(p => p.x);
    return { rot: R.map(t => t.rot), boxes: R.map(t => t.bbox), left: Math.min(...P), horiz: gc('row-labels-horiz') }; });
  expect(r.horiz).toBe(true);
  expect(r.rot.every(x => !x)).toBe(true);
  r.boxes.forEach((b, i) => { expect(b.x + b.w).toBeLessThanOrEqual(r.left); expect(b.x).toBeGreaterThanOrEqual(0);
    if (i) expect(b.y).toBeGreaterThanOrEqual(r.boxes[i - 1].y + r.boxes[i - 1].h - 0.5); });
  expect(await complianceRow(page, /Text over text/)).toBe('');
  // Kept in the saved session and taken back by undo
  expect(await page.evaluate(() => { undo(); render(); return gc('row-labels-horiz'); })).toBe(false);
  expect(errors).toEqual([]);
});

test('ISSUES "charting from a blot not yet in the linked chart adds a second chart": 📊 Chart these values in the new blot\'s dialog updates the one chart', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP-antiFLAG_blot-HA.tif', ipHA(1)), tif('rep2_IP-antiFLAG_blot-HA.tif', ipHA(2))]);
  await page.evaluate(() => { runGelAnalysis(0); gelSetLadder(0, 0, '55, 35, 25'); gelSetRefLane(0, 2); chartFromDensitometry(0); });
  await toasts(page);
  await page.evaluate(() => { runGelAnalysis(1); gelSetLadder(1, 0, '55, 35, 25'); gelSetRefLane(1, 2); chartFromDensitometry(1); });
  const t = await toasts(page);
  const r = await page.evaluate(() => { const c = images.filter(p => p && p.type === 'chart'); return { n: c.length, cols: c[0].chart.data.columns }; });
  expect(r.n).toBe(1);
  expect(r.cols).toEqual(['Lane', 'Panel A', 'Panel B']);
  expect(t).toMatch(/Updated the linked chart/);
  expect(errors).toEqual([]);
});

test('blot6-01: a Divide by pick made by position on a ladderless bait strip is flagged after ⇄ Replace and a new crop — never silently read as the lane sum again; a pick by kDa is carried', async ({ page }) => {
  const errors = await loadApp(page);
  await addStrips(page, [tif('rep1_IP_HA.tif', ipHA(1)), tif('rep1_IP_FLAG.tif', ipFLAG(1))]);
  await analysePair(page, 0, 1);
  await page.evaluate(() => { gelSetLoading(0, 1, 'target'); const S = images[0].gelAnalysis.loading.sites; gelSetLoadingBand(0, 'x:' + S.find(q => q.rf > 0.7).rf); chartFromDensitometry(0); });
  const ci = await chartIdx(page);
  expect(await page.evaluate(i => _chartSourceState(images[i]).state, ci)).toBe('linked');
  const file = tif('rep1_IP_FLAG_reexposure.tif', ipFLAG(1, { gain: 1.4, seed: 671 }));
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => openReplaceImage(1))]);
  await fc.setFiles(file);
  await page.waitForFunction(n => images[1] && images[1].name === n && images[1].img && images[1].img.complete, file.name);
  await page.evaluate(i => { images[1].cropT = 8; render(); openDataPanelEditor(i); }, ci);
  await page.click('#chart-link-note button:has-text("Update from densitometry")');
  await page.locator('#chart-modal').getByRole('button', { name: 'Apply' }).click();
  const st = await page.evaluate(i => _chartSourceState(images[i]), ci);
  expect(st.state).toBe('check');
  expect(st.why).toMatch(/Divide by \(every band except the one at Rf 0\.7\d of panel B\) was picked by position on its earlier image or crop|no lane has a band there now, so every band is summed/);
  // Picked again: sound
  await page.evaluate(() => { const S = images[0].gelAnalysis.loading.sites; gelSetLoadingBand(0, 'x:' + S.reduce((m, q) => q.rf > m.rf ? q : m).rf); chartFromDensitometry(0); });
  const st2 = await page.evaluate(i => _chartSourceState(images[i]).state, ci);
  expect(st2).toBe('linked');
  expect(errors).toEqual([]);
});

test('blot6-06: replicates in the tester\'s layout — rep 1 visible under row labels, reps 2–3 hidden — are compared by file and not flagged', async ({ page }) => {
  const errors = await loadApp(page);
  await threeReps(page);
  await page.evaluate(() => { sv('cols', '1'); sv('rows', '3'); sv('show-row-labels', true); onLayoutChange(); render();
    const ins = [...document.querySelectorAll('#row-label-inputs input')]; ['IP FLAG: HA', 'IP FLAG: FLAG'].forEach((v, i) => { ins[i].value = v; ins[i].dispatchEvent(new Event('input')); }); render(); });
  for (const k of [2, 3, 4, 5]) await page.locator(`[data-eye="${k}"]`).click();
  const ci = await chartIdx(page);
  const st = await page.evaluate(i => { render(); const s = _chartSourceState(images[i]); return { state: s.state, why: s.why || '' }; }, ci);
  expect(st.why).toBe('');
  expect(st.state).toBe('linked');
  expect(errors).toEqual([]);
});
