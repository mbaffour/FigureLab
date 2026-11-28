# Curve fits: a dose–response EC50, and ELISA concentrations from a plate

*(New section for the guides — to be merged into `charts.md`. Every step was followed through the app's own controls by [`verify/fits.verify.js`](../verify/fits.verify.js) on inputs generated from curves whose parameters are known: the fitted EC50 was 2.49 nM for a true 2.5, and four plate samples read 30.0, 42.0, 310 and 520 pg/mL for true values of 30, 42, 310 and 520.)*

**What it is for.** Two things people used to leave FigureLab for: the EC50 (or IC50) of a dose–response table, and concentrations read off an ELISA standard curve. Both use one four-parameter logistic fit,

`y = bottom + (top − bottom) / (1 + (x / EC50)^(−Hill slope))`

fitted by unweighted least squares to every value you give, replicates as their own points (never their means). The numbers agree with SciPy's `curve_fit` on the test cases in `tests/fixtures/feat-fits` (EC50 and its interval to better than 0.001 %).

## Task A: fit a dose–response curve

You need a table with a dose column and one column per replicate (`Rep1`, `Rep2` …), or tidy rows with a series column for several compounds or strains.

1. Drop the CSV on the window. The toast says, for example, "Imported 10 rows from agonist_dose.csv — chart panel A in the grid: line chart of the mean of Rep1, Rep2, Rep3 against agonist_nM", and the **📊 Chart** dialog opens.
2. Tick **log X**.
3. Tick **Dose–response fit (4PL)**. Under the box, each series gets a line such as "EC50 = 2.49 nM (95 % CI 2.34–2.65)" with "Hill slope 1.23 · top 80.1 · bottom 4.91 · R² 0.999 · n = 30", and the preview draws the fitted curve in the series' colour in place of the line that joined the means. A curve that falls is named **IC50** and has a negative Hill slope. The unit comes from the X title's "(nM)" or from a unit the dose column's name ends in (`agonist_nM`, `drug_uM`).
4. Optional, in the same row:
   - **bottom = 0** and **top = 100** fix a plateau for data normalised to a control (% of vehicle).
   - **slope = 1 (3PL)** fixes the Hill slope (−1 for a falling curve).
   - **mark EC50** drops a dashed line from the curve to the x axis at each EC50.
5. Click **Apply** ("Chart updated").
6. **Export › ✦ Generate Caption** writes the fit into the caption ("Curve: four-parameter logistic fit to the individual values (replicates are not averaged); EC50 = 2.49 nM (95 % CI 2.34–2.65), Hill slope 1.23, R² = 0.999, n = 30."), and **Write Methods paragraph** names the model, the weighting and the FigureLab version. The submission package's source-data CSV ends with a parameter table (every parameter with its standard error), and the legend key lists the series as "filled circles, solid fitted curve".

**Dose 0.** A log axis cannot show a dose of 0, and the chart says so ("3 values at x ≤0 not drawn (log axis), in the fit"). The vehicle values stay in the fit, as the response at dose 0, whether or not log X is ticked: ticking it never changes an EC50. On the testers' IL-2 table, leaving the dose-0 row out would move the EC50 from 1.28 to 1.24 nM.

**When no EC50 is given.** FigureLab gives a number only when the data place the curve's midpoint:

| The dialog says | Why | What to do |
|---|---|---|
| "⚠ no EC50 is given: the 95 % confidence interval of the midpoint (0.330–86.0) reaches past the highest dose tested (10.0): the values do not span the transition." The curve is still drawn. | The doses stop before a plateau. | Add doses past the midpoint, or fix the plateau you know (**top = 100**). |
| "⚠ not fitted: no dose–response in these values: the curve fits them no better than a flat line (F test against the mean, P = 0.74)." No curve. | The response does not change with dose. | Nothing to fit. |
| "⚠ not fitted: 2 doses cannot place 4 fitted parameters (at least 5 are needed — or fix bottom at 0, top at 100 or the slope)." | Too few doses. | Fix parameters, or add doses. |
| "⚠ not fitted: the fit did not settle on a curve: these values do not define its two plateaus and its midpoint …" | The curve is still rising (or falling) at the last dose. | Add doses. |

The same words go into the caption (in square brackets), the source data (`status` column) and **✓ Check journal compliance** (row **Curve fits**, a warning).

## Task B: ELISA — a standard curve and concentrations from a plate

You need the plate reader's endpoint export with the plate laid out as the plate: a row `,1,2,3 … 12` over rows `A` … `H` (BioTek Gen5's *Results* block). If the file also has Gen5's *Standard Curve* block (`Well, Conc/Dil, 450`), its standard wells and concentrations are read for you.

1. Drop the file on the window. The **🧪 Plate — standard curve and concentrations** dialog opens and the toast says "“IL6_plate_Gen5.csv” is a plate from BioTek Gen5 (rows A–H × columns 1–12, read 450) — mark the standards, blanks and samples in the Plate dialog to fit the standard curve and read the concentrations". Nothing is drawn yet.
2. Type the **Concentration unit** (pg/mL).
3. **Standards.** Click the first standard well and Shift-click the last (or drag across them, or click a column number), type the **first** concentration (800) and the factor (**÷ 2 each**), and press **Standards**: "A1–G2 (14 wells) marked as standards: 800 in row A, ÷ 2 each row down to 12.5 pg/mL (7 concentrations, 2 wells each)". Choose "column across (replicates stacked)" if your series runs along a row. Skip this step when the file gave the standards.
4. **Blank** (optional). Select the blank wells and press **Blank**: their mean is subtracted from every well. A 0 standard can stay a standard instead; it is then a point of the curve.
5. **Samples.** Select a block of sample wells, type a **name** and the **dilution ×**, and press **Samples**. With "one sample per row (replicates side by side)", each row of the selection is one sample and its wells are the replicates; one name is numbered ("WT unstim 1 … WT unstim 4"), or type one name per sample separated by commas.
6. The result under the plate shows the curve ("Standard curve (4PL, 14 wells, 12.5–800 pg/mL): midpoint 150 pg/mL · … · R² 0.9999 · standards read back at 100–100 % of nominal") and each sample's concentration as the mean ± SD of its wells.
7. Press **Make the charts**: "Plate read: the standard curve (14 wells, R² 0.9999) is panel C and 5 samples are panel D". The first panel is the standard curve (log X, fitted curve, every standard well a point); the second is a bar chart of the samples with each well as a dot.
8. To change the marking later: **⌘K › ELISA**, or double-click either chart and press **✎ Plate layout…**. **Update the charts** rewrites both panels in one undo step ("Plate marked again — both charts updated: …").

**Out of range is never extrapolated.** A well that reads below the lowest standard, above the highest, or past one of the curve's plateaus gets no concentration. The dialog says "⚠ every well out of range, not reported: below the lowest standard (< 12.5 pg/mL)" (the limit is multiplied by the sample's dilution), the chart draws no bar (n.d.), and the caption, the **Curve fits** compliance row and the source data's "Out of range" column name each well.

## Limits

- One model: the four-parameter logistic, unweighted. No 5PL, no 1/y² weighting, no comparison of two curves (no test of whether two EC50s differ).
- The 95 % interval is the asymptotic one (from the standard error of log10 EC50, t distribution), not a profile-likelihood interval, so it can differ slightly from the interval other software reports.
- The EC50 is the curve's midpoint (the *relative* EC50), not the dose giving 50 % of a control.
- ELISA: one plate per pair of charts; only the first read of a file with two wavelengths is used (the dialog names the one left out); Gen5's separate *Layout* matrix (SPL1, STD1 …) is not read — only its *Standard Curve* block. The samples chart has one bar per sample: to chart group means (WT vs KO), copy the concentrations into a table with a group column.
- A plate's standard curve is always fitted with all four parameters free (the constraint boxes are greyed in its Chart dialog), because the samples are read off that curve.

## Tip

For a normalised viability curve, tick **bottom = 0** and **top = 100** only when your controls define them (a no-cell blank and a vehicle control). Fixing a plateau the data do not reach moves the IC50: on the testers' IL-2 table, forcing bottom = 0 changes the EC50 from 1.28 to 1.02 nM and the Hill slope from 1.04 to 0.65.
