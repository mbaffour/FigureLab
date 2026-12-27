# Phage and microbiology figures

## What you'll make

A one-grid figure for an ASM journal: a calibrated TEM of the virion with head and tail measured, two plaque plates at the same magnification with their plaques counted, a spot assay with a dilution row over it, lysis curves from a replicate CSV, a gene map read from a GenBank file, and the legend key under them.

![A six-panel phage figure: TEM, two plates and a spot assay with its dilution row on top, lysis curves and a gene map below, and the legend key under them](img/phage-figure.png)

## You need

- A TEM micrograph with the microscope's info strip and scale bar burned in (TIFF, 8- or 16-bit).
- Plate photos with a ruler or a dish of known size in the frame (JPEG is fine).
- A spot-assay photo.
- Growth or lysis data as a CSV: a time column and one column per replicate (`MOI_0_rep1`, `MOI_0_rep2` …), tidy rows, or a plate reader's export as it comes (one column or one row per well, with the reader's block of settings above the table).
- A GenBank (`.gb`) or FASTA file of the genome or region you want to draw.

Everything here stays a grid panel: charts and gene maps get letters, spans, the legend key and undo like the pictures. You do not need freeform for this figure.

## 1. Add the pictures

1. Images › **Drop or click to add images** and pick the TEM, the plate photos and the spot assay. They fill the grid as A, B, C, D.
2. Panels with no calibration start with their scale bar off. You switch each one on by calibrating it (below).

## 2. Calibrate the TEM from its burned-in bar

1. Open panel A's ⚙ (in its row in the image list). Right-clicking the panel on the canvas › **📏 Scale bar / calibrate…**, or ⌘K `add scale bar`, leads to the same place.
2. Click **🔍 Auto-detect scale bar**. It finds the burned-in bar and opens a dialog with its length in pixels (400 px here). Under the lengths, leave **Also draw FigureLab's bar — in a corner clear of this one, so the two do not overlap** chosen (this bar sits in the info strip that task 3 crops off), then pick the length printed on the bar (**200 nm**). The toast reads *Scale set: 0.5 nm/px (400 px = 200 nm) · FigureLab's 200 nm bar is drawn bottom right (⚙ › Scale bar › Corner moves it)*: FigureLab's bar takes the length you picked.
3. If it says *No scale bar found in the bottom third of the image*, click **🔬 Calibrate from image** instead.
4. In the Scale Calibration dialog, click near the left end of the bar, then near the right end. Clicks a little inside the ends snap to the bar's real ends, and the dialog says so: *Distance: 400.0 px (original image) — snapped to the ends of the bar (your clicks were 391.2 px apart; type that under Pixel distance to use them)*.
5. Type the bar's length in **Known length** (200), set the unit to **nm**, and click **Apply**. The calibration is the same 0.5 nm/px, and a 200 nm bar is switched on.
6. To use another length, type it in ⚙ › Scale bar › **Bar length** and pick the unit beside it, or click **Auto**.

![The calibration dialog after the clicks snapped to the bar ends](img/phage-calibrate.png)

If you know the bar's length in pixels, type it in **Pixel distance** instead of clicking.

**When the burned-in bar stays in the picture** (a light micrograph whose camera software drew a bar in a corner, and you do not crop it off), choose **Keep the bar in the image as the scale bar — calibrate only, draw no second bar** in the Auto-detect dialog before you pick the length. The panel is calibrated and FigureLab draws no bar of its own, so the figure does not show two bars. On a test phase-contrast photo with a 200 px bar the toast read *Scale set: 50 nm/px (200 px = 10 µm) · the 10 µm bar in the image is the scale bar — FigureLab draws none (⚙ › Scale bar › Enable adds one, clear of it)*, and the caption said *Scale bar (in the image), 10 µm (0.05 µm per pixel).*

The microscope's own label on a kept bar shrinks with the panel. When it prints below 6 pt, the compliance report's **Text size** row names it (in the test, a 10 µm label in a one-cell panel: *The scale-bar label burned into the picture of G (about 4.9 pt) prints below 6 pt at this size …*), and its **Draw FigureLab’s bar instead** button draws FigureLab's bar at the figure's text size and crops the image's own bar off, so the picture shows one bar (the toast ends "the image’s own bar cropped off B (bottom 12 %)", with the percentage it took).

**Two bars on one picture.** If the bar in the image and FigureLab's bar are both showing, the compliance report's **Scale bar drawn** row names the panel: *two scale bars on A — the bar burned into the picture (250 µm) and FigureLab’s own*. Its two buttons each leave one: **Keep the image’s bar only** switches FigureLab's off, and **Crop the image’s bar off** crops the strip that holds it (*The image’s own bar cropped off A (bottom 12 %)*).

**A slide scanner's bar in a label box.** Auto-detect measures the bar, not the white (or black) box drawn behind it, and its dialog shows a crop of the picture with the measured bar outlined in red, so you can see what was measured before you pick the length. When it finds the box but no bar it can measure, it refuses and calibrates nothing: *A label box was found in the bottom half of the image, but not a bar inside it that could be measured*. Use **🔬 Calibrate from image** then.

**After ⇄ Replace image on a calibrated micrograph** (a new TEM of the same virion, say), a pixel size measured on the old picture (with 🔍 Auto-detect or 🔬 Calibrate from image) is cleared: it says nothing about the new picture, which may have been taken at another magnification. The toast says so: *Panel A: phiGuide_negstain_0042.tif → phiGuide_negstain_0057_hiMag.tif — crop and label kept, but calibration cleared: 0.5 nm/px was measured on the image (400 px = 200 nm) of the old file, which says nothing about the new one — the new picture has a 320 px bar: 🔍 Auto-detect scale bar in ⚙ and say what length it shows*. Click **🔍 Calibrate on its bar…** on the toast, or **Calibrate the new picture…** on the compliance report's **Scale-bar calibration** row (✗ *calibration predates the replaced image*), and pick the length printed on the new bar. In the test the new bar was found at 320 px, and **100 nm** gave 0.3125 nm/px. A pixel size from the objective or typed by hand is kept for a file of the same pixel size, and the toast says it was kept.

**A pixel size carried over from another file** is kept but not trusted. This is the case after **⇉ Same µm/px on ticked panels** (task 5) followed by **⇄ Replace image…**: the new photo may have been taken closer. The toast says *calibration 52.63 µm/px kept (copied from panel A …) … ✓ Check journal compliance flags it until you confirm it*, the panel's row in **Images** shows a **⚠ µm/px kept** chip, and the **Scale-bar calibration** row warns *calibration kept from another file — B: 52.63 µm/px (copied from panel A …) was kept when ⇄ Replace image put … in place of …*. Click **Same set-up — confirm** if the new photo was taken with the same camera, lens and distance, or **Calibrate…** to measure it. The flag is saved with the figure and stays until you do one of the two. A new file that carries its own pixel size (a Fiji TIFF) uses its own (*calibration 0.08 µm/px from the new file’s ImageJ metadata*), and one whose pixel size cannot be read clears the old value (*calibration cleared: the new file carries a pixel size FigureLab could not read (ImageJ unit “furlong”)*).

**Old rulers after a replace.** Rulers drawn on the old picture are marked out of date; the **Measurements** row's **Remove the old rulers** button takes them off in one step (*2 rulers drawn on the old picture removed*).

## 3. Crop off the info strip

1. In panel A's ⚙, under **Clip shape**, the four boxes **T**, **L**, **B**, **R** under **Crop % cut from each edge** are the percent cut from each side.
2. Type the strip's height as a percent of the image height in **B** (a 70-px strip on a 1024-px image: **7**), and press **R** (it redraws even with the cursor still in the box) or click **⟳ Render**.

The calibration and the bar stay: they are in source pixels, not in the crop.

## 4. Measure head and tail

1. Give the micrograph room so you can click precisely: ⚙ › **Panel span (grid mode)** › **Col span** 2, **Row span** 2. The other panels drop out of the grid until you put the span back, and the toast names them: *3 panels (B, C, D) have no cell in the 2 × 2 grid and are not drawn — add rows or columns, or press ⊞ Fit grid to panels*. That is expected.
2. Measure › **⊢ Ruler**. Drag across each capsid (flat side to flat side) and along each tail (from the capsid to the baseplate).
3. In the **Rulers** table under Measure, type a name in each row: `capsid`, `tail`. Below the table you get one line per name, for example *capsid · panel A: n = 3, 70.1 ± 0.4 nm (mean ± SD)*. Named rulers are written into the caption and Methods while they are on the figure: the panel's part of the caption gains *Capsid 70.1 ± 0.4 nm (mean ± SD, n = 3) and tail 99.5 ± 0.6 nm (mean ± SD, n = 3).*, and Methods say *Lengths in panel A (capsid and tail) were measured in FigureLab with a ruler …*. Generate the caption before you clear the rulers, or keep them on.
4. Click **⬇ Ruler lengths CSV**. It has one row per ruler with its name, length, the source-pixel ends and where the calibration came from.
5. To take the rulers off the figure: Annotate & Draw › **✕ Clear** › **Confirm** (this removes every annotation), or click × on single rows in the Annotations list. Set the span back to 1 × 1.

On the test micrograph (0.5 nm/px) three capsids read 70.1 ± 0.4 nm against a true 70 nm, and three tails 99.5 ± 0.6 nm against 99.3 nm. A ruler end is only as fine as one figure pixel, which is why you enlarge the panel first (the CSV states the source px per figure px).

## 5. Plaque plates at the same magnification

1. Plate B's ⚙ › **🔬 Calibrate from image**. Click two labelled marks of the ruler in the photo, here 0 and 10 mm (or type the distance in **Pixel distance**), type the distance between them in Known length (**10**; for the 0 and 2 cm marks of a ruler in cm, 20), pick **mm** (the unit menu opens on the unit you used last, **nm** after the TEM), **Apply**. The toast reads *Scale set: 45.45 µm/px (220.0 px = 10 mm) · scale bar 10 mm*. The bar switched on is a round length about a fifth of the field (10 mm on these 55 mm wide photos), not necessarily the distance you typed; if it sits on the ruler sticker, ⚙ › Scale bar › **Corner** moves it. Clicks snap to a solid bar's ends but not to ruler ticks: click **1:1** above the picture to see one photo pixel per screen pixel, scroll to the ruler and click each tick's centre (**Fit** shows the whole photo again). In the test, clicks on the fitted photo gave 219.88 px for the true 220.
2. Tick the checkboxes of rows B and C (left of each row), then in B's ⚙ click **⇉ Same µm/px on ticked panels**. The toast reads *45.45 µm/px from B → C (10 mm bar)*. Use this only for photos taken with the same camera set-up.
3. Untick the rows.

**No ruler in the photo?** Calibrate on the dish. In **🔬 Calibrate from image**, click the dish's rim on one side and on the opposite side, across its widest point, and type the dish's inner diameter as the known length (**90** mm for a standard plate). In the round-6 test the two clicks read 1709 px on a dish 1710 px across, an error of 0.06 %. Say in Methods that the scale comes from the dish diameter.

## 6. Count plaques in the dish

1. Measure › **🔢 Count**.
2. Set the menu to **dark objects (plaques)** and tick **round (a dish)** (the box or its words).
3. Drag a box around the dish on the canvas, from one side of the rim to the other. The count is made inside the ellipse that box draws.
4. Read the result under the tools: *Objects detected* (here *Objects detected: 45*), the equivalent diameter (mean ± SD, in the panel's units) and the foreground area. Plaques cut by the ellipse are not in that number; when there are some, the line adds how many, as *(+N cut by the ellipse's edge — the rim — not counted)*. The dark dish wall along the ellipse's edge is not counted as plaques: when the ellipse runs along it, the line says *(the dish wall along the ellipse's edge is left out)*. Each counted object is marked on the panel so you can check it.
5. **⬇ Export Measurements CSV** saves the result: one row per count, with the objects counted (dark or bright), the region (ellipse or box), how many plaques the rim cut (**Cut by the rim (not counted)**), **Dish wall (left out)**, the equivalent diameters (mean, SD, median, unit, and each object's), the areas and the **Source file** the count was made on. **Area px²** and **Area µm²** are the dish region you drew; **Objects area px²** and **Objects area µm²** are the plaques inside it. Click **🔢 Count** again to turn the tool off.
6. The count goes into the caption by itself (*45 objects counted inside the dish; equivalent diameter 861 ± 115 µm (mean ± SD).* for plate B), and **✎ Write Methods paragraph** says how it was made (*Objects in panel B were counted in FigureLab by an intensity threshold … inside an ellipse drawn around the dish, objects cut by its edge being left out …*).

![Count result beside the plate it counted](img/phage-count.png)

On test plates with 45 and 30 plaques, Count found 45 and 30 (equivalent diameter 861 ± 115 µm on plate B). It is a single intensity threshold: touching plaques count as one, so move **Threshold** and count again if the marks show merged plaques.

**After ⇄ Replace image on a counted plate**, the old count belongs to the old photo. FigureLab marks it out of date: the replace toast says so (*Panel C: IMG_4415_BW25113.jpg → IMG_4431_BW25113_repeat.jpg — crop and label kept, but Count 2 (30 objects) was made on the old picture — marked out of date and left out of the Measurements CSV, the caption and Methods; count again…*), Measure lists it as *Count 2 · 30 objects · ⚠ out of date: made on IMG_4415_BW25113.jpg*, and the compliance report's **Measurements** row warns (*Count 2 (30 objects) on panel C was made on IMG_4415_BW25113.jpg, since replaced by IMG_4431_BW25113_repeat.jpg — left out of the CSV; measure again or remove it (× in Measure)*). Count the new photo (steps 1–3 again); the new count goes into the CSV with the new **Source file**, and the old one is left out. In the test, the new plate (38 plaques) read *Objects detected: 36 (the dish wall along the ellipse's edge is left out)*.

## 7. Spot assay with a dilution row

1. Crop the spot assay so the spot columns fill the panel evenly: panel D's ⚙ › **Clip shape** T, L, B, R (here 10, 5.6, 10, 5.6). The dilution labels are spaced evenly across the panel, so this is what puts each one over its column. Keep from half a column spacing left of the first spot column to half a spacing right of the last, and the same for the rows; each box is that cut as a percent of the photo. On the test photo (1400 × 800 px) the eight columns are 156 px apart, the first at x = 156 and the last at 1244: keep 78–1322 px, so **L** = **R** = 78 / 1400 = 5.6 %. The four rows are 160 px apart from y = 160: **T** = **B** = 80 / 800 = 10 %. Your photo's numbers will differ.
2. Click panel D on the canvas, press **⌘K** (Ctrl+K), type `lane table`, press **Enter**. The command works on the panel you clicked last. The dialog title reads *Lane table — panel D*.
3. Set **Lanes** to the number of dilutions (8). Click the row's name box (the first box of the row) and type `Dilution`.
4. Click the first cell and type the whole row separated by **commas**: `10^{0}, 10^{-1}, 10^{-2}, 10^{-3}, 10^{-4}, 10^{-5}, 10^{-6}, 10^{-7}`, then press **Enter**. It fills across, and the toast says *Filled 8 cells of the row from lane 1*. `^{…}` is a superscript.
5. Check the preview at the top of the dialog: each label should sit over its column. Close the dialog with ×.

Separate the cells with commas or tabs (cells copied from a spreadsheet work too); the dialog's own hint says so. Spaces split a row only when every cell is a + or −.

### Row and column names for a spot assay, host-range matrix or plate

**Which to use.** The lane table above writes one row of labels over evenly spaced columns, so the photo must be cropped to its spots first. **▦ Label rows & columns…** names both the rows and the columns of a picture's own grid (strains down the side, dilutions or phages along the top), fits the grid to the spots without a crop, and writes the names outside the picture. Use it for a spot titre with several strains, a host-range matrix or a multi-well plate. Use one or the other on a panel, not both.

1. Add the plate photo and click its panel. Then open **Annotate & Draw › ▦ Label rows & columns…**. The panel's right-click menu, the **Label rows & columns…** button in its ⚙ drawer and ⌘K (`spot assay`, `host range`, `row labels`, `dilution`) open the same dialog. A chart or gene map is refused with "row and column labels go beside a picture".
2. Under **Row names — one per line, top to bottom**, type the strains or paste a column of cells from Excel. A new grid starts at 6 rows × 8 columns, and the row count follows the list: four names give *Rows set to 4 to match the 4 names — type another number in Rows if the picture has more*. Once you type a number in **Rows** yourself, it stays, and a longer list is flagged with a **Set Rows to …** button instead of being cut silently. A row of cells pasted from a spreadsheet (tab-separated) or a comma list is split into names too.
3. Set **Columns** (8 for a tenfold series from 10⁰ to 10⁻⁷). Then use **Quick fill columns with a dilution series 10⁰, 10⁻¹, …** (**from 10^** 0, **each** 10 -fold) and press **Fill**. The toast reads *8 column names filled: 10⁰ … 10⁻⁷*. The exponents are real superscripts with a true minus sign. Other fills: first "neat" or "undiluted", hundredfold (each 100), ratios (each 2 writes 1, 1:2, 1:4 …), 1, 2, 3 … and A, B, C ….
4. Optionally type a title for each axis: **Title beside the rows, e.g. Strain** and **Title over the columns, e.g. Phage dilution**. Titles use the heading size and the names use the text size, both in points, and both keep their size when you change the printed width.
5. Fit the grid to the spots. The dialog's picture outlines each cell (the outlines are never exported). Drag any of the four sides onto the outer rows and columns, or type the margins under **Grid edges, % in from the picture's** left / top / right / bottom. **Whole picture** puts the grid back over the whole cropped picture (*The grid covers the whole picture as it is cropped now, divided evenly*).
6. Choose where the names go: **names left / right of the picture**, **names above / below**, and **auto / across / upright** for the column names. Auto turns them upright when one is wider than its column, and the dialog says so. Press **Done**.

The panel letter moves outside the picture, to the top left of the names. The panel takes the room the names need from its own cell, so neighbouring panels do not move. If the names need most of the cell, the dialog and **Check › Row and column labels** say *the names take … % of the panel's width … so the picture is drawn small*. If the cell cannot hold them at all, the names are still drawn whole and the check says how much room they need.

The caption gets a sentence such as *(A) Rows (Strain): MG1655, …; columns (Phage dilution): tenfold dilutions 10⁰–10⁻⁷.*, which also goes into the alt text and the RowColLabels column of the metadata CSV. The names are real text in SVG, PDF and PowerPoint. Session save, undo (one step per change) and freeform layouts keep them. A crop that cuts off a row leaves that name out and says so. A quarter turn or a mirror moves the names with the picture. **⇄ Replace image…** keeps them, and flags the grid for a look if the new picture's size is different: press **Grid checked** in the dialog once it fits.

**Limits.**

- Every row of the grid has the same height and every column the same width.
- The edges are dragged on the dialog's picture, not on the figure itself.
- A picture turned by something other than a quarter turn keeps its names, but its grid cannot be edited until the rotation is back to 0°.
- The names are plain labels in the figure's text colour, so they do not enter the legend key, and the Methods paragraph does not mention them.
- Superscripts print at 70 % of the text size, so at Nature's 7 pt a dilution's exponent is 4.9 pt, under the journal's 5 pt floor, and **Check › Text size** says so. Either write the exponents at full size, or keep the superscripts and tell the journal.

**Tip.** Write species names as `*E. coli* K-12` to get italics. A blank line leaves that row unnamed.

Checked by [`verify/gridlabels.verify.js`](verify/gridlabels.verify.js) on a synthetic spot-titre plate.

## 8. Lysis or growth curves from a CSV

1. Images › **Drop or click to add images** and pick the CSV. The **📊 Chart** dialog opens and a chart panel is added to the grid (*Imported 9 rows from lysis_OD600.csv — chart panel E in the grid*). A plate reader's export as the instrument wrote it works for the readers listed [below](#a-plate-readers-export); for a dose series or an ELISA plate see [Curve fits](charts.md#task-9-curve-fits-an-ec50-or-ic50-from-a-dose-series) and [ELISA](charts.md#task-10-elisa-a-standard-curve-and-concentrations-from-a-plate) in the charts guide.
2. With replicate columns (`MOI_0_rep1`, `MOI_0_rep2`, `MOI_0_rep3` …), check that **Average replicate columns into one series each** is ticked (it says how many it found per series) and that **Error bars** reads **SD (n−1)** or **SEM (SD/√n)**. A time column gives **Line** as the chart type.
3. Type **X title** (`Time (min)`) and **Y title** (`OD_{600}`; `_{…}` is a subscript). Tick **points**.
4. Under **Names & colours**, type a display name for each series in its *shown as* box (`Uninfected`, `MOI 1`). The data keep their column names; the chart, legend and key show yours.
5. Click **Apply**.

To edit the chart later: its ⚙ › **📊 Edit chart data and style…**. For everything else charts can do (tidy data, log axes, axis limits, brackets, sample colours), see [charts.md](charts.md).

### A plate reader's export

This is instead of the replicate CSV above (use one or the other for the figure's chart). Add the export as the reader wrote it: a time column, a temperature column, one column per well (`A1`, `A2` …). You do not need to convert the time, subtract the blank, rename columns or delete anything first:

- **A block of settings above the table** (Tecan i-control, BioTek Gen5, BMG MARS: software version, plate type, kinetic cycles …) is skipped. The table starts at the row that holds the time (or `Cycle Nr.`) and the well names, and lines after it, such as `End Time:`, are left out.
- **Wells in rows** (a Tecan's "data in rows": `Cycle Nr.`, `Time [s]`, `Temp. [°C]`, then one row per well) are turned to one column per well.
- `Cycle Nr.` and the temperature are not plotted; tick them under **Y columns** if you want them.
- **A BMG MARS table export** (CLARIOstar, FLUOstar: `Well`, `Content`, then one column per read headed `0 h`, `0 h 15 min` …) is turned the same way, and its **Content** column is kept to group the wells: **replicates** offers the contents (`Sample X1`, `Blank B`) and **blank** offers **subtract Blank B**. The toast says what was done: *a BMG MARS table export; 11 instrument lines above the table skipped (it starts at “Well”); the wells ran down the rows: turned to one column per well; its Content column (Blank B, Sample X1, Sample X2, Sample X3, …) kept to group the wells by*.

These three layouts (Tecan, Gen5 kinetic, BMG MARS) are the ones tested. Another reader's export may open the same way if it has a time column and one column per well; if it does not, the dialog says what it could not read, and exporting a plain table from the reader's software is the way round. A single-read (endpoint) plate is not a growth curve: it opens the Plate dialog ([ELISA](charts.md#task-10-elisa-a-standard-curve-and-concentrations-from-a-plate)).

The line under the data box says what was skipped. For a Tecan export in the test: *26 instrument lines above the table skipped (it starts at “Cycle Nr.”); the wells ran down the rows: turned to one column per well; 1 line below it (“End Time”) left out · Time [s] read as seconds, in hours (Time (h)) · Temp. [°C] (temperature) not plotted — tick it under Y columns to plot it*.

The time can be written any of these ways:

| Time column | Read as | X title |
|---|---|---|
| h:mm:ss (`0:15:00`, `1:30:00`) | time, in minutes or hours by the run's length; the line under the data box says which. In the tests a 150-minute run was read in minutes (*Time read as h:mm:ss time, in minutes*), 4- and 8-hour runs in hours | *Time (min)* or *Time (h)* |
| h:mm (`1:30`) under the header `Time` | the same; a 4-hour run read *Time read as h:mm time, in hours* | *Time (h)* |
| seconds under `Time [s]` (`0`, `900.4`, `1800.4` …, a Tecan's) | time, in minutes or hours by the run's length; the column is renamed *Time (h)* or *Time (min)*. A 12-hour Tecan run read *Time [s] read as seconds, in hours (Time (h))* | *Time (h)* or *Time (min)* |
| plain numbers, minutes or decimal hours (`Time (min)`: 0, 10, 20 …; `Time (h)`: 0, 0.25, 0.5 …) | numbers, as they are | the header, when it names the unit (*Time (h)*); else type one under **X title** |

1. Images › **Drop or click to add images** and pick the export. The **📊 Chart** dialog opens on a **Line** chart of every well against the time column. The line under the data box says what it did, for example *Time read as h:mm:ss time, in minutes · T° 600 (temperature) not plotted — tick it under Y columns to plot it*.
2. A **Plate wells** row appears, naming the wells it found (*Plate wells (12: A1–D3)*). Set **replicates** to **by plate row (A, B, C…)** (or **by plate column (1, 2, 3…)** if your replicates run down a column).
3. If one row holds medium only, set **blank** to it, here **subtract Row A**. The mean of the blank wells at each time point is taken away from every other well, and each row's wells become one series: their mean, with **SD (n−1)** error bars. With no blank row, leave **blank** at **none**.
4. Under **Names & colours**, type a name for each row in its *shown as* box (`Row B` → `BW25113`, `Row C` → `BW25113 + Kz7` …), type the **Y title**, and click **Apply**. The order does not matter.

On a test export with three cultures in triplicate (rows B–D), a blank row A and 11 time points, every plotted point equalled the mean of its three wells minus the mean of A1–A3, with n = 3, and the caption said *blank-subtracted: the mean of A1, A2, A3 at each time point*. An 8-hour run read every 10 minutes (49 rows, wells A1–E3, row A blank) opened the same way, in hours (*Time (h)*, *Plate wells (15: A1–E3)*), and all 196 points matched. h:mm times, minutes, decimal hours and an export with no blank row (*Plate wells (9: B1–D3)*) each opened with the Plate wells row. A Tecan export with its 26 settings lines, wells in rows and time in seconds (49 reads over 12 h), and a Gen5 export with its 22 settings lines (81 reads over 20 h), each opened as the plate, and every blank-subtracted row mean matched.

A chart that cannot draw anything says why under the data box. A line chart against a column of words, for example, reads *⚠ nothing drawn: the x column “timepoint” holds no numbers (“day one”) — a line needs a numeric x; pick another X column, or a bar chart*.

## 9. Gene map from GenBank

1. Annotate & Draw › **🧬 Linear**. The **Gene map** dialog opens on a new gene map panel holding a sample construct; **Cancel** takes that panel away again.
2. Click **📄 GenBank / FASTA…** and pick your file. The feature table, length and title fill in; the line under the import button reads, for example, *10.8 kb · 12 features · 50.9 bp per pixel*. The title is taken from the file's LOCUS name (an accession, for an NCBI file). Each feature is named from its qualifiers in this order: `/label`, else `/gene`, else a `/product` that is not "hypothetical protein", else the `/locus_tag`. **Label features by**, which appears under the import button once a GenBank file is loaded, picks another rule: **gene, else product, else locus tag (hypothetical proteins by locus tag)** (the default), **gene, else locus tag**, **locus tag** or **product**; names you typed in the table are replaced when you change it. A gene listed twice, as a gene and its CDS (NCBI files do this), is drawn once. The toast says both: *Loaded 12 features from phiGuide_late.gb (10.8 kb) — titled phiGuide_late from the file; type your own under Title. 10 genes listed twice (gene + CDS or RNA) drawn once each*.
   - **ruler** (ticked) draws a ruler under the map. A map of 10 kb or more is ruled in kb, with only as many ticks as fit (0, 1 … 10 kb, then 10.8 kb at the end, here).
   - **Unit** reads **bp (DNA)**. For a protein's domain map, choose **aa (protein)**.
3. Edit **Title** if you like (`*Escherichia* phage phiGuide, late region`; `*…*` is italic) and click **Apply** (the dialog closes).
4. To change it later: its ⚙ › **🧬 Edit gene map…**.

The map shows only what the file declares (the LOCUS length and the FEATURES table); nothing is inferred.

### Part of a genome, or two genomes on one scale

- **Part of a genome.** In the Gene map dialog, type the first and last positions under **Region from** and **to (bp)** (1-based, both included) and click **Apply**. Only that stretch is drawn; the ruler counts in genome positions and is labelled with the region (*8,000–21,000 of 44,900 bp* in the test), and the caption says *positions 8,000–21,000 of 44,900 bp*. Clear both boxes for the whole map.
- **Two genomes on one scale.** Each map normally fills its own panel, so two genomes of different lengths are drawn at different scales. Tick **same scale as the other gene maps** in either map's dialog: every linear map in the figure is then drawn at one bp per mm, so the same gene is the same length in each and the shorter genome is drawn shorter. The caption says so for the other map (*Drawn to the same scale as (B).* in the test). In the test, a 13.0 kb region of a 44.9 kb genome and a 30.0 kb genome were drawn with backbones in the ratio 0.433, the ratio of their lengths, and the region's ruler read 10, 15, 20 kb.
- **A whole genome in one panel.** Labels that would overprint each other are moved onto rows of their own. If the panel is too short for those rows, the compliance report's **Text over text** row names the map: give it a wider span or a region.

## 10. One grid for pictures, chart and map

1. Give the wide panels more width, each in its ⚙ › **Panel span (grid mode)** › **Col span**: the spot assay 2 (at journal type size its eight dilution labels need two columns), the chart 2, the gene map 3 (a whole phage genome needs all the columns, or a region: see above).
2. Arrange › **⊞ Fit grid to panels**. It gives 5 × 2 (the toast reads *5 × 2 for 6 panels*): the TEM, the plates and the spot assay in the top row, the chart and the map below.

## 11. Journal, check, export

1. **⌘K** › type `asm` › **Enter** on *Journal: ASM (mBio, J Bacteriol, J Virol…)*: 177.8 mm wide, Arial, type sizes in points. Lane tables, such as the dilution row, keep a readable point size through the preset: it is set with the headings, and in the test the dilution row printed at 8.9 pt, between the text (8 pt) and the headings (9.75 pt).
2. Put the key on the figure: in Export › Legend key, choose **Below** in the **Where** menu beside **Place the key on the figure** (it lists Free space, Top right … Below). With no key yet, choosing a place puts it there and ticks **Place the key on the figure**. This grid has no free space, so the bottom margin grows to hold the key and the toast says so (*The legend key needed free space, so the bottom margin grew from 16 to 52 px …*). **Free space**, the default when you tick the switch, now does the same at a journal's fixed width: the key goes under the panels and the right margin stays 16 px, because a wider right margin would shrink every panel. The chart keeps its own legend as well: look at it in the exported file, and untick **legend** in the Chart dialog if the key already lists the same names.
3. Check › **✓ Check journal compliance**. See [journal-submission.md](journal-submission.md) for what each row means. The test figure read 19/21, with **Text contrast** ⚠ for the white letters over the chart and the gene map (3.35:1) and the TEM's scale-bar text (4.06:1), and **Blank margins** ⚠ (*blank strip on the left 6.7 mm against 1.8 mm on the right, and at the top 4.4 mm against 0.7 mm at the bottom — the panels print off-centre and smaller than they could; ASM … asks for whitespace cropped*).
4. Click **Auto contrast** on the **Text contrast** row. Letters keep their chips, now darker, and turn white; scale-bar text takes black or white from the pixels under it, with a backing chip where neither reads. The toast reads *Auto contrast on — the chips behind the letters are darker and the letters white — every text over a picture now reads at 4.5:1 or better*, and the row passes (20/21). You do not need to darken a mid-grey micrograph for its bar text.
5. Click **Balance margins** on the **Blank margins** row. It trims the wider margins to match (*Margins balanced: left 60 → 16 px, top 40 → 7 px (Arrange › Margins) — a journal preset keeps them*), the row goes, and the test figure passed 20/20.
6. Export › **✎ Write Methods paragraph** states each 16-bit display range in the file's own counts (*display ranges in native values: 0–62000 (panel A)*) and where each pixel size came from (*measured on the image (400 px = 200 nm) for panel A*; *copied from panel B* for plate C).
7. Export › **File name**, then **↓ TIFF** › **Save TIFF** (ASM asks for TIFF). The test figure saved as 2100 × 896 px at 300 dpi, 177.8 mm wide (the height depends on the key's rows).
8. **↓ SVG** › **Save SVG** gives a layered file in which the chart, the gene map (its ruler too), the dilution row and the scale-bar labels are real text. **↓ PDF lossless** writes the same words as selectable text. Until you give FigureLab the font, the PDF names its standard fonts and does not embed them; to embed the figure's own font, as ASM and most journals ask, see [Embed the figure's fonts in the PDF](journal-submission.md#embed-the-figures-fonts-in-the-pdf).
9. Export › Legend key › **⬇ Download key** saves the key on its own, in the format you exported last (the button reads **⬇ Download key (PDF)** after the PDF). The legend text starter under the caption helper reads *Uninfected (black, solid line with filled circles); MOI 1 (orange, …); Promoter (green, bent arrow); CDS / gene (blue, arrow); …*.

## Tips

- **⌘K** finds the measuring tools by plain words: `ruler`, `count`, `plaque`, `lane table`, `calibrate`.
- A calibrated TEM in three clicks: right-click it › **📏 Scale bar / calibrate…** › **🔍 Auto-detect scale bar** › the length printed on the bar.
- Calibrate before you measure: rulers and Count read the panel's µm/px when you draw them.
- Name rulers as you go; the per-name mean ± SD updates at once and goes into the CSV.
- Rulers drawn on a panel stay on what they measure when you change the panel's span.
- `^{…}` superscript, `_{…}` subscript and `*…*` italic work in chart titles, the lane table, gene-map titles and headings.
- A chart in a single grid cell at journal type size can squeeze its plot, run its labels together or cut a legend name at any edge; the compliance report's **Chart room** row says which (*E: its plot is 6.7 mm tall (20% of the panel) — give it more height (a taller row, Row span 2) or fewer stacked brackets* in the test). Its **Give E a taller cell** button gives the chart the span it needs and adds the grid row for it (Ctrl/⌘+Z undoes it), or give it a column span of 2 yourself. A lane table follows the journal's type size, so a long row (a dilution series) needs a panel wide enough for its labels: in one cell under ASM the test's dilution labels shrank to 2.8 pt and **Text size** failed.
- Replaced a counted plate? Count it again: the old count is marked out of date and left out of the CSV, caption and Methods (§6). Replaced a calibrated micrograph? Calibrate the new one: the toast's **🔍 Calibrate on its bar…** (§2).
- Save your work with **Ctrl+S** (a session file with the images inside). More in [tips-and-tricks.md](tips-and-tricks.md).

## If something looks wrong

- **No scale bar on a panel.** Panels without calibration start with the bar off. Calibrate them (step 2 or 5); for a chart or a gene map there is nothing to do. A panel calibrated with **Keep the bar in the image** shows only its own burned-in bar; ⚙ › Scale bar › **Enable** adds FigureLab's.
- **Two scale bars on one picture.** The picture has a bar burned in and FigureLab drew its own. Crop the old one off (⚙ › **Crop % cut from each edge**), or run **🔍 Auto-detect scale bar** again and choose **Keep the bar in the image as the scale bar**.
- **The scale bar sits on the ruler sticker or in a corner you do not want.** ⚙ › Scale bar › **Corner** picks the corner.
- **Auto-detect says "No scale bar found".** Use 🔬 Calibrate from image; the clicks snap to the bar ends.
- **The scale bar went after ⇄ Replace image.** The pixel size was measured on the old picture, so it was cleared (§2). Click **🔍 Calibrate on its bar…** on the toast, or **Calibrate the new picture…** on the **Scale-bar calibration** row, and pick the length on the new bar.
- **The dilution labels are tiny, and Text size fails on them.** At journal type size they do not fit their columns, so they are drawn smaller, and the row offers a **Widen** button for that panel (*Widen D* in the test). Give the spot assay a wider panel (⚙ › **Col span** 2) or shorter labels.
- **The TEM bar is too short or too long.** Type your own **Bar length** and unit in ⚙ › Scale bar, or click **Auto**.
- **Count merged two plaques or picked up the rim.** Move **Threshold** and drag again; draw the box just inside the rim.
- **The compliance report's Measurements row warns.** A count was made on a picture you have since replaced. Count the new picture, or remove the old count (× in Measure).
- **Dilution labels are not over their spots.** Crop the panel so the spot columns fill it evenly (step 7.1) and check the preview in the lane table dialog.
- **The whole dilution row went into one cell.** Separate the cells with commas, not spaces.
- **The key went into the right margin and the panels shrank.** Choose **Below** in the menu beside **Place the key on the figure**: the key moves under the panels and the right margin is given back (from 247 to 16 px in the test).
- **A plate-reader chart is empty, or the time is not on the x axis.** Read the line under the data box: it says how the time was read, what was skipped above and below the table, and why nothing is drawn. Check that **X / category column** is the time column.
- **Two gene maps of different genomes look alike although one is much shorter.** Each fills its own panel. Tick **same scale as the other gene maps** in the Gene map dialog (§9).
- More in [troubleshooting.md](troubleshooting.md).

*Every step above was followed on this build by [verify/phage-and-microbiology.verify.js](verify/phage-and-microbiology.verify.js) on synthetic inputs (a 0.5 nm/px TEM with a 200 nm bar, plates with 45 and 30 plaques and a replacement plate with 38, a 4 × 8 spot assay, a triplicate lysis CSV, plate-reader exports of 11 to 81 time points in five time formats, with and without a blank row, a phase-contrast photo with a burned-in 10 µm bar and its label, a replacement TEM at 0.3125 nm/px, a Tecan export with its settings block and wells in rows, a Gen5 export with its settings block, a 10.8 kb GenBank file listing each gene as gene + CDS, and two whole genomes of 44.9 and 30.0 kb).*
