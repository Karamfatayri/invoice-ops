// Compiles the official invoice rules (XSLT) into the form that the app runs.
// Usage: npx -p xslt3@2.7.0 -c "node scripts/build-rules.js <folder with the two .jar files>"
// The files and their versions are listed in src/services/einvoice/rules/README.md.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { unzipSync } = require('fflate');

const SOURCES = {
  'en16931-cii': ['phive-rules-en16931-5.1.4.jar', 'external/schematron/1.3.17/cii/EN16931-CII-validation.xslt'],
  'br-fr-cii': ['phive-rules-france-5.1.4.jar', 'external/schematron/ctc/1.4.0.04/xslt/20260903_BR-FR-Flux2-Schematron-CII_V1.4.0.04.xslt'],
};

const folder = process.argv[2];
if (!folder) throw new Error('Name the folder that holds the .jar files');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-'));

for (const [name, [jar, file]] of Object.entries(SOURCES)) {
  const xslt = unzipSync(new Uint8Array(fs.readFileSync(path.join(folder, jar))), { filter: (f) => f.name === file })[file];
  const input = path.join(temp, `${name}.xslt`);
  const output = path.join(temp, `${name}.sef.json`);
  fs.writeFileSync(input, xslt);
  execFileSync('xslt3', [`-xsl:${input}`, `-export:${output}`, '-nogo', '-relocate:on'], { stdio: 'inherit' });
  fs.writeFileSync(path.join(__dirname, '..', 'src/services/einvoice/rules', `${name}.sef.json.gz`), zlib.gzipSync(fs.readFileSync(output), { level: 9 }));
}
fs.rmSync(temp, { recursive: true });
