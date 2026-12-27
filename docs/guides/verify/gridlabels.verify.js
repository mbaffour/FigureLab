// Verifies "Row and column names" in docs/guides/phage-and-microbiology.md (labels for a picture's own grid)
// through the visible UI: a synthetic spot-titre plate is drawn on every run, labelled
// through ▦ Label rows & columns…, and the export, caption and check are read back.
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const { step, expect, btn } = L;

(async () => {
  const T = await L.start('gridlabels');
  const p = T.page;
  const inp = path.join(T.out, 'inputs');
  // A square agar plate on a dark bench, 6 strains × 8 tenfold dilutions spotted on a 100 × 110 px pitch.
  const G = { W: 1400, H: 1000, x0: 380, y0: 240, px: 100, py: 110, rows: 6, cols: 8, r: 30 };
  const plate = await L.canvasImage(T, path.join(inp, 'spot_titre_plate.jpg'), G.W, G.H, (ctx, w, h, rnd, g) => {
    ctx.fillStyle = '#2e3034'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e2cd96'; ctx.fillRect(g.x0 - 90, g.y0 - 90, g.px * (g.cols - 1) + 180, g.py * (g.rows - 1) + 180);
    ctx.fillStyle = '#d6be80'; ctx.fillRect(g.x0 - 76, g.y0 - 76, g.px * (g.cols - 1) + 152, g.py * (g.rows - 1) + 152);
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const x = g.x0 + c * g.px, y = g.y0 + r * g.py, lysis = c < 8 - r % 4 - 2;
      if (!lysis) continue;
      ctx.fillStyle = c < 3 ? '#967c46' : '#bca468';
      ctx.beginPath(); ctx.arc(x, y, g.r * (0.85 + rnd() * 0.2), 0, 7); ctx.fill();
    }
  }, { type: 'image/jpeg', seed: 7, params: G });
  const strains = ['MG1655', 'BW25113', 'ΔfhuA', '*E. coli* B', 'UTI89', '*Salmonella enterica* LT2'];
  // insets of the grid's outer cells in % of the picture
  const ins = { l: (G.x0 - G.px / 2) / G.W * 100, t: (G.y0 - G.py / 2) / G.H * 100,
    r: (G.W - (G.x0 + (G.cols - 0.5) * G.px)) / G.W * 100, b: (G.H - (G.y0 + (G.rows - 0.5) * G.py)) / G.H * 100 };
  const fill = async (id, v) => { await p.locator('#' + id).fill(String(v)); await p.locator('#' + id).blur(); await p.waitForTimeout(150); };

  await step(T, '1. Add the plate photo; Annotate & Draw › ▦ Label rows & columns… opens the dialog on panel A', async () => {
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [plate]);
    await p.waitForFunction(() => images.filter(Boolean).length === 1 && panelBounds.some(b => b.dw > 0));
    const sec = await L.openSection(T, 'Annotate & Draw');
    await sec.locator('#gl-open-btn').click();
    const h = await p.locator('#gl-modal-bg h3').innerText();
    expect(/Label rows & columns — panel A/.test(h), h);
    const st = await p.locator('#gl-status').innerText();
    expect(/Not on the figure yet/.test(st), st);
    await p.keyboard.press('Escape');
    return h;
  });

  await step(T, '1b. ⌘K "spot assay" and the panel\'s right-click menu open the same dialog', async () => {
    const hits = await L.cmdk(T, 'spot assay');
    expect(/^Label rows & columns of a picture/.test(hits[0]), 'top hit: ' + hits[0]);
    await p.locator('#gl-modal-bg').waitFor({ state: 'visible' });
    await p.keyboard.press('Escape');
    const cr = await p.locator('#ann-canvas').boundingBox();
    const k = await p.evaluate(() => { const b = panelBounds[0], r = document.getElementById('ann-canvas').getBoundingClientRect(); return { x: b.x + b.w / 2, y: b.y + b.h / 2, s: r.width / canvasLogicalW }; });
    await p.mouse.click(cr.x + k.x * k.s, cr.y + k.y * k.s, { button: 'right' });
    await p.locator('#panel-ctx-menu').getByText('Label rows & columns…').click();
    await p.locator('#gl-modal-bg').waitFor({ state: 'visible' });
    return '⌘K → ' + hits[0];
  });

  await step(T, '2. Row names — paste an Excel column (CRLF): Rows follow the list (4 names → 4 rows, then all six → 6)', async () => {
    await L.toasts(T);
    await fill('gl-rownames', strains.slice(0, 4).join('\r\n') + '\r\n');
    const t = await L.toasts(T);
    expect(/Rows set to 4 to match the 4 names — type another number in Rows if the picture has more/.test(t), 'toasts: ' + t);
    await fill('gl-rownames', strains.join('\r\n') + '\r\n');
    const g = await p.evaluate(() => [images[0].gridLabels.rows, images[0].gridLabels.rowNames.length]);
    const st = await p.locator('#gl-status').innerText();
    expect(g[0] === 6 && g[1] === 6 && /A grid of 6 rows × 8 columns/.test(st), JSON.stringify(g) + ' | ' + st);
    return t + ' | ' + st.split('.')[0];
  });

  await step(T, '3. Columns 8 → Quick fill columns with a dilution series 10⁰, 10⁻¹, … → Fill', async () => {
    await fill('gl-cols', 8);
    await p.locator('#gl-fill-axis').selectOption('col');
    await p.locator('#gl-fill-kind').selectOption({ label: 'a dilution series 10⁰, 10⁻¹, …' });
    await L.toasts(T);
    await btn(T, 'Fill', p.locator('#gl-modal-bg')).click();
    await p.waitForTimeout(200);
    const t = await L.toasts(T);
    expect(t.includes('8 column names filled: 10⁰ … 10⁻⁷'), t);
    return t;
  });

  await step(T, '4. Titles: Strain beside the rows, Phage dilution over the columns', async () => {
    await fill('gl-rowtitle', 'Strain');
    await fill('gl-coltitle', 'Phage dilution');
    const g = await p.evaluate(() => [images[0].gridLabels.rowTitle, images[0].gridLabels.colTitle]);
    expect(g[0] === 'Strain' && g[1] === 'Phage dilution', JSON.stringify(g));
    return g.join(' / ');
  });

  await step(T, '5. Grid edges, % in from the picture\'s left / top / right / bottom; Whole picture puts it back', async () => {
    await L.shot(T, 'gridlabels-dialog', p.locator('#gl-modal-bg .modal'));
    const typeIns = async () => { for (const [k, v] of Object.entries(ins)) await fill('gl-in-' + k, v.toFixed(2)); };
    await typeIns();
    const r = await p.evaluate(() => images[0].gridLabels.rect);
    expect(Math.abs(r.x0 - ins.l / 100) < 1e-3 && Math.abs(r.y1 - (1 - ins.b / 100)) < 1e-3, 'rect ' + JSON.stringify(r));
    await L.toasts(T);
    await btn(T, 'Whole picture', p.locator('#gl-modal-bg')).click();
    await p.waitForTimeout(200);
    const t = await L.toasts(T), w = await p.evaluate(() => images[0].gridLabels.rect);
    expect(t.includes('The grid covers the whole picture as it is cropped now, divided evenly') && w.x0 === 0 && w.y1 === 1, 'toasts: ' + t + ' rect ' + JSON.stringify(w));
    await typeIns();
    return `left ${ins.l.toFixed(2)} %, top ${ins.t.toFixed(2)} %, right ${ins.r.toFixed(2)} %, bottom ${ins.b.toFixed(2)} %`;
  });

  await step(T, '6. Done: the names are drawn outside the picture, each on its own row or column; the letter sits at the top left of the names', async () => {
    await btn(T, 'Done', p.locator('#gl-modal-bg')).click();
    await p.locator('#gl-modal-bg').waitFor({ state: 'detached' });
    const s = await p.evaluate(() => { render(); const b = panelBounds[0], gl = figTextItems.filter(t => t.kind === 'gridlabel'), L = figTextItems.find(t => t.kind === 'panel').bbox;
      return { pic: { x: b.ix, y: b.iy, w: b.iw, h: b.ih }, gl: gl.map(t => ({ role: t.gl.role, i: t.gl.i, x: t.x, y: t.y, b: t.bbox })), L }; });
    const rows = s.gl.filter(t => t.role === 'row'), cols = s.gl.filter(t => t.role === 'col');
    expect(rows.length === 6 && cols.length === 8, `${rows.length} rows, ${cols.length} columns`);
    // the truth is the geometry the plate was drawn from: within 0.15 of the pitch
    const py = G.py / G.H * s.pic.h, px = G.px / G.W * s.pic.w;
    const worst = Math.max(...rows.map(t => Math.abs(t.y - (s.pic.y + (G.y0 + t.i * G.py) / G.H * s.pic.h)) / py),
      ...cols.map(t => Math.abs(t.x - (s.pic.x + (G.x0 + t.i * G.px) / G.W * s.pic.w)) / px));
    expect(worst < 0.15, 'worst offset ' + worst.toFixed(3) + ' of the pitch');
    expect(rows.every(t => t.b.x + t.b.w <= s.pic.x) && cols.every(t => t.b.y + t.b.h <= s.pic.y), 'a name is over the picture');
    expect(s.L.x + s.L.w < s.pic.x && s.L.y + s.L.h < s.pic.y, 'panel letter is on the picture');
    await L.shot(T, 'gridlabels-figure', p.locator('#fig-canvas'));
    return `worst name offset ${worst.toFixed(3)} of the pitch (tolerance 0.15)`;
  });

  await step(T, '7. Check › Row and column labels says every name is beside its own row or column', async () => {
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const row = await p.evaluate(() => { const e = [...document.querySelectorAll('#info-modal-bg .compliance-row')].find(e => e.querySelector('.c-label').textContent.trim() === 'Row and column labels'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
    await p.keyboard.press('Escape');
    expect(row.includes('every name is drawn beside its own row or column, outside the picture'), row);
    return row.slice(0, 160);
  });

  await step(T, '8. The caption names the rows and the dilution series', async () => {
    const cap = await p.evaluate(() => { generateCaption(); return document.getElementById('caption-out').value; });
    const want = '(A) Rows (Strain): MG1655, BW25113, ΔfhuA, E. coli B, UTI89, Salmonella enterica LT2; columns (Phage dilution): tenfold dilutions 10⁰–10⁻⁷.';
    expect(cap.includes(want), cap);
    return want;
  });

  await step(T, '9. ↓ SVG: the names are text, the exponents real superscripts, the species italic', async () => {
    const { file } = await L.exportVia(T, 'SVG', { name: 'spot_titre' });
    const svg = fs.readFileSync(file, 'utf8');
    const need = ['>MG1655<', '>Strain<', '>Phage dilution<', '<tspan font-style="italic">Salmonella enterica</tspan>'];
    const miss = need.filter(s => !svg.includes(s));
    expect(!miss.length, 'missing ' + miss.join(', '));
    const sup = (svg.match(/<tspan[^>]*dy="-[^"]*"[^>]*>−\d<\/tspan>/g) || []).length;
    expect(sup >= 7, sup + ' raised exponents');
    return `${path.basename(file)}: names as text, ${sup} raised exponents`;
  });

  await step(T, '10. Undo takes the last change back, one step', async () => {
    const a = await p.evaluate(() => images[0].gridLabels.rect.y1);
    await p.evaluate(() => { undo(); render(); });
    const b = await p.evaluate(() => images[0].gridLabels.rect.y1);
    await p.evaluate(() => { redo(); render(); });
    expect(Math.abs(a - b) > 1e-4, `bottom edge ${a} → ${b}`);
    return `bottom edge ${a.toFixed(3)} → ${b.toFixed(3)} and back`;
  });

  await L.finish(T);
})();
