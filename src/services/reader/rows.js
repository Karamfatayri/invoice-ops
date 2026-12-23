// A page as rows of cells: { text, x0, x1 }. As text, two spaces mark the gap between two cells.
const rowsToText = (rows) => rows.map((row) => row.map((c) => c.text).join('  ')).join('\n');

const textToRows = (text) => text.split('\n').map((line) => {
  let x = 0;
  return line.split(/(\s{2,}|\t)/).map((part) => {
    const cell = { text: part.trim(), x0: x, x1: x + part.length };
    x += part.length;
    return cell;
  }).filter((c) => c.text);
});

module.exports = { rowsToText, textToRows };
