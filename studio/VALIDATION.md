# Phase 1 validation — 2026-12-22

Tested the checked-in browser bundle with headless Chromium using software
WebGL 2/SwiftShader, not a physical GPU or iPad.

## Passing end-to-end checks

- Landing link launches real Studio canvas and three independently selectable
  geometric objects; numeric transform undo/redo; material change/reset;
  camera mode switch; shape creation, deletion, undo.
- Small real public Khronos Box GLB, three.js slotted disk STL, local generated
  triangle OBJ, and PDB 1CRN (crambin, a plant protein) imported without errors.
  The PDB screenshot is a coordinate-only illustrative sphere view, not a
  validated molecular model.
- External URL in GLTF rejected before it was requested. A genuine Khronos Box GLB reconstructed with an embedded buffer imported successfully as GLTF.
- A DataTransfer drag/drop event imported a real OBJ; drag orbit and lowering key light each produced changed screenshots of the canvas.
- Transparent PNG decoded at 1200 × 1247, alpha ranged from 0 to 255.
  Opaque PNG alpha = 255 throughout. Existing FigureLab composer loaded the
  transparent PNG and displayed it in one panel.
- iPad-width Chromium touch emulation 1024 × 1366 and 768 × 1024: no horizontal
  overflow; portrait layout stacks viewport above inspector and scene.
- Direct local file launch works. Studio network check: zero external requests.
  The unchanged root landing page itself requested pre-existing Google Fonts
  before navigating to Studio, so the Studio assertion excludes that page.
- Zero uncaught Studio page errors in all tested cases.

## Reproduce

Install Python Playwright and Pillow; install Chromium with
`python -m playwright install chromium`. Use these exact test fixture sources
(download into a temporary directory, not included in the repo):

- `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Box/glTF-Binary/Box.glb`
- `https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/stl/ascii/slotted_disk.stl`
- `https://files.rcsb.org/download/1CRN.pdb` (benign plant protein; original deposited coordinates)

Use the corresponding basenames. Review source provenance/license before
redistribution. The tests generate their own minimal OBJ and rejected GLTF.

From repository root:
```sh
python -m http.server 8049 --bind 127.0.0.1
# In another terminal:
STUDIO_FIXTURES=/path/to/fixtures STUDIO_RESULTS=/path/to/results python studio/tests/phase1.py
STUDIO_FIXTURES=/path/to/fixtures python studio/tests/additional.py
# Optional: CHROMIUM_EXECUTABLE=/path/to/chromium
```

Full suite of existing FigureLab browser tests, physical devices, Safari/WebKit,
Firefox, GLTF texture compatibility and advanced compression,
memory-pressure/load and long-duration performance are not claimed as tested
here. The original editor HTML, service worker, and existing tests are unchanged.
