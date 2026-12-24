// A billing mandate for a client of an accounting office to sign, as a Word file that the office
// can adapt. It follows what the tax office asks of such a mandate (CGI art. 289 I-2, and its
// comments BOI-TVA-DECLA-30-20-10-30 §100 to 230): given before the first invoice, a time to
// contest each invoice, the client stays responsible, and names who else takes part.
const { zipSync, strToU8 } = require('fflate');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (text, bold, size) => `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
// `withNext` keeps a title on the page of the text under it
const paragraph = (text, { bold = false, size = 21, center = false, after = 160, withNext = false } = {}) => `<w:p><w:pPr>${withNext ? '<w:keepNext/>' : ''}<w:spacing w:after="${after}"/>${center ? '<w:jc w:val="center"/>' : ''}</w:pPr>${run(text, bold, size)}</w:p>`;

const BLANK = '……………………………';
const spaced = (siren) => siren.replace(/(\d{3})(?=\d)/g, '$1 ');

/** "Atelier Durand SARL, SIREN 732 829 320, 12 rue des Lilas, 69003 Lyon", with blanks for what is not known. */
function party({ name, siren, street, postcode, city }) {
  const address = street && postcode && city ? `${street}, ${postcode} ${city}` : `${BLANK} (adresse)`;
  return `${name}, SIREN ${siren ? spaced(siren) : BLANK}, ${address}, représenté(e) par ${BLANK}, en qualité de ${BLANK}`;
}

/** The Word file. `office` and `client` hold a name and, when known, siren, street, postcode and city. */
function mandateTemplate({ office, client }) {
  const article = (title, ...texts) => [paragraph(title, { bold: true, after: 80, withNext: true }), ...texts.map((t) => paragraph(t))];
  const body = [
    paragraph('MANDAT DE FACTURATION', { bold: true, size: 30, center: true, after: 120 }),
    paragraph('Modèle à adapter à votre situation. Il ne remplace pas le conseil d’un professionnel du droit.', { size: 18, center: true, after: 360 }),
    paragraph('Entre les soussignés'),
    paragraph(`Le mandant : ${party(client)},`),
    paragraph('et'),
    paragraph(`Le mandataire : ${party(office)},`),
    paragraph('il est convenu ce qui suit.', { after: 280 }),
    ...article('Article 1 – Objet',
      'Le mandant donne mandat exprès au mandataire d’établir et d’émettre, en son nom et pour son compte, ses factures de vente ainsi que les factures rectificatives et les avoirs qui s’y rapportent, conformément au 2 du I de l’article 289 du code général des impôts.'),
    ...article('Article 2 – Établissement des factures',
      'Le mandataire établit les factures à partir des informations que le mandant lui transmet. Les factures comportent toutes les mentions obligatoires, comme si le mandant les avait émises lui-même.',
      `Elles peuvent porter la mention « Facture établie par ${office.name} au nom et pour le compte de ${client.name} ».`,
      'Lorsque la loi impose la facturation électronique (article 289 bis du code général des impôts), les factures sont émises dans un format admis et transmises par l’intermédiaire d’une plateforme agréée.'),
    ...article('Article 3 – Acceptation des factures',
      'Le mandataire met un double de chaque facture à la disposition du mandant dès son émission. Les factures n’ont pas à être authentifiées formellement par le mandant.',
      'Le mandant dispose de quinze jours à compter de cette mise à disposition pour contester le contenu d’une facture. Passé ce délai, la facture est réputée acceptée. En cas de contestation fondée, le mandataire émet une facture rectificative.'),
    ...article('Article 4 – Responsabilité du mandant',
      'Le mandant conserve l’entière responsabilité de ses obligations légales et fiscales en matière de facturation, et de leurs conséquences au regard de la taxe sur la valeur ajoutée. Il ne peut pas invoquer la défaillance ou le retard du mandataire pour se soustraire à ces obligations.'),
    ...article('Article 5 – Engagements du mandant',
      'Le mandant s’engage à verser au Trésor la taxe mentionnée sur les factures établies en son nom et pour son compte, à réclamer immédiatement le double d’une facture qui ne lui serait pas parvenu, et à signaler sans délai au mandataire toute modification des mentions relatives à son identification (dénomination, adresse, numéro SIREN, numéro de TVA).'),
    ...article('Article 6 – Outils et sous-traitance',
      `Le mandant accepte que le mandataire utilise, pour établir et émettre les factures, le service suivant : ${BLANK}${BLANK} (nom et adresse de l’éditeur). Le mandataire ne confie l’émission des factures à aucun autre sous-traitant sans l’accord préalable du mandant.`),
    ...article('Article 7 – Durée',
      `Le présent mandat prend effet le ${BLANK} pour une durée indéterminée. Chaque partie peut y mettre fin à tout moment par écrit, moyennant un préavis de ………… jours. Les factures émises avant la fin du mandat restent valables.`),
    paragraph(`Fait à ${BLANK}, le ${BLANK}, en deux exemplaires.`, { after: 360 }),
    paragraph('Le mandant (signature précédée de la mention « Bon pour mandat »)', { after: 900 }),
    paragraph('Le mandataire (signature précédée de la mention « Bon pour acceptation du mandat »)'),
  ].join('');
  const A4 = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>';
  const part = (xml) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`);
  return Buffer.from(zipSync({
    '[Content_Types].xml': part('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': part('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': part(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${A4}</w:body></w:document>`),
  }));
}

module.exports = { mandateTemplate };
