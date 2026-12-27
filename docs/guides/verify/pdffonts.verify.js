// Verifies "Embed the figure's fonts in the PDF" in docs/guides/journal-submission.md through the visible UI: the Save dialog's two ways to
// embed the figure's font, picking font files through the real file chooser, the toast and
// the dialog's report, the saved PDF's fonts (embedded subset TrueType), the ⌘K entries, and
// the Font row of a journal's compliance check.
// The fonts are the test fixtures in tests/fixtures/feat-pdffonts (renamed Liberation Sans).
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const L = require('./lib');
const { step, expect, btn } = L;

const FX = path.join(L.ROOT, 'tests', 'fixtures', 'feat-pdffonts');
const SANS = ['Regular', 'Bold', 'Italic', 'BoldItalic'].map(s => path.join(FX, `FLTestSans-${s}.ttf`));

function pdfFonts(file) {
  const s = fs.readFileSync(file).toString('latin1');
  const base = [...new Set([...s.matchAll(/\/Subtype \/(Type0|Type1) \/BaseFont \/([^\s/]+)/g)].map(m => m[1] + ' ' + m[2]))];
  return { base, file2: (s.match(/\/FontFile2 /g) || []).length, identity: /\/Encoding \/Identity-H/.test(s), tu: /\/ToUnicode/.test(s) };
}

(async () => {
  const T = await L.start('pdffonts');
  const p = T.page;

  await step(T, '0 a figure with lettered panels, a title and a Greek label, 170 mm wide', async () => {
    await p.evaluate(async () => {
      for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 240; c.height = 180; const x = c.getContext('2d');
        x.fillStyle = `rgb(${50 + 40 * i},80,110)`; x.fillRect(0, 0, 240, 180); const src = c.toDataURL();
        await new Promise(r => { const im = new Image(); im.onload = () => { _commitImage(im, src, `field${i + 1}.png`); r(); }; im.src = src; }); }
      sv('fig-title', 'Figure 2 — α-tubulin at 5 µm'); sv('export-width-mm', '170'); _syncWidthOptions(); render();
    });
    return 'four panels';
  });

  await step(T, '2 ↓ PDF lossless: the dialog says the fonts are named, not embedded, and offers two ways', async () => {
    await btn(T, /^↓ PDF lossless$/).click();
    const m = p.locator('#preflight-modal'); await m.waitFor({ state: 'visible' });
    const t = await m.innerText();
    expect(/The fonts are named in the file, not embedded/.test(t), t.slice(0, 800));
    expect(/To embed the figure's font instead:/.test(t), 'no "To embed the figure\'s font instead:" line');
    expect(await m.locator('#pf-fonts button', { hasText: 'Choose font files…' }).count() === 1, 'no Choose font files… button');
    return (t.match(/To embed the figure's font instead:[^\n]*/) || [''])[0].slice(0, 200);
  });

  await step(T, '3 Choose font files…: four .ttf files; the toast says they are loaded and the figure is set in them', async () => {
    await L.pickFiles(T, p.locator('#pf-fonts button', { hasText: 'Choose font files…' }), SANS);
    await p.waitForFunction(() => /Loaded for this session/.test(document.getElementById('toast').textContent), null, { timeout: 30000 });
    const t = await L.toasts(T);
    expect(/Loaded for this session: FLTest Sans Regular, Bold, Italic and Bold Italic — PDFs embed it \(subset\)/.test(t), t);
    expect(/The figure is now set in FLTest Sans \(was System Sans; Ctrl\+Z puts it back\)/.test(t), t);
    return t.slice(0, 260);
  });

  await step(T, '4 the dialog reads "Fonts — all embedded, embedded (subset): …" naming each face', async () => {
    const t = await p.locator('#pf-fonts').innerText();
    expect(/all embedded/.test(t) && /FLTest Sans Bold \(FLTestSans-Bold\.ttf\)/.test(t), t);
    await L.shot(T, 'pdffonts-dialog', p.locator('#preflight-modal .modal, #preflight-modal > div').first(), { doc: false });
    return t.slice(0, 260);
  });

  await step(T, '5 Save PDF: the file holds subset TrueType fonts and the toast says so', async () => {
    const f = await L.download(T, () => p.locator('#preflight-modal button', { hasText: /^Save / }).first().click(), /\.pdf$/, 60000);
    await p.waitForTimeout(400);
    const t = await L.toasts(T);
    const F = pdfFonts(f);
    expect(/Saved figure\.pdf — fonts embedded \(subset, [\d.]+ KB\): /.test(t), t);
    expect(F.base.length > 0 && F.base.every(b => /^Type0 [A-Z]{6}\+FLTestSans-/.test(b)) && F.file2 === F.base.length && F.identity && F.tu, JSON.stringify(F));
    return `${t.slice(0, 160)} | ${F.base.join(', ')}`;
  });

  await step(T, '⌘K: both "Embed fonts in the PDF" entries are listed', async () => {
    const hits = await L.cmdk(T, 'embed fonts', { enter: false });
    expect(hits.some(h => /Embed fonts in the PDF — use installed fonts/.test(h)) && hits.some(h => /Embed fonts in the PDF — choose font files/.test(h)), hits.join(' | '));
    return hits.slice(0, 2).join(' | ');
  });

  await step(T, 'Font row: Nature sets Arial; the row says the PDF does not embed it yet, why, and offers the two buttons', async () => {
    await p.selectOption('#target-journal', 'nature');
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const m = p.locator('#info-modal-bg'); await m.waitFor({ state: 'visible' });
    const r = m.locator('.compliance-row').filter({ has: p.locator('.c-label', { hasText: /^Font$/ }) });
    const note = await r.locator('.c-note').innerText();
    const bs = await r.locator('button').allInnerTexts();
    expect(/PDF: not embedded: Helvetica-Bold for Arial bold text — /.test(note) && bs.includes('Choose font files…'), note + ' | ' + bs.join(','));
    await p.keyboard.press('Escape');
    return note.slice(0, 260);
  });

  await L.finish(T);
})();
