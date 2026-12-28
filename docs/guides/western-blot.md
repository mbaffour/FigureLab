# Western blot figure

## What you'll make

A stacked blot panel (target blots, a loading control and a total-protein stain, straightened and cropped to one size, with MW markers and a +/− lane table), and a bar chart of the band volumes normalised to total protein beside it, one series per target blot, linked to the analysis. Replicate lanes can be charted as one bar with mean ± SD, and the figure is set to a journal's width and checked.

![The finished blot figure: four strips under a lane table, MW labels on the left, and the linked chart as panel B](img/western-blot-figure.png)

## You need

- One scan per blot, as exported by the imager (16-bit TIFF is best: FigureLab measures the original samples, not the display). Keep the ladder lane in each scan.
- A loading-control scan (housekeeping band) and, if your journal asks for it, a total-protein stain (stain-free, Ponceau, Revert) of the same membrane.
- The marker sizes of your ladder, top to bottom.
- The lane order: which condition is in which lane.

This guide was checked step by step on synthetic 16-bit blots by `verify/western-blot.verify.js`, and the replicate and typed-value sections on a second test figure (one blot with three WT and three R42P lanes and its loading control). The co-IP section and task 12 each have their own generated blots (steps C.1–C.5 and G.1–G.12).

## 1. Bring in the scans and stack them

1. Click **Drop or click to add images** (Images section) and pick the scans in the order you want them stacked, the loading control and total-protein stain last. A 16-bit file shows the toast "… 16-bit scaled to 8-bit for display; native samples kept for measurement".
2. Open **Arrange**. Set **Columns** to 1 and **Rows** to the number of scans.
3. Tick **Rows hug their panels**. Each strip then gets a row as tall as its picture, instead of floating in a square cell.

## 2. Straighten and crop every strip to one size

Batch crop keeps one box size across all the scans, so the strips come out the same width with the lanes in the same place.

1. Press <kbd>⌘K</kbd> (<kbd>Ctrl+K</kbd>), type `batch crop`, press <kbd>Enter</kbd>. (It is also **Crop & Scale › ▦ Batch crop all images…**.) The dialog reads **✂ Batch Crop (1 / 4)**: scan 1 of the 4 you added.
2. Draw a box around the ladder, the sample lanes and the band you need, or type it under **px** (**X**, **Y**, **W**, **H**, in any order). Make the box tall enough to hold at least three ladder markers around your band: the MW fit in task 3 needs three. Leave a little room at the sides; a box that runs off the image after tilting shows "⚠ extends past the image".
3. Click **📐 Level**, then click two points along one band row, one near each end. The **Tilt** field fills in and the box turns with the blot.
4. Click **✓ Apply & Next**. The next scan opens with the same box (X, Y, W and H). Type its **Y** (bands sit at different heights on different blots), leave **X** as it is so the ladder lines up, and level it the same way.
5. For the total-protein stain you can type a taller **H** (and a smaller **Y**) to keep the whole lane, then click **✨ Auto**. Auto works well on dense images; on a sparse blot it may say "No clear straight edge found — use 📐 Level to click along one".
6. On the last scan click **✓ Apply & Done**, then **⟳ Render** (or press <kbd>R</kbd>).

![Batch Crop with a typed box levelled along the band row](img/western-blot-batch-crop.png)

On the test blots, Level found 1.3°, −0.7° and 0.7° for true tilts of 1.2°, −0.8° and 0.6°, and Auto found 0.9° on the total-protein stain (true 1.0°). 📐 Level turns the box about its centre, so X can move by a pixel; that is expected.

## 3. Measure the bands

1. Click the strip you want to measure on the canvas, then press <kbd>⌘K</kbd>, type `densitometry`, press <kbd>Enter</kbd>. (Or **Annotate & Draw › ⫼ Analyse lanes & bands…**.) The dialog opens on the panel you clicked last: **⫼ Lanes & bands — panel A**. If no panel is picked, a **Which panel?** dialog lists the pictures ("No panel is selected. Pick the panel for lanes & bands…"); click the strip there.
2. Check what it found: the number of lanes, "dark on light" for a blot, and lanes marked *inferred* where a lane has no signal (a knock-out lane). Drag a lane edge if one is wrong.
3. **Ladder lane**: pick the ladder's lane. The box beside it starts with a default ladder (`250,130,100,70,55,35,25`); replace it with the sizes of the markers visible in the crop, top to bottom, e.g. `75, 50, 37`, and click **Fit**. It needs at least three markers; with two it says "At least 3 ladder markers are needed for a molecular-weight fit".
4. **Reference lane**: the lane every ratio is relative to (e.g. WT + inducer).
5. **Loading control**: pick the loading-control panel. Choose **Loading band(s)** for a housekeeping band, or pick the stain's panel and **Total protein (whole lane)**, which JBC and ASBMB ask for. The table gains **÷ LC** and **÷LC rel ref** columns. For a phospho-protein over its total protein, see [Phospho over total](#phospho-over-total-pakt--total-akt) below; for a co-IP over its bait, see [A co-IP](#a-co-ip-prey--bait-and-the-igg-chains).
6. Click **⬇ CSV** to save the band table (`…-panelA-densitometry.csv`). **⬇ Lane profiles CSV** saves each lane's signal and background.
7. Repeat for each target blot, with the same reference lane and loading control. A blot without them is left out of the chart (task 6).
8. Opened the dialog on the wrong panel? **✕ Remove analysis** takes the analysis off it, with its MW labels ("Lane analysis removed from panel B (Ctrl/⌘+Z brings it back)").

![Lanes & bands on a 16-bit blot normalised to total protein](img/western-blot-lanes-bands.png)

On the test blot (bands loaded 0.3 / 1 / 0 / 0 / 0.4 / 1.6), ÷LC rel ref read 0.30 / 1.00 / 0 / 0 / 0.40 / 1.60 against total protein, and the same against the GapA band.

### Phospho over total (pAKT ÷ total AKT)

A phospho-protein is usually shown over its own total protein, probed on a second blot of the same samples.

1. Add the phospho blot, the total blot and a loading control (GAPDH) as in task 1.
2. Click the phospho strip and open **⫼ Lanes & bands** (⌘K `densitometry`). Set the **Ladder lane** with its sizes and click **Fit** (step 3 above), then the **Reference lane**.
3. **Loading control**: pick the total-AKT blot's panel, and in the menu beside it choose **Another target (phospho/total)**. Each band is divided by the total blot's paired lane (lanes are paired by order). When that lane holds one band, that band is the denominator. When it holds bands at two or more places, the default is their sum and the dialog flags it until you choose under **Divide by** (see [A co-IP](#a-co-ip-prey--bait-and-the-igg-chains)). The dialog says what is divided by what: "Normalised to another target, AKT_total (panel B) (a phospho/total ratio: each band ÷ that blot's band volume in the paired lane) … It is no loading control: show one as well where the journal asks."
4. **📊 Chart these values**. The Y title, caption and Methods name the ratio: "Band volume ÷ AKT_total, relative to lane 3" (the total blot is named by its file); type your own **Y title** (`pAKT / total AKT`) if you like.
5. Under EMBO J, the compliance report's **Loading control** row (ℹ) says "A is normalised to another target, AKT_total (panel B) (a phospho/total ratio), not to a loading control", so show the GAPDH strip as well.

On a test pair (pAKT 0.3 / 1 / 0.6 / 1.2 / 0.2 / 0.8 over total AKT 0.6 / 1 / 1 / 1 / 0.5 / 1), the ratios relative to lane 3 came out within 0.01 of 0.5 / 1 / 0.6 / 1.2 / 0.4 / 0.8.

### A co-IP (prey ÷ bait), and the IgG chains

In a co-IP the prey blot is divided by the bait blot of the same IP. The bait strip nearly always holds more than the bait: the IgG heavy chain (about 50 kDa) or light chain (about 25 kDa) of the IP antibody is in every lane. Summing the lane would divide by the antibody as well.

1. Analyse the prey strip (ladder, **Reference lane**). Under **Loading control** pick the bait strip's panel and **Another target (phospho/total)**.
2. Read the line under the lane positions. With two bands per lane on the bait strip it warns: "⚠ Lanes 2–7 of panel B hold 2 bands (at Rf 0.30 and Rf 0.62) and every band is summed as the denominator — in a co-IP the IgG heavy or light chain is one of them; pick the band to divide by under Divide by in ⫼ Lanes & bands (or “every band (summed)” if that is right)."
3. Open the **Divide by** menu that has appeared beside the loading control. It lists the bait strip's bands by position: **Divide by: auto — every band summed ⚠ several bands per lane**, **Divide by every band (summed)**, **Divide by the band at Rf 0.30 (lanes 2–7)**, and **Divide by every band except the band at Rf 0.62 (lanes 2–7)**.
4. Pick the bait: **Divide by the band at Rf 0.30**. Use **every band except** the IgG chain when the bait runs at different sizes in different lanes (a truncation mutant), so that no single position finds it in every lane.
5. Check the band table's **÷ by** column: it shows each lane's denominator. The CSV has the same number as `norm_denominator`, and its header, the caption and Methods name the choice ("lane value = …", "÷ panel B: …").
6. Click **📊 Chart these values** (or leave the linked chart to update itself).

Until you choose, the chart is marked "⚠ check the densitometry", the caption carries "[⚠ Check before submitting: …]" and the compliance check's **Charts from densitometry** row fails with the same sentence. An "every band except" choice that still leaves bands at two places is flagged too: "⚠ Divide by is every band except the one at Rf 0.74 of panel B, but lanes 2–7 still hold bands at 2 other places (at Rf 0.30 and Rf 0.62), so they are divided by their sum while other lanes are divided by one band".

On the test co-IP (prey 0.2 / 1 / 0.3 / 0.6 / 0.15 / 1.2 over bait 1 / 1 / 0.5 / 1 / 1 / 1.2, an IgG band in every lane), **Divide by the band at Rf 0.30** gave the true prey ÷ bait ratios relative to lane 3 (0.2 / 1 / 0.6 / 0.6 / 0.15 / 1.0, each within 0.05 + 5 %). Summed with the IgG band, the lane with the half-loaded bait read 0.45 where 0.60 is true, and the last lane 1.06 for 1.00: this is the error the flag is there to catch.

**Limits.** Bands are matched across lanes by position (Rf), not by size, so a bait that shifts between lanes needs "every band except". The choice is saved with the figure and comes back after a reload or an autosave restore. A figure saved by an older version, with a pairing made before **Divide by** existed, is flagged in the same way and its menu lists the bands.

> **Tip:** run an IgG-only or beads-only lane. It shows you which band is the antibody chain before you choose what to divide by.

### A doublet (pERK1/2, p44/p42)

Some proteins run as two close bands: ERK1/2 (p44/p42), and often AKT, STAT or S6K. When the two are only partly resolved, detection splits them in the strong lanes and reads them as one band in the weak ones. FigureLab notices this and measures the doublet the same way in every lane.

1. Analyse the blot as above (ladder, reference lane, loading control). Under the lane positions the dialog says what it found and what it did, for example "The doublet at 41.6–43.6 kDa was split into two bands in lanes 5–10 and read as one band in lanes 2–4 and 11–16 — counted as one band (both summed) in every lane." **Count the doublet as one band** beside it is ticked, and the band table marks those rows *doublet, both bands*. **Band to chart** reads "…, a doublet: both bands summed in every lane", and the caption, Methods and CSV say how the doublet was measured.
2. To chart one band of the pair instead, untick **Count the doublet as one band**: every lane is then cut at the valley into two bands ("counted as two bands in every lane"). Pick the band under **Band to chart**.
3. If one lane still holds a different number of bands there (you deleted one half by hand, say), the line names it ("lane 7 holds a different number of bands there — check it on the lane profile"), and so do the chart's dialog and the compliance check. Fix it on the lane profile, or click **✓ These lanes are right** if it is meant.
4. With **Another target (phospho/total)**, the total blot's doublet is two bands in a lane, so the dialog asks what to divide by: choose **Divide by every band (summed)** to read both bands of the total doublet together; summing the doublet on the phospho blot as well keeps the ratio like for like.

On a test pERK1/2 ÷ total ERK1/2 time course (15 lanes, the doublet split in 6 of them), the summed ratios relative to lane 2 came out within 6 % of the truth in every lane.

## 4. Put MW labels on the ladder

1. In the same **⫼ Lanes & bands** dialog, after **Fit**, click **↕ Place MW labels on the ladder bands**. The sizes appear beside the strip at the height of each marker, and move with the panel.
2. Clicking it again replaces the set rather than adding a second one. **✕ Remove MW labels** takes them off.
3. Do this on each strip that should carry markers.

## 5. Add the +/− lane table

Analyse the blot first (task 3): the table's columns then sit on the detected lanes instead of being spaced evenly.

1. In the **⫼ Lanes & bands** dialog click **⊞ Lane table…** (or select the panel and <kbd>⌘K</kbd> `lane table`). It opens **⊞ Lane table — panel A**, showing the blot with each column's number over its lane. The ladder column is marked **M**.
2. Click **+ Row** for each condition, and type the row names (`Δ*phoA*` gives an italic *phoA*).
3. Fill a row in one go: type `- + - + - +` into its first sample cell, or paste cells copied from a spreadsheet, and press <kbd>Tab</kbd>. For names or doses, separate the cells with commas: `WT, WT, WT, R42P, R42P, R42P` (spaces split a row only when every cell is a + or −).
4. As the dialog says, "Click an empty or +/– cell to cycle + / – / blank; click a cell with text, or type, to write anything else (a dose, an MOI)". Each change is one undo step, and <kbd>Ctrl/⌘+Z</kbd> works inside a cell too.
5. Check every row against your lane order in the picture above the grid before you close it.
6. **Position** puts the table above or below the blot.

A row of names (not + and −) also names the lanes when you chart them, and a later rename in the table renames the bars of a linked chart: see task 7.

## 6. Chart the values

1. In the **⫼ Lanes & bands** dialog, check the **Band to chart** menu beside **📊 Chart these values**. By default each blot is charted at the largest band in its reference lane, for example "Band to chart: auto — at 40.3 kDa (the largest band in reference lane 3)". If that is not your protein (a nonspecific band is stronger), pick your band from the menu ("Band to chart: lane 3 band 1, at 44.8 kDa"). Every lane is measured at that position; a lane with no band there is "n.d.".
2. Click **📊 Chart these values**. A chart panel is added to the grid, with a toast such as "Charted 6 lanes × 1 panel: Band volume ÷ total protein, relative to lane 3; Panel A: the band at 40.3 kDa (the largest band in reference lane 3); a lane with no band there is n.d. … Linked — a re-analysis updates it. Panel E in the grid." The n.d. clause appears only when a lane is n.d.
3. Every analysed target blot with the same normalisation becomes one series. Loading controls and the total-protein stain are not charted. A blot without the same reference lane and loading control is left out, and the toast names it: "left out Panel B (no loading control and no reference lane)". Set them on that blot and click **📊 Chart these values** there, or in the dialog of a blot already in the chart: either way the one chart is updated ("Updated the linked chart (panel E): …"), now with both blots. No second chart is made.
4. Double-click the chart panel (or its **⚙ › 📊 Edit chart data and style…**) to open the **📊 Chart** dialog. The data box holds the plotted values, one column per blot; n.d. lanes are empty. Leave the numbers as they are: typing over them unlinks the chart (task 11).
5. Under **Names & colours**, type a display name in each **shown as** box: the lanes (`Lane 2` → `WT −`, `Lane 3` → `WT +`, …) and the blots (`Panel A` → `PhoA`). The bars are named "Lane 2", "Lane 3", … until you do, unless a lane table row of names named them (task 7). A blot keeps the name it was charted under, even after you clear its letter (task 8). Click **Apply**. The default Y title ("Band volume ÷ total protein, relative to lane 3") is set on two lines when it is longer than the plot; type your own under **Y title** if you like.
6. A change of reference lane, loading control or band in **⫼ Lanes & bands** updates the chart by itself. A Y title FigureLab wrote follows the change. One you typed is kept, and flagged until you look at it. On the test, switching the loading control from total ERK1/2 to GAPDH (**Loading band(s)**) gave the toast "Linked chart: ⚠ its Y title “pERK1/2 / total ERK1/2” was typed for “Band volume ÷ ERK1/2, relative to lane 2” — the values are now “Band volume ÷ the loading control, relative to lane 2”; edit the title, or ✓ Y title is right in the chart's dialog", and the chart's dialog, the caption and the compliance check say so too. Edit the title, or click **✓ Y title is right** in the chart's dialog.
7. A time course can be drawn as a line. Name the lanes by their times in a lane-table row (`0 min, 0 min, 0 min, 5 min, …`, task 5) before you chart, then choose **Chart type › Line** in the chart's dialog: the times become the X axis (`1 h` is read as 60 min), replicate lanes are averaged, and the chart stays linked. Styling the chart (type, colours, error bars) is covered in [charts.md](charts.md).

## 7. Replicate lanes: one bar, mean ± SD

Lanes that are replicates of one sample (three WT lanes, three R42P lanes) become one bar with mean ± SD, n and the replicate points when they share a name. There are two ways to name them, and the chart stays linked either way: a re-analysis or a replaced scan still updates the pooled bars.

**In the Chart dialog.** Under **Names & colours**, type the same **shown as** name for each replicate lane: `WT` for Lane 2, Lane 3 and Lane 4, `R42P` for Lane 5, Lane 6 and Lane 7. A note under the list says what the names do: "One name, one sample — WT: Lane 2, Lane 3, Lane 4 (n = 3); R42P: Lane 5, Lane 6, Lane 7 (n = 3): drawn as one group, mean ± SD, with the points. The chart stays linked to the densitometry." **Error bars** switches to SD and **points** is ticked. Click **Apply**. Each lane keeps its own row, so you can change a name back.

**In the lane table, before you chart.** Type the names into a lane table row (task 5), with commas: `WT, WT, WT, R42P, R42P, R42P`. **📊 Chart these values** then names the lanes from it, and the toast says so: "lanes named from the lane table — WT: Lane 2, Lane 3, Lane 4; R42P: Lane 5, Lane 6, Lane 7 pooled as one sample each (mean ± SD with the points)". A row of + and − does not name or group anything.

On the test blot (WT lanes loaded 1.0 / 0.85 / 1.15, R42P lanes 0.4 / 0.5 / 0.45, normalised to the loading control and relative to lane 2), both ways gave WT 0.997 ± 0.151 and R42P 0.449 ± 0.051 (mean ± SD, n = 3), the means and SDs of the lane values in the data box.

A lane-table row that named the lanes keeps naming them: renaming a cell later (`60 min` → `1 h`) renames that bar in the linked chart.

Lane names on a densitometry chart belong to that chart: naming Lane 2 "WT" there is not a figure-wide sample name, so it does not rename Lane 2 on another blot's chart.

### Replicates on separate gels

When each replicate is its own blot (three gels, the same lanes on each), analyse every blot the same way: the same lanes, **Reference lane** and loading control.

1. **📊 Chart these values** draws one series per blot (`Panel A`, `Panel B`, `Panel C`).
2. In the chart's dialog, under **Names & colours**, give the three blots one **shown as** name (`OmpC`). They are pooled as one sample: one bar per lane, mean ± SD of the three blots, with the points.
3. For the numbers, click **⬇ Replicate summary CSV** in **⫼ Lanes & bands** ([Replicate summary](#replicate-blots-mean--sem-in-one-csv) below).
4. To show only one representative blot, hide the others with the eye icon in **Images**. They stay behind the chart: the S1 dialog lists each as "“rep2_….tif” (hidden)", ticked, with "hidden, but chart B is drawn from it"; the submission package keeps its densitometry CSV in `source-data/`; and the caption and Methods name it by its file, not by a letter the figure does not print.

Pooled blots must be measured alike. If one is charted at a different band, or divided by something else, the chart is flagged and says which: "“Prey/bait” pools panel A, panel C and panel E as one sample (mean ± SD), but panel C is charted at 25.0 kDa, the others at 32.0 kDa", or "they are divided by different things: panel A ÷ panel G, panel C ÷ panel D, panel E ÷ panel F".

## 8. Letters

1. To make the stack one panel, clear the letter in the label box of each strip after the first (the small box in its row of the image list).
2. Type `B` in the chart's label box.
3. To name each strip by its antibody, open **Arrange** and tick **Row labels** (untick **Column labels** if it is on). A box appears per grid row: type the antibody in each strip's box (`pERK1/2`, `ERK1/2`, `GAPDH`) and clear the chart's box (it starts as "Row 4"). The names print beside the strips, turned 90° and centred on their row. A name longer than its strip is tall runs into the next one; tick **Row labels horizontal** (under **Row labels**) and the names are written across, beside their strips, in a column as wide as the longest name. The compliance check's **Text over text** row names labels that overprint and offers the same switch as a button (**Row labels horizontal**). An unlettered strip is then named by its row label everywhere else too: the chart's Y title reads "Band volume ÷ ERK1/2, relative to lane 2", and the reports say "the ERK1/2 strip".

## 9. Journal and printed width

1. Press <kbd>⌘K</kbd>, type the journal (`embo`, `jbc`, `nature` …) and press <kbd>Enter</kbd> on **Journal: …**. The toast lists what it set, for example "EMBO J preset applied — printed width 180 mm (EMBO J allows up to 180 mm), Helvetica letters, 600 DPI — letters 10.4 pt, headings 8 pt, text 7 pt, lane table with the headings". Some presets set no width: JBC's toast reads "JBC figure guide applied — no printed width set — JBC’s data-presentation page states none …: pick the column width from JBC’s author instructions under Export › Printed width". No entry in that list is labelled JBC: read the width in JBC’s instructions and pick the entry with that number (a 7-inch figure is **177.8 mm (7 in) — widest (ASM)**).
2. A one-column stack at a journal's full width prints very tall and its strips below 300 ppi: on the test figure, 180 mm gave a figure 323.4 mm tall and **Panel resolution** ✗ at 149 ppi. Choose a narrower width in **Export › Printed width** (here **87 mm — narrowest (EMBO J)…**). The toast warns that text now looks larger against the pictures: "Printed width 180 → 87 mm: text keeps its point size, so it is 2.07× larger against the pictures now…".
3. Open **Check** and click **✓ Check journal compliance**. The lane table and the MW labels keep their point size through a preset and a narrower width (on the test figure both print at 7 pt, the figure's text size, at 180 mm and at 87 mm), so **Text size** has nothing to fix here.
4. Read the blot rows. On the test figure at 87 mm: **Panel resolution** ✓ (lowest 308 ppi), **Printed height** 161.6 mm ✓, **MW markers** ✓ ("A: 3 markers, above and below every analysed band"), **Charts from densitometry** ✓ (linked and current), and, under EMBO J, two notes: **Loading control** (EMBO J asks for it on the same blot) and **Uncropped originals**, with an **S1…** button (task 10). Other journals show the rows their own guides ask for. **Panel labels** warns "2/5 panels labelled" because the stack is one panel with one letter (task 8); leave it. **Text contrast** on the letters: see [journal-submission.md](journal-submission.md).

A lane-table row prints at one size, the size its tightest cell needs. If a row's labels are too long for their lanes (here `Parkin WT`, `Parkin R42P` in a strip one column of three wide, under Nature), they are drawn smaller and **Text size** fails ("some lane-table text is drawn smaller than its table’s size to fit its lanes … 3.2 pt"). Its **Widen A** button gives the strip the whole row of the grid ("Panel A now spans all 3 columns, so its lanes are wider — Ctrl+Z undoes it"); after it the row passed at 6.7–7.0 pt. Shorter names also work.

## 10. Uncropped originals (S1)

1. Open **Export** and click **📄 Export uncropped originals (S1)…**. Every cropped panel is ticked, marked "(tilted crop)" where you levelled it.
2. Click **⬇ PDF (one page per panel)**. You get `S1_uncropped_originals.pdf`, one page per scan with the crop outlined. **⬇ PNG sheet** puts them on one image.

The S1 file is also in the submission package (**Export › 📦 Export submission package (ZIP)**), together with each analysed blot's band table as source data: in the test, `S1_uncropped_originals.pdf`, `source-data/panel_A-densitometry.csv` and, for the strip whose letter was cleared, `source-data/panel_2026-11-03_PhoB_ChemiDoc-densitometry.csv` (named by its file). See [journal-submission.md](journal-submission.md).

## 11. Revision: replace a blot

1. Right-click the strip on the canvas › **⇄ Replace image…** and pick the new scan. The letter, crop, lane table, MW labels and analysis settings are kept; the toast says what was kept and that the lane analysis is now out of date. The MW labels stay at the old scan's heights for now: "its MW labels sit where the old scan’s ladder bands were — the re-analysis moves them onto the new ladder, or ↕ Place MW labels again".
2. The kept tilt belongs to the old scan. Right-click the strip › **⚙ Open settings** › **✂ Open Crop Editor**, click **📐 Level** along a band row (or move the box), then **✓ Apply Crop**.
3. The chart panel now says it is out of date, on the figure and in its dialog ("⚠ Linked to the densitometry of panels A, B, which has changed since: panel A: the crop changed since this analysis."). Double-click the chart and click **↻ Update from densitometry**: it re-analyses the new scan with the same lane count, ladder, reference lane and loading control, moves the MW labels onto the new ladder, and updates the chart ("1 chart updated from the re-analysed densitometry; 3 MW labels of panel A moved onto the new ladder’s bands"). Click **Apply**.
   Band edits you made by hand (a band added, deleted or re-edged on the blot or the lane profile) are made again on the new scan where their bands can be found (by size, through the ladder fit), and the update's toast lists them: "1 band edit made by hand was made again (lane 3 band added at 33.6 kDa)". An edit that cannot be placed is listed instead: lane edges you dragged (a new scan moves the lanes), and band edits with no ladder fit, after a new crop, or with no band there on the new scan. On the test, a dragged lane edge gave "1 chart re-read from the re-analysed densitometry — ⚠ check before submitting: panel A: hand edits were not carried over to the new image (lane 5's edges, set by hand) — lane 5 is measured as detected; redo the edits in its ⫼ Lanes & bands, or ✓ Checked there". **⫼ Lanes & bands** ("⚠ Hand edits NOT carried over to the new image: …"), the caption and the compliance check say the same, and the chart reads "⚠ check the densitometry" until you redo the edit in that lane or click **✓ Checked** in **⫼ Lanes & bands**. **↻ Re-detect** in the dialog keeps hand edits the same way.
4. Open **⫼ Lanes & bands** on the strip: it reads the same 7 lanes, reference lane and loading control as before. Click **⬇ CSV** for the new numbers, then re-export the figure and S1.

On the test re-run (tilted −2.0°), Level found −2.0°, and the re-analysed values were 0.30 / 1.00 / 0 / 0 / 0.40 / 1.60.

### Replacing the total-protein or loading-control blot

The blot a target is divided by (a total-protein stain, a loading control, or the total blot of a phospho/total pair) can be replaced the same way: right-click it › **⇄ Replace image…**. The toast says which panel reads it, for example "panel A is normalised to it — ↻ Update from densitometry in the linked chart measures it again and pairs it again". Re-level it if the new scan is tilted, then double-click the chart and click **↻ Update from densitometry**: "the ERK1/2 strip, the other target panel A is divided by, was measured again on its new image and paired again". Click **Apply**. On the test (a re-exposed total ERK1/2 blot under a pERK1/2 time course), every bar came back within 10 % of the truth and **Charts from densitometry** read current.

### A chart whose numbers you typed

Typing over the numbers in a linked chart's data box (to pool replicates by hand, say) cuts its link, and the dialog says so before you apply: "⚠ You edited the data: Apply unlinks this chart from the densitometry of panel A — a re-analysis will no longer update it, and the chart, caption and compliance check will say it is typed by hand." **Undo my edit** puts the linked values back. To pool replicates, use names instead (task 7): they keep the link.

If you apply typed numbers, the dialog reads "⚠ Not linked: typed by hand …", the chart shows "⚠ typed values · not linked to panel A" over its top edge on screen (not in exports), the caption says "Values entered by hand", and when the blot later changes (a replaced or re-analysed scan) everything says the numbers may be stale. On the test figure, after **⇄ Replace image…** on the strip:

- the replace toast: "a chart typed by hand from its densitometry no longer matches it — the chart says so; ↻ Link again in its dialog reads the new values";
- the chart, on screen and in exports: "⚠ typed values — out of date";
- the caption: "Values entered by hand. [⚠ Not current: the densitometry of panel A has changed since these values were entered — check them before submitting.]";
- **✓ Check journal compliance**: **Charts from densitometry** ✗ "… — double-click it › ↻ Link again, or check the typed values";
- the package's `source-data/C.csv`: "# WARNING: Values entered by hand; typed by hand and no longer linked to the densitometry of panel A, which has changed since …".

Double-click the chart: **↻ Link again** reads the current densitometry and links the chart again (Apply); on the test the re-probed lane 3 came back as 1.402 for a true 1.4, and the compliance row passed. **These are my own values** keeps your numbers and stops tying them to the blot.

## 12. More from the Lanes & bands dialog

Five tools in **⫼ Lanes & bands** for marking the blot, correcting the lanes and checking the numbers. Each change is one undo step (**↶ Undo** in the dialog, or <kbd>Ctrl/⌘+Z</kbd>), and each says in a toast what it did, what it renumbered or dropped, or why it could not be done. What you placed on the figure or checked from an analysis is updated with it, in the same undo step.

<kbd>⌘K</kbd> finds each tool by what it does: `place values`, `band boxes`, `dye front`, `replicate summary`, `linear range`, `split lane` (also `merge lanes`, `add lane`, `delete lane`). Each entry opens **⫼ Lanes & bands** on the panel you clicked last; the control itself is in the dialog.

### Rf from the well to the dye front

By default Rf is measured against the crop: 0 at its top edge, 1 at its bottom. To report the standard Rf (0 at the well, 1 at the dye front):

1. In the **Rf anchor — well … front …** row, type where the well and the dye front sit, each as a percentage of the crop height from the top (for example `5` and `85`).
2. Click **Set**, or press <kbd>Enter</kbd> in either field. The toast says what Rf is measured between now: "Rf is now measured from the well (5 % of the crop height) to the dye front (85 %) — in the table, the CSVs and the lane profile. The bands picked, the ladder sizes and every volume are unchanged". The note beside the buttons changes from "· Rf: crop-relative" to "· Rf: well→front", and the **Rf** column is recalculated: with the well at 5 % and the front at 85 %, a crop-relative Rf becomes (Rf − 0.05) / 0.80. On the test blot the band at Rf 0.501 became 0.564.
3. **⬇ CSV** states the basis in its header: "# Rf = (y − well) / (dye front − well); well at 5% and dye front at 85% of the crop height (set by the user)".
4. **Clear** goes back to the crop and empties the two fields: "Rf is crop-relative again (0 at the top of the crop, 1 at its bottom) — the bands picked, the ladder sizes and every volume are unchanged".

**What the anchors change, and what they leave.** Only the Rf that is reported: in the table, the CSVs, the lane profile, and the Rf a band is named by in the menus. Which band is charted or divided by, the bands you deleted by hand, the ladder sizes and every volume stay as they were. On a test blot with no ladder, **Band to chart** was picked by hand at "lane 2 band 1, at Rf 0.301"; with the anchors at 0 and 60 the same entry read "lane 2 band 1, at Rf 0.502", the charted values were the same to three decimals, and **Clear** gave "at Rf 0.301" back. A band above the well or past the dye front gets an Rf below 0 or above 1 and is counted: "1 band lies outside that span (Rf below 0 or above 1)", and "· Rf: well→front · 1 band outside it" beside the buttons. **↻ Re-detect** on the same crop keeps the anchors.

**Limits.** The two positions are typed, not clicked on the image, and apply to the whole panel (one well line, one front). **Set** refuses what it cannot use, and changes nothing: an empty field ("Type the well as a % of the crop height, from the top (0–100)"), a well below the front ("The well (90 %) is below the dye front (10 %) — the samples run down from the well: type the smaller number as the well"), and two values less than 2 px apart ("The well and the dye front must be at least 2 px apart"). Setting or clearing the anchors counts as a hand edit, so Methods then say "the result was then edited by hand". After a new crop the anchors stay on the same rows of the picture when the crop still holds both; otherwise, and after a replaced image, they are dropped and the toast says so ("the Rf anchors (well and dye front) were set on the old crop and are not carried over — Rf is crop-relative again").

> **Tip:** if the well or the dye front is outside your crop, leave Rf crop-relative and report sizes from the ladder instead.

### Values and boxes drawn on the blot

![A blot strip with a yellow box around every detected band and each band's value, relative to the reference lane, printed under it](img/western-blot-values-on-bands.png)

1. Pick what to print in the value menu: **Value: auto (best available)**, **÷ loading, rel. to reference lane**, **÷ loading control**, **÷ reference lane (fold)**, **% of lane**, **estimated kDa** or **volume (raw)**. Auto takes the most processed value the analysis has: the normalised ratio when there is a loading control and a reference lane, then ÷ loading, ÷ reference lane, estimated kDa when there is only a ladder, and % of lane when there is none of these.
2. Click **▣ Place values on bands**. Each value is printed under its band, on the figure: "Placed 6 "÷ reference lane" values on panel A — 4 bands left blank: 4 with no usable band at that position in the reference lane — they follow the analysis; drag any with ↖ Select". Here the four blanks are the ladder's bands, which have no fold-change.
3. Click **▭ Place lane/band boxes** to outline the region measured for every band: "Drew 10 band boxes across 7 lanes on panel A — they follow the analysis, and the figure key lists their colours; editable with ↖ Select". A saturated band's box is red, and the toast counts it: "(1 saturated band in red)".
4. Change the analysis and the figure follows, in the same undo step. With **Reference lane** changed from lane 2 to lane 3 the toast read "The “÷ reference lane” values placed on panel A were updated (6)" and the six numbers on the figure went from 1, 0.499, 0.246, … to 2, 1, 0.493, …; **↶ Undo** brought the reference lane and the old numbers back together. After a lane edit it reads "the “÷ reference lane” values placed on panel A were updated (5, 6 before); the band boxes on panel A were redrawn (9, 10 before)". When no band carries the value any more (the loading control was dropped), the values are taken off: "the 12 “÷ loading (rel. ref.)” values placed on panel A were taken off the figure: no band carries that value now".
5. The values and boxes are annotations tied to the panel: they move with it, flip and turn with it (**⚙ › ⇄ H**, **↻ 90°**), export with the figure, and can be dragged or deleted with **↖ Select**. Placing again replaces the panel's set; it never stacks a second one.
6. **✕ Remove overlay** takes this panel's values and boxes off ("Removed 16 overlay annotations from panel A"). **✕ Remove analysis** takes them with the analysis ("Lane analysis removed from panel A, with its 6 densitometry values and 10 band boxes (Ctrl/⌘+Z brings it back)"), and removing the panel takes them with it ("Panel A removed, with the 10 band boxes and 9 densitometry values placed on it — Ctrl+Z brings it back").

**What the reader is told.** The figure key gains a row per kind of box, in the colour the boxes are drawn in: **Export › Legend key** reads "Band region measured (yellow, box); Saturated band (not quantified) (red, box).", in the standalone key and in the key placed on the figure. **✦ Generate Caption** says what the numbers and boxes are: "(A) Panel A. Numbers beneath the bands: band volume relative to the same band in lane 2. Yellow boxes mark the region measured for each band." Methods say the same: "The numbers printed beneath the bands in the figure are band volume relative to the same band in lane 2. Yellow boxes mark the region measured for each band in the figure."

**Limits.**
- A value the analysis does not have cannot be placed: "No band carries a "÷ loading" value — pick a loading control first" (or "set a reference lane first", "fit the ladder first").
- **volume (raw)** leaves a saturated band blank, since a clipped band's volume is an underestimate: "Placed 9 "volume" values on panel A — 1 band left blank: 1 saturated (clipped, so its volume is an underestimate)". **estimated kDa** leaves the ladder's own bands blank: "4 bands left blank: 4 in the ladder lane (the ladder’s own bands)".
- The letters are black with a white outline or white with a dark outline, whichever reads better on the blot under them as it was displayed when they were placed. After **Invert**, place them again (the compliance check's **Densitometry** row says when they have become hard to read). A PowerPoint export keeps the letter colour but has no outline.
- A value you dragged keeps its offset from its band when the overlay updates, and one you deleted stays off. A single box you resized or recoloured is drawn again at its band in its kind's colour; a colour given to every box of a kind is kept.
- Lane numbers from **▦ Place lane numbers on detected lanes** are numbered again after a lane edit ("the lane numbers on panel A were placed again: 1–6") unless you typed over them. MW labels are not moved when their ladder lane is deleted; they are marked stale ("MW labels 100, 50 and 25 of panel A not moved: no ladder lane is set now — they are marked stale"), and the compliance check's **Densitometry** row says so.
- A click on a value or a box selects that mark and picks its strip with it: <kbd>⌘K</kbd> `densitometry` then opens that strip's analysis, as it does after a click anywhere else on the strip or on its row in **Images**. A strip picked afterwards is the one that opens. The dialog's title names the panel it shows.
- The key lists the boxes wherever they are drawn. After **Arrange › ⇱ Pop out to free layout** the boxes and values are still drawn, the key keeps its rows (in the text, the key file and the key placed on the figure), and the caption and Methods still say what the numbers and the boxes are, for as long as the popped-out picture keeps the crop that was analysed. **⫼ Lanes & bands** itself works on grid panels: switch **Layout** back to **Grid** to change the analysis.
- On narrow lanes three-decimal values from neighbouring lanes can touch, as in the picture: drag them apart, or print a shorter value (**% of lane**).

> **Tip:** boxes on the figure are a quick way to show a reviewer exactly what was integrated; take them off before the final export if the journal wants clean blots.

### Replicate blots: mean ± SEM in one CSV

1. Analyse each replicate blot the same way: the same lanes, ladder lane, reference lane and loading control, and the same band under **Band to chart**.
2. In any of their dialogs click **⬇ Replicate summary CSV**. The toast says what was pooled and at which band: "Replicate summary: 6 lanes × 3 blots (mean ± SEM) saved; Methods now states it and the submission package includes it — Panel A: the band at 57.8 kDa (the largest band in reference lane 2); Panel B: the band at 57.8 kDa (the largest band in reference lane 2); Panel C: the band at 57.8 kDa (the largest band in reference lane 2)".
3. The file (`figure-replicate-densitometry.csv`) has one row per lane with `n`, `mean`, `SD`, `SEM`, `CV` and one column per blot. Its header names the metric, the blots and each blot's band ("# Band: Panel A: the band at 57.8 kDa (the largest band in reference lane 2); …"), and says how the statistics are computed: SD is the sample SD (n − 1), SEM = SD/√n, CV = SD/|mean|.
4. Methods gain the sentence "Band volume relative to lane 2 is reported as mean ± SEM of n = 3 replicate blots (Panel A, Panel B, Panel C; …); SD is sample (n − 1) and SEM = SD/√n.", and **📦 Export submission package (ZIP)** carries the file as `source-data/panel_A-replicate-densitometry.csv`, named after the blot whose dialog you exported from.

On three test blots (lanes loaded 1 / 0.5 / 0.25 / 1 / 0.5 / 0.25 with scatter, relative to lane 2) the means came out within 0.02 of the true means and the SDs within 0.02.

**What is pooled, and what is not.**
- A blot that is not a replicate of the one you export from is left out and named, in the toast and in the file: with strip C made relative to lane 3, "… 6 lanes × 2 blots … left out: Panel C (relative to lane 3, not lane 2)" and "# Left out (not replicates of this blot): Panel C (relative to lane 3, not lane 2)". The same goes for a blot with a different normalisation, another number of sample lanes, its ladder in another lane, or an analysis that is out of date.
- Blots charted at different bands are not pooled: nothing is saved. With **Band to chart** on auto, a weaker exposure can land on another band: "Cannot summarise replicates: the blots are not charted at the same band — Panel A at 57.8 kDa (the largest band in reference lane 2); Panel B at 85.5 kDa (the largest band in reference lane 2). Pick the band under Band to chart in each blot's ⫼ Lanes & bands (a band picked by hand in every blot is taken as the same band), then try again". With panel B's **Band to chart** set to "lane 2 band 2, at 57.8 kDa" the summary was saved, and its header read "# Band: Panel A: the band at 57.8 kDa (the largest band in reference lane 2); Panel B: the band at 57.8 kDa (picked in the dialog)".
- With one analysed blot there is nothing to pool: "A replicate summary needs at least 2 analysed blots with the same lanes and normalisation; this figure has 1. Analyse each replicate blot, then try again".

**Limits.** Lanes are matched by their order, so the replicates must be loaded in the same order. The blots are named by panel (`Panel A`), not by file. The reference lane is 1 in every blot, so its SD is 0. A band picked by hand in every blot is pooled even when the positions differ, under a "# WARNING:" line in the file. Methods and the package carry the summary only while the blots still give it: change a reference lane or a lane count afterwards, and export it again. The export is an undo step of its own: **↶ Undo** right after it says "Undone: replicate summary" and takes the Methods sentence and the package file, and nothing you did before it; export again to state the summary again. FigureLab runs no statistical test.

> **Tip:** for a bar chart of the same pooling, give the blots one **shown as** name in the chart (task 7); the CSV is for the table or the statistics program.

### Check the linear range with a dilution series

Band ratios mean something only where signal rises in proportion to the amount loaded. Load a dilution series of one sample on the gel and check it:

1. Analyse the blot. Set the **Ladder lane**, so that it is not counted as a sample, and check that **Band to chart** is the band of the series: that is the band tested.
2. In the **Loads** field beside **⟂ Check linear range** type the relative amount loaded in each sample lane, left to right: `1,2,4,8,16,32` for a two-fold series. Type `0` for a lane to leave out, and decimals with a point.
3. Click **⟂ Check linear range**, or press <kbd>Enter</kbd> in the field. Starting from the most loaded lane, each lane is compared with the line through the origin and the lanes with less loaded; a lane 15 % or more below that line is out of the linear range and is set aside before the next lane is tested. The toast names the band and the lanes: "Linearity of panel A, the band at 57.8 kDa (the largest band on the blot), loads 1, 2, 4, 8, 16, 32: lane 7 falls 30 % below the line through the lanes with less loaded — saturating, out of the linear range; linear up to lane 6 (R² = 1.000 over 5 lanes); the band in lane 7 has clipped pixels — the band tested is the one under Band to chart: pick the dilution series’ band there if this is not it" (a test series loaded 1 to 32 whose top lane was overexposed). A series that holds reads "Linearity of panel B, the band at 57.8 kDa (the largest band on the blot), loads 1, 2, 4, 8, 12, 16: linear across the series (R² = 1.000 over 6 lanes)".
4. The result stays with the analysis. It is shown under the buttons ("⚠ Linear range — …" or "✓ Linear range — …") and again, with the loads, when you reopen the dialog; **⬇ CSV** carries it as a "# Linear range (dilution series): …" line; and Methods state it: "Proportionality of signal to the amount loaded was checked on the dilution series of this blot (relative loads 1, 2, 4, 8, 16, 32) for the band at 57.8 kDa, against a line through the origin: band volume was proportional to load up to lane 6 (R² = 1.000, 5 lanes); lane 7 fell 30% below that line and is outside the linear range."
5. When the analysis changes (another **Band to chart**, a re-detection), the check is made again on it; when the loads no longer fit the lanes (a lane deleted), it is cleared and the toast says so.

**Limits.** One amount per sample lane, or it is refused: "Give one relative amount per sample lane: 3 typed for 6 sample lanes (the ladder lane is not counted; type 0 for a lane to leave out)"; an entry that is not a number is named ("Entry 3 of the loads, “x”, is not a number"). At least three lanes with a band and a load above 0 are needed ("At least 3 lanes with a measured band and a load above 0 are needed for a linearity check — 2 here"), and a lane is tested only against at least two lanes with less loaded: the two least loaded lanes are never called saturating, so start the series well below the range you want to use. A band that hardly changes across the series is reported as "not a dilution series": pick the series' band under **Band to chart**. The result is not written to the caption or the compliance report.

> **Tip:** keep the amounts you quantify inside the range the series shows to be linear; a ratio taken from a flattened band understates every difference.

### Add, split, merge or delete a lane

When detection gets a lane wrong, correct it instead of re-running with another lane count. The buttons act on the lane chosen in the **Lane profile** menu, and each says what it did and which lanes it renumbered.

1. **＋ Add lane** inserts a lane in the widest gap between lanes; drag its edges onto your lane in the preview: "Lane added as lane 3 (x 299–390; 1 band found in it — drag its edges to your lane) — 7 lanes now; lanes 3–6 are now lanes 4–7".
2. **⊟ Split lane** cuts the profile lane in two at its middle (two lanes detected as one): "Lane 3 split into lanes 3 and 4 at x 406, and their bands found again — 7 lanes now; lanes 4–6 are now lanes 5–7".
3. **⊞ Merge with next** joins the profile lane with the lane to its right (one lane detected as two): "Lanes 3 and 4 merged into lane 3, and its bands found again — 6 lanes now; lanes 5–7 are now lanes 4–6".
4. **✕ Delete lane** removes the profile lane (a scratch or the membrane edge taken for a lane): "Lane 3 deleted — 6 lanes now; lanes 4–7 are now lanes 3–6".
5. Read the rest of the toast: it names what followed the edit and what was dropped (below). The dialog keeps a line "Lanes edited by hand: …" under the lane positions.

On the test blot: lane 3 merged with lane 4 (7 → 6 lanes), split again (7), deleted (6), a lane added in the gap (7), and four presses of **↶ Undo** put the detected lanes back exactly.

**What a lane edit keeps, and what it drops.** Everything the analysis holds by lane number is renumbered together: the **Reference lane**, the **Ladder lane**, the bands you deleted by hand and the loading-control pairing. What cannot follow is dropped, and named in the toast:

- **Reference lane and ladder lane.** They stay on their lane under its new number. With the ladder lane (lane 1) deleted: "Lane 1 deleted — 6 lanes now; lanes 2–7 are now lanes 1–6; the reference lane is the same lane, now lane 1; lane 1 was the ladder lane — its molecular-weight fit went with it". A reference or ladder lane that you split is no longer one lane, so the choice is dropped and you are asked to pick it again.
- **Loading control.** Lanes are paired with the loading blot's by order, so the two blots must have the same number of lanes. When they still do, the pairing follows: "the loading control is paired again, lane for lane by order (6 lanes each)". When they do not, it is dropped: "Lane 7 deleted — 6 lanes now; Loading control dropped: panel C has 7 lanes (detected for this pairing) and this panel has 6 — lanes are paired by order, so the counts must match. Open panel C's analysis, set its lane count, and pick it again". The dialog then shows "⚠ Loading control dropped when the lanes were edited: …", **Loading control** reads **none**, the CSV says "# Loading control: none", and no ÷ loading value is shown in the table or left on the figure.
- **Bands.** Bands are found again in every lane whose width changed. A band you had deleted by hand there is deleted again; a band you added or re-edged by hand there is not kept, and the toast says which lane to redo.
- **On the figure.** Values, band boxes and lane numbers are placed again on the new lanes; MW labels of a deleted ladder lane are marked stale. A lane table is not re-mapped: "the lane table has 7 columns for 6 lanes now — it is spaced evenly until you match it (⊞ Lane table…)".
- **Linear-range check.** Made again, or cleared when the loads no longer fit the lanes.

**What ↻ Re-detect keeps.** On the same picture and crop, with the **Lanes** field as it was, a re-detection keeps the lanes you edited and finds their bands again: "The lanes you edited by hand were kept (the lane at x 754–844 deleted), and their bands found again". With a lane count typed in **Lanes**, or after a new crop or a replaced image, the edits cannot be placed; the lanes are as detected, and the toast names what was lost: "⚠ NOT carried over: lane edits made by hand (the lane at x 754–844 deleted) — the lanes are as detected with the lane count typed — redo them in ⫼ Lanes & bands". The reference lane is found again by where it is.

**Limits.** A split is always at the midpoint and an added lane always goes in the widest gap; drag the edges afterwards. A button that cannot act says why and changes nothing: "Lane 7 is the last lane — there is no lane to its right to merge it with"; "No room for another lane: the widest gap is … px and the lanes are about … px wide …"; a lane too narrow to split; the only lane left. Lane edits count as hand edits: Methods say "the result was then edited by hand". They are not carried to a new crop or a replaced image: make them again there.

> **Tip:** correct the lanes first, before you choose a reference lane, pair a loading control or chart. After a lane edit on a blot that is already paired or charted, read the toast to its end and look at the lane positions line ("Lanes at x: 1 79–170 · 2 192–282 …").

> **Tip:** when a lane edit drops the loading control, make the same edit on the loading blot (its own **⫼ Lanes & bands**): the lanes pair by order, so both blots need the same lanes. On the test blots, deleting lane 7 on the loading blot and then on the target paired them again, and lanes 2–6 read what they had read before.

The numbered steps and the toasts quoted in this task are replayed in `verify/western-blot.verify.js` (steps G.1–G.12), on generated blots whose loads are known. What this task states but the script does not replay (a dragged value keeping its offset, a quarter turn, letters on a light-on-dark blot, PowerPoint, MW labels marked stale, a split reference lane, bands added by hand, a new crop, the "# WARNING:" line, "not a dilution series", a linear-range check made again or cleared, and the lane buttons' refusals other than the last lane's) is covered by the app's own tests, `tests/rev-gel.spec.js` (gel-01 to gel-23); so are the key after a plain switch of **Layout**, the key placed on a popped-out figure, a strip picked after a mark was selected, the dialog's title after an undo, and Redo of a replicate summary, in `tests/rev-gel2.spec.js` (gel2-01 to gel2-04). A replaced image is covered by neither: the wording comes from the app's code. The gel tools have been tested in Chromium only.

## Tips

- Order of work: crop → analyse every target blot (ladder, reference lane, loading control) → MW labels → lane table → chart → letters → journal and width. MW labels and lane tables follow their panel through later layout changes, but the lane table needs the analysis to find the lanes.
- 📐 Level on a band row is more reliable than ✨ Auto on a sparse blot; Auto suits dense images such as total-protein stains. On a doublet, click along the lower, stronger band of the pair.
- In a batch crop each scan opens with the previous box; leave **X** as it is so the ladder and lanes line up.
- Analyse the loading control or total-protein panel as well if you want its own CSV; the target blot's dialog reads it either way, and it is never charted as a series.
- <kbd>⌘K</kbd> reaches everything here by name: `batch crop`, `densitometry`, `lane table`, and the tools of task 12 (`place values`, `band boxes`, `dye front`, `replicate summary`, `linear range`, `split lane`). They act on the panel you clicked last; with none picked they ask **Which panel?**. A click on a value or a box placed on a strip picks that strip too.
- Phospho over total: **Loading control** › the total blot › **Another target (phospho/total)**, not **Loading band(s)**: the chart, caption and Methods then call it a ratio to that blot, and the compliance check does not take it for a loading control.
- Co-IP: after **Another target**, choose the bait under **Divide by**; left on auto, the IgG chain is summed into the denominator and the figure is flagged until you choose.
- A dilution series on the same gel settles whether your bands are in the linear range: **⟂ Check linear range** ([task 12](#12-more-from-the-lanes--bands-dialog)).
- A doublet (pERK1/2): leave **Count the doublet as one band** ticked unless you mean to chart one band of the pair; the ratio is then the same reading in every lane.
- Replicate lanes: give them one name (shown as, or a lane-table row of names) rather than typing their mean into the chart. Names keep the chart linked; typed numbers do not.
- Before submitting, run the compliance check and add the legend key and caption: [journal-submission.md](journal-submission.md). More shortcuts: [tips-and-tricks.md](tips-and-tricks.md).

## If something looks wrong

- **The MW fit fails.** Type at least three marker sizes, only the ones inside the crop, top to bottom. If the crop shows only two, make the crop taller.
- **A lane is missing or doubled.** Drag the lane edges in the preview, use **＋ Add lane**, **⊟ Split lane**, **⊞ Merge with next** or **✕ Delete lane** on the lane shown in **Lane profile** ([task 12](#add-split-merge-or-delete-a-lane)), or change the lane count and press **↻ Re-detect**. Lanes without signal are inferred from the lane spacing and marked *inferred*.
- **"Loading control dropped: …" after a lane edit.** The two blots no longer have the same number of lanes, and lanes are paired by order. Make the same edit on the loading blot, then pick it again under **Loading control** ([task 12](#add-split-merge-or-delete-a-lane)).
- **"⚠ NOT carried over: lane edits made by hand …".** A re-detection with another lane count, a new crop or a replaced image cannot place the lanes you edited: they are as detected. Make the edits again, or press **↶ Undo**.
- **"Cannot summarise replicates: the blots are not charted at the same band".** Pick the same band under **Band to chart** in each blot ([task 12](#replicate-blots-mean--sem-in-one-csv)).
- **The lane table columns are evenly spaced, not on the lanes.** The panel has not been analysed; open **⫼ Lanes & bands** on it first. Or a lane edit changed the number of lanes ("the lane table has 7 columns for 6 lanes now — it is spaced evenly until you match it (⊞ Lane table…)").
- **The analysis opened on the wrong panel.** **✕ Remove analysis** in that dialog takes it off (one undo step); click the right strip (anywhere on it, a value or a box placed on it included) and press <kbd>⌘K</kbd> `densitometry` again. The dialog's title names the panel it shows.
- **Lane-table labels are drawn small.** The table keeps the figure's text size through presets and width changes; only names too long for their lanes are drawn smaller. Use the **Text size** row's **Widen** button, or shorter names.
- **A blot is missing from the chart.** The toast named it as "left out": it has no reference lane or loading control, or not the same ones. Set them in its **⫼ Lanes & bands**, then click **📊 Chart these values** there: the existing chart is updated.
- **A lane reads n.d. but has a band.** The band is not at the charted position. Check **Band to chart** in **⫼ Lanes & bands** and pick the right band.
- **A co-IP or phospho/total ratio is too low in every lane, or the chart says "every band is summed as the denominator".** The blot you divide by holds more than one band per lane (an IgG chain, a doublet). Choose under **Divide by** in **⫼ Lanes & bands** ([A co-IP](#a-co-ip-prey--bait-and-the-igg-chains)).
- **Row labels run into each other.** Tick **Arrange › Row labels horizontal**.
- **A value label was left off a band.** **▣ Place values on bands** leaves a band blank when it has no such value: ladder bands have no ratio, and a saturated band is not quantified. The toast counts them and says why.
- **The values on the blot changed, or went.** They follow the analysis: a new reference lane, a lane edit or a re-detection updates them, and a dropped loading control takes ÷ loading values off. The toast says which; **↶ Undo** takes the change and the numbers back together.
- **MW labels sit between the ladder bands after a revision.** The scan was replaced and not yet re-analysed. **↻ Update from densitometry** in the chart moves them onto the new ladder; or click **↕ Place MW labels on the ladder bands** again.
- **Replicates of a doublet target jump (one lane much lower than its partners).** The doublet is read as two bands in some lanes and one in others. Check the doublet line in **⫼ Lanes & bands**: with **Count the doublet as one band** ticked every lane is read the same way; a lane it still names holds a different number of bands, so fix it on the lane profile ([A doublet](#a-doublet-perk12-p44p42)).
- **The chart says "⚠ check the densitometry".** Something needs a look before the chart is called current: hand edits not carried over, a doublet lane that differs, or a typed Y title the values no longer match. Its dialog says which. The buttons that clear it are **✓ Checked** and **✓ These lanes are right** in **⫼ Lanes & bands**, and **✓ Y title is right** in the chart's dialog.
- **Replicate lanes show as separate bars.** Their names differ: give them exactly the same **shown as** name (task 7).
- **The chart says "typed values" or "Not linked".** Its numbers were typed in the Chart dialog. Double-click it › **↻ Link again**, or **These are my own values** if you meant them.
- More: [troubleshooting.md](troubleshooting.md).
