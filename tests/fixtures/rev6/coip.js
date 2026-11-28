// Synthetic co-IP strips (the round-6 tester generator, as tests/ux6-blot.spec.js has it): prey (HA) and bait (FLAG) blots of 5 lanes plus a ladder, with the IgG heavy (50 kDa) and light (25 kDa) chains in every lane; truth prey/bait vs WT = [1, 0.12, 0.55].
function rng(seed) { let s = seed >>> 0 || 1; const u = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  let spare = null; return { u, n() { if (spare != null) { const v = spare; spare = null; return v; } const a = u(), b = u(), r = Math.sqrt(-2 * Math.log(a)); spare = r * Math.sin(2 * Math.PI * b); return r * Math.cos(2 * Math.PI * b); } }; }
const W = 760, PITCH = 120, X0 = 80, HALF = 34;
const ymw = mw => 70 + (Math.log10(260) - Math.log10(mw)) / (Math.log10(260) - Math.log10(8)) * 640;
const LADDER = [[100, 1.0], [70, 2.2], [55, 1.0], [35, 1.0], [25, 1.1]];
function make(bands, { top, bottom, seed = 1, gain = 1, bg = 1800, noise = 200, x0 = X0 }) {
  const H = bottom - top, R = rng(seed), img = new Float64Array(W * H);
  const lp = (x, xc) => 1 / (1 + Math.exp((Math.abs(x - xc) - HALF) / 5 * 2.2));
  for (let r = 0; r < H; r++) { const y = r + top; for (let x = 0; x < W; x++) { let s = 0;
    for (const [li, mw, amp, sy] of bands) { const xc = x0 + PITCH * li; if (Math.abs(x - xc) > HALF + 25) continue;
      const d = (y - ymw(mw)) / sy; if (Math.abs(d) > 8) continue; s += gain * amp * lp(x, xc) * Math.exp(-0.5 * d * d); }
    img[r * W + x] = bg + 900 * (x / W) + s + R.n() * noise; } }
  const out = new Uint16Array(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(65535, Math.round(img[i]))); return { px: out, H };
}
const ladder = () => LADDER.map(([m, k]) => [0, m, 9000 * k, 4.0]);
const REP = { 1: { B: [0, 1.00, 0.85, 1.10, 0], e: [null, 1.00, 0.12, 0.55, null] } };
const BG_PREY = { 1: 0.03, 5: 0.02 };
function ipHA(rep, o = {}) { const r = REP[rep], b = ladder();
  for (let li = 1; li <= 5; li++) { const i = li - 1, prey = r.e[i] != null ? r.e[i] * r.B[i] : (BG_PREY[li] || 0);
    b.push([li, 32, 14000 * prey, 4.2], [li, 50, 22000, 6.5], [li, 25, 15000, 5.0]); }
  return make(b, { top: 330, bottom: 540, seed: 600 + (+rep || 9), ...o }); }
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
async function addStrips(page, files) {
  await page.setInputFiles('#file-input', files);
  await page.waitForFunction(n => images.filter(Boolean).length === n && images.every(im => im.img && im.img.complete), files.length, { timeout: 150000 });
}
async function analysePair(page, prey, bait) {
  await page.evaluate(([p, b]) => { runGelAnalysis(p); gelSetLadder(p, 0, '55, 35, 25'); gelSetRefLane(p, 2); runGelAnalysis(b);
    const a = images[p].gelAnalysis, L = a.lanes[2], k = L.bands.reduce((bi, x, i) => { const kd = _gelRows(a).find(r => r.laneIdx === 2 && r.bandIdx === i).kda; return Math.abs(kd - 32) < Math.abs(_gelRows(a).find(r => r.laneIdx === 2 && r.bandIdx === bi).kda - 32) ? i : bi; }, 0);
    gelSetChartBand(p, _gelRf(a, L.bands[k])); }, [prey, bait]);
}
module.exports = { ipHA, ipFLAG, tif, addStrips, analysePair, REP };
