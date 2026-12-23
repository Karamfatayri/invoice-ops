// Checks invoice XML against the official European (EN 16931) and French (BR-FR) rules.
// See rules/README.md for where they come from.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { XMLParser } = require('fast-xml-parser');

const RULES = ['en16931-cii', 'br-fr-cii'];
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', removeNSPrefix: true, isArray: (name) => name === 'failed-assert' });

const loaded = new Map();
function load(name) {
  if (!loaded.has(name)) {
    loaded.set(name, JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'rules', `${name}.sef.json.gz`)))));
  }
  return loaded.get(name);
}

/** The rules that the invoice breaks, as { rule, message }. An empty list means that it passes. */
function checkXml(xml) {
  const SaxonJS = require('saxon-js'); // slow to load, so only when it is needed
  return RULES.flatMap((name) => {
    const { principalResult } = SaxonJS.transform({ stylesheetInternal: load(name), sourceText: xml, destination: 'serialized' }, 'sync');
    const report = parser.parse(principalResult)['schematron-output'];
    if (!report?.['fired-rule']) throw new Error(`The ${name} rules did not run`);
    return (report['failed-assert'] || [])
      .filter((a) => (a.flag || a.role) !== 'warning')
      .map((a) => ({ rule: a.id, message: String(a.text?.['#text'] ?? a.text).replace(/\s+/g, ' ').trim() }));
  });
}

module.exports = { checkXml };
