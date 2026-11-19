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
