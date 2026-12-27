# Charts from your data

**What you'll make:** a figure of chart panels drawn from your own CSV files (bar charts with replicate points and SD, growth curves with error bars, a log-scale CFU panel and a significance bracket), lettered with the rest of your figure and exported with the plotted means, SDs and n as source data.

![Six chart panels in one grid: a log-scale CFU bar chart, three growth-curve line charts, a bar chart with a significance bracket and one made from a semicolon file](img/charts-figure.png)

**You need:**
- One CSV (or TSV, or cells copied from Excel) per chart. Any of the layouts in Task 1 works.
- Optional: a `paper_style.json` from CFU Plot Studio or another FigureLab figure, to share sample colours across the paper.

Every step below was followed through the app's own buttons by [`verify/charts.verify.js`](verify/charts.verify.js), on twenty generated CSVs (one a Tecan export with its instrument header) whose true means and SDs are known, and on seven made-up files of the kinds instruments and Excel write (a FlowJo table, a BMG MARS export, a table with NA and n.d. cells, a paired table, a dose series, a Windows-1252 CSV). The plotted values in the source data matched the truth, and so did a source-data file dropped back in.

---

## Task 1: Add a chart from a CSV

1. In **Images**, click **Drop or click to add images** and pick your CSV, or drag it anywhere onto the window: the window dims and reads "Drop to add to the figure". The drop zone reads "CSV/TSV → chart".
2. The chart is already the next lettered panel of the grid: the toast says what it was read as, for example "Imported 9 rows from cfu_24h.csv — chart panel A in the grid: bar chart of cfu_per_ml by strain". Read that last part: it is the guess you are about to check. The **📊 Chart** dialog opens on it with a guess at the mapping and a **Preview**. The line under the data box says what was read, for example `3 columns · 9 rows · cfu_24h.csv`.
3. Check the mapping fields on the right: **Chart type**, **X / category column**, **Y columns**, and **Series (group) column** for tidy data (see the table below). Bar, box, violin and beeswarm charts also have **Data layout**; line and scatter charts do not. If the mapping leaves out a text column whose values differ within a group, the line under the data box names it, for example "⚠ strain not used: 3 strain values (PA14, dlasR, dmexB) averaged together per group — pick strain as Series to show them apart".
4. The **Y title** starts as the value column's name (`cfu_per_ml`); type your own (`CFU/mL`). Replicate columns have no value column to name it: a file named for its unit gives the title (`swim_diameters_mm.csv` → "swim diameters (mm)"), and any other starts empty. A plate reader's time column becomes the **X title**, `Time (h)`.
5. Click **Apply** to keep your settings (the toast says "Chart updated"). The figure stays a grid: lane tables, headings and automatic letters keep working.

**Cancel** on a chart you have just dropped takes it away again ("Cancelled — the chart was not added"), and the grid keeps its size. **Esc** with a change you have not applied asks first (Task 4).

**Several files at once.** Pick or drop several CSVs together and each becomes a chart panel with its guessed settings; the dialog opens on the last one (in the test, `growth_A.csv` and `growth_B.csv` became panels I and J, with the dialog on `growth_B.csv`). Double-click each of the others to check its guess. Pick images and CSVs together and the toast says what each chart was guessed as; if a guess averaged a text column together, the toast says "Check this chart: L — medium not used (2 values averaged together)" and the dialog opens on that chart.

### Which layout is your file?

| Your table | What to set | Checked on |
|---|---|---|
| **Tidy, one value column**: `strain, replicate, cfu_per_ml`, one row per replicate | Chart type **Bar**, X / category column `strain`, Y columns only `cfu_per_ml`. Rows of the same group are averaged. | guessed this way on import |
| **Tidy with a series column**: `time_min, MOI, replicate, OD600` | Chart type **Line**, X `time_min`, **Series (group) column** `MOI`, Y `OD600`. One averaged line per MOI. | guessed this way on import, with two MOIs and with three (0, 1, 10) |
| **Tidy with two text columns**: `antibiotic, strain, replicate, MIC_ug_per_ml` | Chart type **Grouped bar**, X `antibiotic`, **Series (group) column** `strain`: one bar per strain within each antibiotic. With Series **— none —** the strains would be averaged together, and the line under the data box says so. | guessed this way on import |
| **Replicate columns**: `time_min, MOI_0_r1, MOI_0_r2, MOI_0_r3, MOI_1_r1…` | Chart type **Line**, tick **Average replicate columns into one series each**. It shows what it grouped: `(MOI_0: 3, MOI_1: 3)`. | guessed and ticked on import |
| **Replicate columns, one row per condition** (Prism or Excel): `condition, Rep1, Rep2, Rep3` | Chart type **Bar**, X `condition`, **Average replicate columns into one series each** ticked (it reads the file's name and the count, for example `(pyoverdine_repcols: 3)`), **SD (n−1)** and **points**: one bar per condition with its mean, SD and replicate dots. Columns numbered by what was repeated are read the same way: `Rep 1`, `Culture1`, `Mouse 1`, `Donor3`, `Run 1`, Excel's `Column1`. | guessed and ticked on import, with `Rep1…`, `Rep 1…` and `Culture1…` |
| **Mean and SD columns**: `time_min, MOI 0 mean, MOI 0 SD, MOI 1 mean, MOI 1 SD` | **Error bars** › **from a column**. One picker per series appears, already paired by name (MOI 0 mean → MOI 0 SD). Leave the SD columns unticked under Y columns. | guessed and paired on import |
| **Wide, one column per group** (Prism column table): `Untreated, Phage-treated` | Chart type **Bar**, **Data layout** › **Columns — each ticked column is a group**, every group ticked under **Group columns (each is one group)**. | guessed this way on import |
| **European CSV**: `;` separators, decimal commas, a second header row of units | Nothing. `12,5` is read as 12.5, and the units row goes into the axis title (`Durchmesser (mm)`). The status line says `units row: Durchmesser mm`. A tidy file with German headers (`Stamm;Replikat;Biofilm`) gives a bar per strain: `Replikat` is read as the replicate number. | read this way on import |
| **A table with a number column you did not mean to chart**: `Grupo, Grosor epidérmico (µm), Edad (años)` | Nothing, if the first number column is the one you want. The toast and the line under the data box name the other: "also in the file: Edad (años) — tick it under Y columns to chart it". | read this way on import |
| **Blank, `NA` and `n.d.` cells** | Nothing. They are missing values, never zeros: the toast counts them, "6 missing values (2 blank, 2 NA, 2 n.d.) left out — not counted as 0; n.d. (often below detection) is left out, not drawn at 0", and n falls for that bar. A column that names each row once (`mouse`, `donor`) is read as the replicates' ID, not as a group. | read this way on import |
| **A FlowJo (or Prism) table with `Mean` and `SD` rows under the samples** | Nothing: "2 summary rows below the samples (Mean, SD) left out: the chart computes its own from the samples". If those rows are samples after all, click **Keep Mean and SD as samples** (on the toast, or under the data box). One bar per sample is drawn first; **Group samples by name: WT (4), KO (4)** under **Names & colours** makes one bar per group, mean ± SD with the points. | read this way on import; grouped to n = 4 per bar |
| **Paired values**: two columns of the same donors, `donor, Unstimulated, anti-CD3/CD28` | Nothing. A dot plot with **join each row’s values (paired)** ticked: "paired dot plot of Unstimulated, anti-CD3/CD28, each donor’s values joined". The caption says "Lines join the values of each donor (paired)." If the rows are not the same subjects, click **Not paired** on the toast, or untick the box. | guessed and ticked on import |
| **One row per cell or per measurement** (hundreds of rows): `condition, length_um` | Nothing. A dot plot (beeswarm) of the value by the text column, every value drawn: "dot plot of length_um by condition". | read this way on import, 264 rows |
| **A dose series**: `antiPD1_nM, Rep1, Rep2, Rep3` | A **Line** chart of the mean of the replicate columns against the dose. Tick **log X** for a dose axis (Task 3), and see Task 9 for a fitted curve. | guessed this way on import |
| **A source-data file FigureLab wrote** (Task 8) | Nothing: the `#` lines and the Plotted values block are skipped. | read back on import |
| **A plate reader's export**, as the reader wrote it: `Time` (h:mm:ss, h:mm, minutes, hours, or Tecan's `Time [s]`), a temperature column, `A1`, `A2` … one per well, in columns or in rows, with or without the block of instrument settings above the table (Tecan i-control, BioTek Gen5, BMG MARS) | Nothing. A **Line** chart of every well against `Time (h)`, with a **Plate wells** row that groups wells by plate row or column and subtracts a blank. `Cycle Nr.` and the temperature are not plotted. The line under the data box says what was skipped or turned, for example "26 instrument lines above the table skipped (it starts at “Cycle Nr.”); the wells ran down the rows: turned to one column per well; 1 line below it (“End Time”) left out" and "Time [s] read as seconds, in hours (Time (h))". See [A plate reader's export](phage-and-microbiology.md#a-plate-readers-export) in the phage guide. | a Tecan export and a BMG MARS export |
| **A plate reader's endpoint plate** (one read per well, rows A–H × columns 1–12) | It is not a chart yet: the **🧪 Plate — standard curve and concentrations** dialog opens on the plate. See Task 10. | a BioTek Gen5 plate, in `verify/fits.verify.js` | read this way on import, from 11 to 49 time points, with and without a blank row; a Tecan export with its header, wells in rows and Time [s] |

**Accented letters and µ.** A CSV saved from Excel as plain "CSV" is not UTF-8. FigureLab reads it anyway and tells you which reading it chose, so you can look at the names once: "not UTF-8: read as Windows-1252 (Excel’s plain “CSV”) — check the accented letters (é, µ, ñ)", or "read as Mac Roman (Excel for Mac’s “CSV (Macintosh)”)". A UTF-16 file (Excel's "Unicode Text") is read with no note. If a letter is wrong, save the sheet as **CSV UTF-8** and use **⇄ Replace from file…**.

### Other ways to add a chart

- **⌘K** (Ctrl+K), type `add bar chart`, press **Enter**. A chart panel is added and the dialog opens on it: paste your own cells into the data box. **Cancel** on a chart you just added this way removes the panel again, and the grid keeps its size.
- Cells copied from Excel can be pasted straight into the data box. The column lists, X and the status line update as you type, before you press Apply.

---

## Task 2: Error bars, points and averages

1. Open the chart (see Task 4) and set **Error bars**: **SD (n−1)**, **SEM (SD/√n)**, **from a column**, or **none**.
2. SD and SEM are computed from the rows (or replicate columns) that share a group, or an x on a line chart.
3. Tick **points** to draw every replicate over the bar. On a line chart **points** puts a marker on each mean, not on the replicates.
4. **Box & whisker**, **Violin** and **Beeswarm (dots)** with a **Series (group) column** draw each series side by side within its category, in the series' colour. A beeswarm draws the mean as a short horizontal line and its whisker follows **Error bars** (SD, SEM or none); the caption says so ("Each dot is one value; the line marks the mean, whiskers ± SD (n−1)").
5. Tick or untick **legend** and **grid** as you need. If you place the figure's legend key (see [journal-submission.md](journal-submission.md)), untick each chart's **legend** so the colours are explained once.

A bar chart with one value column colours each bar by its group, so every strain keeps its own colour (see Task 6).

On the test data the plotted values in the source data equal the true values: WT 1.9733 × 10⁹ ± 6.429 × 10⁷ CFU/mL (SD, n = 3), Untreated 37.96 ± 2.151 mm (n = 5), and 12.8 mm from the decimal-comma file.

---

## Task 3: Log axes and axis limits

1. **Log axis.** Tick **log Y** (or **log X** on line and scatter charts, for a dose or dilution axis). Bars start at the axis floor, and the axis snaps to whole decades. Decades between 0.001 and 10 000 are written as plain numbers (0.01, 0.1, 1, 10 on the MIC test); wider ranges are labelled 10ⁿ (10⁸, 10⁹, 10¹⁰ on the CFU test).
   - **Stacked bar** greys out **log Y** and says why: "Stacked bars cannot be read on a log axis (the segments would not add up) — use Grouped bar".
   - **plain numbers**, beside **log Y**, labels the axis 1, 10, 100 … 1 000 000 instead of 10ⁿ, so no label has a small superscript.
   - **Zeros on a log axis.** A replicate of 0 (no colonies) is kept: it is averaged with the others, so 0, 100 and 0 make a mean of 33.3 with n = 3. A mean of 0 or less has no place on a log axis, so it is drawn at the axis floor as an open mark, and the chart says so under the plot ("○ 1 mean ≤ 0 drawn at the axis floor (…), open"), as do the caption ("On the log axis, 1 mean ≤ 0 is drawn at the axis floor (…) as open marks; means and n include them.") and the source data. If your method has a detection limit, you may prefer to enter values below it as the limit and say so in the legend.
   - **A dose of 0 on log X.** A vehicle row (0 nM) has no place on a log x axis. Its values are left out of the plot and the figure says so: the caption gains ", x axis on a log scale" and "3 values at x ≤ 0 (x = 0) are left out of the plot — a log x axis has no place for them.", and the source data carry the same line. To show the vehicle, type the dose you plot it at (for example a tenth of the lowest dose) and say so in the legend.
2. **Axis limits.** Type **Y min** and **max** (and **X min** / **max** on line and scatter charts). Leave them empty to fit the data.
3. Values outside the limits are not drawn, and the chart says how many in red under the plot, for example "1 value outside the axis range not shown". This note is part of the figure; widen the limits if you do not want it there.

---

## Task 4: Edit a chart already in the figure

Any of these opens the same **📊 Chart** dialog on that panel:

- double-click the chart panel on the canvas;
- right-click it › **📊 Edit chart…**;
- its **⚙** in the image list › **📊 Edit chart data and style…**.

The preview follows every change. **Apply** keeps the changes; **Cancel** leaves the chart exactly as it was. **Esc** with a change you have not applied asks "Apply your changes to chart B?", with **Apply** and **Discard**; Esc again goes back to the dialog. Under the preview, a line in orange tells you when the chart's cell is too small for what you are setting: "⚠ In the figure (W × H mm) the plot is N mm tall …".

**New data for the same chart.** **⇄ Replace from file…** (under the data box, or right-click the chart › **⇄ Replace data from file…**) reads a new CSV into the chart. With the same columns its settings, names and brackets stay, and the caption names the new file ("Data from swim_diameters_mm_v2.csv."). With other columns the old mapping cannot apply, so the file is guessed afresh as if you had dropped it, and the toast says so: "new columns: guessed afresh as a line chart of 15 columns against Time (min)". Either way the panel takes the new file's name in **Images**.

---

## Task 5: A significance bracket

1. In the dialog, under **Significance brackets**, click **+ Add**.
2. Pick the two groups in the two menus (for example **Untreated** – **Phage-treated**). On a grouped bar (or a box, violin or beeswarm with a **Series** column) the menus also list each bar of a group, so a bracket can join two strains within one condition: **NHS · PA14** – **NHS · dlasR**. The caption then reads "Brackets: p = 0.01 (NHS · PA14 vs NHS · dlasR)".
3. Type the label from your own test, up to 40 characters (a counter beside the box shows how many, e.g. `25/40`): `*`, `n.s.`, or `p = 0.0008 (Welch t-test)`. FigureLab does not compute p-values; name the test in your legend. On a small two-group chart a long label can run wider than the plot; there, write `p = 0.0008` and name the test in the legend.
4. **Apply.** The bracket sits above the highest point, whisker or bar of the two groups. Bar, box, violin and beeswarm charts draw brackets. The bracket icon in **Annotate & Draw** does the same for a chart in the grid: it opens the chart's dialog with a new bracket row.
5. Two brackets that share a group or overlap are stacked, one above the other, so their labels stay apart (in the test, `p = 0.011` and `p = 0.022` on three strains). The caption lists them: "Brackets: p = 0.011 (ΔfliC vs WT); p = 0.022 (WT vs dmotA), from the author’s own statistical test."

A bracket remembers its two groups by name, so you can reorder or rename groups after adding it (Task 6). If one of its groups leaves the chart (its rows deleted from the data, or two groups given one name), the bracket is not drawn on another pair: the dialog says "⚠ Not drawn: dmotA is no longer in the chart — pick its groups again, or remove it.", and the chart, caption, source data and the compliance check's **Brackets** row say so too.

![The Chart dialog for a wide table: Bar, Data layout Columns, SD error bars with points, and a bracket labelled p = 0.0008 (Welch t-test)](img/charts-dialog.png)

---

## Task 6: Names, order and colours

### In one chart: Names & colours

The **Names & colours** list in the dialog has one row per group or series.

1. **Swatch:** sets that sample's colour in every chart of the figure and in the legend key.
2. **shown as:** the name every chart of the figure shows for that sample, in their legends and in the key, for example `Δ*fliC*` for `dfliC` (`*…*` is italic). The toast names the other panels that changed: "Chart updated — the new name also shows in panel F". The data keep their name, so the colour and the lab style still match it; the source data give both names (Task 8).
3. **↑ ↓:** move a group left or right. Its colour stays: a sample's colour is fixed by its name the first time it is drawn, so reordering groups or adding chart panels does not recolour anything. Brackets move with their groups: a bracket typed for WT – dmotA still joins WT and dmotA after ↑ on dmotA, in its menus and in the caption. The legend key follows the order of the chart you reordered last.
4. **Category order:** under the sample rows, one row per group on the X axis. Samples given one **shown as** name are one group there, and a name typed in that row renames the whole group in one Apply (four KO samples renamed together; a bracket on that group stays on n = 4). The line under the list says what was pooled: "One name, one sample — WT: … (n = 4)".
5. A superscript or subscript in a name (`Il2ra^{Δ/Δ}`, `VpsR^{D59E}`) is drawn raised on the chart and written one plain way everywhere text cannot be raised: `Il2raΔ/Δ`, `VpsRD59E` in the caption, the key text, **Sample colours** and the source data. After a digit the mark is kept so that it cannot be read as part of the number: `10^{8}` is written `10^(8)`, and so is a name that ends in a digit (`Foxp3^{KO}` → `Foxp3^(KO)`).

### Across the figure: Look › Sample colours

![Look › Sample colours: one row per sample name, with a swatch, "palette" or ×, and the ＋ Name and Save as paper_style.json buttons](img/charts-sample-colours.png)

1. Open **Look** › **Sample colours**. Every sample in your charts has a row: the name the charts show, the data names behind it in brackets (`ΔfliC (dfliC)`), a swatch, and "palette" or **×**. The list follows your charts as you edit them.
2. Change a swatch to recolour that sample in every chart and in the key.
3. Click **×** beside a name to put it back on the chart palette.
4. **⬇ Save as paper_style.json** saves every sample's colour, the palette ones too, the **shown as** names, and the figure's font once one is chosen (Arial, Helvetica or Times New Roman, from Typography or a journal preset; a figure still on the default font saves none), for the next figure. The toast counts them: "paper_style.json saved with 7 sample colours (1 set by hand, 6 from the palette; under 11 data names, so each name a sample is written as gets its colour; sample_palette and 2 shown-as names (sample_names))".
5. **📄 Load lab style (paper_style.json)…** (at the end of Look) applies a lab style file: its font (if the file has one), its sample colours and its shown-as names. A summary says what was applied. Loading replaces the whole colour list, including colours you picked by hand. In the test, a new figure with the same CFU file, given the saved file, drew `dfliC` as Δ*fliC* again, in its saved colour.

FigureLab reads `MOI_0`, `MOI 0` and `MOI 0 mean` as one sample: one row in Sample colours, one colour and one row in the key, even before you name it. **shown as** sets the name that row shows (here `MOI 0` in the replicate-column chart). A chart drawn from `… mean` columns has its own **shown as** box, filled in with the name without ` mean` (`MOI 0`).

One shown name is one sample: a colour follows the name a sample is shown as. In the test, `dfliC` shown as `Δ*fliC*` in one chart and a file whose data say `ΔfliC` in another were drawn in one colour and listed once in the key.

---

## Task 7: Make chart text match the rest of the figure

1. Open **Look** › **Typography**.
2. Set **Font family** (for example **Arial**) and **Text size** in pt (default 8).
3. Chart text uses that font and size at the printed size (Text size also covers gene maps, scale-bar text and the legend key). On the test export, Text size 7 pt gave tick labels of 7.00 pt in Arial; axis titles are drawn slightly larger.
4. Superscripts and subscripts (the 10ⁿ of a log axis, mL⁻¹, OD₆₀₀) print at 70 % of the text size. The compliance check's **Text size** row measures chart text and names the smallest superscript: at 7 pt the `10⁸` on the CFU axis was 4.9 pt, "below 5 pt". The row's **Text to 7.5 pt** button sets the text size that brings them to 5 pt.
5. A journal preset (Look › **Target journal**) sets these for you; see [journal-submission.md](journal-submission.md). Under a journal with a larger minimum the button may not be offered: under PLOS ONE (8–12 pt) the `10⁸` printed 5.6 pt, and the row says "no text size clears both" (raising them to 8 pt would print the chart titles above 12 pt). It warns and does not fail. On a log axis, tick **plain numbers** beside **log Y** in the Chart dialog: the axis reads 1, 10, 100 … with no superscripts (Task 3).

---

## Task 8: Source data

1. Open **Export** and click **📦 Export submission package (ZIP)**.
2. The ZIP holds `source-data/A.csv`, `B.csv`… one per chart panel. Each file has your data as read (decimal commas written as points), then a **Plotted values** table: series, category or x, **n**, **mean**, **error** and the error type (`SD (n-1)`, `from a column`). Series and categories carry the data's name (`dfliC`); `series_shown_as` and `category_shown_as` give the name the chart shows, without format marks (`ΔfliC`). A point whose replicates are identical has error `0` with its type, not a blank (in the test, dlasR at 0.5, 0.5, 0.5 µg/mL).
3. A bracket's label is written at the top of its file, marked as supplied by you and not computed by FigureLab.
4. A source-data file reads back in: drop it on the figure and it charts the same values. The toast says "2 comment lines (#) over the table skipped; the “Plotted values” block below it left out".

**The caption.** **Export › ✦ Generate Caption** describes each chart as it is drawn: "(A) Bar chart of CFU/mL for ΔfliC, WT and dmotA, on a log scale. Bars show the mean ± SD (n−1); dots, individual replicates; n = 3 per bar." A line chart from replicate columns names its averaged series ("series: MOI 0 and MOI_1"), a grouped bar its series ("bars: PA14, dlasR and dmexB"), and brackets are listed with their groups.

---

## Task 9: Curve fits: an EC50 or IC50 from a dose series

A line or scatter chart with doses on X can fit a four-parameter logistic curve to each series and report its EC50 (or IC50):

`y = bottom + (top − bottom) / (1 + (x / EC50)^(−Hill slope))`

The fit is unweighted least squares on every value you give, replicates as their own points (never their means). You need a table with a dose column and one column per replicate (`Rep1`, `Rep2` …), or tidy rows with a series column for several compounds or strains.

1. Drop the CSV on the window. The toast says, for example, "Imported 10 rows from agonist_dose.csv — chart panel A in the grid: line chart of the mean of Rep1, Rep2, Rep3 against agonist_nM", and the **📊 Chart** dialog opens.
2. Tick **log X**.
3. Tick **Dose–response fit (4PL)**. Under the box, each series gets a line such as "EC50 = 2.49 nM (95 % CI 2.34–2.65)" with "Hill slope 1.23 · top 80.1 · bottom 4.91 · R² 0.999 · n = 30", and the preview draws the fitted curve in the series' colour in place of the line that joined the means. A curve that falls is named **IC50** and has a negative Hill slope. The unit comes from the X title's "(nM)" or from a unit the dose column's name ends in (`agonist_nM`, `drug_uM`).
4. Optional, in the same row:
   - **bottom = 0** and **top = 100** fix a plateau for data normalised to a control (% of vehicle).
   - **slope = 1 (3PL)** fixes the Hill slope (−1 for a falling curve).
   - **mark EC50** drops a dashed line from the curve to the x axis at each EC50.
5. Click **Apply** ("Chart updated").
6. **Export › ✦ Generate Caption** writes the fit into the caption ("Curve: four-parameter logistic fit to the individual values (replicates are not averaged); EC50 = 2.49 nM (95 % CI 2.34–2.65), Hill slope 1.23, R² = 0.999, n = 30."), and **✎ Write Methods paragraph** names the model, the weighting and the FigureLab version. The submission package's source-data CSV ends with a parameter table (every parameter with its standard error), and the legend key lists the series as "filled circles, solid fitted curve".

⌘K `Fit a dose–response curve…` opens the selected chart's dialog at the fit.

**Dose 0.** A log axis cannot show a dose of 0, and the chart says so ("3 values at x ≤0 not drawn (log axis), in the fit"). The vehicle values stay in the fit, as the response at dose 0, whether or not log X is ticked: ticking it never changes an EC50. On the testers' IL-2 table, leaving the dose-0 row out would move the EC50 from 1.28 to 1.24 nM.

**When no EC50 is given.** FigureLab gives a number only when the data place the curve's midpoint:

| The dialog says | Why | What to do |
|---|---|---|
| "⚠ no EC50 is given: the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0): the values do not span the transition." The curve is still drawn. | The doses stop before a plateau. | Add doses past the midpoint, or fix the plateau you know (**top = 100**). |
| "⚠ not fitted: no dose–response in these values: the curve fits them no better than a flat line (F test against the mean, P = 0.74)." No curve. | The response does not change with dose. | Nothing to fit. |
| "⚠ not fitted: 2 doses cannot place 4 fitted parameters (at least 5 are needed — or fix bottom at 0, top at 100 or the slope)." | Too few doses. | Fix parameters, or add doses. |
| "⚠ not fitted: the fit did not settle on a curve: these values do not define its two plateaus and its midpoint …" | The curve is still rising (or falling) at the last dose. | Add doses. |

The same words go into the caption (in square brackets), the source data (`status` column) and **✓ Check journal compliance** (row **Curve fits**, a warning).

**Limits.**

- One model: the four-parameter logistic, unweighted. There is no 5PL, no 1/y² weighting, and no test of whether two EC50s differ.
- The 95 % interval is the asymptotic one (from the standard error of log10 EC50, t distribution), not a profile-likelihood interval, so it can differ slightly from the interval other software reports.
- The EC50 is the curve's midpoint (the *relative* EC50), not the dose giving 50 % of a control.

**Tip.** For a normalised viability curve, tick **bottom = 0** and **top = 100** only when your controls define them (a no-cell blank and a vehicle control). Fixing a plateau the data do not reach moves the IC50: on the testers' IL-2 table, forcing bottom = 0 changes the EC50 from 1.28 to 1.02 nM and the Hill slope from 1.04 to 0.65.

Checked by [`verify/fits.verify.js`](verify/fits.verify.js) on a table generated from a known curve: the fitted EC50 was 2.49 nM for a true 2.5. The numbers agree with SciPy's `curve_fit` on the test cases in `tests/fixtures/feat-fits` (EC50 and its interval to better than 0.001 %).

---

## Task 10: ELISA: a standard curve and concentrations from a plate

You need the plate reader's endpoint export with the plate laid out as the plate: a row `,1,2,3 … 12` over rows `A` … `H` (BioTek Gen5's *Results* block). If the file also has Gen5's *Standard Curve* block (`Well, Conc/Dil, 450`), its standard wells and concentrations are read for you. (A kinetic export, one column or row per well against time, is a growth curve: see [A plate reader's export](phage-and-microbiology.md#a-plate-readers-export).)

1. Drop the file on the window. The **🧪 Plate — standard curve and concentrations** dialog opens and the toast says "“IL6_plate_Gen5.csv” is a plate from BioTek Gen5 (rows A–H × columns 1–12, read 450) — mark the standards, blanks and samples in the Plate dialog to fit the standard curve and read the concentrations". Nothing is drawn yet.
2. Type the **Concentration unit** (pg/mL).
3. **Standards.** Click the first standard well and Shift-click the last (or drag across them, or click a column number), type the **first** concentration (800) and the factor (**÷ 2 each**), and press **Standards**: "A1–G2 (14 wells) marked as standards: 800 in row A, ÷ 2 each row down to 12.5 pg/mL (7 concentrations, 2 wells each)". Choose "column across (replicates stacked)" if your series runs along a row. Skip this step when the file gave the standards.
4. **Blank** (optional). Select the blank wells and press **Blank**: their mean is subtracted from every well. A 0 standard can stay a standard instead; it is then a point of the curve.
5. **Samples.** Select a block of sample wells, type a **name** and the **dilution ×**, and press **Samples**. With "one sample per row (replicates side by side)", each row of the selection is one sample and its wells are the replicates; one name is numbered ("WT unstim 1 … WT unstim 4"), or type one name per sample separated by commas.
6. The result under the plate shows the curve ("Standard curve (4PL, 14 wells, 12.5–800 pg/mL): midpoint 150 pg/mL · … · R² 0.9999 · standards read back at 100–100 % of nominal") and each sample's concentration as the mean ± SD of its wells.
7. Press **Make the charts**: "Plate read: the standard curve (14 wells, R² 0.9999) is panel C and 5 samples are panel D". The first panel is the standard curve (log X, fitted curve, every standard well a point); the second is a bar chart of the samples with each well as a dot.
8. To change the marking later: **⌘K › ELISA**, or double-click either chart and press **✎ Plate layout…**. **Update the charts** rewrites both panels in one undo step ("Plate marked again — both charts updated: …").

**Out of range is never extrapolated.** A well that reads below the lowest standard, above the highest, or past one of the curve's plateaus gets no concentration. The dialog says "⚠ every well out of range, not reported: below the lowest standard (< 12.5 pg/mL)" (the limit is multiplied by the sample's dilution), the chart draws no bar (n.d.), and the caption, the **Curve fits** compliance row and the source data's "Out of range" column name each well.

**Limits.**

- One plate per pair of charts. Only the first read of a file with two wavelengths is used (the dialog names the one left out).
- Gen5's separate *Layout* matrix (SPL1, STD1 …) is not read, only its *Standard Curve* block.
- A plate's standard curve is always fitted with all four parameters free (the constraint boxes are greyed in its Chart dialog), because the samples are read off that curve.

**Tip.** The samples chart has one bar per sample. To chart group means (WT against KO), copy the concentrations into a table with a group column and add it as its own chart (Task 1).

Checked by [`verify/fits.verify.js`](verify/fits.verify.js) on a plate generated from a known standard curve: four samples read 30.0, 42.0, 310 and 520 pg/mL for true values of 30, 42, 310 and 520.

---

## Tips

- Densitometry from a blot can become a chart panel in one click: **⫼ Analyse lanes & bands** › **📊 Chart these values**. See [western-blot.md](western-blot.md).
- Growth or lysis curves with a GenBank map and micrographs in one grid: see [phage-and-microbiology.md](phage-and-microbiology.md).
- Paste a European CSV as it is. Semicolons, decimal commas and a units row are read correctly.
- Labels take format marks: `OD_{600}` (subscript), `10^{8}` (superscript), `*fliC*` (italic).
- For a log CFU panel, a **Bar** chart with **log Y**, **SD (n−1)** and **points** shows the mean, the whisker and every replicate.
- A table with two text columns (antibiotic × strain) is a **Grouped bar** with the second column as **Series**.
- Added several CSVs at once? Double-click each chart to check its guess; the dialog opened only on the last.
- After placing the figure's legend key, untick each chart's **legend** so the colours are explained once.
- A chart in one grid cell at journal type size can be squeezed: the compliance check's **Chart room** row names a plot squeezed too small, tick labels, x numbers or group names that run together, a legend name cut at the panel edge, and a cut Y title. Its button (**Give E a taller cell**, a wider or a bigger one) spans the chart over more cells and adds the grid row they need: in the test, a chart in one cell of a 3 × 2 grid at 83 mm read "E: its plot is 3.9 mm tall (16% of the panel) …; group names run together (“WT”, “dfliC”) …", and **Give E a bigger cell** gave "E now spans 2 × 2 cells — 1 row added to the grid for it (Ctrl/⌘+Z undoes it)". When the chart's own legend only repeats its X groups, the row offers **Hide E’s legend (it repeats the X groups)** first: one undo step, and nothing moves. A button that would leave the figure worse is taken back and says so, for example "Not changed: “Give E a taller cell” would have left the figure worse — J moved to other cells".
- **Row span 2** typed for a chart in the grid's last row says so: "E is in the grid's last row — Row span 2 needs 1 more row (Arrange › Rows)", with an **Add 1 row** button.
- Kill curve with zero counts on a log axis: the zeros are averaged in and an all-zero point is drawn open at the axis floor (Task 3). Say in the legend how zero counts were treated.
- More shortcuts: [tips-and-tricks.md](tips-and-tricks.md).

## If something looks wrong

- **One sample appears twice in the key.** Two charts show it under two different names: give it one name with **shown as**, in each chart (a chart drawn from `… mean` columns has its own box). Once the shown names match, the charts share one colour and one key row.
- **The strains of an MIC table are averaged into one bar.** The line under the data box says "⚠ strain not used …": pick `strain` as **Series (group) column** (Chart type **Grouped bar**).
- **A red "… outside the axis range not shown" note under a chart.** Your **Y min** / **max** cut off data. Widen or clear them.
- **log Y is greyed out.** The chart is a **Stacked bar**; use **Grouped bar**.
- **"⚠ Not drawn" under a bracket.** One of its groups is no longer in the chart, or both ends now share one name. Pick its groups again, or remove it.
- **Open marks along the bottom of a log axis.** Those means are 0 (every replicate 0); see Task 3.
- **A bar is missing its lowest values, or n is smaller than you expect.** Blank, `NA` and `n.d.` cells are left out, not drawn at 0; the import toast counted them (Task 1).
- **Mean and SD turned up as two extra bars, or went missing.** Summary rows under the samples are left out on import; **Keep Mean and SD as samples** under the data box puts them back.
- **Lines join the dots of two groups and should not.** The table was read as paired: untick **join each row’s values (paired)** in the Chart dialog.
- **An accented letter or µ is wrong.** The file was not UTF-8 and the toast said which reading was used; save it as **CSV UTF-8** and replace the data.
- **Not available yet:** an "n =" label drawn on the chart (n is in the source data, so say it in the legend), and a broken axis with a zero.
- Something else: [troubleshooting.md](troubleshooting.md).
