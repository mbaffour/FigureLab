// @ts-check
// Usability round 6 — pixel size, scale bars, ⇄ Replace image, channels and time-lapse
// metadata. Each test drives the path a tester took (finding IDs in the titles) and fails
// on the round-5 build (7599310).
const { test, expect } = require('@playwright/test');
const { loadApp } = require('./helpers');

// A 16-bit greyscale TIFF (uncompressed, little-endian). `desc` is the ImageDescription as
// raw bytes (a Buffer, written as it is — Fiji's \u00B5 escapes, a Latin-1 µ byte), or
// null for none; `xres` the pixels per unit (ImageJ: per its unit).
function tiff16(px, w, h, desc, xres) {
  const d = desc ? Buffer.concat([desc, Buffer.from([0])]) : null;
  const tags = [[256, 3, 1, w], [257, 3, 1, h], [258, 3, 1, 16], [259, 3, 1, 1], [262, 3, 1, 1]];
  if (d) tags.push([270, 2, d.length, 'DESC']);
  tags.push([273, 4, 1, 'DATA'], [277, 3, 1, 1], [278, 3, 1, h], [279, 4, 1, w * h * 2]);
  if (xres) tags.push([282, 5, 1, 'RES'], [283, 5, 1, 'RES'], [296, 3, 1, 1]);
  const ifd = 8, descOff = ifd + 2 + tags.length * 12 + 4, dl = d ? d.length + (d.length & 1) : 0, resOff = descOff + dl, dataOff = resOff + 8;
  const buf = Buffer.alloc(dataOff + w * h * 2);
  buf.write('II', 0, 'latin1'); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(tags.length, ifd);
  tags.forEach(([t, ty, c, v], k) => { const o = ifd + 2 + k * 12; buf.writeUInt16LE(t, o); buf.writeUInt16LE(ty, o + 2); buf.writeUInt32LE(c, o + 4);
    const val = v === 'DESC' ? descOff : v === 'DATA' ? dataOff : v === 'RES' ? resOff : v; if (ty === 3) buf.writeUInt16LE(val, o + 8); else buf.writeUInt32LE(val, o + 8); });
  if (d) d.copy(buf, descOff);
  if (xres) { const den = xres < 4000 ? 1e6 : 1; buf.writeUInt32LE(Math.round(xres * den), resOff); buf.writeUInt32LE(den, resOff + 4); }
  for (let i = 0; i < px.length; i++) buf.writeUInt16LE(px[i], dataOff + i * 2);
  return buf;
}
// A field of rods: a 400–2600 count background with brighter blobs, so pictures differ.
function rods(w, h, seed) {
  const a = new Uint16Array(w * h).fill(400); let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 12; k++) { const cx = Math.floor(rnd() * (w - 20)) + 10, cy = Math.floor(rnd() * (h - 20)) + 10;
    for (let y = cy - 3; y < cy + 3; y++) for (let x = cx - 8; x < cx + 8; x++) a[y * w + x] = 2600; }
  return a;
}
const ij = (unitBytes) => Buffer.concat([Buffer.from('ImageJ=1.54f\nunit=', 'latin1'), unitBytes, Buffer.from('\nmin=0.0\nmax=65535.0\n', 'latin1')]);
const tif = (buf, name) => ({ name, mimeType: 'image/tiff', buffer: buf });

async function dropFiles(page, files) {
  const n0 = await page.evaluate(() => images.filter(Boolean).length);
  await page.evaluate(async (fs) => { await addFiles(fs.map(([b64, name, type]) => { const b = atob(b64), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], name, { type }); })); },
  files.map(f => [f.buffer.toString('base64'), f.name, f.mimeType]));
  await page.waitForFunction((n) => images.filter(Boolean).length === n && images.filter(Boolean).every(im => !im.img || (im.img.complete && im.img.naturalWidth > 0)), n0 + files.length);
  await page.evaluate(() => render());
}
async function replaceWith(page, idx, file) {
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate((i) => openReplaceImage(i), idx)]);
  await fc.setFiles(file);
  await page.waitForFunction(([i, n]) => images[i] && images[i].name === n && images[i].img && images[i].img.complete, [idx, file.name]);
  await page.evaluate(() => render());
}
async function shownToast(page) { return page.evaluate(() => (document.getElementById('toast') || {}).textContent || ''); }
async function complianceRow(page, re) {
  return page.evaluate((src) => { checkCompliance(); const rx = new RegExp(src);
    const t = [...document.querySelectorAll('.compliance-row')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).find(t => rx.test(t)) || '';
    const m = document.getElementById('info-modal-bg'); if (m) m.remove(); return t; }, re.source);
}
// The scale bar as drawn: its µm at the file's TRUE pixel size, from its figure length and
// the panel's figure px per source px.
async function barTrueUm(page, idx, trueUmPerPx) {
  return page.evaluate(([i, t]) => { render(); const b = _sbBars.find(b => b.idx === i); return b ? (b.right - b.left) / b.scale * t : null; }, [idx, trueUmPerPx]);
}

test('fluor6-01: Fiji’s unit=\\u00B5m (and µm, μm, micron, um, u, nm, a Latin-1 µ) is read as a pixel size, on import and on a same-size ⇄ Replace', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 256, H = 256, px = rods(W, H, 3);
  // 0.080 µm/px in every spelling a Fiji, ImageJ or Python writer leaves in the description
  const spell = [['esc-upper', Buffer.from('\\u00B5m', 'latin1'), 12.5], ['esc-lower', Buffer.from('\\u00b5m', 'latin1'), 12.5],
    ['utf8-micro', Buffer.from('µm', 'utf8'), 12.5], ['latin1-micro', Buffer.from([0xb5, 0x6d]), 12.5], ['greek-mu', Buffer.from('μm', 'utf8'), 12.5],
    ['micron', Buffer.from('micron', 'latin1'), 12.5], ['microns', Buffer.from('microns', 'latin1'), 12.5], ['um', Buffer.from('um', 'latin1'), 12.5],
    ['u', Buffer.from('u', 'latin1'), 12.5], ['nm', Buffer.from('nm', 'latin1'), 0.0125], ['mm', Buffer.from('mm', 'latin1'), 12500]];
  await dropFiles(page, spell.map(([n, u, x]) => tif(tiff16(px, W, H, ij(u), x), `C1-iXon_${n}_Phase.tif`)));
  const got = await page.evaluate(() => images.filter(Boolean).map(im => [im.name, +(+im.umPerPx).toPrecision(4), im._metaCalibSource]));
  // was: the two escaped spellings and the Latin-1 byte came in uncalibrated (umPerPx 0)
  for (const [name, um, src] of got) { expect([name, um, src]).toEqual([name, 0.08, 'ImageJ']); }
  expect(errors).toEqual([]);
});

test('fluor6-01: a same-size ⇄ Replace takes the new Fiji file’s own µm/px, and never keeps the old one for a file whose pixel size cannot be read', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 512, H = 512;
  // sCMOS field at 0.065 µm/px (unit=micron), as the tester's 1024 px ORCA panels
  await dropFiles(page, [tif(tiff16(rods(W, H, 1), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-ORCA_f1_Phase.tif')]);
  expect(await page.evaluate(() => +(+images[0].umPerPx).toPrecision(4))).toBe(0.065);
  // ⇄ Replace with a same-size Fiji file at 0.080 µm/px, unit written \u00B5m
  await replaceWith(page, 0, tif(tiff16(rods(W, H, 2), W, H, ij(Buffer.from('\\u00B5m', 'latin1')), 12.5), 'C1-iXon888_f4_escupper_Phase.tif'));
  const t = await shownToast(page);
  // was: "calibration 65 nm/px kept (read from ImageJ metadata) — the new file has the same pixel dimensions and no pixel size of its own"
  expect(t).not.toMatch(/no pixel size of its own/);
  expect(t).toMatch(/calibration 0\.08000? µm\/px from the new file’s ImageJ/);
  expect(await page.evaluate(() => +(+images[0].umPerPx).toPrecision(4))).toBe(0.08);
  // The drawn bar is its stated length at the file's true 0.080 µm/px (it was 22 % too short).
  const sb = await page.evaluate(() => images[0].sbUm);
  expect(Math.abs((await barTrueUm(page, 0, 0.08)) / sb - 1)).toBeLessThan(0.03);
  expect(await page.evaluate(() => _captionText())).toMatch(/0\.08 µm per pixel/);

  // A same-size file whose description names a unit FigureLab cannot read: cleared, said, failed.
  await replaceWith(page, 0, tif(tiff16(rods(W, H, 4), W, H, ij(Buffer.from('furlong')), 12.5), 'C1-odd_unit_Phase.tif'));
  const t2 = await shownToast(page);
  expect(t2).toMatch(/calibration cleared: the new file carries a pixel size FigureLab could not read \(ImageJ unit “furlong”\)/);
  expect(await page.evaluate(() => [images[0].umPerPx, images[0]._calibDropped && images[0]._calibDropped.why])).toEqual([0, 'unread']);
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/calibration predates the replaced image — A: .*could not read \(ImageJ unit “furlong”\)/);
  // 📎 Read TIFF metadata says the same, not "No pixel-size metadata was found"
  await page.evaluate(() => readTIFFMetadata(0));
  expect(await shownToast(page)).toMatch(/carries a pixel size FigureLab could not read \(ImageJ unit “furlong”\)/);
  expect(errors).toEqual([]);
});

test('phage6-06 / fluor6-01: a µm/px a same-size Replace keeps from another file (a copy, the old file’s metadata) is flagged on the row and in compliance until confirmed — also after a reload', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 320, H = 240;
  // Plate A calibrated, B copied from it (⇉ Same µm/px), as the tester did
  const plate = async (seed) => page.evaluate((seed) => { const c = document.createElement('canvas'); c.width = 320; c.height = 240;
    const x = c.getContext('2d'); x.fillStyle = 'rgb(205,200,190)'; x.fillRect(0, 0, 320, 240); x.fillStyle = 'rgb(60,55,50)';
    for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(40 + i * 45, 60 + (seed * 37 + i * 29) % 120, 6, 0, 7); x.fill(); }
    return c.toDataURL('image/png').split(',')[1]; }, seed);
  const png = (b64, name) => ({ name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await dropFiles(page, [png(await plate(1), 'Odo3_KP07_1e-4.png'), png(await plate(2), 'Odo3_KP07_1e-5.png')]);
  await page.evaluate(() => { images[0].umPerPx = 52.63; images[0]._calibHow = { at: new Date().toISOString(), um: 52.63, kind: 'measured', how: 'measured on the image (1710 px = 90 mm)' };
    _afterCalibration(images[0]); renderImgList(); document.querySelectorAll('#img-list .panel-pick').forEach(c => { c.checked = true; }); copyCalibrationToTicked(0); render(); });
  expect(await page.evaluate(() => images[1].umPerPx)).toBe(52.63);
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/All calibrated/);
  // ⇄ Replace B with a same-size photo taken closer
  await replaceWith(page, 1, png(await plate(3), 'Odo3_KP07_1e-5_plaques_closer.png'));
  expect(await shownToast(page)).toMatch(/calibration 52\.63 µm\/px kept \(copied from panel A.*✓ Check journal compliance flags it until you confirm it/);
  // was: "Scale-bar calibration — All calibrated ✓"
  const row = await complianceRow(page, /^\W*Scale-bar calibration/);
  expect(row).toMatch(/calibration kept from another file — B: 52\.63 µm\/px \(copied from panel A.*\) was kept when ⇄ Replace image put Odo3_KP07_1e-5_plaques_closer\.png in place of Odo3_KP07_1e-5\.png/);
  // the panel's row in Images carries a chip
  await page.evaluate(() => { renderImgList(); _syncSbBadges(); });
  await expect(page.locator('#img-list .f-calib-kept')).toHaveCount(1);
  // a reload keeps the flag
  await page.evaluate(() => { const s = JSON.parse(JSON.stringify(serializeSession(true))); applySession(s, { origin: 'file' }); });
  await page.waitForFunction(() => images[1] && images[1].img && images[1].img.complete);
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/calibration kept from another file — B:/);
  // the row's Confirm clears it, one undo step
  await page.evaluate(() => checkCompliance());
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Same set-up — confirm' }).click();
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/All calibrated/);
  await page.evaluate(() => undo());
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/calibration kept from another file/);
  // calibrating again (to any value) also clears it
  await page.evaluate(() => { images[1].umPerPx = 40.1; images[1]._calibHow = { at: new Date(Date.now() + 5).toISOString(), um: 40.1, kind: 'hand', how: 'set by hand' }; });
  expect(await complianceRow(page, /^\W*Scale-bar calibration/)).toMatch(/All calibrated/);
  expect(errors).toEqual([]);
});

// A slide scanner's snapshot: H&E-pink tissue with nuclei, and in the bottom-left a white
// label box holding a black bar of `bar` px and its "250 µm" label. `side` / `below` are the
// box's margins beside and under the bar (side < 0: no box). JPEG, so edges ring.
async function scannerJpeg(page, o) {
  return page.evaluate((o) => {
    const { W, H, bar, side, below, label, inverse } = { W: 3072, H: 2048, bar: 566, side: 40, below: 34, label: '250 µm', inverse: false, ...o };
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = 'rgb(226,150,190)'; x.fillRect(0, 0, W, H);
    let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    x.fillStyle = 'rgb(110,60,140)'; for (let k = 0; k < 1500; k++) { x.beginPath(); x.ellipse(rnd() * W, rnd() * H, 6 + rnd() * 4, 4 + rnd() * 3, rnd() * 3, 0, 7); x.fill(); }
    const bx = 100, by = H - 110, bh = 17, fpx = 52;
    const ink = inverse ? '#fff' : '#000', box = inverse ? '#000' : '#fff';
    if (side >= 0) { x.fillStyle = box; x.fillRect(bx - side, by - fpx - 50, bar + 2 * side, fpx + 50 + bh + below); }
    x.fillStyle = ink; x.fillRect(bx, by, bar, bh);
    x.font = `${fpx}px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(label, bx + bar / 2, by - 18);
    const m = x.measureText(label);
    return { b64: c.toDataURL('image/jpeg', 0.9).split(',')[1], labelH: Math.round(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) };
  }, o);
}
const jpg = (b64, name) => ({ name, mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });

test('newcomer6-04: Auto-detect measures the black bar, not the white label box behind it, at every padding — and the dialog shows what it measured', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await loadApp(page);
  const out = [];
  // side × below padding grid (0 = a box flush with the bar's ends), a box-less bar, a white
  // bar on a black box, and a 6144 px scan (detected on a 4096 px copy)
  const cases = [];
  for (const side of [0, 10, 40]) for (const below of [6, 20, 34]) cases.push({ side, below });
  cases.push({ side: -1, below: 0 }, { side: 40, below: 34, inverse: true }, { W: 6144, H: 1400, side: 40, below: 34 }, { W: 6144, H: 1400, side: 10, below: 20, bar: 453, label: '100 µm' }, { W: 6144, H: 1400, bar: 113, side: 40, below: 34, label: '50 µm' });
  for (const o of cases) {
    const { b64, labelH } = await scannerJpeg(page, o);
    const r = await page.evaluate(async (b64) => { const img = new Image(); await new Promise(r => { img.onload = r; img.src = 'data:image/jpeg;base64,' + b64; });
      const b = _findBurnedBar(img); return b && { px: b.px, bright: b.bright, label: _burnedLabelPx(img, b) }; }, b64);
    out.push({ o, r, labelH });
  }
  for (const { o, r, labelH } of out) {
    const want = o.bar || 566;
    // was: 585.9 px (10 px sides, box ≥ 20 px under the bar) and 666.9 px (40 px sides): the box
    // a bar under 2 % of the width is not detected — but its box is never taken for it
    if (want < 0.02 * (o.W || 3072)) { expect([JSON.stringify(o), r === null || Math.abs(r.px - want) <= 1.5]).toEqual([JSON.stringify(o), true]); continue; }
    expect([JSON.stringify(o), r && Math.abs(r.px - want) <= 1.5]).toEqual([JSON.stringify(o), true]);
    expect([JSON.stringify(o), r.bright]).toEqual([JSON.stringify(o), !!o.inverse]);
    // newcomer6-09: the label inside the box is found (it was missed beside the box)
    if (o.side > 0) expect([JSON.stringify(o), r.label > labelH * 0.75 && r.label < labelH * 1.35]).toEqual([JSON.stringify(o), true]);
  }
  // The dialog: "a dark bar 566 px", and a crop of the picture with the measured bar outlined
  const { b64 } = await scannerJpeg(page, { side: 40, below: 34 });
  await dropFiles(page, [jpg(b64, 'HE_P03_control_20x.jpg')]);
  await page.evaluate(() => autoDetectScaleBar(0));
  const dlg = page.locator('#sbdetect-modal');
  await expect(dlg).toContainText(/A dark bar 566 px long/);
  await expect(dlg).toContainText(/outlined in red below/);
  const crop = await dlg.locator('canvas.sbd-crop').evaluate(c => ({ w: c.width, h: c.height, bar: c.dataset.bar }));
  expect(crop.w).toBeGreaterThan(100);
  expect(crop.bar.split(',').map(Number).slice(0, 3)).toEqual([100, expect.any(Number), 566]);
  await dlg.locator('.sbd-val').fill('250');
  await dlg.getByRole('button', { name: 'Apply' }).click();
  expect(Math.abs(await page.evaluate(() => images[0].umPerPx) - 250 / 566)).toBeLessThan(0.001);
  expect(errors).toEqual([]);
});

test('newcomer6-09 / newcomer6-08: a kept scanner bar’s label is measured on Text size, and ⇉ Same µm/px keeps the matching bar in the other scans instead of drawing a second', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await loadApp(page);
  const { b64 } = await scannerJpeg(page, { W: 6144, H: 1400, side: 40, below: 34 });
  await dropFiles(page, [jpg(b64, 'HE_P03_control_20x.jpg'), jpg(b64, 'HE_P11_psoriasis-leve_20x.jpg'), jpg(b64, 'HE_P17_psoriasis-grave_20x.jpg')]);
  // A: Auto-detect › Keep the bar in the image › 250 µm
  await page.evaluate(() => autoDetectScaleBar(0));
  const dlg = page.locator('#sbdetect-modal');
  await dlg.locator('input[name="sbd-draw"][value="keep"]').check();
  await dlg.locator('.sbd-val').fill('250'); await dlg.getByRole('button', { name: 'Apply' }).click();
  // ⌘K-style copy to B and C
  await page.evaluate(() => { renderImgList(); document.querySelectorAll('#img-list .panel-pick').forEach(c => { c.checked = true; }); copyCalibrationToTicked(0); render(); });
  const t = await shownToast(page);
  // was: "0.3749 µm/px from A → B (250 µm bar), C (250 µm bar)", FigureLab's bar drawn beside the scanner's
  expect(t).toMatch(/B \(its own 250 µm bar in the image kept, none drawn\), C \(its own 250 µm bar in the image kept, none drawn\)/);
  expect(await page.evaluate(() => images.map(im => [!!im.sbOn, !!im.sbBurnedIn]))).toEqual([[false, true], [false, true], [false, true]]);
  expect(await page.evaluate(() => _captionText())).not.toMatch(/\(B\)[^(]*Scale bar, 250 µm/);
  // three across a 183 mm Nature page: each prints about 58 mm wide, its 52 px label ~1.5 pt
  await page.evaluate(() => { sv('cols', '3'); sv('rows', '1'); onLayoutChange(); const sel = document.getElementById('export-width-mm'); sel.value = '183'; sel.dispatchEvent(new Event('change')); render(); });
  const row = await complianceRow(page, /^\W*Text size/);
  // was: "Text size ✓ … scale-bar text 7.0 pt", nothing about the label in the picture
  expect(row).toMatch(/scale-bar label burned into the pictures of A \(about [0-9.]+ pt\), B \(about [0-9.]+ pt\), C \(about [0-9.]+ pt\) prints below 6 pt/);
  expect(errors).toEqual([]);
});

test('phage6-14: “Draw FigureLab’s bar instead” crops the image’s own bar off; two bars shown at once are named on Scale bar drawn, with one-click fixes', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await loadApp(page);
  const { b64 } = await scannerJpeg(page, { W: 6144, H: 1400, side: 40, below: 34 });
  await dropFiles(page, [jpg(b64, 'HE_P03_control_20x.jpg'), jpg(b64, 'HE_P11_psoriasis-leve_20x.jpg')]);
  // A: the default "Also draw FigureLab's bar" — two bars on one picture
  await page.evaluate(() => autoDetectScaleBar(0));
  await page.locator('#sbdetect-modal .sbd-val').fill('250'); await page.locator('#sbdetect-modal').getByRole('button', { name: 'Apply' }).click();
  let row = await complianceRow(page, /^\W*Scale bar drawn/);
  // was: "Every enabled scale bar is drawn ✓"
  expect(row).toMatch(/two scale bars on A — the bar burned into the picture \(250 µm\) and FigureLab’s own/);
  await page.evaluate(() => checkCompliance());
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Crop the image’s bar off' }).click();
  expect(await shownToast(page)).toMatch(/The image’s own bar cropped off A \(bottom [0-9.]+ %\)/);
  const cb = await page.evaluate(() => images[0].cropB);
  expect(cb).toBeGreaterThan(8); expect(cb).toBeLessThan(25);
  expect(await complianceRow(page, /^\W*Scale bar drawn/)).toMatch(/Every enabled scale bar is drawn/);
  // B: keep the bar in the image, then Text size › Draw FigureLab’s bar instead
  await page.evaluate(() => autoDetectScaleBar(1));
  await page.locator('#sbdetect-modal input[name="sbd-draw"][value="keep"]').check();
  await page.locator('#sbdetect-modal .sbd-val').fill('250'); await page.locator('#sbdetect-modal').getByRole('button', { name: 'Apply' }).click();
  await page.evaluate(() => { sv('cols', '2'); sv('rows', '1'); onLayoutChange(); const sel = document.getElementById('export-width-mm'); sel.value = '89'; sel.dispatchEvent(new Event('change')); render(); });
  await page.evaluate(() => checkCompliance());
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Draw FigureLab’s bar instead' }).first().click();
  // was: "… the image’s own bar is still in the picture: crop it out in ⚙ › Crop if you want one bar", and two bars in every export
  expect(await shownToast(page)).toMatch(/the image’s own bar cropped off B \(bottom [0-9.]+ %\)/);
  expect(await page.evaluate(() => [images[1].sbOn, !!images[1].sbBurnedIn, images[1].cropB > 8])).toEqual([true, false, true]);
  expect(await complianceRow(page, /^\W*Scale bar drawn/)).toMatch(/Every enabled scale bar is drawn/);
  // Undo the crop on A: two bars again, and "Keep the image’s bar only" leaves one
  await page.evaluate(() => { images[0].cropB = 0; render(); checkCompliance(); });
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Keep the image’s bar only' }).click();
  expect(await page.evaluate(() => [images[0].sbOn, images[0].sbBurnedIn && images[0].sbBurnedIn.um])).toEqual([false, 250]);
  expect(errors).toEqual([]);
});

// Two channels of one field (16-bit, ImageJ 0.065 µm/px), merged as the tester did.
async function mergedField(page, W, H, seed, umpp) {
  const a = rods(W, H, seed), b = rods(W, H, seed + 1);
  await dropFiles(page, [tif(tiff16(a, W, H, ij(Buffer.from('micron')), 1 / umpp), `C1-f${seed}_Phase.tif`), tif(tiff16(b, W, H, ij(Buffer.from('micron')), 1 / umpp), `C2-f${seed}_mNeonGreen.tif`)]);
  await page.evaluate(() => { images[1].lut = 'green'; renderImgList(); document.querySelectorAll('#img-list .panel-pick').forEach(c => { c.checked = true; }); mergeTickedPanels(); render(); });
  return page.evaluate(() => images.findIndex(im => im && !im.excluded && (im.channels || []).length));
}

test('fluor6-02: ⇄ Replace on a merge’s base with a file of another size flags the old field’s channels — toast, compliance and Methods', async ({ page }) => {
  const errors = await loadApp(page);
  const mi = await mergedField(page, 256, 256, 1, 0.065);
  expect(mi).toBeGreaterThanOrEqual(0);
  // the 512 px EMCCD phase file of another field over the 256 px sCMOS merge
  await replaceWith(page, mi, tif(tiff16(rods(128, 128, 9), 128, 128, ij(Buffer.from('micron')), 1 / 0.16), 'C1-iXon_f3_Phase.tif'));
  const t = await shownToast(page);
  // was: "3 channel overlays kept from the old field — if they belonged to it, use ⇄ …" as a kept item
  expect(t).toMatch(/1 channel overlay of the old field is 256×256 px and the new picture 128×128 px — another field at another pixel size, stretched over it/);
  const row = await complianceRow(page, /^\W*Merge channels match/);
  expect(row).toMatch(/the base is 128×128 px but .* \(256×256 px\) is not/);
  const methods = await page.evaluate(() => generateMethodsParagraph());
  expect(methods).not.toMatch(/each cropped to the same field of view/);
  expect(methods).toMatch(/has other pixel dimensions than the base image and was scaled to its field/);
  expect(errors).toEqual([]);
});

test('fluor6-03: a display range kept across a camera swap that saturates the new file is said in the toast and flagged by Adjustment sanity', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 256, H = 256;
  await dropFiles(page, [tif(tiff16(rods(W, H, 1), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-ORCA_f1_Phase.tif')]);
  await page.evaluate(() => { _setLevelNative(images[0], 'white', 2600); _setLevelNative(images[0], 'black', 300); render(); });
  expect(await complianceRow(page, /^\W*Adjustment sanity/)).toMatch(/Within normal range/);
  // EMCCD file reading 2300–7300 counts
  const em = rods(W, H, 2).map(v => v + 2400 + (v > 1000 ? 2600 : 0));
  await replaceWith(page, 0, tif(tiff16(em, W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-iXon888_f4_Phase.tif'));
  // was: "display range 300–2600 (native values) kept", nothing more
  expect(await shownToast(page)).toMatch(/100 % of the new file’s pixels are above White \(2600\) — it reads 2800–7600, so the kept range saturates it/);
  expect(await complianceRow(page, /^\W*Adjustment sanity/)).toMatch(/display range saturates the picture — A: 100 % of pixels at or above White \(2600; the file reads 2800–7600\)/);
  expect(errors).toEqual([]);
});

test('phage6-15 / phage6-10: one sentence about the new picture’s own bar, and the old rulers removed in one click', async ({ page }) => {
  const errors = await loadApp(page);
  const tem = async (barPx, seed) => page.evaluate(([barPx, seed]) => { const W = 1024, H = 800, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgb(70,70,70)';
    for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(100 + i * 140, 120 + (seed * 53 + i * 71) % 400, 22, 0, 7); x.fill(); }
    x.fillStyle = '#000'; x.fillRect(0, H - 64, W, 64); x.fillStyle = '#fff'; x.fillRect(W - 60 - barPx, H - 30, barPx, 7);
    return c.toDataURL('image/png').split(',')[1]; }, [barPx, seed]);
  const png = (b64, name) => ({ name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await dropFiles(page, [png(await tem(323, 1), 'Talos_A.png')]);
  const bar = await page.evaluate(() => { const b = _findBurnedBar(images[0].img); applyScaleDetect(0, b.px, 0.2, { bar: b, keep: true });
    // two rulers on the picture
    for (let k = 0; k < 2; k++) annotations.push({ type: 'ruler', x1: 100 + k * 50, y1: 100, x2: 200 + k * 50, y2: 100, rulerPanel: images[0].id, color: '#ff8800' });
    _staleMeasurements; render(); return b.px; });
  expect(bar).toBeGreaterThan(300);
  await replaceWith(page, 0, png(await tem(374, 2), 'Talos_B.png'));
  const t = await shownToast(page);
  expect(t).toMatch(/the new picture has a 374 px bar/);
  // was: also "the old image’s burned-in scale bar is not in this one"
  expect(t).not.toMatch(/not in this one/);
  expect(await page.evaluate(() => annotations.filter(a => a.type === 'ruler' && a.rulerStale).length)).toBe(2);
  // Measurements row › Remove the old rulers; the other annotations stay
  await page.evaluate(() => { annotations.push({ type: 'text', text: 'KP07', x: 10, y: 10 }); checkCompliance(); });
  await page.locator('#info-modal-bg').getByRole('button', { name: 'Remove the old rulers' }).click();
  expect(await page.evaluate(() => [annotations.filter(a => a.type === 'ruler').length, annotations.filter(a => a.type === 'text').length])).toEqual([0, 1]);
  expect(await shownToast(page)).toMatch(/2 rulers drawn on the old picture removed/);
  expect(errors).toEqual([]);
});

test('fluor6-04: an inset’s pixel size is described as its parent’s (read from ImageJ metadata), and its history starts from the parent’s first file', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 128, H = 128;
  await dropFiles(page, [tif(tiff16(rods(W, H, 1), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-ORCA_f1_Phase.tif')]);
  await page.evaluate(() => { selectedPanel = 0; addLinkedInset(0.1, 0.1, 0.4, 0.4); render(); });
  // ⇄ Replace the parent with the EMCCD file (another size, its own 0.16 µm/px)
  await replaceWith(page, 0, tif(tiff16(rods(64, 64, 2), 64, 64, ij(Buffer.from('\\u00B5m', 'latin1')), 1 / 0.16), 'C1-iXon_f3_Phase.tif'));
  const r = await page.evaluate(() => { render(); const ins = images.find(im => im.insetOf != null), J = _rtText(formatLabel(ins.label));
    const hist = _panelHistoryText(); const i = hist.indexOf(`── ${J} ──`), j = hist.indexOf('\n── ', i + 5);
    return { J, methods: generateMethodsParagraph(), block: hist.slice(i, j < 0 ? undefined : j), um: ins.umPerPx }; });
  expect(r.um).toBe(0.16);
  // was: "set by hand for panel B (0.16 µm per pixel)"
  expect(r.methods).not.toMatch(new RegExp(`set by hand for panel ${r.J}`));
  expect(r.methods).toMatch(/read from ImageJ metadata for panels A and B/);
  // was: "import: file=C1-iXon_f3_Phase.tif" and "calibrate: … source=set by hand"
  expect(r.block).toMatch(/import: file=C1-ORCA_f1_Phase\.tif/);
  expect(r.block).toMatch(/parentReplaced: from=C1-ORCA_f1_Phase\.tif, to=C1-iXon_f3_Phase\.tif/);
  expect(r.block).not.toMatch(/source=set by hand/);
  expect(errors).toEqual([]);
});

test('fluor6-09: Auto-channels calls a _Phase file Phase (not BF) and keeps FM4-64 by its own name; a phase panel syncs with an OME Phase channel', async ({ page }) => {
  const errors = await loadApp(page);
  const W = 64, H = 64;
  await dropFiles(page, [
    tif(tiff16(rods(W, H, 1), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-MG1655_ftsZ-mNG_untreated_100x_ORCA_f1_Phase.tif'),
    tif(tiff16(rods(W, H, 2), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C2-MG1655_ftsZ-mNG_untreated_100x_ORCA_f1_mNeonGreen.tif'),
    tif(tiff16(rods(W, H, 3), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C3-MG1655_ftsZ-mNG_untreated_100x_ORCA_f1_FM4-64.tif'),
    tif(tiff16(rods(W, H, 4), W, H, ij(Buffer.from('micron')), 1 / 0.065), 'cells_DIC.tif')]);
  await page.evaluate(() => { autoDetectChannels(); renderImgList(); });
  const chips = await page.locator('#img-list .f-chan-chip').allTextContents();
  // was: BF, mNeonGreen, Membrane, BF
  expect(chips).toEqual(['Phase', 'mNeonGreen', 'FM4-64', 'DIC']);
  expect(await page.evaluate(() => [images[0].grayscale, images[2].lut, images[3].grayscale])).toEqual([true, 'magenta', true]);
  // the same name as an OME-TIFF's Phase channel
  expect(await page.evaluate(() => _chanLabel(images[0]))).toBe('Phase');
  expect(errors).toEqual([]);
});

// Pages of one OME time-lapse as the decoder commits them: (C, T) pages with their DeltaT.
async function omePages(page, frames) {
  await page.evaluate(async (frames) => {
    const mk = (g) => { const c = document.createElement('canvas'); c.width = 48; c.height = 48; const x = c.getContext('2d');
      x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, 0, 48, 48); x.fillStyle = '#fff'; x.fillRect(4 + g % 30, 10, 8, 4); return c.toDataURL('image/png'); };
    let p = 0;
    for (let t = 0; t < frames; t++) for (const [ch, lut] of [['Phase', null], ['mNeonGreen', 'green']]) {
      p++; const src = mk(40 + p * 9);
      await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, 'MG1655_ftsZ-mNG_timelapse_100x_ORCA_pos03.ome.tif',
        null, { umPerPx: 0.065, source: 'OME-TIFF', page: p, pages: frames * 2, deltaT: t * 1200, timeSource: 'OME-TIFF DeltaT', chan: { name: ch, lut } }); res(); }; img.src = src; });
    }
    render();
  }, frames);
}

test('fluor6-07: each OME page’s row says its page and time; Auto-channels does not call time points duplicates', async ({ page }) => {
  const errors = await loadApp(page);
  await omePages(page, 3);
  await page.evaluate(() => renderImgList());
  const pages = await page.locator('#img-list .f-page').allTextContents();
  expect(pages).toEqual(['p 1/6 · t 0 s', 'p 2/6 · t 0 s', 'p 3/6 · t 20 min', 'p 4/6 · t 20 min', 'p 5/6 · t 40 min', 'p 6/6 · t 40 min']);
  await page.evaluate(() => autoDetectChannels());
  // was: "check: A and C and E both Phase; B and D and F both mNeonGreen in the same field"
  expect(await shownToast(page)).not.toMatch(/both Phase/);
  expect(errors).toEqual([]);
});

test('fluor6-05: merges of time-lapse pages keep their page, the caption gives each frame its time, and Methods says it is a time-lapse', async ({ page }) => {
  const errors = await loadApp(page);
  await omePages(page, 2);
  // ⊕ Merge each time point's two pages, then ⏱ Tag from acquisition time
  await page.evaluate(() => {
    for (const pair of [[1, 2], [3, 4]]) { renderImgList(); const ids = images.map((im, i) => im && !im.excluded && !(im.channels || []).length && pair.includes(im.srcPage) ? i : -1).filter(i => i >= 0);
      document.querySelectorAll('#img-list .panel-pick').forEach(c => { c.checked = ids.includes(+c.dataset.pick); }); mergeTickedPanels(); }
    render(); tagPanelsFromAcquisition(); render(); });
  const r = await page.evaluate(() => { const M = _figurePanels().filter(im => (im.channels || []).length);
    const hist = _panelHistoryText();
    return { names: M.map(im => { const L = _rtText(formatLabel(im.label)); const m = hist.match(new RegExp(`── ${L} ── \\(source: ([^\\n]*)\\)`)); return m && m[1]; }), tags: M.map(im => im.tag), cap: _captionText(), methods: generateMethodsParagraph(), letters: M.map(im => _rtText(formatLabel(im.label))) }; });
  // was: "(source: …pos03.ome.tif)" with no page
  expect(r.names).toEqual(['MG1655_ftsZ-mNG_timelapse_100x_ORCA_pos03.ome.tif (page 1 of 4)', 'MG1655_ftsZ-mNG_timelapse_100x_ORCA_pos03.ome.tif (page 3 of 4)']);
  expect(r.tags).toEqual(['0 min', '20 min']);
  // was: two identical "(E) Merge of Phase (grey) and mNeonGreen (green)." sentences
  expect(r.cap).toMatch(new RegExp(`\\(${r.letters[1]}\\) Merge of [^.]*, 20 min`));
  expect(r.methods).toMatch(new RegExp(`Panels ${r.letters[0]} and ${r.letters[1]} are frames of a time-lapse at 0 min and 20 min after the first \\(times from the files’ OME-TIFF DeltaT metadata\\)`));
  expect(errors).toEqual([]);
});

test('fluor6-18: the deep audit leaves hidden sources out, and Exposure analysis leaves charts out', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 120; c.height = 120; const x = c.getContext('2d');
    for (let i = 0; i < 400; i++) { x.fillStyle = `hsl(${i * 37 % 360},60%,${30 + i % 40}%)`; x.fillRect((i * 13) % 120, (i * 29) % 120, 9, 9); }
    const src = c.toDataURL('image/png');
    for (const n of ['field.png', 'field_copy.png']) await new Promise(res => { const img = new Image(); img.onload = () => { _commitImage(img, src, n); res(); }; img.src = src; });
    images[1].excluded = true;           // the hidden source a panel was made from
    addChartElement('line'); closeChartModal(); render();
  });
  const audit = await page.evaluate(() => { runAdvancedConsistency(); const m = [...document.querySelectorAll('.modal-bg.open')].pop(); const t = m ? m.textContent : ''; if (m) m.remove(); return t; });
  // was: "A and B are 100.0% identical — confirm these are different acquisitions"
  expect(audit).not.toMatch(/identical — confirm these are different acquisitions/);
  const expo = await page.evaluate(() => { runExposureAnalysis(); const m = [...document.querySelectorAll('.modal-bg.open')].pop(); const t = m ? m.textContent : ''; if (m) m.remove(); return t; });
  const chartL = await page.evaluate(() => images.find(im => im.type === 'chart').label);
  // was: the chart's white ground "Overexposed … clipped to white"
  expect(expo).not.toMatch(new RegExp(`Panel ${chartL}\\b`));
  expect(errors).toEqual([]);
});

test('freeform6-17 / freeform6-11: a freeform picture’s default bar fits its field; Auto contrast (shown in freeform) draws a readable bar on a dark picture', async ({ page }) => {
  const errors = await loadApp(page);
  await page.evaluate(() => { document.getElementById('layout-mode').value = 'freeform'; setLayoutMode('freeform'); });
  // a dark 2000 px tile scan at 0.65 µm/px
  const dark = new Uint16Array(2000 * 400).fill(300); for (let i = 0; i < dark.length; i += 997) dark[i] = 60000;
  const b = tiff16(dark, 2000, 400, ij(Buffer.from('micron')), 1 / 0.65).toString('base64');
  await page.evaluate(async (b64) => { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    await addFiles([new File([u], 'tile_scan_DAPI.tif', { type: 'image/tiff' })]); }, b);
  await page.waitForFunction(() => freeformElements.some(e => e && e.type === 'image' && (e._imgEl || e.img)));
  const el = await page.evaluate(() => { const e = freeformElements.find(e => e.type === 'image'); render(); return { sbUm: e.sbUm, unit: e.sbUnit, skip: e._sbSkip, w: e.w }; });
  // was: 10 µm (1.3 px on its box), not drawn
  expect(el.skip).toBeFalsy();
  expect(el.sbUm).toBeGreaterThanOrEqual(100);
  // a poster theme's black bar colour; Auto contrast is offered and draws white
  await page.evaluate(() => { sv('sb-color', '#000000'); });
  await expect(page.locator('#sb-auto-color')).toBeVisible();
  await page.locator('#sb-auto-color').check();
  const ink = await page.evaluate(() => { const e = freeformElements.find(e => e.type === 'image'); const f = _ffFurniture(e); return [f.sb.color, f.sbText && f.sbText.fill]; });
  expect(ink).toEqual(['#ffffff', '#ffffff']);
  expect(errors).toEqual([]);
});

test('phage6-14 guard: “Draw FigureLab’s bar instead” never crops a bar drawn straight on the picture, nor a panel with a linked inset', async ({ page }) => {
  const errors = await loadApp(page);
  // a bar on busy tissue (no box behind it), and the scanner bar of a panel with an inset
  const busy = await page.evaluate(() => { const W = 3072, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = 'rgb(226,150,190)'; x.fillRect(0, 0, W, H); let s = 3; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    x.fillStyle = 'rgb(110,60,140)'; for (let k = 0; k < 4000; k++) { x.beginPath(); x.arc(rnd() * W, rnd() * H, 5, 0, 7); x.fill(); }
    x.fillStyle = '#000'; x.fillRect(100, H - 110, 566, 17); x.font = '52px Arial'; x.textAlign = 'center'; x.fillText('250 µm', 383, H - 128);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
  const { b64 } = await scannerJpeg(page, { W: 6144, H: 1400, side: 40, below: 34 });
  await dropFiles(page, [jpg(busy, 'HE_busy.jpg'), jpg(b64, 'HE_box.jpg')]);
  await page.evaluate(() => { for (const i of [0, 1]) { const b = _findBurnedBar(images[i].img); applyScaleDetect(i, b.px, 250, { bar: b, keep: true }); }
    selectedPanel = 1; addLinkedInset(0.1, 0.1, 0.3, 0.3); render();
    _ckDrawOwnBars([0, 1].map(i => ({ im: images[i], idx: i, label: _rtText(formatLabel(images[i].label)) }))); });
  expect(await page.evaluate(() => [images[0].cropB || 0, images[1].cropB || 0])).toEqual([0, 0]);
  expect(await shownToast(page)).toMatch(/the image’s own bar is still in the picture of A and B/);
  // both are then named on Scale bar drawn
  expect(await complianceRow(page, /^\W*Scale bar drawn/)).toMatch(/two scale bars on A and B/);
  expect(errors).toEqual([]);
});

test('fluor6-03 guard: an untouched range never reads as saturating; a merge and its inset are checked through the base’s samples', async ({ page }) => {
  const errors = await loadApp(page);
  // 40 % of the pixels at the file's own maximum, levels untouched
  const W = 128, H = 128, px = rods(W, H, 5); for (let i = 0; i < px.length * 0.4; i++) px[i] = 9000;
  await dropFiles(page, [tif(tiff16(px, W, H, ij(Buffer.from('micron')), 1 / 0.065), 'C1-sat_Phase.tif')]);
  expect(await complianceRow(page, /^\W*Adjustment sanity/)).toMatch(/Within normal range/);
  await page.evaluate(() => { images.length = 0; render(); });
  // a merge whose base range is then set far below the file: the merge and its inset are named
  const mi = await mergedField(page, 128, 128, 1, 0.065);
  await page.evaluate((m) => { _setLevelNative(images[m], 'white', 350); _setLevelNative(images[m], 'black', 100); selectedPanel = m; addLinkedInset(0.1, 0.1, 0.4, 0.4); render(); }, mi);
  const row = await complianceRow(page, /^\W*Adjustment sanity/);
  const L = await page.evaluate((m) => [_rtText(formatLabel(images[m].label)), _rtText(formatLabel(images.find(im => im.insetOf != null).label))], mi);
  expect(row).toMatch(new RegExp(`display range saturates the picture — ${L[0]}: \\d+ % of pixels at or above White`));
  expect(row).toMatch(new RegExp(`; ${L[1]}: \\d+ % of pixels at or above White`));
  expect(errors).toEqual([]);
});
