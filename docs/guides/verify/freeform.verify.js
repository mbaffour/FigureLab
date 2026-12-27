// Verifies docs/guides/freeform.md through the visible UI: a non-grid results figure placed
// by numbers (X/Y/W/H/∠ bar, Align, Space, Match, multi-select, clips, rotation, letters,
// a chart and a gene map, arrows, text with format marks, a filled box behind panels),
// the Pop out route from a grid, a graphical abstract, and the SVG / PNG / PowerPoint / PDF
// files they export.
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const I = require('./inputs');
const { step, expect, btn } = L;

(async () => {
  const T = await L.start('freeform', { width: 1440, height: 1000 });
  const p = T.page;
  const inp = path.join(T.out, 'inputs');
  const gfp = I.fluorTiff(path.join(inp, 'C2-HeLa_GFP.tif'), 'GFP');
  const bact = await I.bacteriaPhoto(T, path.join(inp, 'phase_rods.png'));            // 800×600 (4:3)
  const plate = await I.platePhoto(T, path.join(inp, 'plate_MG1655.jpg'));            // 1200×1200
  const tem = I.temTiff(path.join(inp, 'phi_TEM_0042.tif'));                          // 1024×1024
  // An NCBI-style record: each gene listed twice, as a gene and as its CDS.
  const gb = path.join(inp, 'phiGuide_late.gb');
  fs.writeFileSync(gb, fs.readFileSync(I.phageGenBank(path.join(inp, 'phiGuide_late_cds.gb')), 'utf8')
    .replace(/     CDS             (\S+)\n                     \/gene="([^"]+)"/g, (m, loc, g) => `     gene            ${loc}\n                     /gene="${g}"\n` + m));
  const csv = path.join(inp, 'lysis_OD600.csv');
  fs.writeFileSync(csv, 'time_min,MOI_0_r1,MOI_0_r2,MOI_0_r3,MOI_1_r1,MOI_1_r2,MOI_1_r3\n0,0.10,0.11,0.10,0.10,0.10,0.11\n30,0.20,0.21,0.19,0.19,0.20,0.21\n60,0.40,0.42,0.41,0.30,0.31,0.29\n90,0.70,0.72,0.69,0.22,0.24,0.23\n120,0.95,0.97,0.96,0.12,0.13,0.12\n');

  // ---- helpers (all act through the visible UI; state is only read to check outcomes)
  const els = () => p.evaluate(() => freeformElements.map(e => ({ type: e.type, name: e.name || '', label: e.label, x: +e.x, y: +e.y, w: +e.w, h: +e.h, clip: e.cropShape, rot: e.rotation || 0 })));
  const byName = async (re) => (await els()).find(e => re.test(e.name) || re.test(e.label || ''));
  const canvasW = () => p.evaluate(() => +document.getElementById('fm-canvas-w').value);
  const at = async (x, y) => { const R = await p.locator('#fig-canvas').boundingBox(); const s = R.width / await canvasW(); return [R.x + x * s, R.y + y * s]; };
  const beside = async () => { const R = await p.locator('#fig-canvas').boundingBox(); await p.mouse.click(R.x - 12, R.y + 40); await p.waitForTimeout(120); };
  const clickAt = async (x, y, mod) => { const xy = await at(x, y); if (mod) await p.keyboard.down(mod); await p.mouse.click(...xy); if (mod) await p.keyboard.up(mod); await p.waitForTimeout(150); };
  const centreOf = e => [e.x + e.w / 2, e.y + e.h / 2];
  const listRow = (text) => p.locator('.tpl-saved', { hasText: text }).locator('span').first();
  const pickRow = async (text) => { await listRow(text).click(); await p.waitForTimeout(150); };
  const typeGeo = async (o) => { for (const [k, v] of Object.entries(o)) { await p.locator('#geo-' + k).fill(String(v)); await p.locator('#geo-' + k).press('Enter'); } await p.waitForTimeout(150); };
  const geoVals = () => p.evaluate(() => ['x', 'y', 'w', 'h', 'a'].map(k => document.getElementById('geo-' + k).value));
  const barBtn = (t) => p.locator('#align-bar button:visible', { hasText: t instanceof RegExp ? t : new RegExp('^' + L.esc(t) + '$') }).first();
  const setColour = (sel, v) => p.locator(sel).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  const drag = async (a, b) => { await p.mouse.move(...await at(...a)); await p.mouse.down(); await p.mouse.move(...await at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), { steps: 5 }); await p.mouse.move(...await at(...b), { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(250); };
  const anns = () => p.evaluate(() => annotations.map(a => ({ type: a.type, text: a.text, z: a.z || 0, fill: a.fill, fillColor: a.fillColor, radius: a.radius, color: a.color, bold: a.bold, fontSize: a.fontSize })));
  const near = (a, b, tol = 0.6) => Math.abs(a - b) <= tol;
  const saveVia = async (fmt, name) => {
    await btn(T, new RegExp('^↓ ' + L.esc(fmt) + '$')).click();
    const m = p.locator('#preflight-modal'); await m.waitFor({ state: 'visible' });
    await m.locator('#pf-name').fill(name);
    const text = await m.innerText();
    const f = await L.download(T, () => m.locator('button', { hasText: /^Save / }).first().click(), /./, 60000);
    return { f, text };
  };
  // Decode a PNG in a scratch page and return the runs of white pixels along a row (in logical px).
  const whiteRuns = async (file, rowLogical, logicalW, rgb) => {
    const pg = await T.context.newPage();
    try {
      return await pg.evaluate(async ({ src, rowLogical, logicalW, rgb }) => {
        const im = new Image(); im.src = src; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const k = im.width / logicalW, y = Math.round(rowLogical * k);
        const d = x.getImageData(0, y, im.width, 1).data, runs = []; let s = -1;
        if (typeof rgb === 'number') { const i = Math.round(rgb * k) * 4; rgb = [d[i], d[i + 1], d[i + 2]]; }   // sample the colour at this x
        for (let i = 0; i <= im.width; i++) {
          const white = i < im.width && Math.abs(d[i * 4] - rgb[0]) < 8 && Math.abs(d[i * 4 + 1] - rgb[1]) < 8 && Math.abs(d[i * 4 + 2] - rgb[2]) < 8;
          if (white && s < 0) s = i; if (!white && s >= 0) { runs.push([s / k, (i - s) / k]); s = -1; }
        }
        return runs.filter(r => r[1] > 2);
      }, { src: 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'), rowLogical, logicalW, rgb });
    } finally { await pg.close(); }
  };

  await btn(T, 'Got it').click({ timeout: 1500 }).catch(() => {});

  // =============================================================== Part 1: results figure
  await step(T, '1.1 Arrange › Canvas mode › ✦ Freeform; Canvas size W 958, H 798', async () => {
    await L.openSection(T, 'Arrange');
    await p.locator('#layout-mode').selectOption({ label: '✦ Freeform' });
    await p.locator('#fm-canvas-w').fill('958'); await p.locator('#fm-canvas-w').press('Enter');
    await p.locator('#fm-canvas-h').fill('798'); await p.locator('#fm-canvas-h').press('Enter');
    await p.waitForTimeout(300);
    const c = await p.evaluate(() => [+document.getElementById('fm-canvas-w').value, +document.getElementById('fm-canvas-h').value, document.getElementById('layout-mode').value]);
    expect(c[0] === 958 && c[1] === 798 && c[2] === 'freeform', 'canvas ' + c);
    return 'canvas 958×798 px';
  });

  await step(T, '1.2 Export › Printed width 183 mm; Look › Typography says what 1 pt is (before: 1 px = 1/96 in)', async () => {
    await L.openSection(T, 'Look');
    const before = await p.locator('#type-readout').innerText();
    await L.openSection(T, 'Export');
    await p.locator('#export-width-mm').selectOption({ label: '183 mm — double column (Nature; eLife preset)' });
    await p.waitForTimeout(300);
    await L.openSection(T, 'Look');
    const after = await p.locator('#type-readout').innerText();
    expect(/no printed width chosen: 1 px prints at 1\/96 in/.test(before) && /183 mm printed width/.test(after), JSON.stringify({ before, after }));
    return `before: "${before.slice(0, 150)}…" → after: "${after}"`;
  });

  await step(T, '1.3 Drop or click to add images → four pictures become objects, side by side up to 300 px wide; ⊡ Fit shows the whole canvas', async () => {
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [gfp, bact, plate, tem]);
    await p.waitForFunction(() => freeformElements.filter(e => e.type === 'image').length === 4, null, { timeout: 15000 });
    await btn(T, 'Got it').click({ timeout: 800 }).catch(() => {});
    const e = await els();
    expect(e.every(x => x.w <= 300 && x.h <= 300) && e.some(x => x.y > e[0].y), 'arrival ' + JSON.stringify(e));
    await btn(T, '⊡ Fit').click(); await p.waitForTimeout(300);
    const R = await p.locator('#fig-canvas').boundingBox(); const wrap = await p.locator('#canvas-wrap').boundingBox();
    expect(R.y >= wrap.y && R.y + R.height <= wrap.y + wrap.height, `canvas ${R.y}–${R.y + R.height}, pane ${wrap.y}–${wrap.y + wrap.height}`);
    return e.map(x => `${x.name} ${x.w}×${x.h} at ${x.x},${x.y}`).join('; ') + ` — after ⊡ Fit the canvas ends ${(wrap.y + wrap.height - R.y - R.height).toFixed(0)} px above the pane's bottom`;
  });

  await step(T, '1.4 Drag a picture by its middle to move it', async () => {
    const d0 = await byName(/TEM/);
    const a = [d0.x + d0.w / 2, d0.y + d0.h / 2];
    await beside(); await drag(a, [a[0] + 40, a[1] + 30]);
    const d1 = await byName(/TEM/);
    expect(Math.abs(d1.x - d0.x - 40) < 3 && Math.abs(d1.y - d0.y - 30) < 3, JSON.stringify([d0, d1]));
    return `moved by ${(d1.x - d0.x).toFixed(0)}, ${(d1.y - d0.y).toFixed(0)} px`;
  });

  await step(T, '2.1 Select each in the Elements list and type its W (⛓ keeps the shape) and a rough X, Y', async () => {
    expect(await p.locator('#geo-keep').isChecked().catch(() => true), '⛓ is not ticked');
    await pickRow('phase_rods.png'); await typeGeo({ w: 400, x: 545, y: 25 });
    await pickRow('plate_MG1655.jpg'); await typeGeo({ w: 194, x: 548, y: 345 });
    await pickRow('phi_TEM_0042.tif'); await typeGeo({ w: 194, x: 760, y: 352 });
    const b = await byName(/phase_rods/), c = await byName(/plate/), d = await byName(/TEM/);
    expect(b.h === 300 && c.h === 194 && d.h === 194, JSON.stringify([b, c, d]));
    // the fields follow the object you pick: no stale numbers from the previous one
    await pickRow('phase_rods.png'); const gb_ = await geoVals();
    await pickRow('plate_MG1655.jpg'); const gc = await geoVals();
    expect(+gb_[0] === b.x && +gb_[1] === b.y && +gb_[2] === 400 && +gc[0] === c.x && +gc[1] === c.y && +gc[2] === 194, JSON.stringify({ gb_, gc }));
    return `B 400×${b.h} (4:3 kept), C ${c.w}×${c.h}, D ${d.w}×${d.h}; fields follow the picked object (B X ${gb_[0]} → C X ${gc[0]})`;
  });

  await step(T, '2.2 Big panel A exactly: X 20, Y 20, W 506 (H follows: 506)', async () => {
    await pickRow('C2-HeLa_GFP.tif');
    expect(await p.locator('#geo-keep').isChecked(), '⛓ is not ticked');
    await typeGeo({ x: 20, y: 20, w: 506 });
    const a = await byName(/GFP/);
    expect(a.x === 20 && a.y === 20 && a.w === 506 && a.h === 506, JSON.stringify(a));
  });

  await step(T, '2.3 Click A, Shift-click B → ⊤T, then Space 12 ⇿: B sits 12 px right of A', async () => {
    await beside();
    const a = await byName(/GFP/), b = await byName(/phase_rods/);
    await clickAt(...centreOf(a)); await clickAt(...centreOf(b), 'Shift');
    expect((await p.evaluate(() => selectedElems.size)) === 2, 'two not selected');
    await barBtn('⊤T').click();
    await p.locator('#ff-space').fill('12');
    await barBtn('⇿').click(); await p.waitForTimeout(200);
    const b2 = await byName(/phase_rods/);
    expect(b2.x === 538 && b2.y === 20, JSON.stringify(b2));
    return `B at X ${b2.x}, Y ${b2.y}`;
  });

  await step(T, '2.4 Click B, Shift-click C → ⊢L, then ⇕: C sits 12 px under B', async () => {
    await beside();
    await clickAt(...centreOf(await byName(/phase_rods/))); await clickAt(...centreOf(await byName(/plate/)), 'Shift');
    await barBtn('⊢L').click(); await barBtn('⇕').click(); await p.waitForTimeout(200);
    const c = await byName(/plate/);
    expect(c.x === 538 && c.y === 332, JSON.stringify(c));
    return `C at X ${c.x}, Y ${c.y}`;
  });

  await step(T, '2.5 Click C, ⌘/Ctrl-click D → =W, ⊤T, ⇿: the row ends flush with B and with A\'s bottom', async () => {
    await beside();
    await clickAt(...centreOf(await byName(/plate/))); await clickAt(...centreOf(await byName(/TEM/)), process.platform === 'darwin' ? 'Meta' : 'Control');
    expect((await p.evaluate(() => selectedElems.size)) === 2, 'two not selected');
    const g = await geoVals();
    await barBtn('=W').click(); await barBtn('⊤T').click(); await barBtn('⇿').click(); await p.waitForTimeout(200);
    const a = await byName(/GFP/), b = await byName(/phase_rods/), c = await byName(/plate/), d = await byName(/TEM/);
    expect(d.x === 744 && d.y === 332 && d.w === 194, JSON.stringify(d));
    expect(d.x + d.w === b.x + b.w && c.y + c.h === a.y + a.h, 'edges do not line up');
    return `bar showed the pair's box X ${g[0]} Y ${g[1]} W ${g[2]}; D at X ${d.x}; right edges ${d.x + d.w} = ${b.x + b.w}, bottoms ${c.y + c.h} = ${a.y + a.h}`;
  });

  await step(T, '2.6 Drag a box from empty canvas, and Ctrl/⌘+A, select several; Escape or a click beside the canvas deselects', async () => {
    await beside();
    await drag([950, 560], [560, 300]);
    const boxed = await p.evaluate(() => selectedElems.size);
    await p.keyboard.press('Escape');
    const afterEsc = await p.evaluate(() => selectedElems.size);
    await p.keyboard.press('ControlOrMeta+a');
    const all = await p.evaluate(() => selectedElems.size);
    await beside();
    const afterBeside = await p.evaluate(() => selectedElems.size);
    expect(boxed >= 3 && afterEsc === 0 && all === 4 && afterBeside === 0, JSON.stringify({ boxed, afterEsc, all, afterBeside }));
    return `drag box ${boxed}, Ctrl+A ${all}`;
  });

  await step(T, '2.7 Props › Clip ◯ on C (circle clip)', async () => {
    await pickRow('plate_MG1655.jpg');
    await p.locator('button:visible[title="Circle clip"]').click(); await p.waitForTimeout(200);
    const c = await byName(/plate/);
    expect(c.clip === 'circle', 'clip ' + c.clip);
    return (await L.toasts(T)).split(' | ').pop();
  });

  // ux5 (freeform5-05): a circle clip on a calibrated picture keeps its scale bar inside the clip,
  // and a label too wide for a small circle is not drawn, with the toast and Scale bar drawn saying so.
  await step(T, '2.7b Props › Clip ◯ on A (it has a scale bar): the toast adds "its scale bar moved inside the clip"; Ctrl/⌘+Z', async () => {
    await pickRow('C2-HeLa_GFP.tif'); await L.toasts(T);
    const sb = await p.evaluate(() => { const a = freeformElements.find(x => x.name === 'C2-HeLa_GFP.tif'); return [!!a.sbOn, +a.umPerPx]; });
    await p.locator('button:visible[title="Circle clip"]').click(); await p.waitForTimeout(300);
    const t = (await L.toasts(T)).split(' | ').pop();
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300);
    const a = await byName(/C2-HeLa_GFP/);
    expect(sb[0] && sb[1] > 0 && /^Circle clip — it carries into every export — its scale bar moved inside the clip/.test(t) && (a.clip || 'rect') === 'rect', JSON.stringify({ sb, t, clip: a.clip }));
    return `"${t}"; Ctrl/⌘+Z: clip ${a.clip || 'rect'}`;
  });

  await step(T, '2.7c A small calibrated picture (W 60) given Clip ◯: its bar is not drawn, the toast says why, and Scale bar drawn fails; Ctrl/⌘+Z twice', async () => {
    await pickRow('C2-HeLa_GFP.tif'); const g0 = await geoVals();
    await typeGeo({ w: 60 }); await L.toasts(T);
    await p.locator('button:visible[title="Circle clip"]').click(); await p.waitForTimeout(300);
    const t = (await L.toasts(T)).split(' | ').pop();
    await beside();
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const row = (await rep.locator('.compliance-row', { hasText: 'Scale bar drawn' }).first().innerText()).replace(/\s+/g, ' ');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(250); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300);
    const d = await byName(/C2-HeLa_GFP/);
    expect(/its scale bar is not drawn: its label “[^”]+” is wider than the circle clip leaves room for at this text size/.test(t) && /✗/.test(row) &&
      (d.clip || 'rect') === 'rect' && d.w === +g0[2], JSON.stringify({ t, row, d }));
    return `"${t.slice(0, 200)}"; row "${row.slice(0, 160)}"; after two Ctrl/⌘+Z: W ${d.w}, clip ${d.clip || 'rect'}`;
  });

  await step(T, '2.8 Rotation: ] ] Shift+] turns D to 7°; [ [ Shift+[ turns it back', async () => {
    await beside(); await clickAt(...centreOf(await byName(/TEM/)));
    await p.keyboard.press(']'); await p.keyboard.press(']'); await p.keyboard.press('Shift+]');
    const a1 = (await geoVals())[4];
    await p.keyboard.press('Shift+['); await p.keyboard.press('['); await p.keyboard.press('[');
    const a2 = (await geoVals())[4];
    expect(a1 === '7' && a2 === '0', `∠ ${a1} then ${a2}`);
    return `∠ ${a1}°, then ${a2}°`;
  });

  await step(T, '2.9 Arrow keys nudge by 1 px, Shift+arrow by 10 px', async () => {
    const d0 = await byName(/TEM/);
    await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press('ArrowUp');
    const d1 = await byName(/TEM/);
    for (let i = 0; i < 9; i++) await p.keyboard.press('ArrowUp');
    const d2 = await byName(/TEM/);
    expect(d1.y === d0.y + 9 && d2.y === d0.y, JSON.stringify([d0.y, d1.y, d2.y]));
  });

  await step(T, '2.10 ⌘K "position" jumps to the X field', async () => {
    await pickRow('phi_TEM_0042.tif');
    const hits = await L.cmdk(T, 'position');
    const f = await p.evaluate(() => document.activeElement.id);
    await p.keyboard.press('Escape'); await beside();
    expect(f === 'geo-x', 'focus ' + f + ' / ' + hits[0]);
    return hits[0];
  });

  await step(T, '2.10b Units menu › mm: A\'s W 506 reads 96.66 mm (958 px printed at 183 mm); px again', async () => {
    await pickRow('C2-HeLa_GFP.tif');
    await p.locator('#geo-unit').selectOption('mm'); await p.waitForTimeout(150);
    const w = (await geoVals())[2];
    await p.locator('#geo-unit').selectOption('px'); await p.waitForTimeout(150);
    const wpx = (await geoVals())[2]; await beside();
    expect(near(+w, 96.66, 0.01) && +wpx === 506, `W ${w} mm, then ${wpx} px`);
    return `W ${w} mm, then ${wpx} px`;
  });

  await step(T, '3.1 A CSV dropped on the freeform canvas → 📊 Chart → Apply; untick ⛓ and type X 20, Y 538, W 460, H 240', async () => {
    await beside();
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [csv]);
    const m = p.locator('#chart-modal'); await m.waitFor({ state: 'visible' });
    await m.locator('button', { hasText: /^Apply$/ }).click(); await p.waitForTimeout(400);
    await pickRow('lysis_OD600.csv');
    const keep = await p.locator('#geo-keep').isChecked();
    expect(!keep, '⛓ is ticked for a chart');
    await typeGeo({ x: 20, y: 538, w: 460, h: 240 });
    const c = (await els()).find(e => e.type === 'chart');
    expect(c && c.x === 20 && c.y === 538 && c.w === 460 && c.h === 240, JSON.stringify(c));
    return '⛓ already unticked for the chart';
  });

  await step(T, '3.2a Annotate & Draw › 🧬 Linear, then Cancel: the map it added is removed again', async () => {
    await L.openSection(T, 'Annotate & Draw');
    const n0 = (await els()).length;
    await btn(T, '🧬 Linear').click();
    const m = p.locator('#genemap-modal'); await m.waitFor({ state: 'visible' });
    const n1 = (await els()).length;
    await m.locator('button', { hasText: /^Cancel$/ }).click(); await m.waitFor({ state: 'hidden' }); await p.waitForTimeout(200);
    const n2 = (await els()).length;
    expect(n1 === n0 + 1 && n2 === n0, `${n0} → ${n1} → ${n2} objects`);
    return `${n0} → ${n1} → ${n2} objects`;
  });

  await step(T, '3.2 Annotate & Draw › 🧬 Linear › 📄 GenBank / FASTA… (gene + CDS pairs drawn once) → Apply (the dialog closes); W 446, H 160, rough X/Y, then ⊤T and ⇿ with the chart', async () => {
    await L.openSection(T, 'Annotate & Draw');
    await btn(T, '🧬 Linear').click();
    const m = p.locator('#genemap-modal'); await m.waitFor({ state: 'visible' });
    await L.toasts(T);
    await L.pickFiles(T, m.getByText('GenBank / FASTA…'), [gb]);
    await p.waitForTimeout(300);
    const info = (await m.innerText()).match(/[\d.]+ kb · \d+ features[^\n]*/);
    const tst = await L.toasts(T);
    expect(info && /^10\.8 kb · 12 features/.test(info[0]) && /10 genes listed twice \(gene \+ CDS or RNA\) drawn once each/.test(tst), JSON.stringify({ info, tst }));
    await m.locator('button', { hasText: /^Apply$/ }).click(); await p.waitForTimeout(300);
    await m.waitFor({ state: 'hidden' });   // Apply closes the dialog, as the chart's does
    const maps = (await els()).filter(e => e.type === 'genemap');
    expect(maps.length === 1, maps.length + ' gene maps');
    await pickRow('linear gene map');
    expect(!(await p.locator('#geo-keep').isChecked()), '⛓ is ticked for a gene map');
    await typeGeo({ w: 446, h: 160, x: 520, y: 560 });   // roughly below B; ⊤T then lines it up with the chart
    await beside();
    const ch = (await els()).find(e => e.type === 'chart');
    await clickAt(ch.x + 40, ch.y + 40);
    const gm = (await els()).find(e => e.type === 'genemap');
    await clickAt(gm.x + gm.w / 2, gm.y + gm.h / 2, 'Shift');
    await barBtn('⊤T').click(); await barBtn('⇿').click(); await p.waitForTimeout(200);
    const g2 = (await els()).find(e => e.type === 'genemap');
    expect(g2.x === 492 && g2.y === 538 && g2.x + g2.w === 938, JSON.stringify(g2));
    return `"${info[0]}"; toast "${tst}"`;
  });

  await step(T, '3.3 Arrange › 🔤 Relabel A, B, C… letters the pictures A–D and the chart and gene map E, F', async () => {
    await beside();
    await L.openSection(T, 'Arrange');
    await btn(T, '🔤 Relabel A, B, C').click(); await p.waitForTimeout(300);
    const e = await els();
    const imgs = e.filter(x => x.type === 'image').sort((a, b) => a.y - b.y || a.x - b.x).map(x => x.label).join('');
    await pickRow('lysis_OD600.csv'); const lc = await p.locator('#ep-label').inputValue();
    await pickRow('linear gene map'); const lg = await p.locator('#ep-label').inputValue();
    expect(imgs === 'ABCD' && lc === 'E' && lg === 'F', `${imgs} ${lc} ${lg}`);
    return `pictures ${imgs}, chart ${lc}, gene map ${lg}`;
  });

  await step(T, '3.4 Look › Panel Labels (A, B, C…) › Size 8 pt (px follows, at the 183 mm printed width)', async () => {
    await beside();
    expect(await p.locator('#export-width-mm').inputValue() === '183', 'printed width ' + await p.locator('#export-width-mm').inputValue());
    await L.openSection(T, 'Look');
    await p.locator('#label-pt').fill('8'); await p.locator('#label-pt').press('Enter'); await p.waitForTimeout(300);
    const px = await p.locator('#label-size').inputValue();
    expect(Math.abs(+px - 8 / 72 * 25.4 / 183 * 958) < 0.2, 'px ' + px);
    return `8 pt = ${px} px at 183 mm`;
  });

  // ISSUES (rounds 2–3): a small map's title over the top row of labels, and end labels over
  // the length label. Freeform draws map words outside the figure's text list, so this is a
  // screenshot to look at (shots/freeform-genemap.png); the 300 dpi PNG of 5.1 shows the same.
  await step(T, 'ISSUES (evidence): the 446 × 160 gene map, screenshot of its title, labels, ruler and length', async () => {
    await btn(T, '⟳ Render').click(); await p.waitForTimeout(500);
    const g = await byName(/phiGuide_late/);
    const r = await p.evaluate(([x, y, w, h]) => { const cv = document.getElementById('fig-canvas'), c = cv.getBoundingClientRect(), k = c.width / canvasLogicalW;
      return { x: c.x + x * k - 4, y: c.y + y * k - 4, width: w * k + 8, height: h * k + 8 }; }, [g.x, g.y, g.w, g.h]);
    const f = await L.shot(T, 'freeform-genemap', r);
    expect(g.w === 446 && g.h === 160, JSON.stringify(g));
    return 'see ' + path.relative(T.out, f);
  });

  await step(T, '4.1 ↗ Arrow on A; T Text on B with Δ*ompC* H_{2}O, Enter', async () => {
    await L.openSection(T, 'Annotate & Draw');
    await btn(T, '↗ Arrow').click();
    await drag([150, 150], [255, 240]);
    await btn(T, 'T Text').click();
    await clickAt(560, 300);
    await p.locator('#ann-text-input').waitFor({ state: 'visible' });
    await p.keyboard.type('Δ*ompC* H_{2}O'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    const a = await anns();
    expect(a.some(x => x.type === 'arrow') && a.some(x => x.type === 'text' && x.text === 'Δ*ompC* H_{2}O'), JSON.stringify(a));
    // ux3: until a Color is picked by hand, a freeform mark is dark or white by what is under
    // the point where it starts; these start on two dark pictures, so they are white
    expect(a.every(x => x.color === '#ffffff'), 'colours ' + JSON.stringify(a));
    return a.map(x => x.type + (x.text ? ` "${x.text}" ${x.color}` : ' ' + x.color)).join('; ');
  });

  await step(T, '4.2 ↖ Select, double-click the text to edit it; the B toggle sets it plain', async () => {
    await btn(T, '↖ Select').click();
    const xy = await at(600, 294);
    await p.mouse.dblclick(...xy); await p.waitForTimeout(300);
    const inp = p.locator('#ann-text-input');
    await inp.waitFor({ state: 'visible' });
    const before = await inp.inputValue();
    await inp.fill('Δ*ompC* cells'); await inp.press('Enter'); await p.waitForTimeout(250);
    await beside(); await clickAt(590, 294);
    await p.locator('#ann-float-bold').click(); await p.waitForTimeout(200);
    const t = (await anns()).find(x => x.type === 'text');
    expect(before === 'Δ*ompC* H_{2}O' && t.text === 'Δ*ompC* cells' && t.bold === false, JSON.stringify({ before, t }));
    return `editor opened on "${before}", now "${t.text}", bold ${t.bold}`;
  });

  await step(T, '4.3 □ Rect around C and D; X 530, Y 326, W 418, H 206; fill colour; Corner R 12; ⬇ Behind', async () => {
    await beside();
    await btn(T, '□ Rect').click();
    await drag([531, 327], [946, 532]);
    await btn(T, '↖ Select').click();
    await beside(); await clickAt(531, 430);
    await typeGeo({ x: 530, y: 326, w: 418, h: 206 });
    await setColour('#ann-float-fill-color', '#dbe9ff'); await p.waitForTimeout(150);
    const ticked = await p.locator('#ann-float-fill').isChecked();
    await p.locator('#ann-float-rad').fill('12'); await p.locator('#ann-float-rad').press('Enter');
    const tb = await p.locator('#ann-float').boundingBox().catch(() => null);
    const vw = p.viewportSize().width;
    await p.locator('#ann-float-back').click(); await p.waitForTimeout(250);
    const toast = (await L.toasts(T)).split(' | ').pop();
    const r = (await anns()).find(x => x.type === 'rect');
    const front = await p.locator('#ann-float-front').isVisible().catch(() => false);
    expect(r && r.fill && r.fillColor === '#dbe9ff' && r.radius === 12 && r.z === 1 && ticked, JSON.stringify(r));
    return `Fill ticked by the colour: ${ticked}; ⬆ Front shown: ${front}; toast "${toast}"; toolbar right edge ${tb ? (tb.x + tb.width).toFixed(0) : '?'} of ${vw} px`;
  });

  // ux5 (freeform round 5): connectors, by ⌘K and by the ⇢ button that floats beside a two-object selection
  await step(T, '4.4 Connectors: A and B selected → ⌘K "Connect two objects", Ctrl/⌘+Z; again with ⇢; the line follows B when it moves; listed as "↳ connector"', async () => {
    const selAB = async () => { await btn(T, '↖ Select').click().catch(() => {}); await beside(); await clickAt(400, 430); await clickAt(860, 100, 'Shift'); };
    const conns = () => p.evaluate(() => freeformElements.filter(e => e.type === 'connector').map(e => ({ x: +e.x, y: +e.y, w: +e.w, h: +e.h })));
    await selAB(); await L.toasts(T);
    const hits = await L.cmdk(T, 'Connect two objects');
    const t1 = (await L.toasts(T)).split(' | ').pop(); const n1 = (await conns()).length;
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300);
    const n0 = (await conns()).length;
    await selAB();
    const tip = await p.locator('#ctx-connect').getAttribute('title');
    await p.locator('#ctx-connect').click(); await p.waitForTimeout(300);
    const t2 = (await L.toasts(T)).split(' | ').pop();
    const rows = await p.locator('.tpl-saved').allInnerTexts();
    const c0 = (await conns())[0];
    await pickRow('phase_rods.png'); const b0 = await geoVals(); await typeGeo({ y: +b0[1] + 40 }); await p.waitForTimeout(300);
    const c1 = (await conns())[0];
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(400);
    const left = (await conns()).length, b = await byName(/phase_rods/);
    expect(/^Connect two objects/.test(hits[0]) && n1 === 1 && n0 === 0 && tip === 'Connect the two selected objects' &&
      t1 === 'Connected — the line follows both objects as they move' && t2 === t1 && rows.some(r => /^↳ connector/.test(r.trim())) &&
      c0 && c1 && (c1.y !== c0.y || c1.h !== c0.h) && left === 0 && b.y === +b0[1], JSON.stringify({ hits: hits[0], n1, n0, tip, t1, t2, rows, c0, c1, left, by: b.y }));
    return `⌘K top hit "${hits[0]}"; toast "${t2}"; Elements "${rows.find(r => /connector/.test(r)).replace(/\s*×\s*$/, '').trim()}"; line box y ${c0.y.toFixed(0)}/h ${c0.h.toFixed(0)} → y ${c1.y.toFixed(0)}/h ${c1.h.toFixed(0)} after B moved 40 px down; two Ctrl/⌘+Z: no connector, B back`;
  });

  await step(T, 'screenshot: the results figure and the position bar', async () => {
    // A taller window for the picture only, so the canvas shows at a readable size.
    await beside(); await p.setViewportSize({ width: 1440, height: 1400 });
    await btn(T, '⊡ Fit').click(); await p.waitForTimeout(400);
    await L.shot(T, 'freeform-figure', p.locator('#fig-canvas'), { doc: true, pad: 2 });
    await p.setViewportSize({ width: 1440, height: 1000 });
    await btn(T, '⊡ Fit').click(); await p.waitForTimeout(300);
    await pickRow('phi_TEM_0042.tif');
    const bar = await p.locator('#geo-x').boundingBox(); const props = await p.locator('#elem-props-bar').boundingBox();
    await L.shot(T, 'freeform-bar', { x: 312, y: bar.y - 10, width: 1110, height: props.y + props.height - bar.y + 14 }, { doc: true });
    await beside();
  });

  let svgFile;
  await step(T, '5.1 ↓ PNG at 300 DPI: the gaps between A and B, and C and D, are the 12 px typed', async () => {
    const { f } = await saveVia('PNG', 'Fig2_freeform');
    // A–B: white canvas between them; C–D: the tinted box behind them (its colour sampled in the gap).
    const rowAB = await whiteRuns(f, 100, 958, [255, 255, 255]), rowCD = await whiteRuns(f, 429, 958, 738);
    const gapAB = rowAB.find(r => r[0] > 500 && r[0] < 560), gapCD = rowCD.find(r => r[0] > 700 && r[0] < 760);
    expect(gapAB && near(gapAB[1], 12) && gapCD && near(gapCD[1], 12, 1.2), JSON.stringify({ rowAB, rowCD }));
    return `A–B ${gapAB[1].toFixed(2)} px, C–D ${gapCD[1].toFixed(2)} px (logical)`;
  });

  await step(T, '5.2 ↓ SVG (layered): a layer per object, text as <text>, the circle clip, the box behind the panels', async () => {
    const { f } = await saveVia('SVG', 'Fig2_freeform');
    svgFile = f;
    const s = fs.readFileSync(f, 'utf8');
    const imgs = [...s.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
    const layers = [...s.matchAll(/inkscape:label="([^"]+)"/g)].map(m => m[1]);
    const behindIdx = layers.findIndex(l => /behind/i.test(l)), firstPanel = layers.findIndex(l => /^Panel /.test(l));
    const byX = (x, y) => imgs.find(i => Math.abs(i[0] - x) < 2 && Math.abs(i[1] - y) < 2);
    const A = byX(20, 20), Bi = byX(538, 20), C = byX(538, 332), D = byX(744, 332);
    expect(A && Bi && C && D, 'panel pictures not found near their boxes: ' + JSON.stringify(imgs));
    const gapAB = Bi[0] - (A[0] + A[2]), gapCD = D[0] - (C[0] + C[2]);
    expect(/<clipPath id="clip-C"><circle/.test(s) && /<tspan font-style="italic">ompC<\/tspan>/.test(s), 'clip or text missing');
    expect(behindIdx >= 0 && behindIdx < firstPanel && /rx="12"/.test(s), 'box behind not in a layer under the panels');
    expect(Math.abs(gapAB - 12) < 2 && Math.abs(gapCD - 12) < 2, `gaps ${gapAB} ${gapCD}`);
    return `${layers.length} layers (${layers.slice(0, 4).join(', ')}…); gaps in the file A–B ${gapAB.toFixed(2)}, C–D ${gapCD.toFixed(2)} px (see ISSUES.md)`;
  });

  await step(T, '5.3 Export › 📊 Export editable PowerPoint (.pptx): letters and text are editable text with italics and subscripts', async () => {
    await L.openSection(T, 'Export');
    const f = await L.download(T, () => btn(T, '📊 Export editable PowerPoint (.pptx)').click(), /\.pptx$/, 60000);
    const x = L.zipRead(f, 'ppt/slides/slide1.xml').toString('utf8');
    const runs = [...x.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]);
    expect(['A', 'B', 'C', 'D', 'E', 'F', 'ompC'].every(t => runs.includes(t)) && / i="1"/.test(x), 'runs ' + runs.join('|'));
    // the chart's and the gene map's words are editable text too
    expect(['MOI_0', 'MOI_1', 'portal', 'endolysin'].every(t => runs.includes(t)), 'chart/map runs ' + runs.join('|'));
    // the slide is the printed size, so type sizes read as printed
    const sz = L.zipRead(f, 'ppt/presentation.xml').toString('utf8').match(/<p:sldSz cx="(\d+)" cy="(\d+)"/);
    const mmW = +sz[1] / 36000, mmH = +sz[2] / 36000;
    expect(Math.abs(mmW - 183) < 0.2, 'slide ' + mmW + ' mm wide');
    return `slide ${mmW.toFixed(1)} × ${mmH.toFixed(1)} mm; text runs: ${runs.join(' | ').slice(0, 260)}… — ${(await L.toasts(T)).split(' | ').pop()}`;
  });

  await step(T, '5.4 ↓ PDF lossless: the Save dialog says fonts are named, not embedded; letters are real text', async () => {
    const { f, text } = await saveVia('PDF lossless', 'Fig2_freeform');
    const note = text.split('\n').find(l => /not embedded/.test(l)) || '';
    const d = fs.readFileSync(f);
    const zlib = require('zlib'); let tj = [];
    for (const m of d.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
      let b = Buffer.from(m[1], 'latin1'); try { b = zlib.inflateSync(b); } catch (_) {}
      tj = tj.concat([...b.toString('latin1').matchAll(/\(([^)]*)\)\s*Tj/g)].map(x => x[1]));
    }
    const fonts = [...new Set([...d.toString('latin1').matchAll(/\/BaseFont\s*\/([\w-]+)/g)].map(m => m[1]))];
    expect(note && ['A', 'B', 'C', 'D', 'E', 'F'].every(l => tj.includes(l)) && !/FontFile/.test(d.toString('latin1')), JSON.stringify({ note, tj, fonts }));
    expect(['MOI_0', 'portal', 'endolysin'].every(l => tj.includes(l)), 'chart and gene-map words not real text: ' + tj.join('|'));
    return `real text: ${tj.join(', ').slice(0, 300)}…; fonts ${fonts.join(', ')}, none embedded`;
  });

  await step(T, '5.5 Layer ⬇⬇ sends a picture to the back of the objects', async () => {
    await beside(); await clickAt(...centreOf(await byName(/phase_rods/)));
    await barBtn('⬇⬇').click(); await p.waitForTimeout(200);
    const z = await p.evaluate(() => freeformElements.map(e => [e.name || e.type, +e.zIndex || 0]).sort((a, b) => a[1] - b[1]).map(x => x[0]));
    expect(/phase_rods/.test(z[0]), z.join(','));
    return 'drawing order now: ' + z.join(' < ');
  });

  await step(T, '5.6 Props › Crop% L 10 on D: the box narrows by 10 %, keeps its X and Y, and the picture keeps its proportions', async () => {
    await pickRow('phi_TEM_0042.tif');
    const d0 = await byName(/TEM/);
    await p.locator('#ep-cropL').fill('10'); await p.locator('#ep-cropL').press('Enter'); await p.waitForTimeout(250);
    const d1 = await byName(/TEM/);
    expect(near(d1.w, d0.w * 0.9, 0.6) && d1.h === d0.h && d1.x === d0.x && d1.y === d0.y, JSON.stringify([d0, d1]));
    return `W ${d0.w} → ${d1.w.toFixed(1)}, H ${d1.h}; X ${d1.x}, Y ${d1.y} kept`;
  });

  await step(T, '5.7 Marks drawn over an object move with it (Shift+→ on A moves its arrow 10 px)', async () => {
    const arrowX = () => p.evaluate(() => { const a = annotations.find(x => x.type === 'arrow'); return a.xf * +document.getElementById('fm-canvas-w').value; });
    await pickRow('C2-HeLa_GFP.tif');
    const x0 = await arrowX();
    await p.locator('#ep-label').press('Escape').catch(() => {});
    await beside(); await clickAt(100, 400);
    await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(150);
    const x1 = await arrowX();
    await p.keyboard.press('Shift+ArrowLeft');
    expect(near(x1 - x0, 10, 0.2), `arrow moved ${x1 - x0}`);
    return `arrow tail ${x0.toFixed(1)} → ${x1.toFixed(1)}`;
  });


  // =============================================================== Part 1b: caption, replace, width, keep
  // A square stand-in for a re-imaged field (the 4:3 phase photo B is replaced by it).
  const rerun = await L.canvasImage(T, path.join(inp, 'phase_rods_rerun.png'), 600, 600, (ctx, w, h, rnd) => {
    ctx.fillStyle = '#7d7d7d'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { ctx.save(); ctx.translate(rnd() * w, rnd() * h); ctx.rotate(rnd() * Math.PI);
      ctx.fillStyle = '#d9d9d9'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 7, 0, 0, 2 * Math.PI); ctx.fill(); ctx.restore(); }
  }, { seed: 77 });
  const NOTE = 'Phase contrast of strain MG1655';

  await step(T, 'C1 Props › Caption note on B; Export › ✦ Generate Caption writes a lettered caption, (A)–(F), with the note under B', async () => {
    await pickRow('phase_rods.png');
    await p.locator('#ep-capnote').fill(NOTE); await p.locator('#ep-capnote').press('Tab');
    await beside();
    await L.openSection(T, 'Export');
    await btn(T, '✦ Generate Caption').click(); await p.waitForTimeout(500);
    const cap = await p.locator('#caption-out').inputValue();
    expect(/^\(A\)/.test(cap) && cap.includes('(B) ' + NOTE) && /\(E\) Line chart/.test(cap) && /\(F\)/.test(cap), cap);
    return cap.slice(0, 260) + '…';
  });

  await step(T, 'R1 Right-click picture B › ⇄ Replace image… with a square file: place, width, letter and caption note kept; the height follows the new shape', async () => {
    await beside(); await btn(T, '↖ Select').click().catch(() => {});
    const b0 = await byName(/phase_rods/);
    await L.toasts(T);
    await p.mouse.click(...await at(...centreOf(b0)), { button: 'right' }); await p.waitForTimeout(250);
    const items = (await p.locator('#panel-ctx-menu > div').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
    await L.pickFiles(T, p.locator('#panel-ctx-menu > div', { hasText: 'Replace image' }), [rerun]);
    await p.waitForFunction(() => freeformElements.some(e => e.name === 'phase_rods_rerun.png'), null, { timeout: 10000 });
    await p.waitForTimeout(400);
    const b1 = await byName(/phase_rods_rerun/);
    const note = await p.evaluate(() => freeformElements.find(e => e.name === 'phase_rods_rerun.png').captionNote);
    const t = await L.toasts(T);
    expect(items.some(i => /Replace image/.test(i)) && b1.x === b0.x && b1.y === b0.y && b1.w === b0.w && near(b1.h, b1.w, 0.6) && b1.label === 'B' && note === NOTE,
      JSON.stringify({ items, b0, b1, note, t }));
    expect(/Picture B: phase_rods\.png → phase_rods_rerun\.png/.test(t) && /box height 300 → 400 px/.test(t), 'toast: ' + t);
    return `menu: ${items.join(' / ')}; B ${b0.w}×${b0.h} → ${b1.w}×${b1.h} at ${b1.x}, ${b1.y}; toast "${t}"`;
  });

  await step(T, 'R2 📦 Export submission package (ZIP) of the freeform figure: lettered caption, PANEL_HISTORY names the new file, metadata.csv, panels/ by letter', async () => {
    await L.openSection(T, 'Export');
    const f = await L.download(T, () => btn(T, '📦 Export submission package (ZIP)').click(), /submission-package\.zip$/, 90000);
    await p.keyboard.press('Escape').catch(() => {});
    const list = L.zipList(f);
    const read = re => { const n = list.find(x => re.test(x)); return n ? L.zipRead(f, n).toString('utf8') : ''; };
    const hist = read(/PANEL_HISTORY\.txt$/), cap = read(/-caption\.txt$/), meta = read(/metadata\.csv$/);
    const panels = list.filter(n => n.startsWith('panels/'));
    expect(/── B ── \(source: phase_rods_rerun\.png\)/.test(hist) && cap.includes('(B) ' + NOTE) && meta.trim().split('\n').length >= 7 &&
      panels.length === 6 && /panel_\d+_A\.png/.test(panels.join()) && /panel_\d+_F\.png/.test(panels.join()), JSON.stringify({ panels, hist: hist.slice(0, 300), meta: meta.slice(0, 200) }));
    return `${list.length} files; panels/: ${panels.join(', ')}; PANEL_HISTORY "${(hist.match(/── B ──[^\n]*/) || [''])[0]}"`;
  });

  await step(T, 'R3 One Ctrl/⌘+Z puts the old picture back in B, at its old shape', async () => {
    await beside();
    await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(500);
    const b = await byName(/phase_rods/);
    expect(b.name === 'phase_rods.png' && b.w === 400 && b.h === 300 && b.label === 'B', JSON.stringify(b));
    return `B ${b.name} ${b.w}×${b.h}`;
  });

  await step(T, 'W1 Export › Printed width 183 → 89 mm: the toast says how much larger the text now is against the pictures; back to 183 mm', async () => {
    await L.openSection(T, 'Export');
    const sel = p.locator('#export-width-mm');
    await L.toasts(T);
    await sel.click().catch(() => {}); await sel.selectOption('89'); await p.waitForTimeout(600);
    const t = await L.toasts(T);
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const row = ((await rep.innerText()).match(/Text size\n([^\n]*)/) || [])[1] || '';
    // ux4: the row's Raise to 6 pt raises the small text in one click (one undo step)
    const raise = rep.locator('.compliance-row', { hasText: 'Text size' }).getByRole('button', { name: 'Raise to 6 pt' });
    expect(await raise.count() === 1, 'no Raise to 6 pt button: ' + row);
    await L.toasts(T);
    await raise.click(); await p.waitForTimeout(600);
    const rt = await L.toasts(T);
    const row2 = ((await rep.innerText()).match(/Text size\n([^\n]*)/) || [])[1] || '';
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    expect(/✓/.test(row2), 'after Raise to 6 pt: ' + row2);
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(400);
    T._raise = `Raise to 6 pt → "${rt.slice(0, 160)}"; row "${row2.slice(0, 100)}"`;
    await L.openSection(T, 'Export');
    await sel.click().catch(() => {}); await sel.selectOption('183'); await p.waitForTimeout(500);
    const back = await L.toasts(T);
    expect(/Printed width 183 → 89 mm: text keeps its point size, so it is 2\.06× larger against the pictures now/.test(t) && !/Printed width 89 →/.test(back) &&
      (await sel.inputValue()) === '183', JSON.stringify({ t, back }));
    return `toast "${t}"; at 89 mm Text size: "${row.slice(0, 160)}"; ${T._raise}`;
  });

  // ux5 (freeform5-01): text past the edge gets its own row with Move inside; Raise to 6 pt lifts a
  // superscript further and moves text it pushed past the edge back in
  await step(T, 'W1c At 89 mm: T Text "10^{8} PFU/mL" at Fnt 16 at the right edge → ⚠ Text past the edge › Move inside; Raise to 6 pt lifts it to about 7 pt and keeps it inside; Ctrl/⌘+Z back', async () => {
    await L.openSection(T, 'Export');
    const sel = p.locator('#export-width-mm');
    await sel.click().catch(() => {}); await sel.selectOption('89'); await p.waitForTimeout(500);
    const n0 = (await anns()).length;
    await L.openSection(T, 'Annotate & Draw');
    await p.locator('#ann-font').fill('16'); await p.locator('#ann-font').press('Tab');
    await btn(T, 'T Text').click();
    await clickAt(915, 745); await p.locator('#ann-text-input').waitFor({ state: 'visible', timeout: 5000 });
    await p.keyboard.type('10^{8} PFU/mL'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    await btn(T, '↖ Select').click(); await beside();
    const added = (await anns()).length === n0 + 1;
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    // the row of its own (the Text size row mentions "(Text past the edge)" in its note too)
    const edgeRows = () => rep.locator('.compliance-row').filter({ has: p.locator('.c-label', { hasText: /^\s*Text past the edge\s*$/ }) });
    const edgeRow = edgeRows().first();
    const edge1 = (await edgeRow.innerText().catch(() => '')).replace(/\s+/g, ' ');
    await edgeRow.getByRole('button', { name: 'Move inside' }).click(); await p.waitForTimeout(600);
    const edge2 = await edgeRows().count();
    await L.toasts(T);
    await rep.locator('.compliance-row').filter({ has: p.locator('.c-label', { hasText: /^\s*Text size\s*$/ }) }).getByRole('button', { name: 'Raise to 6 pt' }).click(); await p.waitForTimeout(600);
    const rt = (await L.toasts(T)).split(' | ').pop();
    const edge3 = await edgeRows().count();
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const t = (await anns()).find(x => x.type === 'text' && x.text === '10^{8} PFU/mL');
    const right = await p.evaluate(() => { const a = annotations.find(x => x.type === 'text' && x.text === '10^{8} PFU/mL'); const b = _annBox(a, canvasLogicalW, canvasLogicalH); return b ? b.x + b.w : null; }).catch(() => null);
    // back: undo until the label is gone, then 183 mm
    await beside();
    for (let i = 0; i < 4 && (await anns()).some(x => x.text === '10^{8} PFU/mL'); i++) { await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(350); }
    const gone = !(await anns()).some(x => x.text === '10^{8} PFU/mL');
    const om = (await anns()).find(x => x.text === 'Δ*ompC* cells');
    await L.openSection(T, 'Export');
    await sel.click().catch(() => {}); await sel.selectOption('183'); await p.waitForTimeout(500);
    expect(added && /⚠ Text past the edge text “10⁸ PFU\/mL” runs \d+ px past the figure’s right edge — the export cuts it there/.test(edge1) && /Move inside/.test(edge1) && edge2 === 0 && edge3 === 0 &&
      /^Text raised to 6 pt; .*“10⁸ PFU\/mL”.* to 7\.[0-9] pt, so (its|their) superscripts and subscripts print at 5 pt or more\. “10⁸ PFU\/mL” moved \d+ px left to stay inside the figure$/.test(rt) && (right == null || right <= 958) &&
      gone && om && om.fontSize === 16 && (await sel.inputValue()) === '183', JSON.stringify({ added, edge1, edge2, edge3, rt, t, right, gone, om }));
    return `row "${edge1.slice(0, 200)}"; after Move inside: no row; Raise to 6 pt → "${rt}"; label ${t && t.fontSize} px, right edge ${right == null ? '?' : right.toFixed(0)} of 958; undone`;
  });

  // ux5 (freeform round 5): make room before enlarging a box, or it runs off the canvas
  await step(T, 'W1b At 89 mm: Arrange › Canvas size H 798 → 980 first, then the chart\'s H 240 → 340 stays inside; Ctrl/⌘+Z twice, back to 183 mm', async () => {
    await L.openSection(T, 'Export');
    const sel = p.locator('#export-width-mm');
    await sel.click().catch(() => {}); await sel.selectOption('89'); await p.waitForTimeout(500);
    await L.openSection(T, 'Arrange');
    await p.locator('#fm-canvas-h').fill('980'); await p.locator('#fm-canvas-h').press('Enter'); await p.waitForTimeout(300);
    await pickRow('lysis_OD600.csv'); const c0 = await geoVals();
    await typeGeo({ h: 340 });
    const c = await byName(/lysis_OD600/), H = await p.evaluate(() => +document.getElementById('fm-canvas-h').value);
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(300);
    const c2 = await byName(/lysis_OD600/), H2 = await p.evaluate(() => +document.getElementById('fm-canvas-h').value);
    await L.openSection(T, 'Export');
    await sel.click().catch(() => {}); await sel.selectOption('183'); await p.waitForTimeout(500);
    expect(H === 980 && c.h === 340 && c.y + c.h <= H && c2.h === +c0[3] && H2 === 798 && (await sel.inputValue()) === '183', JSON.stringify({ H, c, c2, H2 }));
    return `canvas H ${H}; chart ${c.w}×${c.h} at Y ${c.y} ends at ${c.y + c.h} (inside ${H}); after two Ctrl/⌘+Z: H ${H2}, chart H ${c2.h}`;
  });

  // ux4 (freeform4-08): a key placed below follows later moves
  await step(T, 'W2 Export › Place the key on the figure, Below; then the gene map moved down 100 px, into the key\'s place: the key moves below it and covers nothing; untick it again', async () => {
    await beside();
    await L.openSection(T, 'Export');
    await L.toasts(T);
    const ticked0 = await p.getByLabel('Place the key on the figure').isChecked();
    await p.locator('#key-where').selectOption({ label: 'Below' }); await p.waitForTimeout(800);
    const t1 = await L.toasts(T);
    // ux5: choosing a place in the menu ticks Place the key on the figure by itself
    const ticked1 = await p.getByLabel('Place the key on the figure').isChecked();
    expect(!ticked0 && ticked1, `Place the key on the figure: ${ticked0} → ${ticked1}`);
    const keyBox = () => p.evaluate(() => { const k = annotations.find(a => a && a.type === 'legend'); const W = canvasLogicalW, H = canvasLogicalH; return k ? { y: Math.round(k.yf * H), H, W } : null; });
    const k1 = await keyBox();
    await pickRow('linear gene map'); const g0 = await geoVals();
    await typeGeo({ y: +g0[1] + 100 }); await p.waitForTimeout(600);
    await beside();
    const k2 = await keyBox();
    const gm = await byName(/phiGuide_late/);
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const kr = ((await rep.innerText()).match(/\n([⚠✗✓ℹ])\nLegend key on the figure\n([^\n]*)/) || []);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    expect(k1 && k2 && k2.y > k1.y && k2.y >= gm.y + gm.h && k2.y + 10 < k2.H && kr[1] === '✓', JSON.stringify({ k1, k2, gm, kr: kr.slice(1) }));
    // back as it was: the gene map up again, the key off the figure
    await pickRow('linear gene map'); await typeGeo({ y: +g0[1] }); await beside();
    await L.openSection(T, 'Export');
    await p.getByLabel('Place the key on the figure').uncheck(); await p.waitForTimeout(500);
    return `Below ticked Place the key on the figure (${ticked0} → ${ticked1}); "${t1.slice(0, 140)}"; key top ${k1.y} → ${k2.y} px (map bottom ${gm.y + gm.h}, canvas ${k2.H}); Legend key on the figure ${kr[1]} "${(kr[2] || '').slice(0, 100)}"`;
  });

  let sessionFile;
  await step(T, 'K1 Ctrl/⌘+S saves the freeform figure as a session file with its pictures inside', async () => {
    await beside(); await L.toasts(T);
    sessionFile = await L.download(T, () => p.keyboard.press('ControlOrMeta+s'), /\.json$/, 60000);
    const s = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
    const ff = s.freeformElements || (s.layout && s.layout.freeformElements) || [];
    const t = await L.toasts(T);
    expect(fs.statSync(sessionFile).size > 100000 && /Session saved/.test(t), JSON.stringify({ size: fs.statSync(sessionFile).size, t, keys: Object.keys(s) }));
    return `${path.basename(sessionFile)}, ${(fs.statSync(sessionFile).size / 1e6).toFixed(1)} MB; toast "${t}"`;
  });

  // The library asks for a name with the browser's own prompt: answer it as a user would.
  const answerPrompt = async (text, action) => {
    const ls = p.listeners('dialog'); p.removeAllListeners('dialog');
    p.once('dialog', d => d.accept(text));
    try { await action(); await p.waitForTimeout(600); } finally { for (const l of ls) p.on('dialog', l); }
  };
  await step(T, 'K2 Export › Session library › ＋ Save current to library "Fig2 v1"; move B; save "Fig2 v2"; Open on v1 brings B back; Ctrl/⌘+Z returns to v2', async () => {
    await L.openSection(T, 'Export');
    const lib = p.locator('#session-library');
    await answerPrompt('Fig2 v1', () => btn(T, '＋ Save current to library').click());
    await lib.locator('.sess-row', { hasText: 'Fig2 v1' }).waitFor({ timeout: 5000 });
    const t1 = await L.toasts(T);
    await pickRow('phase_rods.png'); await typeGeo({ y: 60 }); await beside();
    await L.openSection(T, 'Export');
    await answerPrompt('Fig2 v2', () => btn(T, '＋ Save current to library').click());
    await lib.locator('.sess-row', { hasText: 'Fig2 v2' }).waitFor({ timeout: 5000 });
    await lib.locator('.sess-row', { hasText: 'Fig2 v1' }).locator('button', { hasText: 'Open' }).click(); await p.waitForTimeout(800);
    const t2 = await L.toasts(T);
    const y1 = (await byName(/phase_rods/)).y;
    await beside(); await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(600);
    const y2 = (await byName(/phase_rods/)).y;
    // leave the figure at v1 for the steps after
    await L.openSection(T, 'Export');
    await lib.locator('.sess-row', { hasText: 'Fig2 v1' }).locator('button', { hasText: 'Open' }).click(); await p.waitForTimeout(800);
    const y3 = (await byName(/phase_rods/)).y;
    // a 16-bit picture after Open: what Methods says about its samples (tester freeform4-07)
    await btn(T, '✎ Write Methods paragraph').click(); await p.waitForTimeout(500);
    const rp = p.locator('.modal-bg.open').filter({ hasText: /Replace your Methods/ });
    if (await rp.count()) await rp.locator('button', { hasText: 'Replace' }).first().click();
    const meth = await p.evaluate(() => document.getElementById('methods-out').value);
    T._k2meth = (meth.match(/[^.]*16-bit[^.]*\./g) || []).join(' ').slice(0, 300);
    const rows = (await lib.locator('.sess-row').allInnerTexts()).map(r => r.split('\n')[0]);
    expect(y1 === 20 && y2 === 60 && y3 === 20 && /Saved "Fig2 v1" to your sessions/.test(t1) && /Opened "Fig2 v1"/.test(t2), JSON.stringify({ y1, y2, y3, t1, t2, rows }));
    return `library: ${rows.join(', ')}; toasts "${t1}", "${t2}"; B at Y ${y1} after Open v1, ${y2} after Ctrl+Z; Methods after Open: "${T._k2meth}"`;
  });

  await step(T, 'K3 ✕ New, then Export › 📂 Load the Ctrl/⌘+S file: every object comes back in place with its letter and caption note', async () => {
    await btn(T, '✕ New').click(); await btn(T, /^Confirm/).click(); await p.waitForTimeout(500);
    const n0 = (await els()).length;
    await L.openSection(T, 'Export');
    await L.pickFiles(T, p.locator('label:has(#session-load-input)'), [sessionFile]);
    await p.waitForFunction(() => freeformElements.length === 6, null, { timeout: 15000 });
    await p.waitForTimeout(500);
    const e = await els();
    const b = e.find(x => /phase_rods/.test(x.name));
    const note = await p.evaluate(() => (freeformElements.find(e => /phase_rods/.test(e.name || '')) || {}).captionNote);
    const mode = await p.locator('#layout-mode').inputValue();
    expect(n0 === 0 && mode === 'freeform' && b.x === 538 && b.y === 20 && b.label === 'B' && note === NOTE &&
      e.filter(x => x.type === 'image').map(x => x.label).sort().join('') === 'ABCD' && e.some(x => x.type === 'chart') && e.some(x => x.type === 'genemap'), JSON.stringify({ n0, mode, e, note }));
    return `${n0} → ${e.length} objects (pictures ${e.filter(x => x.type === 'image').map(x => x.label).sort().join('')}, a chart, a gene map); B at ${b.x}, ${b.y}; ${(await L.toasts(T)).split(' | ').pop()}`;
  });

  // =============================================================== Part 2: Pop out from a grid
  await step(T, '6.1 ✕ New → Confirm; a 2 × 2 grid; panel C ⚙ › Circle clip; panel A ⚙ › Intensity bar', async () => {
    await btn(T, '✕ New').click(); await btn(T, /^Confirm/).click(); await p.waitForTimeout(500);
    await L.openSection(T, 'Arrange');
    if ((await p.locator('#layout-mode').inputValue()) !== 'grid') await p.locator('#layout-mode').selectOption({ label: '⊞ Grid' });
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [gfp, bact, plate, tem]);
    await p.waitForFunction(() => images.filter(Boolean).length === 4, null, { timeout: 15000 });
    await btn(T, 'Got it').click({ timeout: 800 }).catch(() => {});
    await p.getByLabel('Columns', { exact: true }).fill('2'); await p.getByLabel('Columns', { exact: true }).press('Tab');
    await p.getByLabel('Rows', { exact: true }).fill('2'); await p.getByLabel('Rows', { exact: true }).press('Tab');
    const rowC = p.locator('#img-list .img-item').nth(2);
    await rowC.scrollIntoViewIfNeeded(); await rowC.locator('button', { hasText: '⚙' }).first().click(); await p.waitForTimeout(250);
    await p.locator('button:visible[title="Circle clip"]').click(); await p.waitForTimeout(200);
    await rowC.locator('button', { hasText: '⚙' }).first().click();
    const rowA = p.locator('#img-list .img-item').nth(0);
    await rowA.scrollIntoViewIfNeeded(); await rowA.locator('button', { hasText: '⚙' }).first().click(); await p.waitForTimeout(250);
    await rowA.locator('.f-cbar').check(); await p.waitForTimeout(200);
    await rowA.locator('button', { hasText: '⚙' }).first().click();
    const st = await p.evaluate(() => images.filter(Boolean).map(im => [im.cropShape, !!im.cbar]));
    expect(st[2][0] === 'circle' && st[0][1], JSON.stringify(st));
  });

  await step(T, '6.2 Arrange › ⇱ Pop out to free layout names what freeform cannot draw; Pop out keeps places, letters, clip and scale bar', async () => {
    await L.openSection(T, 'Arrange');
    await btn(T, '⇱ Pop out to free layout').click(); await p.waitForTimeout(400);
    const dlg = await p.locator('#confirm-modal-bg').innerText();
    expect(/Freeform cannot draw the intensity bar on panel A/.test(dlg), 'dialog: ' + dlg.slice(0, 200));
    await p.locator('#confirm-modal-bg button', { hasText: /^Pop out$/ }).click(); await p.waitForTimeout(500);
    const e = await els();
    const mode = await p.locator('#layout-mode').inputValue();
    const a = e.find(x => x.label === 'A');
    const sbA = await p.evaluate(() => { const a = freeformElements.find(x => x.label === 'A'); return a && +a.umPerPx; });
    expect(mode === 'freeform' && e.map(x => x.label).sort().join('') === 'ABCD' && e.find(x => x.label === 'C').clip === 'circle' && sbA > 0, JSON.stringify({ mode, e, sbA }));
    return dlg.split('\n').find(l => /cannot draw/.test(l)).slice(0, 90) + '… | ' + (await L.toasts(T)).split(' | ').pop();
  });

  await step(T, '6.3 One Ctrl/⌘+Z brings the grid back', async () => {
    await beside();
    await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(400);
    const mode = await p.locator('#layout-mode').inputValue();
    expect(mode === 'grid', 'mode ' + mode);
  });

  // =============================================================== Part 3: graphical abstract
  await step(T, '7.1 ✕ New → Confirm; ⌘K "graphical abstract" → Canvas: graphical abstract (Elsevier) is 1328 × 531 px', async () => {
    await btn(T, '✕ New').click(); await btn(T, /^Confirm/).click(); await p.waitForTimeout(500);
    const hits = await L.cmdk(T, 'graphical abstract');
    expect(/^Canvas: graphical abstract \(Elsevier\)/.test(hits[0]), hits.join(' / '));
    const info = await p.locator('#info-modal-bg').innerText();
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const c = await p.evaluate(() => [document.getElementById('layout-mode').value, document.getElementById('fm-canvas-w').value, document.getElementById('fm-canvas-h').value, document.getElementById('export-width-mm').value]);
    expect(c.join() === 'freeform,1328,531,112.4' && /1328×531 px/.test(info), JSON.stringify(c));
    return `${c[1]}×${c[2]} px, ${c[3]} mm at 300 DPI; hits: ${hits.join(' / ')}`;
  });

  await step(T, '7.2 Annotate & Draw › Insert icon: Bacteriophage, Bacterium; add the plate photo (icons arrive with no letter, named in the Elements list)', async () => {
    await L.openSection(T, 'Annotate & Draw');
    await p.locator('button[title="Insert Bacteriophage"]').click(); await p.waitForTimeout(250);
    await p.locator('button[title="Insert Bacterium"]').click(); await p.waitForTimeout(250);
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [plate]);
    await p.waitForFunction(() => freeformElements.length === 3, null, { timeout: 10000 });
    const labels0 = (await els()).filter(e => /Bacteri/.test(e.name || '')).map(e => e.label || '');
    const rows = await p.locator('.tpl-saved').allInnerTexts();
    expect(labels0.length === 2 && labels0.every(l => !l) && rows.some(r => /Bacteriophage/.test(r)) && rows.some(r => /Bacterium/.test(r)), JSON.stringify({ labels0, rows }));
    const pl = await byName(/plate/), icons = (await els()).filter(e => /Bacteri/.test(e.name || ''));
    // ux5 (freeform round 5): the photo does not land at the left edge (a tester saw X 430, Y 32); the guide says to type its X
    expect(pl.x > 100, 'plate at ' + JSON.stringify(pl) + ' icons ' + JSON.stringify(icons));
    return `icons arrived with no letter; the photo landed at X ${pl.x}, Y ${pl.y} (icons at ${icons.map(e => e.x + ',' + e.y).join(' and ')}); Elements list: ` + rows.map(r => r.replace(/\s*×\s*$/, '')).join(', ');
  });

  // Round 3 (freeform3-09): Y 116 centres the row on the whole canvas, which leaves it high
  // under an 80 px title band; the row's box is 300 px tall (the plate), so Y 156 centres it in the 451 px below the band (80–531).
  await step(T, '7.3 Phage icon H 220, X 80; bacterium W 220, X 1028; plate W 300, X 500 + Clip ◯; Ctrl+A → ↕ → ←→ (the plate in the middle) → Y 156 (centred under the title band)', async () => {
    // The Elements list is newest first: the phage was inserted first, so it is the last row.
    const rows = p.locator('.tpl-saved');
    const n = await rows.count(); const names = []; for (let i = 0; i < n; i++) names.push(await rows.nth(i).innerText());
    await rows.nth(n - 1).locator('span').first().click(); await typeGeo({ h: 220, x: 80 });
    await rows.nth(n - 2).locator('span').first().click(); await typeGeo({ w: 220, x: 1028 });
    await pickRow('plate_MG1655.jpg'); await typeGeo({ w: 300, x: 500 }); await p.locator('button:visible[title="Circle clip"]').click();
    await beside(); await p.keyboard.press('ControlOrMeta+a');
    await barBtn('↕').click(); await barBtn('←→').click();
    const distributed = (await L.toasts(T)).split(' | ').pop();
    await typeGeo({ y: 156 });
    const e = (await els()).sort((a, b) => a.x - b.x);
    const cy = e.map(x => x.y + x.h / 2), gaps = [e[1].x - (e[0].x + e[0].w), e[2].x - (e[1].x + e[1].w)];
    expect(cy.every(v => near(v, 306, 0.6)) && near(gaps[0], gaps[1], 0.1), JSON.stringify({ cy, gaps, names }));
    // ux4 (freeform4): the photo typed at X 500 is the middle one, between the icons
    expect(e[1].w === 300 && /3 items, 247\.85 px apart/.test(distributed), 'middle ' + JSON.stringify(e[1]) + ' | ' + distributed);
    return `centres at y ${cy.map(v => v.toFixed(1)).join(', ')}; gaps ${gaps.map(g => g.toFixed(2)).join(' and ')} px; toast "${distributed}"`;
  });

  await step(T, '7.4 ⬜ TextBox title: X 80, Y 16, W 1168, H 64; text with *E. coli* and 10^{8}; Fnt 32; Color dark; untick Fill: no box', async () => {
    await beside();
    await btn(T, '⬜ TextBox').click();
    await drag([300, 20], [900, 80]);
    const made = (await anns()).find(x => x.type === 'textbox');
    await btn(T, '↖ Select').click();
    await beside(); await clickAt(600, 50);
    await typeGeo({ x: 80, y: 16, w: 1168, h: 64 });
    await p.locator('#ann-float-tb-text').fill('Phage phiGuide lyses *E. coli* K-12 within 90 min at 10^{8} PFU/mL');
    await p.locator('#ann-float-tb-text').press('Enter');
    // ux3 (freeform3-01): the Text size row measures text boxes and their superscripts; at
    // Fnt 28 the 10⁸ printed 4.7 pt, under 5 pt — Fnt 32 prints it at 5.3 pt
    await p.locator('#ann-float-font').fill('32'); await p.locator('#ann-float-font').press('Enter');
    await setColour('#ann-float-color', '#111111');
    const fill0 = { ticked: await p.locator('#ann-float-fill').isChecked(), colour: await p.locator('#ann-float-fill-color').inputValue() };
    await p.locator('#ann-float-fill').uncheck(); await p.waitForTimeout(200);
    const tb = (await anns()).find(x => x.type === 'textbox');
    expect(tb && tb.fontSize === 32 && tb.fill === false && /\*E\. coli\*/.test(tb.text), JSON.stringify(tb));
    expect(made && made.color === '#ffffff' && made.fillColor === '#000000', 'new TextBox ' + JSON.stringify(made));   // ux3 (freeform3-03)
    // what is drawn: a corner of the box, away from the text, is the white canvas
    await beside(); await btn(T, '⟳ Render').click(); await p.waitForTimeout(400);
    const px = await p.evaluate(() => { const c = document.getElementById('fig-canvas'), W = +document.getElementById('fm-canvas-w').value, k = c.width / W;
      return [[84, 20], [1244, 76]].map(([x, y]) => [...c.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].slice(0, 3)); });
    expect(px.every(v => v.every(c => c > 245)), 'box corners drawn ' + JSON.stringify(px));
    return `new TextBox: text ${made.color} on Fill ${fill0.ticked ? 'ticked' : 'unticked'} (${fill0.colour}); unticked: box corners ${JSON.stringify(px)}`;
  });

  await step(T, '7.5 Annotate & Draw › Fnt 26, then two ↗ Arrows and two T Text labels (dark on the white canvas by default)', async () => {
    await beside();
    await p.locator('#ann-font').fill('26'); await p.locator('#ann-font').press('Tab');
    await btn(T, '↗ Arrow').click();
    await drag([260, 306], [455, 306]); await drag([805, 306], [1005, 306]);
    await btn(T, 'T Text').click();
    for (const [x, t] of [[305, 'infects'], [845, 'Δ*ompC* resists']]) {
      await clickAt(x, 265); await p.locator('#ann-text-input').waitFor({ state: 'visible', timeout: 5000 });
      await p.keyboard.type(t); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    }
    await btn(T, '↖ Select').click(); await beside();
    const a = await anns();
    const texts = a.filter(x => x.type === 'text');
    expect(a.filter(x => x.type === 'arrow').length === 2 && texts.length === 2 && texts.every(t => t.color === '#111111' && t.fontSize === 26), JSON.stringify(a));
    return texts.map(t => `"${t.text}" ${t.color} ${t.fontSize}px`).join('; ');
  });

  await step(T, '7.6 Check › ✓ Check journal compliance: the Text size row passes with labels at Fnt 26 (6 pt at 112.4 mm)', async () => {
    await L.openSection(T, 'Check');
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const txt = await rep.innerText();
    const row = (txt.match(/Text size\n([^\n]*)/) || [])[1] || '';
    await p.keyboard.press('Escape');
    expect(/✓/.test(row), 'Text size: ' + row);
    return row.slice(0, 200);
  });

  // round 6 (freeform6-16): while nothing on the abstract is lettered, it is not asked for panel letters
  await step(T, '7.6b The same report: the Panel labels row reads "Does not apply — a graphical abstract canvas (1328×531)"', async () => {
    await btn(T, '✓ Check journal compliance').click();
    const rep = p.locator('#info-modal-bg'); await rep.waitFor({ state: 'visible' });
    const txt = await rep.innerText();
    const row = (txt.match(/Panel labels\n([^\n]*)/) || [])[1] || '';
    await p.keyboard.press('Escape');
    expect(/Does not apply — a graphical abstract canvas \(1328×531\)/.test(row), 'Panel labels: ' + row + ' // ' + txt.slice(0, 300));
    return row.slice(0, 160);
  });

  await step(T, 'screenshot: the graphical abstract', async () => {
    await btn(T, '⊡ Fit').click(); await p.waitForTimeout(300);
    await L.shot(T, 'freeform-abstract', p.locator('#fig-canvas'), { doc: true, pad: 2 });
  });

  await step(T, '8.1 ↓ SVG: the text box is editable <text> with an italic and a superscript span', async () => {
    const { f } = await saveVia('SVG', 'graphical_abstract');
    const s = fs.readFileSync(f, 'utf8');
    const ok = /<g data-type="textbox">[\s\S]*?<text[^>]*>Phage phiGuide lyses <tspan font-style="italic">E\. coli<\/tspan>[^<]*<tspan font-size="[\d.]+" dy="-[\d.]+">8<\/tspan>/.test(s);
    expect(ok, 'text box not found as <text>');
  });

  await step(T, '8.2 📊 Export editable PowerPoint (.pptx): the text box, labels and arrows are editable', async () => {
    await L.openSection(T, 'Export');
    const f = await L.download(T, () => btn(T, '📊 Export editable PowerPoint (.pptx)').click(), /\.pptx$/, 60000);
    const x = L.zipRead(f, 'ppt/slides/slide1.xml').toString('utf8');
    const runs = [...x.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]);
    expect(runs.includes('E. coli') && runs.includes('infects') && runs.includes('ompC'), runs.join('|'));
    const sz = L.zipRead(f, 'ppt/presentation.xml').toString('utf8').match(/<p:sldSz cx="(\d+)"/);
    expect(Math.abs(+sz[1] / 36000 - 112.4) < 0.2, 'slide ' + (+sz[1] / 36000) + ' mm wide');
    return `slide ${(+sz[1] / 36000).toFixed(1)} mm wide; ` + runs.join(' | ') + ' — ' + (await L.toasts(T)).split(' | ').pop();
  });

  await step(T, '8.3 ↓ PDF lossless: the title, "infects" and "Δ…" are real text (Δ in the standard Symbol font)', async () => {
    const { f } = await saveVia('PDF lossless', 'graphical_abstract');
    const zlib = require('zlib'); const d = fs.readFileSync(f).toString('latin1'); let tj = [];
    for (const m of d.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
      let b = Buffer.from(m[1], 'latin1'); try { b = zlib.inflateSync(b); } catch (_) {}
      tj = tj.concat([...b.toString('latin1').matchAll(/\(([^)]*)\)\s*Tj/g)].map(x => x[1]));
    }
    expect(tj.includes('infects') && tj.some(t => /Phage phiGuide lyses/.test(t)) && tj.some(t => /ompC/.test(t)) && /\/BaseFont \/Symbol \/ToUnicode/.test(d), tj.join(' | '));
    return 'PDF text: ' + tj.join(' | ');
  });

  await step(T, '8.3b One object selected: ↔ centres it on the canvas', async () => {
    await pickRow('plate_MG1655.jpg');
    await barBtn('↔').click(); await p.waitForTimeout(150);
    const e = await byName(/plate/);
    expect(near(e.x + e.w / 2, 664, 0.6), JSON.stringify(e));
    return `plate centre x ${(e.x + e.w / 2).toFixed(1)} of 1328`;
  });

  // ux5 (freeform5-04): Relabel letters pictures, not inserted icons; an icon given a letter is lettered with the rest
  await step(T, '8.5 Arrange › 🔤 Relabel A, B, C… on the abstract: the photo gets A, the icons stay unlettered; a letter typed in the phage icon\'s Label puts it in the order', async () => {
    await beside(); await L.openSection(T, 'Arrange');
    await btn(T, '🔤 Relabel A, B, C').click(); await p.waitForTimeout(300);
    const r1 = (await els()).filter(e => e.type === 'image').sort((a, b) => a.x - b.x).map(e => `${e.name}:${e.label || '—'}`);
    const rows = p.locator('.tpl-saved'); const n = await rows.count();
    await rows.nth(n - 1).locator('span').first().click();     // the phage, inserted first
    await p.locator('#ep-label').fill('X'); await p.locator('#ep-label').press('Enter'); await p.waitForTimeout(200);
    await beside(); await btn(T, '🔤 Relabel A, B, C').click(); await p.waitForTimeout(300);
    const r2 = (await els()).filter(e => e.type === 'image').sort((a, b) => a.x - b.x).map(e => `${e.name}:${e.label || '—'}`);
    expect(/plate_MG1655\.jpg:A$/.test(r1.find(x => /plate/.test(x))) && r1.filter(x => /Bacteri/.test(x)).every(x => /:—$/.test(x)) &&
      r2[0] === 'Bacteriophage:A' && /plate_MG1655\.jpg:B$/.test(r2[1]) && /Bacterium:—$/.test(r2[2]), JSON.stringify({ r1, r2 }));
    return `Relabel: ${r1.join(', ')}; with the phage's Label typed, Relabel: ${r2.join(', ')}`;
  });

  await step(T, '8.4 ⌘K "square graphical abstract" sets a square canvas and says it is a custom size', async () => {
    await L.toasts(T);
    const hits = await L.cmdk(T, 'square graphical abstract');
    const tst = await L.toasts(T);
    const info = await p.locator('#info-modal-bg').innerText().catch(() => '');
    await p.keyboard.press('Escape');
    const c = await p.evaluate(() => [document.getElementById('fm-canvas-w').value, document.getElementById('fm-canvas-h').value]);
    expect(c[0] === c[1], 'canvas ' + c);
    return `${c[0]}×${c[1]} px — ${(info.split('\n').find(l => /custom|check/i.test(l)) || hits[0] || '').slice(0, 120)}; toast "${tst}"`;
  });

  // =============================================================== Round 6
  // freeform6-09: ⇄ swaps two selected objects; each keeps its shape, the letters stay with the places
  await step(T, 'R6.1 Add a second photo; click one picture in the Elements list, Shift-click the other › ⇄ on the floating toolbar swaps their places, and the letters stay where they were', async () => {
    await beside();
    await L.cmdk(T, 'graphical abstract'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);   // back from the square canvas of 8.4
    await L.pickFiles(T, p.getByText('Drop or click to add images'), [bact]);
    await p.waitForFunction(() => freeformElements.filter(e => /phase_rods/.test(e.name || '')).length === 1, null, { timeout: 15000 });
    await p.waitForTimeout(300);
    await pickRow('plate_MG1655'); await typeGeo({ x: 700, y: 60, w: 400 });
    await p.locator('#ep-label').fill('A'); await p.locator('#ep-label').press('Enter'); await p.waitForTimeout(150);
    await pickRow('phase_rods'); await typeGeo({ x: 40, y: 150, w: 320 });
    await p.locator('#ep-label').fill('B'); await p.locator('#ep-label').press('Enter'); await p.waitForTimeout(150);
    const a0 = await byName(/plate/), b0 = await byName(/phase_rods/);
    await beside();
    // picked in the Elements list: on the abstract, arrows and labels lie over the pictures
    await pickRow('plate_MG1655'); await listRow('phase_rods').click({ modifiers: ['Shift'] }); await p.waitForTimeout(200);
    const n = await p.evaluate(() => selectedElems.size);
    expect(n === 2, n + ' selected');
    const sw = p.locator('#ctx-swap'); const title = await sw.getAttribute('title');
    await L.toasts(T); await sw.click(); await p.waitForTimeout(300);
    const t = await L.toasts(T);
    const a1 = await byName(/plate/), b1 = await byName(/phase_rods/);
    const cx = e => Math.round(e.x + e.w / 2), cy = e => Math.round(e.y + e.h / 2);
    expect(new RegExp(`^Swapped ${a0.label} and ${b0.label}`, 'i').test(t), 'toast: ' + t);
    expect(Math.abs(cx(a1) - cx(b0)) <= 1 && Math.abs(cy(a1) - cy(b0)) <= 1 && Math.abs(cx(b1) - cx(a0)) <= 1 && Math.abs(cy(b1) - cy(a0)) <= 1, JSON.stringify({ a0, b0, a1, b1 }));
    expect(a1.label === b0.label && b1.label === a0.label, 'letters ' + JSON.stringify([a0.label, b0.label, a1.label, b1.label]));
    expect(near(a1.w / a1.h, a0.w / a0.h, 0.02) && near(b1.w / b1.h, b0.w / b0.h, 0.02), 'shapes changed');
    await p.keyboard.press('ControlOrMeta+z'); await p.waitForTimeout(250);
    const a2 = await byName(/plate/);
    expect(a2.x === a0.x && a2.label === a0.label, 'undo: ' + JSON.stringify(a2));
    return `⇄ "${title}"; toast "${t}"; the plate now sits where ${b0.label} was and is lettered ${a1.label}; Ctrl/⌘+Z puts both back`;
  });

  // freeform6-21: the letter-corner menu beside Label
  await step(T, 'R6.2 Select the plate › the ↖ menu beside Label › above: its letter is drawn above the picture; ↘ puts it in the bottom right corner; back to ↖', async () => {
    await beside(); await pickRow('plate_MG1655');
    const sel = p.locator('#ep-lpos');
    const aria = await sel.getAttribute('aria-label');
    const opts = (await sel.locator('option').allTextContents()).map(s => s.trim());
    await sel.selectOption('above'); await p.waitForTimeout(200);
    const up = await p.evaluate(() => { const el = freeformElements.find(e => /plate/.test(e.name || '')), F = _ffFurniture(el).label; return { pos: el.letterPos, above: F.y + F.fs <= el.y + 0.5 }; });
    await sel.selectOption('br'); await p.waitForTimeout(200);
    const br = await p.evaluate(() => { const el = freeformElements.find(e => /plate/.test(e.name || '')), F = _ffFurniture(el).label; return { right: F.x > el.x + el.w / 2, low: F.y > el.y + el.h / 2 }; });
    await sel.selectOption('tl'); await p.waitForTimeout(150);
    expect(aria === 'Letter position' && up.pos === 'above' && up.above && br.right && br.low, JSON.stringify({ aria, up, br, opts }));
    return `menu "${aria}": ${opts.join(' ')}; above → the letter is drawn over the picture's top edge, off the image; ↘ → bottom right`;
  });

  // freeform6-01: a magnified inset takes a corner clear of the scale bar; the caption states the enlargement
  await step(T, 'R6.3 Annotate & Draw › 🔍 Inset, drag a box on the plate: the enlarged copy takes a corner (Corner: Auto) and the caption says "Inset: the boxed region enlarged …×"', async () => {
    await beside(); await L.openSection(T, 'Annotate & Draw');
    await btn(T, '🔍 Inset').click();
    const pl = await byName(/plate/);
    await drag([pl.x + pl.w * 0.40, pl.y + pl.h * 0.40], [pl.x + pl.w * 0.60, pl.y + pl.h * 0.60]);
    const a = await p.evaluate(() => { const i = annotations.findIndex(a => a.type === 'inset'); return i < 0 ? null : { i, corner: annotations[i].corner || '' }; });
    expect(a, 'no inset mark');
    await p.evaluate(() => setTool('none'));
    await p.locator('.ann-row', { hasText: 'inset' }).locator('.ann-name').first().click(); await p.waitForTimeout(200);
    const cornerSel = p.locator('#ann-float-corner');
    const vis = await cornerSel.isVisible();
    const val = vis ? await cornerSel.inputValue() : '';
    const copts = vis ? (await cornerSel.locator('option').allTextContents()).map(s => s.trim()) : [];
    const cap = await p.evaluate(() => _captionText());
    const m = cap.match(/Inset: the boxed region enlarged [\d.]+×[^.]*\./);
    expect(m, 'caption: ' + cap.slice(0, 400));
    expect(vis && val === 'auto', 'Corner ' + JSON.stringify({ vis, val, copts }));
    await p.keyboard.press('Escape');
    return `Corner menu: ${copts.join(' · ')} (now ${val}); caption "${m[0]}"`;
  });

  // freeform6-07: a plain click in the Elements list selects one object; Shift-click adds
  await step(T, 'R6.4 Elements list: a plain click selects that object alone; Shift-click on another adds it', async () => {
    await beside();
    await pickRow('plate_MG1655');
    const one = await p.evaluate(() => _ffSelItems().length);
    await pickRow('phase_rods');
    const still = await p.evaluate(() => _ffSelItems().length);
    await listRow('plate_MG1655').click({ modifiers: ['Shift'] }); await p.waitForTimeout(150);
    const two = await p.evaluate(() => _ffSelItems().length);
    expect(one === 1 && still === 1 && two === 2, JSON.stringify({ one, still, two }));
    return `click → ${one} selected; click another → ${still}; Shift-click → ${two}`;
  });

  // freeform6-18: the package without its session file
  await step(T, 'R6.5 ⌘K "Leave the session out of the package": the ZIP has no session file, the toast says so and README.txt says there is none', async () => {
    await beside(); await L.toasts(T);
    let hits;
    const zip = await L.download(T, async () => { hits = await L.cmdk(T, 'Leave the session out of the package'); }, /\.zip$/, 180000);
    const t = await L.toasts(T);
    const list = L.zipList(zip);
    const readme = L.zipRead(zip, list.find(n => /README\.txt$/.test(n))).toString('utf8');
    expect(/^Leave the session out of the package \(a smaller ZIP\)/.test(hits[0]), hits.join(' / '));
    expect(!list.some(n => /-session\.json$/.test(n)), 'session in the ZIP: ' + list.join(', '));
    expect(/without the session file/.test(t), 'toast: ' + t);
    expect(/no session file/i.test(readme), 'README: ' + readme.slice(0, 300));
    return `${list.length} files, no session; toast "${t.slice(0, 160)}"`;
  });

  // freeform6-04: the 16:9 slide
  await step(T, 'R6.6 ⌘K "16:9 slide" → Canvas: 16:9 slide is 1920 × 1080 px at 150 DPI', async () => {
    await beside();
    const hits = await L.cmdk(T, '16:9 slide');
    const info = await p.locator('#info-modal-bg').innerText().catch(() => '');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const c = await p.evaluate(() => { const e = document.getElementById('export-dpi'); return [document.getElementById('fm-canvas-w').value, document.getElementById('fm-canvas-h').value, e.options[e.selectedIndex].textContent.trim(), document.getElementById('export-width-mm').value]; });
    expect(/^Canvas: 16:9 slide/.test(hits[0]), hits.join(' / '));
    expect(c[0] === '1920' && c[1] === '1080' && /150/.test(c[2]), JSON.stringify(c));
    return `${c[0]}×${c[1]} px, DPI menu "${c[2]}", printed width ${c[3]} mm; "${(info.split('\n').find(l => /150|slide/i.test(l)) || '').slice(0, 140)}"`;
  });

  await L.finish(T);
})();
