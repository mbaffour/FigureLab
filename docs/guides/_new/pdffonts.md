## Embed the figure's fonts in the PDF

Journals run submitted PDFs through a preflight check, and many reject or flag a PDF whose
fonts are *named* but not *embedded*. Without help, FigureLab's PDF names the standard
Helvetica, Times, Courier and Symbol fonts and leaves it to the reader to supply them. Give
FigureLab the figure's own font once and the PDF carries the font itself. Only the letters the
figure uses go in (a subset), so the file stays small. The text stays real text: you can still
select, search and edit it.

### Steps

1. Set the figure's font under **Look › Typography › Font family**, or skip this and let
   step 3 set it for you.
2. Click **↓ PDF lossless** (or **↓ PDF**). The Save dialog says *"The fonts are named in the
   file, not embedded"* and, below that, *"To embed the figure's font instead:"* with two
   buttons.
3. Pick one:
   - **Use installed fonts** (Chrome and Edge). The browser asks once whether FigureLab may
     read your installed fonts. FigureLab only copies the letters this figure uses into the
     PDF, and nothing leaves your computer. The toast says *"Installed fonts allowed for this
     session: PDFs embed Arial Regular and Arial Bold (subset)."*
   - **Choose font files…** (any browser). Pick the font's `.ttf` files together (Regular,
     Bold, Italic, Bold Italic), or its `.ttc` collection. The toast says *"Loaded for this
     session: … — PDFs embed it (subset)."* If the figure was set in a different font, it is
     now set in the one you picked, so the PDF matches what the figure shows. The toast says
     so, and **Ctrl/⌘+Z** puts the old font back.
4. The dialog now reads *"Fonts — all embedded, embedded (subset): …"* and names each face.
   If something is missing it says what and why, for example *"not embedded: Helvetica-Bold
   for FLTest Sans bold text — FLTest Sans has no bold face loaded … choose the Bold file
   too"*.
5. Click **Save PDF**. The toast confirms what is in the file, for example *"Saved
   figure.pdf — fonts embedded (subset, 14.2 KB): Arial Bold, Arial Regular"*.

Both buttons are also in the command palette (**⌘K**): *"Embed fonts in the PDF — use
installed fonts"* and *"Embed fonts in the PDF — choose font files (.ttf, .ttc)"*. With a
journal chosen, the compliance check's **Font** row reports the same thing (*"PDF: embedded
(subset): …"*) and offers the same two buttons.

The standalone legend key's PDF, the multi-page PDF and the PDF in the submission package
follow the same rule.

### Limits

- FigureLab only embeds the face the canvas actually drew. If the figure asks for bold or
  italic and that face is not loaded, the browser fakes it by thickening or slanting the
  regular face. That text stays in the standard font, and the dialog says which face is
  missing.
- If the loaded face has no glyph for a character (say ⁵ in a font without superscript
  digits), that label stays in the picture, drawn exactly as on screen. The dialog and the
  Font row name the character and the label.
- Some fonts are refused, with the reason given: `.otf` fonts with PostScript (CFF)
  outlines (use the TrueType `.ttf` version), variable fonts (use the static files), and
  fonts whose licence forbids embedding (OS/2 fsType "restricted licence").
- The browser's default "System Sans" has no name FigureLab can read, so it cannot be
  embedded. Pick a named font such as Arial or Helvetica.
- A journal preset sets its own font (Nature, for example, sets Arial), and then that font
  must be given too. The Font row says *"PDF: not embedded: Helvetica-Bold for Arial bold
  text — Arial is not loaded …"* and offers the same two buttons.
- Fonts stay loaded only until you close the page. They are not saved in the session file,
  and the font files themselves are never stored.
- SVG and PowerPoint name the font without embedding it. TIFF and PNG hold no fonts, because
  their text is already pixels.

**Tip:** on Linux, or anywhere without Arial, *Liberation Sans* has the same letter widths as
Arial and an open licence that allows embedding. Pick its four `.ttf` files and the figure is
set and embedded in it.
