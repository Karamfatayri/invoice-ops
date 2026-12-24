// A page as rows of cells: { text, x0, x1 }. As text, two spaces mark the gap between two cells.
const rowsToText = (rows) => rows.map((row) => row.map((c) => c.text).join('  ')).join('\n');

/** Puts pieces of text { text, x0, x1, y, size } back into rows of cells. A wide gap starts a new cell. */
function piecesToRows(pieces) {
  const lines = [];
  for (const piece of [...pieces].sort((a, b) => a.y - b.y || a.x0 - b.x0)) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(line.y - piece.y) < piece.size * 0.5) line.pieces.push(piece);
    else lines.push({ y: piece.y, pieces: [piece] });
  }

  return lines.map(({ pieces: row }) => {
    row.sort((a, b) => a.x0 - b.x0);
    const cells = [];
    for (const p of row) {
      const last = cells[cells.length - 1];
      const gap = last ? p.x0 - last.x1 : Infinity;
      if (gap > p.size) {
        cells.push({ text: p.text, x0: p.x0, x1: p.x1 });
      } else {
        last.text += (gap > p.size * 0.12 ? ' ' : '') + p.text;
        last.x1 = p.x1;
      }
    }
    return cells.map((c) => ({ ...c, text: c.text.trim() }));
  });
}

module.exports = { rowsToText, piecesToRows };
