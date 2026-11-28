## Name the rows and columns of a spot assay, host-range matrix or plate

A spot titre, a host-range matrix or a multi-well plate is one photo with its own grid inside it. **▦ Label rows &
columns…** writes the strain names down the side and the dilutions (or phages, or well numbers) along the top. The
names go outside the picture, each centred on its own row or column, in the figure's font and text size. They are
real text in every export and they move with the picture.

1. Add the plate photo and click its panel. Then open **Annotate & Draw › ▦ Label rows & columns…**. The panel's
   right-click menu, the **Label rows & columns…** button in its ⚙ drawer and ⌘K ("spot assay", "host range",
   "row labels", "dilution") open the same dialog. A chart or gene map is refused with "row and column labels go
   beside a picture".
2. Under **Row names — one per line, top to bottom**, type the strains or paste a column of cells from Excel. A new
   grid starts at 6 rows × 8 columns, and the row count follows the list. Four names give *"Rows set to 4 to match
   the 4 names — type another number in Rows if the picture has more"*. Once you type a number in **Rows** yourself,
   it stays, and a longer list is flagged with a **Set Rows to …** button instead of being cut silently. A row of
   cells pasted from a spreadsheet (tab-separated) or a comma list is split into names too.
3. Set **Columns** (8 for a tenfold series from 10⁰ to 10⁻⁷). Then use **Quick fill columns with a dilution series
   10⁰, 10⁻¹, …** (**from 10^** 0, **each** 10 -fold) and press **Fill**. The toast reads *"8 column names filled:
   10⁰ … 10⁻⁷"*. The exponents are real superscripts with a true minus sign. Other fills: first "neat" or
   "undiluted", hundredfold (each 100), ratios (each 2 writes 1, 1:2, 1:4 …), 1, 2, 3 … and A, B, C ….
4. Optionally type a title for each axis: **Title beside the rows, e.g. Strain** and **Title over the columns,
   e.g. Phage dilution**. Titles use the heading size and the names use the text size, both in points, and both
   keep their size when you change the printed width.
5. Fit the grid to the spots. The dialog's picture outlines each cell (the outlines are never exported). Drag any
   of the four sides onto the outer rows and columns, or type the margins under **Grid edges, % in from the
   picture's** left / top / right / bottom. **Whole picture** puts the grid back over the whole cropped picture
   (*"The grid covers the whole picture as it is cropped now, divided evenly"*).
6. Choose where the names go: **names left / right of the picture**, **names above / below**, and **auto / across
   / upright** for the column names. Auto turns them upright when one is wider than its column, and the dialog says
   so. Press **Done**.

The panel letter moves outside the picture, to the top left of the names. The panel takes the room the names need
from its own cell, so neighbouring panels do not move. If the names need most of the cell, the dialog and **Check
› Row and column labels** say *"the names take … % of the panel's width … so the picture is drawn small"*. If the
cell cannot hold them at all, the names are still drawn whole and the check says how much room they need.

The caption gets a sentence such as *"(A) Rows (Strain): MG1655, …; columns (Phage dilution): tenfold dilutions
10⁰–10⁻⁷."*, which also goes into the alt text and the RowColLabels column of the metadata CSV. Session save, undo
(one step per change) and freeform layouts keep the names. A crop that cuts off a row leaves that name out and
says so. A quarter turn or a mirror moves the names with the picture. **Replace image** keeps them, and flags the
grid for a look if the new picture's size is different. Press **Grid checked** in the dialog once it fits.

**Limits.** Every row in the grid has the same height and every column the same width. A picture turned by
something other than a quarter turn keeps its names but cannot have its grid edited until the rotation is back to
0°. The edges are dragged on the dialog's picture, not on the figure itself. The names are plain labels in the
figure's text colour, so they do not enter the legend key. Methods text does not mention them. Superscripts print
at 70 % of the text size, so at Nature's 7 pt a dilution's exponent is 4.9 pt, under the journal's 5 pt floor.
**Check › Text size** says so. Either write the exponents at full size, or keep the superscripts and tell the
journal.

**Tip.** Write species names as `*E. coli* K-12` to get italics. A blank line leaves that row unnamed.
