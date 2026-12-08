// @ts-check
// Real-photo validation (not committed assets): loads openly-licensed gel/blot
// photographs, runs the real analysis + the new on-figure overlay, screenshots the
// result, and reports what was detected. Run: npx playwright test real-validate.spec.js
const { test, expect } = require('@playwright/test');
const { loadApp } = require('./helpers');
const fs = require('fs');
const path = require('path');

const IMAGES = [
  { name: 'atg7',    file: 'real-fixtures/gel_atg7.png',    note: 'ATG7 western blot, 2 lanes, dark-on-light (CC BY-SA 4.0, Snowy0597)' },
  { name: 'agarose', file: 'real-fixtures/gel_agarose.png', note: 'agarose DNA gel, light-on-dark (CC BY-SA 4.0, Ajay Kumar Chaurasiya)' },
  { name: 'ponceau', file: 'real-fixtures/gel_ponceau.png', note: 'Ponceau membrane, messy bench photo (CC BY 4.0, Ekaterina Fomenko)' },
];

for (const spec of IMAGES) {
  const present = fs.existsSync(path.join(__dirname, spec.file));
  (present ? test : test.skip)(`real gel: ${spec.name} — ${spec.note}`, async ({ page }) => {
    // Fixtures are real third-party photos, kept out of the repo (licensing + size).
    // To run this locally, place the cropped grayscale images in tests/real-fixtures/.
    const errors = await loadApp(page);
    const b64 = fs.readFileSync(path.join(__dirname, spec.file)).toString('base64');
    const dataURL = 'data:image/png;base64,' + b64;
    const res = await page.evaluate(async (durl) => {
      try { localStorage.setItem('fl-hints-seen', '1'); } catch (e) {}
      const hint = document.getElementById('canvas-hint'); if (hint) hint.style.display = 'none';
      await new Promise((r, j) => { const img = new Image(); img.onload = () => { _commitImage(img, durl, 'real.png'); r(); }; img.onerror = j; img.src = durl; });
      // one panel, large, so the overlay is legible in the screenshot
      sv('cols', 1); sv('rows', 1); if (typeof onLayoutChange === 'function') onLayoutChange();
      render();
      let ok = false, why = null;
      try { ok = runGelAnalysis(0); } catch (e) { why = String(e && e.message || e); }
      const a = images[0].gelAnalysis;
      let summary = null, overlay = null;
      if (a) {
        const boxes = gelPlaceBoxes(0);
        const vals = gelPlaceValues(0, 'pctLane');
        overlay = { boxes, vals, nAnnotations: annotations.filter(x => x.blotPanel === images[0].id).length };
        summary = {
          polarity: a.polarity, polarityGuess: a.polarityGuess, uncertain: !!a.polarityUncertain,
          nLanes: a.lanes.length, laneMode: a.laneMode,
          bandsPerLane: a.lanes.map(L => L.bands.length),
          totalBands: a.lanes.reduce((s, L) => s + L.bands.length, 0),
          saturated: a.lanes.reduce((s, L) => s + L.bands.filter(b => b.saturated).length, 0),
        };
      }
      if (typeof zoomToFit === 'function') zoomToFit();
      render();
      return { ok, why, hasAnalysis: !!a, summary, overlay };
    }, dataURL);
    console.log(`\nREAL[${spec.name}] ${JSON.stringify(res, null, 1)}`);
    await page.locator('#canvas-wrap').screenshot({ path: path.join(__dirname, 'real-out', spec.name + '.png') });
    // Soft gate: the real photo must at least load and be analysable (lanes found), or give a clear reason.
    expect(errors).toEqual([]);
    expect(res.hasAnalysis).toBe(true);
    expect(res.summary.nLanes).toBeGreaterThan(0);
  });
}
