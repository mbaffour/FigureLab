# Issues found while verifying the user guides

Each guide in `docs/guides/` was followed step by step on this build by its script in this folder. Where a step did not work as the fixers' notes said, or was hard to find, the guide describes the way it actually works and the problem is listed here, for the next round of fixes.

Severity: **blocker** (the task cannot be done), **hard** (it can, but most people would not find the way), **annoying** (works with a workaround the guide states), **polish** (cosmetic or wording).

**Round 6 (27 December 2026).** After the six round-6 fixer groups, the three new features (curve fits and ELISA, row and column labels, PDF font embedding), the review fixes and the five gel tools of pull request 8, every guide was brought up to date and every script run again (11 scripts). Each of the 15 issues still open after round 5 was re-checked: **9 fixed, 6 still open** (3 of those partly fixed). Each entry now starts with a round-6 status and its evidence. Writing the round-6 guides added **30 new entries**, one line each, under [New in round 6](#new-in-round-6): what the round-6 fixers and the review left partly done or not done, the limits of the three new features, and problems met while replaying the new steps. An independent review of the five gel tools was running while these guides were written; its findings (what lane edits and Rf anchors do to a pairing or a linked chart) were tracked there and are not counted here.

**After the gel review (27 December 2026).** The review confirmed 23 defects in the five gel tools; all were fixed, with a test each (`tests/rev-gel.spec.js`). Task 12 of the western-blot guide was then rewritten on the fixed build and replayed (`western-blot` G.1–G.12; the script is 66 steps, all passing). Of the 8 gel-tool entries below, **4 are fixed** and 4 are still open (one with new wording); each now starts with its status. The fixed tools' limits, and what was met while replaying them, add **12 entries**, listed last under [New in round 6](#new-in-round-6).

**After the gel follow-up (27 December 2026).** Three of the entries added after the gel review were fixed, with a test each (`tests/rev-gel2.spec.js`, gel2-01 to gel2-04): band boxes not keyed after **⇱ Pop out to free layout**, **⫼ Lanes & bands** opening on the panel picked before a click on a placed value or box, and **⬇ Replicate summary CSV** not being an undo step of its own. `western-blot` G.3, G.6 and G.12 replay them (the script is still 66 steps). Two entries were looked at and left, with the reason in each (a greyscale blot keyed by its file name; values touching on narrow lanes), and two limits of the first fix were added.

Open issues by severity after round 6 (still open + new):

| Severity | Still open | New | Open in all |
|---|---|---|---|
| blocker | 0 | 0 | 0 |
| hard | 0 | 0 | 0 |
| annoying | 1 | 9 | 10 |
| polish | 5 | 28 | 33 |

(New: 30 entries, less the 4 gel entries fixed after the review (1 annoying, 3 polish), plus the 12 added then (4 annoying, 8 polish), less the 3 fixed in the gel follow-up (2 annoying, 1 polish), plus the 2 added then (2 polish).)

**Round 5 (19 November 2026).** After the four round-5 fixer groups merged, every script was run again and each of the 12 issues still open after round 4 was re-checked: **4 fixed, 8 still open** (2 of those partly fixed). Each entry now starts with a round-5 status and its evidence. Verifying the round-5 guides found **7 new issues**, listed first under [New in round 5](#new-in-round-5). Several round-5 tester findings that had no entry here were also confirmed fixed by a guide step: a reopened session that regrew the key's margin (`journal-submission` 7.2, `tips`), a replaced micrograph that kept a pixel size measured on the old one (`journal-submission` 9.3, `phage-and-microbiology`), exported package panels missed by the reuse check (`journal-submission` 9.6), and an RGB photo given a greyscale key row by its file name (`journal-submission` 9.5). The guides no longer give workarounds for the fixed ones.

Open issues by severity after round 5 (still open + new):

| Severity | Still open | New | Open in all |
|---|---|---|---|
| blocker | 0 | 0 | 0 |
| hard | 0 | 0 | 0 |
| annoying | 3 | 1 | 4 |
| polish | 5 | 6 | 11 |

**Round 4 (17 November 2026).** After the four round-4 fixer groups merged, every script was run again and each of the 18 issues still open after round 3 was re-checked: **9 fixed, 9 still open** (2 of those partly fixed). Each entry now starts with a round-4 status and its evidence. Verifying the round-4 guides found **3 new issues**, listed first under [New in round 4](#new-in-round-4). The guides no longer give workarounds for the fixed ones.

Open issues by severity after round 4 (still open + new):

| Severity | Still open | New | Open in all |
|---|---|---|---|
| blocker | 0 | 0 | 0 |
| hard | 0 | 0 | 0 |
| annoying | 4 | 1 | 5 |
| polish | 5 | 2 | 7 |

**Round 3 (16 November 2026).** After the five round-3 fixer groups merged, every script was run again and each of the 20 issues still open after round 2 was re-checked: **11 fixed, 9 still open**. Each of those entries now starts with a round-3 status and its evidence. Verifying the round-3 guides found **9 new issues**, listed first under [New in round 3](#new-in-round-3). The guides no longer give workarounds for the fixed ones.

Open issues by severity after round 3 (still open + new):

| Severity | Still open | New | Open in all |
|---|---|---|---|
| blocker | 0 | 0 | 0 |
| hard | 0 | 0 | 0 |
| annoying | 3 | 3 | 6 |
| polish | 6 | 6 | 12 |

**Round 2 (16 November 2026).** After the five round-2 fixer groups merged, every script was run again and each of the 44 issues logged with the guides was re-checked: **33 fixed, 11 still open**. Verifying the round-2 guides found **9 new issues** (under [New in round 2](#new-in-round-2)). After round 2 the open issues were 6 annoying and 14 polish.

The first verification logged 1 hard, 18 annoying and 25 polish issues.

Sections: [New in round 6](#new-in-round-6) · [New in round 5](#new-in-round-5) · [New in round 4](#new-in-round-4) · [New in round 3](#new-in-round-3) · [New in round 2](#new-in-round-2) · [Across guides](#across-guides) · [Western blot](#western-blot) · [Fluorescence](#fluorescence) · [Phage and microbiology](#phage-and-microbiology) · [Charts](#charts) · [Journal submission](#journal-submission) · [Freeform](#freeform)

## New in round 6

One line each: severity, area, what is still open. Entries with a step name were met while replaying that step; the others come from the round-6 fixers' and the review's own lists of what they left partly done or not done, and from the stated limits of the three new features.

- **annoying** · fluorescence — **≡ Sync by channel** still copies a display range across fields from different cameras (fluor6-03); the guide says to set that row's ranges by hand.
- **annoying** · fluorescence — There is no merge per time point for a multi-page time-lapse (fluor6-07): each frame's channels are merged by hand.
- **annoying** · freeform — Drawn marks cannot be grouped into one object or panel (freeform6-06); a flow diagram's boxes are moved together only by selecting them all.
- **annoying** · charts — A chart squeezed in its cell is warned about in the Chart dialog, but only the compliance check's **Chart room** button gives it room (charts4-05, partly fixed).
- **annoying** · journal submission — A letter case chosen by hand is not saved in the session file, so after a reload a change of journal no longer gives "your upper-case letters A B C again" (rev6-08, partly fixed).
- **annoying** · phage, row and column labels — Superscripts print at 70 % of the text size: under Nature's 7 pt a dilution exponent is 4.9 pt and **Text size** fails (the guide says to write exponents at full size or tell the journal).
- **fixed after the gel review** (was annoying) · western blot, gel tools — **⟂ Check linear range** showed its result on the toast only. It now stays in the dialog ("⚠ Linear range — …"), the CSV ("# Linear range (dilution series): …") and Methods (`western-blot` G.7); the caption and the compliance report are a new entry below.
- **annoying** · journal submission, PDF fonts — The compliance **Font** row, which says which faces will be embedded, appears only when a journal is chosen.
- **polish** · layout — With the key in free space at a journal's fixed width, the key is not moved to **Below** by itself when that would print the panels larger (newcomer5-01, partly fixed).
- **polish** · charts, gene maps — Gene-map feature colours can repeat a chart's sample colours; the **Legend key colours** row flags it, but nothing keeps them apart.
- **polish** · export — The SVG's font list still puts Helvetica Neue first when the figure's font is Helvetica.
- **polish** · freeform — **Auto contrast** in freeform reads a picture's unadjusted pixels, so a picture darkened with Black pt / White pt can get the wrong ink.
- **polish** · freeform — Automatic magnified insets stack on one another when no corner of the picture is free (rev6-10, partly fixed).
- **polish** · charts, import — A BMG MARS export with several blocks is read for its first block only, and the layout was built from an imitation file, not a published one.
- **polish** · charts, curve fits — The EC50 drop line is explained in the caption but has no row in the legend key.
- **polish** · charts, curve fits — Fits are 4PL, unweighted, with no test between two EC50s and no profile-likelihood intervals; `charts.md` Task 9 says so.
- **polish** · phage, row and column labels — The grid is even (one row height, one column width) and its edges are dragged in the dialog, not on the figure.
- **polish** · phage, row and column labels — The Methods paragraph does not mention row and column names.
- **polish** · export, PDF — Label chips are square in the PDF and rounded on the canvas.
- **polish** · journal submission, PDF fonts — A font restored with a reopened figure is labelled "(lab style)" in the font menu.
- **polish** · western blot, gel tools — still open after the gel review: setting or clearing the **Rf anchor** marks the analysis as hand-edited, and Methods then say "the result was then edited by hand" although no lane or band was touched (`western-blot` G.2).
- **fixed after the gel review** (was polish) · western blot, gel tools — **⬇ Replicate summary CSV** added nothing to Methods. Methods now say "Band volume relative to lane 2 is reported as mean ± SEM of n = 3 replicate blots (…)", and the submission package carries the file (`western-blot` G.6).
- **polish** · western blot, gel tools — still open after the gel review: the replicate CSV, its toast and the Methods sentence name the blots "Panel A", "Panel B", not by file or row label (`western-blot` G.6).
- **fixed after the gel review** (was polish) · western blot, gel tools — The linear-range toast read "lane Lane 7 fall ≥15% below the line". It now reads "lane 7 falls 30 % below the line through the lanes with less loaded" (`western-blot` G.7).
- **polish** · western blot, gel tools — still open after the gel review: **▣ Place values on bands** prints three decimals at 12 px, so values of neighbouring narrow lanes touch ("0.499" and "0.246"; `western-blot` G.3, and the guide's picture). Looked at in the gel follow-up and left: the app has no helper that moves figure marks apart, and none was written for this.
- **polish** · western blot, gel tools — still open after the gel review, with new wording: under a ratio the ladder's bands are counted as "4 bands left blank: 4 with no usable band at that position in the reference lane" in the placed-values toast; only under **estimated kDa** are they called "the ladder’s own bands" (`western-blot` G.3, G.8).
- **fixed after the gel review** (was polish) · western blot, gel tools — ＋ Add lane, ⊟ Split lane, ⊞ Merge with next and ✕ Delete lane gave no toast. Each now says what it did, which lanes it renumbered and what was dropped, or why it cannot act (`western-blot` G.4, G.11).
- **polish** · fluorescence — Methods name a time-lapse only when the times come from OME-TIFF DeltaT or an ImageJ frame interval; frames tagged from a TIFF DateTime get their time in the caption but no Methods sentence (`fluorescence` 21).
- **polish** · fluorescence — The caption writes "grayscale" for a grey panel ("(A) 0 min, grayscale.") and "greyscale" for a grey channel ("(D) Cy5 (greyscale).") (`fluorescence` 20, 21).
- **polish** · charts — A superscript that follows a digit keeps its caret in the plain spelling: `Foxp3^{KO}` is "Foxp3^(KO)" in the caption and source data, while `Il2ra^{Δ/Δ}` is "Il2raΔ/Δ" (`charts` R6.8).
- **fixed after the gel follow-up** (was annoying) · western blot, gel tools — A click on a value or band box placed on a strip selected that mark, not the panel, so <kbd>⌘K</kbd> `densitometry` (and the six new entries) opened **⫼ Lanes & bands** on the panel picked before. Selecting a mark tied to a panel now picks that panel (a panel picked afterwards wins), and the dialog's title is written from the panel it shows each time it is drawn: two blots, analyse A, **▭ Place lane/band boxes**, close, click strip B, click a band of strip A, <kbd>⌘K</kbd> `densitometry` open "⫼ Lanes & bands — panel A" (`western-blot` G.12; `tests/rev-gel2.spec.js` gel2-03).
- **annoying** · western blot, gel tools — Lane edits made by hand are not carried to a new crop, a replaced image, or a **↻ Re-detect** with a lane count typed in **Lanes**: the lanes are as detected and the toast names what was lost ("⚠ NOT carried over: lane edits made by hand (the lane at x 754–844 deleted) …"), and they are made again by hand (a typed lane count: `western-blot` G.5; a new crop: gel-04; a replaced image: read in the code, "as detected on the new image", not replayed).
- **annoying** · western blot, gel tools, test coverage — The gel tools are not tested in Firefox or WebKit, on 16-bit images, or with the total-protein and phospho/total loading modes after a lane edit (`western-blot` G.11 pairs a **Loading band(s)** control, in Chromium).
- **polish** · western blot, gel tools — A single band box resized or recoloured by hand is drawn again at its band, in its kind's colour, when the overlay updates; only a colour given to every box of a kind, a line width, a dragged value's offset and a deleted mark are kept (gel-05, gel-21).
- **polish** · western blot, gel tools, PowerPoint — Placed values keep their letter colour in a PowerPoint export but have no outline, so black letters over a dark band, or white over a light one, are harder to read there (gel-08).
- **polish** · western blot, gel tools — The letters of placed values are black or white for the blot as it was displayed when they were placed; after **Invert** they are not chosen again until the values are placed again (the compliance **Densitometry** row says "hard to read on it now"; gel-08).
- **polish** · western blot, gel tools — **⟂ Check linear range** tests a lane only against at least two lanes with less loaded, so the two least loaded lanes of a series are never called out of range, and a three-lane series tests its top lane only.
- **polish** · western blot, gel tools — The linear-range result is in the dialog, the CSV and Methods, but not in the caption or the compliance report (`western-blot` G.7).
- **fixed after the gel follow-up** (was annoying) · western blot, gel tools, freeform, legend key — Band boxes were drawn in freeform but not keyed there, and the caption and Methods said nothing of a popped-out blot's values and boxes. The key now lists every band box that is drawn, in either layout (rows, text, key file, key placed on the figure), and the caption and Methods describe a popped-out blot from the analysis of the panel it came from: after **Arrange › ⇱ Pop out to free layout › Pop out** the key still reads "Band region measured (yellow, box)." (`western-blot` G.3; `tests/rev-gel2.spec.js` gel2-01, gel2-02). What is left is a new entry below.
- **polish** · western blot, gel tools — A lane table is not re-mapped by a lane edit: "the lane table has 7 columns for 6 lanes now — it is spaced evenly until you match it (⊞ Lane table…)", and it is matched by hand (`western-blot` G.4).
- **fixed after the gel follow-up** (was polish) · western blot, gel tools — **⬇ Replicate summary CSV** was not an undo step of its own: **↶ Undo** of the step made just before it also took the Methods sentence and the package file, and the toast said only "Undo (7 left)". It is its own step now: **↶ Undo** right after it says "Undone: replicate summary (N left)" and leaves the step before it; a summary saved again unchanged adds no step (`western-blot` G.6; `tests/rev-gel2.spec.js` gel2-04).
- **polish** · legend key — A greyscale blot whose file name holds a channel word gets a key row: `GFP_blot_rep1.tif` is keyed "GFP (greyscale)." before and after its lane analysis (met while writing `western-blot` G.8, whose inputs were renamed; `journal-submission.md` says so now). Looked at in the gel follow-up and left: keying a grey picture by the one channel word in its file name is the rule the key was given on purpose (`tests/ux1-type.spec.js` newcomer-17, `a_GFP.tif` → "GFP (greyscale)."); type the blot's name in ⚙ › **Channel** to change the row.
- **polish** · western blot, gel tools, freeform — After **⇱ Pop out to free layout** the caption and Methods describe a blot's values and boxes only while the popped-out picture keeps the image and crop that were analysed (cropped again on the canvas, they say nothing, and the marks stay where they were); **⫼ Lanes & bands** opens on grid panels only ("Lane & band analysis works on grid panels — switch Layout to Grid"), and the compliance check has no **Densitometry** row in freeform.
- **polish** · western blot, gel tools — The values and boxes of a blot hidden from the grid (👁) stay drawn over its empty cell; the key lists the boxes, since they are drawn (`tests/rev-gel2.spec.js` gel2-02).

## New in round 5

Found while re-verifying the guides after the round-5 fixes.

### ⌘K `span` hides the warning that a panel has lost its cell
- **Status (round 6):** partly fixed, now polish — the warning shows ("1 panel (D) has no cell in the 2 × 2 grid and is not drawn — add rows or columns, or press ⊞ Fit grid to panels"), but D's "⚠ outside the grid" marker in Images still waits for the list to be redrawn (`tips`, span step).
- **What I tried:** clicked panel A in a full 2 × 2 grid, ⌘K `span`, typed Col span 2 (`tips`, round-5 span step).
- **What happened:** panel D lost its cell, but its "has no cell" toast never showed: ⌘K's own hint toast ("Panel A: Set Col span and Row span…") was still up, and the render skips the warning while a toast is showing. D's "⚠ outside the grid" marker in Images does not appear until the list is redrawn. The only sign is the status bar ("3 panel(s) · 1 not drawn (no cell)"). From the panel's ⚙ the toast does appear once the previous one has gone (`phage-and-microbiology` §4.1).
- **Severity:** annoying (the tips page points to the status bar)
- **Suggestion:** show the no-cell warning even over an information toast, and refresh the Images row markers on a span change.

### The stale-analysis note calls an unlettered strip "panel 2"
- **Status (round 6):** fixed — the note names it as the toasts do: "the other target, the ERK1/2 strip, has a different image now" (`western-blot` D.8).
- **What I tried:** a pERK1/2 strip divided by an unlettered total ERK1/2 strip (row label "ERK1/2"), then ⇄ Replace image… on the ERK strip (`western-blot` D.8).
- **What happened:** the chart dialog read "⚠ Linked to the densitometry of panel A, which has changed since: the other target's panel 2 has a different image now — …". "Panel 2" is the strip's place in the image list, shown nowhere. The toasts of the same step say "the ERK1/2 strip".
- **Severity:** polish
- **Suggestion:** name the strip as the toasts and compliance rows do (`formatLabel(lc.label)||li+1` near line 9654 of `figure_lab.html` is the likely place).

### An unmerged grey channel is captioned "Panel D", not by its channel
- **Status (round 6):** fixed — "(D) Cy5 (greyscale).", and "(D) MAP2 (greyscale)." once renamed (`fluorescence` 20).
- **What I tried:** four 16-bit files ending `_DAPI`, `_GCaMP6s`, `_mCherry` and `_Cy5`, 🎨 Auto-channels, then ✦ Generate Caption before any merge (`fluorescence` 20).
- **What happened:** "(D) Panel D." The coloured panels read "(B) GCaMP6s (green).", the chip and the key say Cy5, and Methods says "Panels … show Cy5 in greyscale". After Split fills its caption note it reads "(D) MAP2.".
- **Severity:** polish
- **Suggestion:** caption a grey panel by its channel name, as the coloured ones are ("(D) Cy5.").

### The log-axis floor is written two ways
- **Status (round 6):** fixed — the chart note and the caption both write "(10)" (`charts` R5.4).
- **What I tried:** a kill curve with a time point whose replicates are all 0, on log Y (`charts` R5.4).
- **What happened:** the note on the chart reads "○ 1 mean ≤ 0 drawn at the axis floor (10¹), open", while the caption says "(10)".
- **Severity:** polish
- **Suggestion:** write the floor value the same way in the chart note, caption and source data.

### The paper_style.json toast does not mention the font it saved
- **Status (round 6):** fixed — the toast now ends "… and the font, Arial (font_family)" (read in `figure_lab.html`; `charts` R5.11 checks the file, not the toast).
- **What I tried:** Look › Sample colours › ⬇ Save as paper_style.json under ASM (`charts` R5.11).
- **What happened:** the file holds `"font_family": "Arial"`, but the toast lists only "sample_palette and N shown-as names (sample_names)".
- **Severity:** polish
- **Suggestion:** add "and the font (Arial)" when it is written.

### The Scale bar drawn row calls an unlettered freeform picture "object (unlabelled)"
- **Status (round 6):** fixed — the row reads "unlettered picture “C2-HeLa_GFP.tif”" (`freeform` 2.7c).
- **What I tried:** a calibrated GFP picture at W 60 with Clip ◯, then ✓ Check journal compliance, before any 🔤 Relabel (`freeform` 2.7c).
- **What happened:** "✗ Scale bar drawn 1 scale bar(s) enabled but NOT drawn — object (unlabelled): its label “10 µm” is wider than the circle clip…". Freeform pictures arrive without letters, so the row does not say which picture.
- **Severity:** polish
- **Suggestion:** name an unlettered object by its file (`C2-HeLa_GFP.tif`), as other rows do for unlettered strips.

### A freeform gene map's labels overprint after a narrower printed width (not confirmed whether the check names it)
- **Status (round 6):** fixed — the **Text over text** row names the map and the height it needs ("needs H 232 px (now 160)") with a **Make the map taller** button (`tests/ux6-freeform.spec.js`, freeform5-02; described in `freeform.md` §11, not replayed by a guide step).
- **What I tried:** the freeform results figure with its 446 × 160 gene map (12 features), then Export › Printed width 183 → 89 mm (`freeform` W1c; seen in a failure screenshot of an earlier run of that step).
- **What happened:** the gene names ran into each other ("portal", "scaffold", "tape measure" drawn over one another). The part of the **Text size** row on screen did not mention it; whether another row names it was not checked.
- **Severity:** polish (freeform §11.2 says to raise the canvas H and enlarge the map box)
- **Suggestion:** give freeform gene-map labels rows, as grid gene maps now get, or name overprinting map labels in the Chart room or Text size row.

## New in round 4

Found while re-verifying the guides after the round-4 fixes.

### Typing a colour's own name under Channel names does not bring back a panel named on its own
- **Status (round 5):** fixed — `Membrane` typed under Channel names gives "DAPI (blue); GFP (green); Membrane (magenta)." and the caption reads "(C) Membrane (magenta)" again (`fluorescence` 11b).
- **What I tried:** the magenta channel named `Membrane` under **Export › Legend key › Channel names**; then one magenta panel's chip › `CellMask` (the toast says "this panel only"); then `Membrane` typed again in the magenta **Channel names** field, which read "CellMask / Membrane" (`fluorescence` 11b).
- **What happened:** nothing changed: the key still read "CellMask / Membrane (magenta)" and the panel kept CellMask. A different name typed there ("Cell membrane", in a scratch check) renamed every magenta panel, and `Membrane` typed in the panel's own chip brought it back.
- **Severity:** annoying (the fluorescence guide gives the chip way back)
- **Suggestion:** treat Enter in a Channel names field as "every panel of this colour takes this name", also when the name is the colour's current one.

### The legend key's place menu has no label on screen, while toasts call it "Where"
- **Status (round 5):** fixed — a visible "Where" label sits before the menu, and the place toast says "Choose another place in Export › Legend key › Where" (`journal-submission` 3.1; also `fluorescence` 14, `phage-and-microbiology` "Export › Legend key › Where › Below…", `tips`); choosing a place also ticks **Place the key on the figure**.
- **What I tried:** placing the key with the menu beside **Place the key on the figure** (`phage-and-microbiology` §11, `journal-submission` 3.1).
- **What happened:** the menu shows only its choice (Free space, Top right … Below); its name, "Where the key goes on the figure", is for screen readers only. The toasts say "Choose another place in Export › Legend key › Where". A round-4 tester looked for a "Where" label and did not find one.
- **Severity:** polish
- **Suggestion:** show a short "Where" label before the menu.

### A journal preset leaves a lane table between the text and heading sizes
- **Status (round 6):** still open — under ASM the dilution row still goes 13 → 31.0 px, 8.9 pt between the text (8 pt) and the headings (9.75 pt) (`phage-and-microbiology`, ⌘K `asm` step).
- **Status (round 5):** still open — the spot assay's dilution row still prints at 8.9 pt under ASM (text 8 pt, headings 9.75 pt) (`phage-and-microbiology`, "Check › ✓ Check journal compliance…").
- **What I tried:** the spot assay's dilution row (Col span 2) under ⌘K `asm`, then measured on the drawn figure (`phage-and-microbiology`, compliance step).
- **What happened:** the dilution row prints at 8.9 pt, while ASM's text is 8 pt and its headings 9.75 pt: the preset scales the lane table by the headings' factor (13 → 30.9 px) instead of giving it a size of the journal's. A round-4 tester measured 9.3 pt and 9.7 pt in another layout. Nothing fails, but the row does not match either size, and the guide used to say it took the journal's type size.
- **Severity:** polish
- **Suggestion:** set lane tables to the journal's text (or heading) size in points, as other text is, and say which in the toast.

## New in round 3

Found while re-verifying the guides after the round-3 fixes.

### A journal preset's toast says "printed width kept" for a width it has just set
- **Status (round 4):** fixed — "Nature preset applied — printed width 89 mm — the widest that keeps it within 170 mm tall…" (`quickstart` 4), "EMBO J preset applied — printed width 180 mm (EMBO J allows up to 180 mm)…" (`western-blot` 9.1), "PLOS ONE preset applied — printed width 173 mm…" (`journal-submission` 1.1); "kept at 173 mm" only when PLOS ONE is chosen again over its own width (1.2b).
- **What I tried:** a 2 × 2 figure with no printed width, then ⌘K `nature` (`quickstart` 4); PLOS ONE then ⌘K Journal: eLife (`journal-submission` 8.3); no width, then the export toast's **Choose the journal** › eLife (`fluorescence` 12b); ⌘K `embo` on the blot stack (`western-blot` 9.1).
- **What happened:** the Nature toast reads "Nature preset applied — printed width kept at 183 mm — Nature’s double column, 89 mm wide — the widest that keeps it within 170 mm tall…" while Export › Printed width is 89 mm. The others say "printed width kept at 183 mm" / "kept at 180 mm" for a width that was not set before. The preset's size step sets the journal's width first, so the rule step then finds it "kept".
- **Severity:** annoying (the quick start's first toast contradicts itself; the guides say which part to believe)
- **Suggestion:** compare with the width before the preset ran, and say "kept" only when it did not change.

### Narrowing the printed width drops a lane table under 5 pt although the toast says text keeps its size
- **Status (round 6):** fixed — at 87 mm under EMBO J the lane table keeps its point size and **Text size** passes; the **Lane tables to 7 pt** button is gone (`western-blot` 9.3).
- **Status (round 5):** still open — at 87 mm under EMBO J the lane table still prints at 4.3 pt and **Text size** fails ("lane labels “ΔphoA” 4.3 pt"); **Lane tables to 7 pt** still fixes it (`western-blot` 9.3).
- **Status (round 4):** still open — at 87 mm the lane table prints at 4.3 pt and **Text size** fails ("lane labels “ΔphoA” 4.3 pt"); **Lane tables to 7 pt** still fixes it (`western-blot` 9.3).
- **What I tried:** the blot stack under EMBO J at 180 mm, then Export › Printed width 87 mm (`western-blot` 9.2–9.3).
- **What happened:** the toast says "text keeps its point size, so it is 2.07× larger against the pictures", but the lane table now prints at 4.3 pt and **Text size** fails. Its **Lane tables to 7 pt** button fixes it.
- **Severity:** annoying (the western-blot guide gives the button)
- **Suggestion:** keep lane-table sizes in points across width changes, as other text is kept.

### Look › Label format is not counted as a change
- **Status (round 6):** still partly fixed — after an export, Label format A B C still leaves the **Export format** row at ✓ "exported as PDF (lossless) since the figure last changed" (`journal-submission`, ISSUES step).
- **Status (round 5):** still partly fixed — one Ctrl/⌘+Z undoes the label format alone (A B C back, Columns kept at 4), but after Label format a b c the **Export format** row still reads ✓ "exported as PDF (lossless) since the figure last changed" (`quickstart`, "ISSUES: after the export, Look › Label format a b c…").
- **Status (round 4):** partly fixed — one Ctrl/⌘+Z now undoes the label format alone (A B C back, Columns kept); but after Label format a b c the **Export format** row still reads "exported as PDF (lossless) since the figure last changed ✓" (`quickstart`, "ISSUES: after the export, Look › Label format…").
- **What I tried:** a Nature figure exported as TIFF, then Look › Label format A B C → a b c, then ✓ Check journal compliance; also Ctrl/⌘+Z after the change (checked with a scratch script, not a guide step).
- **What happened:** the **Export format** row still read "exported as TIFF since the figure last changed", although the file has capital letters. Ctrl/⌘+Z after the label-format change undid the previous change (Columns) together with it. The quick-start check uses a layout change instead.
- **Severity:** annoying (a stale export passes, the case round 3 fixed for other changes)
- **Suggestion:** record Label format (and any other control that only re-renders) as an undo step, so it counts as a change.

### A replace toast reads "… kept, but; …" with nothing after "but"
- **Status (round 4):** fixed — "crop and label kept, but display range 400–12000 (native values) cannot be kept…" (`fluorescence` 10.1), "place, crop, letter and settings kept; caption note kept…" (`freeform` R1), "crop and label kept, but its lane analysis is now out of date…" (`western-blot` 11.1).
- **What I tried:** ⇄ Replace image on a 16-bit panel with an 8-bit PNG (`fluorescence` 10.1); on a freeform picture with another shape (`freeform` R1); on a blot strip (`western-blot` 11.1).
- **What happened:** "crop and label kept, but; display range 400–12000 (native values) cannot be kept…", "place, crop and letter kept, but; caption note kept…".
- **Severity:** polish
- **Suggestion:** follow "but" with what was not kept, then list what was.

### MW labels keep their own size under a journal preset
- **Status (round 6):** fixed — under EMBO J at 87 mm the MW labels print at 7 pt with the other text (`western-blot` 9.3).
- **Status (round 5):** still open — under EMBO J at 87 mm the MW labels print at 9.3 pt while the other text is 7 pt (`western-blot` 9.3).
- **Status (round 4):** still open — under EMBO J at 87 mm, after **Lane tables to 7 pt**, the MW labels print at 9.3 pt while the other text is 7 pt (`western-blot` 9.3).
- **What I tried:** the blot figure under EMBO J and JBC (round-3 tester finding blot3-08; seen again on the `western-blot` journal step).
- **What happened:** MW labels print larger and bold (about 9–11 pt) while the other text is 7 pt; neither the preset nor **Lane tables to 7 pt** touches them.
- **Severity:** polish
- **Suggestion:** size MW labels with the figure's text size.

### paper_style.json does not carry shown-as names
- **Status (round 4):** fixed — the file holds `sample_names` ("…; sample_palette and 2 shown-as names (sample_names)") and 📄 Load lab style applies them: a new figure drew `dfliC` as Δ*fliC* again (`charts` S1, S4).
- **What I tried:** dfliC shown as Δ*fliC*, then Look › Sample colours › ⬇ Save as paper_style.json (`charts` S1).
- **What happened:** the file holds colours by data name only, so the shown-as names have to be typed again in the next figure (the charts guide says so).
- **Severity:** polish
- **Suggestion:** save the shown-as names and apply them on load.

### Compliance rows call an unlettered strip "?"
- **Status (round 4):** fixed — an unlettered strip is named by its file: "“2026-11-03_PhoB_ChemiDoc.tif”: 3 markers, above and below every analysed band ✓" (`western-blot` 9.3).
- **What I tried:** ✓ Check journal compliance on the blot stack, whose strips after the first have no letter (`western-blot` 9.3).
- **What happened:** the MW markers and densitometry rows read "?: 3 markers…" for those strips.
- **Severity:** polish
- **Suggestion:** name an unlettered panel by its tag or file, as the caption does.

### The densitometry chart toast mentions n.d. when no lane is n.d.
- **Status (round 5):** fixed — on the phospho/total test the toast ends "…(the largest band in reference lane 3). Linked — a re-analysis updates it. Panel D in the grid." (`western-blot` 3.7), and the 15-lane doublet toast has no n.d. (D.4); the first chart still names n.d. because lanes 4–5 are n.d. there (6.1).
- **Status (round 4):** still open — on the phospho/total test, where every lane has its band, the toast still ends "…a lane with no band there is n.d." (`western-blot` 3.7).
- **What I tried:** 📊 Chart these values on the replicate test blot, where every lane has the band (`western-blot` 7.1 set-up).
- **What happened:** the toast still says "a lane with no band there is n.d.".
- **Severity:** polish
- **Suggestion:** mention n.d. only when a lane is n.d., as the caption now does.

### A typed-by-hand chart is not marked in its Images row or ⚙ in a grid
- **Status (round 6):** still partly fixed — on the figure the chart reads "⚠ typed values · not linked to panel A" (`western-blot` 11.5); its row in Images and its ⚙ still carry no mark.
- **Status (round 5):** partly fixed — the chart on screen now reads "⚠ typed values · not linked to panel A" (`western-blot` 11.5); its row in Images and its ⚙ still say nothing (11.6).
- **Status (round 4):** still open — the chart, caption, compliance row and package say "typed by hand"; the chart’s row in Images and its ⚙ still do not (`western-blot` 11.6).
- **What I tried:** a densitometry chart with typed values in a grid figure (seen while writing `western-blot` §11, not a script step).
- **What happened:** the chart, caption, compliance row and package say "typed by hand"; the panel's row in Images and its ⚙ do not (the Props-bar note shows in freeform only).
- **Severity:** polish
- **Suggestion:** show the same note in the grid panel's ⚙.

## New in round 2

Found while re-verifying the guides after the round-2 fixes.

### A margin grown for the legend key never shrinks back
- **Status (round 3):** fixed — Where › Below after Free space gives the right margin back (247 → 16 px) (`phage-and-microbiology`, last step); in the journal run the bottom margin went back to 16 px when the key moved to the right edge (`journal-submission` 8.4).
- **What I tried:** on the full 5 × 2 phage grid, ticked Export › Place the key on the figure (Free space), then chose Where › Below. Also in the journal run: Free space, then Where › Right edge.
- **What happened:** Free space grew the right margin from 16 to 247 px; Below then grew the bottom margin to 224 px and the right margin stayed at 247. The figure keeps an empty strip, the panels shrink by about 13 %, and a span-2 chart's x ticks ran together. In the journal run the bottom margin stayed at 53 px after the key moved to the right edge.
- **Severity:** annoying (the guides say to set the margin back under Arrange › Margins, or to choose Where before ticking)
- **Suggestion:** remember which margin was grown for the key, and give it back when the key moves or is removed.

### A journal preset can turn a one-cell lane table into "…"
- **Status (round 3):** fixed — under ASM the eight dilution labels in one cell are real labels in the PDF, no "…"; they print at 2.8 pt, so **Text size** fails (✗, not ⚠) and offers **Widen D** (`phage-and-microbiology`, "ISSUES: the spot assay in one grid cell…").
- **What I tried:** the spot assay in one cell of a 4 × 2 grid, a dilution lane table at 13 px, then ⌘K `asm`.
- **What happened:** the preset scaled the table to 30.9 px and all eight labels were drawn as "…" (eight "…" strings in the PDF text). The compliance report shows only a Text size ⚠ for 'lane labels "…" 5.8 pt … drawn smaller than its table's size to fit'. In round 1 these labels were small but readable.
- **Severity:** annoying (a regression; the phage guide gives the spot assay Col span 2)
- **Suggestion:** shrink to fit before giving up a label, and fail the row (not ⚠) when any label is drawn as "…".

### Charting from a blot that is not yet in the linked chart adds a second chart
- **Status (round 6):** fixed — 📊 Chart these values in strip B's dialog updates the one chart: "Updated the linked chart (panel E)" (`western-blot` 6.1b).
- **Status (round 5):** still open — 📊 Chart these values in strip B's dialog still gives a second chart; Ctrl/⌘+Z takes it back, and charting from strip A's dialog updates the first (`western-blot` 6.1b).
- **Status (round 4):** still open — from blot B's own dialog a second chart is added; Ctrl/⌘+Z takes it back, and charting from strip A's dialog updates the first (`western-blot` 6.1b).
- **Status (round 3):** still open — charting from blot B's own dialog still adds a second chart; Ctrl/⌘+Z takes it back (`western-blot` 6.1b).
- **What I tried:** analysed blot B with no reference lane, charted from blot A (B was left out and named), then set B's reference lane and loading control and clicked 📊 Chart these values in B's own dialog.
- **What happened:** a second chart (panel F, with A and B) was added beside the first, which stays linked to A only. The first toast says pressing the button again updates the chart, which leads people to expect an update.
- **Severity:** annoying (the western-blot guide: Ctrl/⌘+Z, then chart from a blot already in the chart)
- **Suggestion:** when a linked chart with the same normalisation exists, update it from any blot's dialog.

### A shown-as name that equals another file's data name gives two colours under one swatch
- **Status (round 4):** fixed — `dfliC` shown as Δ*fliC* and the other file's `ΔfliC` are both drawn #cc79a7, and the key lists ΔfliC once (`charts`, "Troubleshooting: dfliC shown as Δ*fliC*…").
- **Status (round 3):** still open — dfliC shown as Δ*fliC* is drawn #cc79a7 and the other file's ΔfliC #e69f00, and the key lists ΔfliC twice; Sample colours shows one row "ΔfliC (dfliC, ΔfliC)" (`charts`, "Troubleshooting: dfliC shown as Δ*fliC* beside ΔfliC data").
- **What I tried:** chart A has `dfliC`, chart D's file says `ΔfliC`; in A, typed `Δ*fliC*` in the shown-as box for dfliC and clicked Apply.
- **What happened:** Look › Sample colours merges them into one row, "ΔfliC (dfliC, ΔfliC)", with one swatch, but the charts still draw two colours and the key lists "ΔfliC" twice. Setting the merged swatch recolours both; the key still lists it twice.
- **Severity:** annoying
- **Suggestion:** treat a shown-as name that matches another data name as the same sample, for colour and for the key.

### The caption calls a three-channel merge by one colour
- **Status (round 3):** fixed — "(D) Merge of DAPI (blue), GFP (green) and Membrane (magenta)." (`fluorescence` 15).
- **What I tried:** ✦ Generate Caption on the fluorescence figure (DAPI + GFP + Membrane merges).
- **What happened:** "(D) Merge (blue)" and "(I) Merge (blue)", and the same for the insets E and J.
- **Severity:** polish
- **Suggestion:** name a merge by its channels ("Merge of DAPI (blue), GFP (green) and Membrane (magenta)").

### The densitometry chart toast ends in a double full stop
- **Status (round 3):** fixed — no "n.d.." in the toast (`western-blot` 6.1).
- **What I tried:** 📊 Chart these values with nothing left out.
- **What happened:** the toast ends "a lane with no band there is n.d..".
- **Severity:** polish
- **Suggestion:** do not add a full stop after "n.d.".

### The caption of a replicate-column line chart lists the replicate columns as series
- **Status (round 3):** fixed — "(B) Line chart of OD₆₀₀ against Time (min) (series: MOI 0 and MOI_1)", no replicate columns (`charts` C1).
- **What I tried:** ✦ Generate Caption with a line chart from `MOI_0_r1, MOI_0_r2, … MOI_1_r3`, averaged into MOI_0 and MOI_1.
- **What happened:** "series: MOI_0_r1, MOI_0_r2, … MOI_1_r3".
- **Severity:** polish
- **Suggestion:** name the averaged series, with n.

### A small gene map's title is drawn over the upper row of feature labels
- **Status (round 4):** fixed — on the 446 × 160 freeform map the title "phiGuide_late" sits above the labels, clear of "scaf" and "tail tube" (`freeform`, "ISSUES (evidence): the 446 × 160 gene map", `shots/freeform-genemap.png`, and the 300 dpi PNG of 5.1, checked by eye).
- **Status (round 3):** still open — on the 446 × 160 freeform map "phiGuide_late" is still drawn over "scaf" and "tail tube" in the 300 dpi PNG (`freeform` 3.2). A span-3 map in the phage grid is clear (`img/phage-figure.png`).
- **What I tried:** a 446 × 160 px linear gene map in freeform (guide §5).
- **What happened:** the title "phiGuide_late" overlaps the labels "scaf" and "tail tube" (visible in `img/freeform-figure.png`).
- **Severity:** polish
- **Suggestion:** reserve the title's height before laying out the label rows.

### A click on a panel does not give the figure the keyboard
- **Status (round 3):** fixed — after a click on panel A, → reads "Panel B (…) selected." (`tips`, "Keyboard: a click on a panel gives the figure the keyboard").
- **What I tried:** clicked panel A, then pressed → to pick the next panel (the figure's label says "Arrow keys pick a panel").
- **What happened:** nothing; the figure takes the arrow keys only after it is reached with Tab, 20 presses after ⟳ Render.
- **Severity:** polish (the tips guide says to Tab to the figure)
- **Suggestion:** focus the figure on a click on a panel, or add "Skip to the figure" to the skip links.

<a id="across-guides"></a>

## Across guides

Found in the quick start and tips runs (`quickstart.verify.js`, `tips.verify.js`) or in more than one guide.

### The report's Auto contrast button does not fix Text contrast while label Background is ticked
- **Status (round 2):** fixed — the row's button passes the row with Background ticked (`quickstart` 5b, `journal-submission` 2.5).
- **What I tried:** quick start (three fluorescence channels and a light blot, Nature preset), Check › ✓ Check journal compliance, then the **Auto contrast** button on the Text contrast row, then re-checked.
- **What happened:** the button ticks Look › Panel Labels (A, B, C…) › Auto contrast, but with **Background** ticked (the default) the letter stays white on its translucent dark chip; over a white panel that measured 3.36–3.54:1, and the row still failed (16/20 before and after). Unticking **Background** passes it (17.5:1 lowest), because Auto contrast then chooses black on light panels. Also seen in the journal and phage runs.
- **Severity:** annoying (the fix button visibly does nothing; the guides now say to untick Background)
- **Suggestion:** have the fix also untick Background (or make the chip opaque enough to reach 4.5:1), and re-run the report after any fix button so the row updates in place.

### Auto contrast keeps white text over mid-grey pictures
- **Status (round 3):** fixed — bar text takes its ink from the pixels under it, with a backing chip where neither black nor white reads; the phage figure passes 20/20 after Auto contrast with no Black pt change (`phage-and-microbiology`, "Check › ✓ Check journal compliance … passes every text").
- **Status (round 2):** still open, partly fixed — Auto contrast now picks the better of black and white, but text without a chip over the mid-grey TEM (its scale-bar text) reaches only 4.3:1, so the phage guide still darkens the panel (⚙ › Black pt).
- **What I tried:** a phase-contrast photo (background #8a8a8a) in the quick start, and the negative-stain TEM (≈ #7d7d7d) in the phage guide, with Background unticked and Auto contrast on.
- **What happened:** the letters (and the TEM's scale-bar text) stayed white: 3.45:1 on the phase photo and 4.23:1 on the TEM, where black would give about 6:1 and 5:1. Text contrast fails and no button fixes it. The phage guide's workaround is to darken the panel (⚙ › Black pt); the quick start now uses a blot instead of the photo.
- **Severity:** annoying
- **Suggestion:** choose the text colour with the larger WCAG contrast against the sampled pixels (the switch point is a relative luminance of about 0.18, grey ≈ 118), not at mid-grey.

### Trim borders starts dark-background fluorescence panels ticked
- **Status (round 2):** fixed — the DAPI and GFP fields start unticked (`tips`).
- **What I tried:** four panels (DAPI, GFP, a phase photo, a blot), ⌘K `trim` › **Trim borders…**.
- **What happened:** the preview is clear, and the blot starts unticked as the notes say, but the DAPI and GFP fields start **ticked**: their black background reads as a margin, and trimming would remove T 33.6 % · L 8.2 % · B 15.4 % of the DAPI field (keeps 45 %, flagged "large trim"). One click on **Trim ticked panels** would crop real image content.
- **Severity:** annoying
- **Suggestion:** start fluorescence (pseudocoloured or dark-background, 16-bit) panels unticked as blots are, or treat a black surround as a margin only when it is uniform to within noise and meets the image edge in a straight line.

### The placed legend key covers panel letter A with default margins
- **Status (round 2):** fixed — the key goes into free space and grows a margin when it must; the compliance row reads "The placed key sits in free space, inside the figure ✓" (`journal-submission` 3.1, `fluorescence` 14). See the new entry on margins that do not shrink back.
- **What I tried:** Export › **Place the key on the figure** on a 5 × 2 fluorescence figure and on a 2 × 2 figure, both with default margins; also after reopening the session and swapping panels.
- **What happened:** the key was placed in the top-left corner, over panel A's letter, although white space beside a panel and the margins were free. Widening **Arrange › Margins › Right** (90–110 px) and unticking and ticking the box again put it in the margin. The key also keeps a stale place after layout changes until it is re-ticked. Seen in the fluorescence and journal runs.
- **Severity:** annoying
- **Suggestion:** count panel letters, tags, scale bars and headings as occupied when choosing the corner, prefer a margin that fits, and re-place the key after layout changes and on load.

<a id="western-blot"></a>

## Western blot

From [`western-blot.verify.js`](western-blot.verify.js), for the [western blot guide](../western-blot.md).

### ↻ Update from densitometry in the Chart dialog cannot update after a re-crop or a replaced image
- **Status (round 2):** fixed — the button re-analyses the new scan: "1 chart updated from the re-analysed densitometry" (`western-blot` 9.3).
- **What I tried:** replaced blot A with a re-run scan (⇄ Replace image…), levelled it in the Crop Editor, then double-clicked the linked chart panel. The dialog says "⚠ Linked to the densitometry of panel A, which has changed since: panel A: the crop changed since this analysis." and offers **↻ Update from densitometry**. I clicked it.
- **What happened:** nothing changed in the dialog; a toast said "Cannot update: panel A: the crop changed since this analysis". The chart only updated (toast "1 chart updated from the re-analysed densitometry") after I reopened ⫼ Lanes & bands on panel A, which re-analyses the new pixels. The note and the button do not say this.
- **Severity:** annoying
- **Suggestion:** when the analysis itself is stale, make the button re-run the panel's analysis (with its kept ladder, reference and loading control) and then update, or label it "⫼ Re-analyse panel A" and open the dialog.

### Batch crop: typing Y before H silently moves the box to the top
- **Status (round 2):** fixed — X 20, Y 75, W 860, H 210 typed in that order are kept (`western-blot` 2.2).
- **What I tried:** in ✂ Batch Crop, typed px X 0, Y 120, W 900, H 150 in that order (Tab after each).
- **What happened:** Y came back as 0. At the time Y was typed the box was still the full image height (420), so 120 did not fit and was clamped without a word; H 150 then shrank the box at the top. Typing W and H first, then X and Y, works.
- **Severity:** annoying
- **Suggestion:** clamp only when the field is left, or apply the four fields together; at least flash the field that was changed.

### Batch crop: the status keeps saying "Draw to set crop size" after a box was typed
- **Status (round 2):** fixed — after typing it reads "Drag moves · handles resize" (`western-blot` 2.2).
- **What I tried:** typed the four px fields instead of drawing.
- **What happened:** the box appears and Apply & Next works, but the panel still reads "Draw a region to continue" / "Draw to set crop size", which suggests the typed box does not count.
- **Severity:** polish
- **Suggestion:** treat a typed box like a drawn one in the status line.

### "📊 Chart these values": the default Y title does not fit a chart panel
- **Status (round 3):** fixed — the default title is set on two lines ("Band volume ÷ total" / "protein, relative to lane 3") (`western-blot` 6.3, `img/western-blot-figure.png`).
- **Status (round 2):** still open — "Band volume ÷ total protein, relative to lane 3" is still cut off at both ends in a one-column chart panel; the guide says to type a short Y title.
- **What I tried:** 📊 Chart these values on a blot normalised to total protein, in a one-column grid (chart panel 300 × 222 px).
- **What happened:** the Y title "Band volume ÷ total protein, relative to lane 3" is longer than the axis; both ends are cut off and the top runs into the panel letter. Typing a shorter Y title in the Chart dialog fixes it.
- **Severity:** polish
- **Suggestion:** shrink or wrap a Y title to the plot height, or default to a short title ("÷ total protein, rel. lane 3") and put the long form in the caption note.

### "📊 Chart these values" names the bars Lane 2 … Lane 7, not by the lane table
- **Status (round 3):** fixed for a lane-table row of names: the lanes are named from it and replicates pool (`western-blot` 7.2). A +/− table still leaves Lane 2–7, which is expected: it holds no names (`western-blot` 6.3).
- **Status (round 2):** still open — categories are still Lane 2–7 with a lane table on the blot; the guide renames them with shown as.
- **What I tried:** filled a lane table (ΔphoA, IPTG rows) before charting.
- **What happened:** categories are "Lane 2" … "Lane 7"; each has to be renamed in Names & colours › shown as.
- **Severity:** polish
- **Suggestion:** when the panel has a lane table, offer its column text (e.g. "− / +") or a sample-name row as the category names.

<a id="fluorescence"></a>

## Fluorescence

From [`fluorescence.verify.js`](fluorescence.verify.js), for the [fluorescence guide](../fluorescence.md).

### ≡ Same bar on all calibrated ignores the panel whose settings you just edited
- **Status (round 2):** fixed — the toast reads "… (from A, the length typed last)" without clicking the panel (`fluorescence` 6).
- **What I tried:** opened panel A's ⚙, typed Bar length 20 µm, closed ⚙, then Look › ≡ Same bar on all calibrated.
- **What happened:** "Scale bar 10 µm on 8 calibrated panels". Every panel got 10 µm, including A, which lost the 20 µm just typed. Only after clicking A on the canvas did the button copy A's 20 µm ("… (from A)"). The tooltip says "the selected panel's, or a clean value", but editing a panel's ⚙ does not select it.
- **Severity:** annoying
- **Suggestion:** treat the panel whose ⚙ was used last as the selected panel, or name in the toast which length was chosen and why ("no panel selected — picked 10 µm"); never overwrite a length typed seconds earlier without saying so.

### A new inset inherits a scale bar longer than its field, and draws none
- **Status (round 2):** fixed — each inset gets its own 2 µm bar when it is made (`fluorescence` 7–8).
- **What I tried:** set 20 µm on all panels, then ⧉ Add linked inset… with a 128 px region (13.9 µm field).
- **What happened:** the inset's ⚙ showed the bar enabled at 20 µm, and no bar was drawn. ⚙ › Auto then gave 2 µm.
- **Severity:** polish
- **Suggestion:** give an inset its own round length on creation, as Same bar on all calibrated already does for insets too small for the shared length.

### Methods gives merged panels a second, per-condition range on the 0–255 scale
- **Status (round 2):** fixed — no "0–255" in the Methods or the caption; the caption gives native ranges by channel (`fluorescence` 15).
- **What I tried:** matched GFP at 400–12000 counts on both conditions, merged and split each, then ✎ Write Methods paragraph.
- **What happened:** the paragraph correctly says "GFP 400–12000 (panels B, D, E, G, I and J)", then adds "In panel D the merged channels were displayed with their own linear display ranges (GFP 3.46256–103.87671 and RFP 0–251.5165, on the 0–255 display scale)" and "In panel I … (GFP 7.75902–232.77043 …)". The same 400–12000 range reads as two different ranges, the membrane channel is called "RFP", and the LUT sentence says "panel C, Magenta" rather than the channel's name (Membrane).
- **Severity:** annoying (a reviewer reading Methods would conclude the GFP ranges differ)
- **Suggestion:** for 16-bit merges state the merged channels' ranges in native counts only (or omit them when they equal the channel's stated range), and name channels by their channel name, not by LUT.

### Display ranges row lists a renamed channel under both names
- **Status (round 2):** fixed — the row reads "(DAPI, GFP, Membrane)" (`fluorescence` 13).
- **What I tried:** renamed the magenta channel CellMask → Membrane in Export › Legend key › Channel names, then ✓ Check journal compliance.
- **What happened:** "Same range per channel across panels ✓ (DAPI, GFP, CellMask, Membrane)". The hidden source panels still carry the old name, so one channel is listed twice.
- **Severity:** polish
- **Suggestion:** apply the key-level channel name to hidden panels too, or leave hidden panels out of this row.

### After Split, new panels sit outside the grid until you change Columns/Rows
- **Status (round 2):** fixed — the split toast says the grid grew ("the grid grew to 3 × 3 rows…") (`fluorescence` 4). Letters of hidden source panels after Relabel were not re-checked.
- **What I tried:** merged three channels of one condition in a 3 × 2 grid, then ⑃ Split channels into panels.
- **What happened:** the toast says the grid "was left as it is"; some of the four new panels and the other condition's panels were outside the grid until Arrange › Columns 4, Rows 2. The hidden source panels also keep letters (K–N) after 🔤 Relabel.
- **Severity:** polish
- **Suggestion:** offer "Make this a row" (set Columns to the split's width) in the split toast.

<a id="phage-and-microbiology"></a>

## Phage and microbiology

From [`phage-and-microbiology.verify.js`](phage-and-microbiology.verify.js), for the [phage and microbiology guide](../phage-and-microbiology.md).

### Auto-detect scale bar misses a clean burned-in bar on a 1024-px TEM
- **Status (round 2):** fixed — it finds the 400 px bar: 0.5 nm/px (`phage-and-microbiology`).
- **What I tried:** ⚙ › 🔍 Auto-detect scale bar on a 1024 × 1024 16-bit TEM with a 70-px black info strip and a white 400 × 9 px bar starting at x = 40 (inputs.temTiff).
- **What happened:** *No scale bar found in the bottom third of the image*. `_findBurnedBar` first scales the image to 1000 px wide; the bar's right end then falls on a partly covered pixel (193 against 239/255 on the bar). That pixel ends the run (|Δ| ≥ 30) and fails the ≥ 60 contrast test against the run's own value, so the bar is rejected. The spec's 2048-px fixture happens to land on clean edges.
- **Severity:** hard (the burned-in bar is the main TEM case; the message does point to 🔬 Calibrate from image, which works and snaps to 400.0 px).
- **Suggestion:** find runs on the full-resolution rows, or threshold each row at the midpoint between the run and the strip so anti-aliased end pixels belong to the bar; add a fixture whose bar ends fall between downsampled pixels.

### 🧬 Linear adds a sample gene map at once, and Cancel keeps it
- **Status (round 2):** fixed — Cancel removes the map (panels 5 → 6 → 5) and Apply closes the dialog (`phage-and-microbiology`, `freeform` 3.2a).
- **What I tried:** Annotate & Draw › 🧬 Linear, then Cancel.
- **What happened:** a panel holding a sample construct (pTet, RBS, gfp, T1, ColE1 ori, ampR) is added to the grid as soon as the button is clicked, and Cancel leaves it there (7 panels before Cancel, 7 after). A chart just added from the menu is removed by Cancel, so the two dialogs disagree. Apply in the gene-map dialog also keeps the dialog open, where the chart dialog's Apply closes it.
- **Severity:** annoying.
- **Suggestion:** treat a just-added gene map like a just-added chart (Cancel removes it); either close the dialog on Apply or rename the button (e.g. "Apply (keep editing)").

### "Fit grid to panels" says "(2 empty)" when spans fill every cell
- **Status (round 4):** fixed — the toast reads "5 × 2 for 6 panels" (`phage-and-microbiology`, Layout step).
- **Status (round 3):** still open — "5 × 2 for 6 panels (4 empty)" (`phage-and-microbiology`, Layout step).
- **Status (round 2):** still open — "5 × 2 for 6 panels (4 empty)" with every cell covered (`phage-and-microbiology`).
- **What I tried:** six panels, the chart and the gene map at Col span 2 (and, in another run, the map at Col span 3); Arrange › ⊞ Fit grid to panels.
- **What happened:** the grid became 4 × 2 with all eight cells covered (4 + 2 + 2), and the toast read *4 × 2 for 6 panels (2 empty)*.
- **Severity:** polish.
- **Suggestion:** count the cells a spanning panel covers in the toast as the fit already does.

### A chart in one grid cell runs its tick labels together at journal size
- **Status (round 5):** fixed — at Col span 1 under ASM the lysis chart thins its x numbers (0 40 80 120) and puts its legend under the plot; **Chart room** reads "E: its plot is 6.7 mm tall (20% of the panel) — give it more height (a taller row, Row span 2) or fewer stacked brackets", and its **Give E a taller cell** button gives "E now spans 1 × 2 cells — 1 row added to the grid for it (Ctrl/⌘+Z undoes it)" (`phage-and-microbiology`, "ISSUES (evidence): the lysis chart in one grid cell…"; also `charts` R5.9, "group names run together (“WT”, “dfliC”)" → **Give E a bigger cell**).
- **Status (round 4):** partly fixed — at Col span 1 under ASM the lysis chart is still cramped, but the new **Chart room** row flags it: "E: legend name “Uninfected” cut at the panel edge — a shorter name, a wider panel, or the legend key instead" (`phage-and-microbiology`, "ISSUES (evidence): the lysis chart in one grid cell…"). The guides keep the chart at Col span 2.
- **Status (round 3):** still open — at Col span 1 under ASM the lysis chart's x ticks overlap and "Uninfected" is cut (`phage-and-microbiology`, chart-in-one-cell step; `out/phage-and-microbiology/shots/phage-chart-1cell-figure.png`).
- **Status (round 2):** still open — after a key-grown margin narrowed a span-2 chart, its x ticks ran together ("0204060…"); the compliance check says nothing.
- **What I tried:** lysis chart as a 1 × 1 grid panel (300 px cell) with the ASM preset (177.8 mm, 7 pt text).
- **What happened:** the x tick labels 0 … 120 overlapped into one string and the legend's “Uninfected” was cut at the panel edge. At Col span 2 the chart is clean. The compliance report did not mention it.
- **Severity:** annoying.
- **Suggestion:** thin the ticks (every other label) when labels would overlap, keep the legend inside the plot area, or flag overlapping chart text in the compliance check.

### Crop fields under Clip shape have no unit or label
- **Status (round 2):** fixed — the boxes are labelled "Crop % cut from each edge" (`phage-and-microbiology`).
- **What I tried:** cropping the TEM info strip and the spot assay in ⚙ › Clip shape.
- **What happened:** the four boxes are marked only T, L, B, R, with no “%” and no tooltip, and the R box wraps onto its own line in the 300-px sidebar. Nothing says they are percentages of the image.
- **Severity:** polish.
- **Suggestion:** a “Crop %” label (or % after each box) and a tooltip; keep the four boxes on one line.

### Ruler labels stick out of a panel after its span shrinks
- **Status (round 6):** still open — "99.7 nm" and "69.9 nm" still cross panel A's left edge after 2 × 2 → 1 × 1 (`phage-and-microbiology`, span-back step; `shots/phage-rulers-1x1.png`).
- **Status (round 5):** still open — "99.7 nm" and "69.9 nm" still cross panel A's left edge after 2 × 2 → 1 × 1 (`phage-and-microbiology`, span-back step).
- **Status (round 4):** still open — with the rulers on, span 2 × 2 → 1 × 1 still leaves "99.7 nm" and "69.9 nm" over panel A's left edge (`phage-and-microbiology`, rulers step; `shots/phage-rulers-1x1.png`).
- **Status (round 3):** still open, now reproduced — with the rulers still on, span 2 × 2 → 1 × 1 leaves "99.7 nm" and "69.9 nm" over panel A's left edge (`phage-and-microbiology`, rulers step; `shots/phage-rulers-1x1.png`).
- **Status (round 2):** still open — no fix was made for it. A quick check (a ruler near the left edge, span 2 × 2 → 1 × 1) kept its label inside the panel, so it may depend on the ruler's place; not re-checked on the original case.
- **What I tried:** rulers drawn on the TEM at Col span 2 × Row span 2, then the span set back to 1 × 1.
- **What happened:** the rulers scale with the panel and keep their lengths, but their text keeps its size and runs outside the panel (“99.7 nm” over the left margin).
- **Severity:** polish.
- **Suggestion:** scale or clamp ruler labels with the panel, or keep them inside the panel's cell.

### A whole dilution row typed with spaces goes into one cell
- **Status (round 3):** fixed — the lane-table hint names commas; spaces still split only a row of + and − (`phage-and-microbiology`, lane table step).
- **Status (round 2):** still open — the lane-table hint still names `- + - + - +` and spreadsheet cells, not commas.
- **What I tried:** lane table on the spot assay, typing `10^{0} 10^{-1} … 10^{-7}` into the first cell.
- **What happened:** the row splits on spaces only when every token is + or −; anything else is one cell. Commas or tabs work. The editor's hint mentions `- + - + - +` and spreadsheet cells, not commas.
- **Severity:** polish.
- **Suggestion:** say “or separated by commas” in the hint.

<a id="charts"></a>

## Charts

From [`charts.verify.js`](charts.verify.js), for the [charts guide](../charts.md).

### A wide table (one column per group) is guessed as a scatter plot
- **Status (round 2):** fixed — guessed as Bar, Data layout › Columns, both groups ticked (`charts` T5.1).
- **What I tried:** dropped `swim_wide.csv` (`Untreated,Phage-treated`, five numbers each) into a grid figure.
- **What happened:** the Chart dialog opened as **Scatter** with X = `Untreated` and Y = `Phage-treated`. Getting the intended bar chart needs Chart type › Bar, Data layout › Columns, and ticking `Untreated` again (see next item).
- **Severity:** annoying
- **Suggestion:** when every column is numeric and none is monotonic or named like x (time, dose, conc), guess Bar with Data layout › Columns, as Prism column tables are laid out.

### Switching Data layout to Columns leaves the former X column unticked
- **Status (round 2):** fixed — switching Rows then Columns keeps both groups ticked.
- **What I tried:** in the wide table above, Data layout › **Columns — each ticked column is a group**.
- **What happened:** only `Phage-treated` was ticked under "Group columns (each is one group)"; `Untreated`, the old X column, had to be ticked by hand, or the chart shows one group.
- **Severity:** polish
- **Suggestion:** on switching to Columns, tick every numeric column.

### One sample under several names in Sample colours and the legend key
- **Status (round 4):** fixed — `MOI_0` and `MOI 0 mean` are one key row before any name is given ("MOI_0 (bluish green, solid line)"), and one Sample colours row "MOI 0 (MOI_0, MOI 0 mean)" (`charts` N3, S3). A chart drawn from `… mean` columns still has its own shown-as box, as the charts guide says.
- **Status (round 3):** still open, partly fixed (polish) — as in round 2 (`charts` N3, S0). Also: "Uninfected" typed for MOI_0 in a replicate-column chart does not reach a `MOI 0 mean` chart, which has its own shown-as box (the charts guide says so).
- **Status (round 2):** still open, partly fixed (now polish) — `MOI_0`, `MOI 0` and `MOI 0 mean` share one Sample colours row and one colour ("MOI 0 (MOI_0, MOI 0 mean)"), but the key lists `MOI_0` and `MOI 0` separately until one shown-as name is given (`charts` N3). `dfliC` and `ΔfliC` stay two samples.
- **What I tried:** three growth-curve CSVs of the same experiment: replicate columns (`MOI_0_r1…`), tidy rows with a `MOI` series column, and mean + SD columns (`MOI 0 mean`). Also a CFU file with `dfliC` shown as `Δ*fliC*` next to a semicolon file whose data say `ΔfliC`.
- **What happened:** Look › Sample colours lists `MOI_0`, `MOI 0` and `MOI 0 mean` as three samples (a colour set on one does not reach the others), the charts' legends read `MOI_0` vs `MOI 0`, and the key text lists `MOI_0 (black, solid line); … MOI 0 (black, solid line)` and `ΔfliC (black, filled bars); ΔfliC (black, filled bars)`.
- **Severity:** annoying
- **Suggestion:** key samples by the name the chart shows (after stripping a ` mean` suffix and turning `_` into a space), merge key rows with the same name and the same mark, and offer "same as…" in Names & colours.

### Sample colours switches between the value column and the categories of a bar chart
- **Status (round 2):** fixed — the strains are listed; × leaves "WT palette" (`charts` S0, S2).
- **What I tried:** a single-series bar chart (`strain, replicate, cfu_per_ml`). Set WT's colour in the chart, then pressed × beside WT in Look › Sample colours.
- **What happened:** before any colour is set, the list shows `cfu_per_ml`, not the strains. After one strain gets a colour, the strains appear (WT ×, dfliC palette, dmotA palette). After × on WT, the strain rows vanish and `cfu_per_ml` comes back, so the other strains can no longer be coloured from Look. Whether a rows-layout bar chart draws its bars in one colour or one colour per group also depends on this (all black at first; palette colours once any group has a registered colour).
- **Severity:** annoying
- **Suggestion:** for a single-series bar chart, always list (and colour) its categories.

### Cancelling "Add bar chart" leaves the grid one row taller
- **Status (round 2):** fixed — the grid stays 3 × 2 (`charts` K1).
- **What I tried:** six chart panels in a 3 × 2 grid; ⌘K › `add bar chart` › Enter, then **Cancel**.
- **What happened:** the panel is removed as the notes say, but the grid stays 3 × 3 with an empty row.
- **Severity:** polish
- **Suggestion:** restore the grid size when the just-added chart is removed.

### The panel letter covers a chart's top tick label
- **Status (round 2):** fixed — chart letters sit left of the y axis (`img/charts-figure.png`).
- **What I tried:** chart panels with the default letter (top left, chip).
- **What happened:** the letter chip sits over the y-axis top label (`1.2`, `2.5×10⁹`, `10¹⁰`).
- **Severity:** polish
- **Suggestion:** inset a chart's plot area by the letter's size when the letter is inside the panel, or place chart letters outside the axis.

### The bracket label box is too narrow to read
- **Status (round 2):** fixed — the field takes the row, with a "25/40" counter (`charts` T5.2).
- **What I tried:** typed `p = 0.0008 (Welch t-test)` (25 characters; 40 allowed) into a significance bracket.
- **What happened:** the field shows only `008 (Welch t-test)`.
- **Severity:** polish
- **Suggestion:** let the label field take the rest of the row.

### Source data write the "shown as" name with its format marks
- **Status (round 2):** fixed — `category` is `dfliC`, `category_shown_as` is `ΔfliC` (`charts` D1).
- **What I tried:** showed `dfliC` as `Δ*fliC*`, exported the submission package.
- **What happened:** `source-data/A.csv`'s plotted table has category `Δ*fliC*` (stars included), where the raw data above it say `dfliC`.
- **Severity:** polish
- **Suggestion:** write the data name, plus a `shown_as` column with the marks converted (ΔfliC), as the caption and alt text do.

### "Lab style: loaded" without a lab style
- **Status (round 2):** fixed — it reads "Sample colours: 1 set by hand · clear".
- **What I tried:** set one sample colour in a chart's Names & colours, then opened Look.
- **What happened:** the line under 📄 Load lab style reads "Lab style: loaded · 1 sample colour clear", though no file was loaded.
- **Severity:** polish
- **Suggestion:** "Sample colours: 1 set by hand · clear".

### The caption names chart panels without saying anything about them
- **Status (round 2):** fixed — "(A) Bar chart for WT, dfliC and dmotA. Mean ± SD, n = 3 per point. Data from cfu_24h.csv."
- **What I tried:** ✦ Generate Caption (via the submission package's caption) on six chart panels.
- **What happened:** `(A) Panel A. (B) Panel B. … (F) Panel F.`
- **Severity:** polish
- **Suggestion:** draft from the chart: type, Y title, groups, error type and n (e.g. "(A) CFU/mL of WT, ΔfliC and dmotA, mean ± SD, n = 3, log scale").

<a id="journal-submission"></a>

## Journal submission

From [`journal-submission.verify.js`](journal-submission.verify.js), for the [journal submission guide](../journal-submission.md).

### The Nature preset keeps 183 mm when the figure then prints taller than 170 mm
- **Status (round 2):** fixed — the preset picks 89 mm and says so; a wider width chosen later fails the row, whose **Set 89 mm** button fixes it (`quickstart` 4, `journal-submission` 1.3).
- **What I tried:** 4 square panels in a 2 × 2 grid, Printed width Free, then Look › Target journal › Nature (also ⌘K › Journal: Nature, and the Nature preset button).
- **What happened:** width set to 183 mm; the figure prints 183 × 177.5 mm and the report's **Printed height** row fails ("at most 170 mm tall"). The toast does not mention the height. The README says a preset picks the widest width that fits the journal's height limit (89 mm would). The row has no fix button. Applying ASM to a 1 × 5 stack does refit (the blot-12 test), so the fit seems to depend on the starting state.
- **Severity:** annoying
- **Suggestion:** run the height fit whenever a preset is applied, and give the Printed height row a fix button ("Narrow to 89 mm" / "Fewer rows").

### Panel letter size field and the drawn letters disagree below 7 px
- **Status (round 2):** fixed — typing 4 px gives 7 px in the field and 3.68 pt beside it, and the compliance report measures the letters at 3.7 pt.
- **What I tried:** Look › Panel Labels › Size 4 pt (and 4 px) at 183 mm.
- **What happened:** the px field clamps to 6 px and the pt field reads 4.65 pt, but letters are drawn at a 7 px minimum, and the compliance report measures them at 5.4 pt.
- **Severity:** polish
- **Suggestion:** use the same minimum in the field and the renderer, or show the drawn size.

### ✦ Generate Caption replaces an edited caption without asking
- **Status (round 2):** fixed — it asks "Replace your caption?" (**Replace** / **Keep mine**), as ✎ Write Methods paragraph does (`journal-submission` 4.4, 8.2).
- **What I tried:** edited the caption box, then clicked ✦ Generate Caption.
- **What happened:** the edit was gone with no prompt. ✦ Draft from figure for alt text asks "Replace your alt text?", and the stale banner warns "✦ Regenerate (replaces your edits)", but the main button does not.
- **Severity:** annoying
- **Suggestion:** confirm before replacing edited text, as alt text does.

### A caption note does not reach the untouched caption until the figure is re-rendered
- **Status (round 3):** fixed — the note reaches the untouched caption in about 0.6 s, without ⟳ Render (`journal-submission` 4.5).
- **Status (round 2):** still open — a new caption note reaches the untouched caption only at the next ⟳ Render; the guide says so.
- **What I tried:** typed a Caption note (not rendered) in a panel's ⚙ and pressed Enter / Tab.
- **What happened:** the generated caption stayed as it was until ⟳ Render; likewise the "figure has changed" flag on an edited caption only appears after a render.
- **Severity:** polish
- **Suggestion:** refresh the caption (or schedule a render) when a caption note changes.

### Duplication check flags an internal repeat in a noise-free drawn plate
- **Status (round 2):** fixed — the same figure (DAPI, GFP, blot, and the plate drawn without noise as panel D, 2 × 2) now gives "No duplicated panels found among the 4 compared" and "No repeated regions found"; the plate's 15 alike regions are listed as "alike at a glance — not counted as reuse".
- **What I tried:** 🧬 Duplication check on a figure whose plate photo was drawn on a canvas (flat bench colour, perfect circle, JPEG, no sensor noise).
- **What happened:** ✗ "D contains an internal repeat (mirrored + 90°) — 2 adjoining patches at 93.4% correlation — the fine detail matches" at the dish rim, with decision buttons. The same plate with added noise did not trigger it. Real photos carry noise, but drawn schematics, screenshots and rendered plates may not.
- **Severity:** polish
- **Suggestion:** treat patches whose fine detail is only JPEG blocking on a symmetric edge as "alike at a glance", or exclude low-noise synthetic regions as flat.

<a id="freeform"></a>

## Freeform

From [`freeform.verify.js`](freeform.verify.js), for the [freeform guide](../freeform.md).

### ⊡ Fit leaves the bottom of a freeform canvas under the window edge
- **Status (round 2):** fixed — after Fit the canvas ends 23 px above the pane's bottom (`freeform` 1.3).
- **What I tried:** a 958 × 798 px freeform canvas in a 1440 × 1000 window, then **⊡ Fit** (with and without an object selected).
- **What happened:** zoom 84 %; the canvas starts 88 px below the top of the canvas pane and ends at y 1013, 65 px below the pane's bottom (948). The chart and gene map row cannot be clicked until you press **－** once. The fixer notes say the bars take ~100 px and to "use Fit"; Fit does not account for them.
- **Severity:** annoying
- **Suggestion:** compute Fit from the pane's visible height below the position and Props bars, and drop the extra top offset.

### A TextBox is always filled: unticking Fill does nothing, and the opacity cannot reach 0
- **Status (round 2):** fixed — unticked Fill draws no box (white corners) (`freeform` 7.4).
- **What I tried:** selected a ⬜ TextBox, unticked **Fill** in its toolbar; then tried the opacity slider.
- **What happened:** the annotation stores `fill: false`, but the box is still drawn at 60 % black (pixel 102,102,102 on white). The opacity slider's minimum is 0.05. The only way to a clean title is to set the Fill colour to the background colour.
- **Severity:** annoying
- **Suggestion:** honour `fill: false` in the TextBox renderer (canvas, SVG, PPTX), as Rect and Ellipse do.

### Layered SVG places panel pictures up to 0.7 px off their typed boxes
- **Status (round 6):** still open — gaps in the layered SVG still read 11.52 px for 12 typed (`freeform` 5.2).
- **Status (round 5):** still open — gaps in the layered SVG read 11.52 px (A–B and C–D) for 12 typed (`freeform` 5.2); the PNG has 11.97 px (5.1).
- **Status (round 4):** still open — gaps read 11.52 px for 12 typed (`freeform` 5.2); the PNG has 11.97 px.
- **Status (round 3):** still open — gaps still read 11.52 px for 12 typed (`freeform` 5.2).
- **Status (round 2):** still open — gaps in the file still read 11.52 px for 12 typed (`freeform` 5.2).
- **What I tried:** objects at X 20 / 538 / 538 / 744 with W 506 / 400 / 194 / 194 (12 px gaps, checked in the PNG at 11.97 px), exported **↓ SVG** (Layered).
- **What happened:** the `<image>` boxes are x 19.95 / 537.64 / 537.64 / 743.74 with widths 506.17 / 400.68 / 194.58 / 194.58, and the viewBox is 957.815 × 797.81 rather than 958 × 798. The gaps in the file read 11.52 px for 12 typed. Letters, clip paths and annotation boxes are exact (clip circle cx 635 r 97; box x 530 w 418).
- **Severity:** polish
- **Suggestion:** write each panel picture at its object's logical box (and the viewBox at the canvas size), scaling the raster into it, instead of the box rounded to export pixels.

### Align uses the selection's outermost edge, which is not said and differs from Match
- **Status (round 2):** fixed — the tooltips say "Align top edges to the topmost edge in the selection…"; the guide explains the difference from Match.
- **What I tried:** placed a chart at Y 538 and a gene map that landed at Y 304, selected chart then map, clicked **⊤T**.
- **What happened:** the chart jumped up to Y 304 (the topmost edge), breaking the layout. **=W / =H** follow the first object selected; **⊢L / ⊤T** follow the outermost edge whatever the order. The tooltips say "Align top edges" only.
- **Severity:** polish
- **Suggestion:** say in the tooltip which edge wins, or align to the first-selected object as Match does (as Illustrator's "key object").

### Inserted icons show their name as a label on the figure; cleared, they all read "image"
- **Status (round 2):** fixed — icons arrive with no letter and are named in the Elements list (`freeform` 7.2).
- **What I tried:** Annotate & Draw › Insert icon › Bacteriophage and Bacterium in a graphical abstract.
- **What happened:** each icon is drawn with a "Bacteriophage" / "Bacterium" letter chip over it. Clearing **Props › Label** removes the chip, but then the Elements list calls both "image", so they can no longer be told apart there.
- **Severity:** annoying
- **Suggestion:** insert icons with no letter (Relabel already leaves icons alone) and keep the icon name as the element's name in the list.

### The annotation toolbar runs off the right edge of the window
- **Status (round 2):** fixed — for a Rect on the right, the toolbar ends at 1331 of 1440 px (`freeform` 4.3).
- **What I tried:** selected a Rect drawn on the right half of a 958 px canvas (zoom 59–84 %).
- **What happened:** the floating toolbar starts near the selection and extends past the window's right edge; **⬆ Front** sits at the edge and **✕ Del** wraps to a second row.
- **Severity:** polish
- **Suggestion:** clamp the toolbar inside the canvas pane.

### In PowerPoint, chart and gene-map letters are part of the pictures
- **Status (round 2):** fixed — the slide's text runs include E, F and the chart and gene-map words (`freeform` 5.3).
- **What I tried:** 📊 Export editable PowerPoint (.pptx) of the results figure (pictures A–D, chart E, gene map F).
- **What happened:** slide 1's text boxes hold A, B, C, D, "10 µm" and the text mark, but not E or F: those letters are baked into the chart and gene-map pictures. The PDF has E and F as text.
- **Severity:** polish
- **Suggestion:** write every object's letter as a text box, as for pictures.

### Gene-map end labels overlap the length label in a short map
- **Status (round 4):** fixed — on the same map "holin", "endolysin" and "Rz" sit under the backbone, clear of the ruler’s "10 kb" and of "10.8 kb", which is written once under the ruler’s end (`freeform`, "ISSUES (evidence): the 446 × 160 gene map", `shots/freeform-genemap.png`, and the 300 dpi PNG of 5.1, checked by eye).
- **Status (round 3):** still open — on the 446 × 160 map "holin", "endolysin" and "Rz" overlap "10 kb" and "10.8 kb" in the 300 dpi PNG (`freeform` 3.2).
- **Status (round 2):** still open — "10.8 kb" now sits under the ruler, but "Rz" overlaps it, and "holin" and "endolysin" overlap the ruler's "10000" (`img/freeform-figure.png`).
- **What I tried:** a 10.8 kb, 12-feature GenBank map at 446 × 160 px.
- **What happened:** "10.8 kb" is drawn over "endolysin" and "Rz" at the right end (visible in img/freeform-figure.png).
- **Severity:** polish
- **Suggestion:** keep the length label clear of feature labels (or put it under the ruler).
