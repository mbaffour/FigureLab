# FigureLab 3D Studio — Phase 1 development preview

A local-first, browser-based 3D viewport and image-rendering workspace. Accessible
from the FigureLab landing page or directly at `studio/index.html` after extracting
the repository. Requires WebGL 2; no Blender install, account or server needed.
Existing `figure_lab.html` and its figure, plotting, export and project-state
paths are unchanged. This preview does not deploy itself.

## Architecture audit

At base commit c31c7b1, FigureLab is a ~3.5 MB self-contained classic HTML app,
with an independent static front page, network-first optional root service worker,
and an extensive Playwright test suite. The composer accepts PNG through its
existing file picker. A separate classic-script bundle is a better Phase 1 boundary
than adding a large engine or shared mutable state inside the existing editor.
The bundle is committed and locally loaded, not fetched from a CDN; Three.js
0.180.0 (MIT license included) handles WebGL, orbit controls, geometry and file
parsing. The existing app keeps its own dependency-free/offline behavior.
Direct opening of the studio HTML works without a web server. For serving the
repository locally, run `python -m http.server` at repository root and navigate to
`/studio/`. To rebuild the checked-in bundle, install the exact versions in
`studio/package.json` using npm, then run `npm run build`.

## Implemented

- Real WebGL viewport; drag/touch orbit, scroll/pinch zoom, pan, camera framing,
  perspective/orthographic switch, optional grid; render-on-change.
- Scene list, selection, add illustrative solids, delete/clear, numeric position,
  rotation and scale, visibility, editable name. Undo/redo (30 scene edits, not
  camera/view or lighting). No automatic modification of source files.
- Color override, opacity, roughness for compatible mesh materials; reset to
  original; key/fill light and background controls.
- File chooser and viewport drag/drop: OBJ (geometry, no MTL), STL, GLB and
  embedded/uncompressed GLTF. PDB supports generic atom-coordinate preview:
  first model only; fixed-size element-colored spheres, no bond inference,
  biological assembly or structural analysis. Spatial units are imported as-is;
  each imported object centered for illustration. Not a quantitative molecular
  measurement or validated scientific representation.
- Render actual PNG at chosen pixel width (256–3072, maximum height 4096),
  matched viewport aspect, transparent or opaque background; viewport grid and
  selection helper omitted. Download and import with the existing FigureLab
  image picker. This does not automatically insert a panel into another tab.
  DPI metadata is intentionally not claimed.
- Browser-local model processing; max 25 MiB file and 1m rendered vertices
  per mesh, 3500 atoms per PDB; external GLTF references blocked. No session
  persistence, no project-save format yet.

## Architecture decisions and next phases

| Option | Role | Decision |
|---|---|---|
| [Three.js](https://threejs.org/docs/) | Responsive WebGL editor, static hosting | Phase 1 shipped here, no runtime network |
| [Blender Python API](https://docs.blender.org/api/current/) | Generate/modify scene, Cycles/Eevee render | Phase 2 investigate a transparent portable scene description plus explicitly run Python script |
| Local companion | Browser-to-native rendering | Optional later; bind to loopback only, explicit launch/consent, strict origin/token/size controls, no arbitrary code execution endpoints |
| Server rendering | Render without native Blender | Later optional deployment only; explicit upload permission and cost/security review needed |
| [Mol*](https://molstar.org/viewer-docs/) | Established structure parsing/display | Evaluate maintained local embedding for later comprehensive PDB/mmCIF representations, respecting provenance |
| [Molecular Nodes](https://www.molecularnodes.org/) | Blender-oriented scientific rendering workflows | Evaluate for compatible local scientific assets and reproducible rendering; not integrated yet |

No Blender process is running as part of this prototype, and no button claims
otherwise. Blender API [background rendering](https://docs.blender.org/api/5.0/info_tips_and_tricks.html)
is a future route; an inspectable scene schema and an explicit local script are
preferable to prematurely introducing a companion service. A server should not
be needed for ordinary 3D work.

Not implemented: Blender integration, mmCIF and full protein representations,
scientific asset library, measurement and annotation systems, animation, AI scene
generation, print DPI, additional export formats, session persistence, or direct
cross-tab compositor insertion. Each needs separate implementation, validation
and scientific provenance. Illustrative assets must never be confused with
experimental structures.

## Known limits and testing

This is an early preview, not a production release. Physical iPad/Safari, large
texture sets, GPU diversity, sustained battery/performance, malformed file
stress beyond the recorded cases, and exhaustive existing FigureLab suite
have not been verified. The existing compositor's source is unchanged.
See `VALIDATION.md` for exact tests and reproducibility notes.
