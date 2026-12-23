const test = require('node:test');
const assert = require('node:assert/strict');
const { parseText } = require('../src/services/reader/text');

const FRENCH = `Atelier Durand SARL
12 rue des Lilas, 69003 Lyon
SIRET 732 829 320 00074   N° TVA FR44732829320
FACTURE N° FA-2026-014
Date de facture : 05/12/2026     Échéance : 04/01/2027
Client : Boulangerie Martin
8 avenue Foch, 75016 Paris
SIREN 552 100 554
Désignation        Qté    Prix unitaire HT    Montant HT
Pose de rayonnages  2      50,00 €             100,00 €
Total HT           100,00 €
TVA 20 %            20,00 €
Total TTC          120,00 €
Pénalités de retard : 3 fois le taux légal. Indemnité forfaitaire de 40 €.
Escompte pour paiement anticipé : néant`;

test('reads a French invoice', () => {
  const { fields, mentions } = parseText(FRENCH);
  assert.equal(fields.invoiceNumber, 'FA-2026-014');
  assert.equal(fields.date, '2026-12-05');
  assert.equal(fields.dueDate, '2027-01-04');
  assert.equal(fields.vendorName, 'Atelier Durand SARL');
  assert.equal(fields.buyerName, 'Boulangerie Martin');
  assert.equal(fields.amount, 120);
  assert.equal(fields.netAmount, 100);
  assert.equal(fields.vatAmount, 20);
  assert.equal(fields.vatRate, 20);
  assert.equal(fields.currency, 'EUR');
  assert.deepEqual(mentions.companyIds, ['732829320', '552100554']);
  assert.equal(mentions.latePenalty, true);
  assert.equal(mentions.recoveryFee, true);
  assert.equal(mentions.earlyPayment, true);
  assert.equal(mentions.operationType, false);
});

test('reads an English invoice', () => {
  const { fields } = parseText(`Northwind Tools Ltd
INVOICE
Invoice number: 2026/118
Invoice date: 3 March 2026
Due date: 2 April 2026
Bill to: Atelier Durand
Subtotal    £1,250.00
VAT (20%)    £250.00
Amount due    £1,500.00`);
  assert.equal(fields.vendorName, 'Northwind Tools Ltd');
  assert.equal(fields.invoiceNumber, '2026/118');
  assert.equal(fields.date, '2026-03-03');
  assert.equal(fields.dueDate, '2026-04-02');
  assert.equal(fields.amount, 1500);
  assert.equal(fields.netAmount, 1250);
  assert.equal(fields.vatAmount, 250);
  assert.equal(fields.currency, 'GBP');
});

test('reads a German invoice', () => {
  const { fields } = parseText(`Müller Technik GmbH
Rechnungsnummer: RE-1009
Rechnungsdatum: 12. März 2026
Kunde: Bäckerei Schmidt
Nettobetrag   1.000,00 €
19 % MwSt.   190,00 €
Gesamtbetrag   1.190,00 €`);
  assert.equal(fields.invoiceNumber, 'RE-1009');
  assert.equal(fields.date, '2026-03-12');
  assert.equal(fields.amount, 1190);
  assert.equal(fields.netAmount, 1000);
  assert.equal(fields.vatAmount, 190);
  assert.equal(fields.vatRate, 19);
});

test('reads totals laid out as columns', () => {
  const { fields } = parseText(`Total HT    TVA    Total TTC
1 200,00    240,00    1 440,00`);
  assert.equal(fields.netAmount, 1200);
  assert.equal(fields.amount, 1440);
});

test('adds up several VAT rates', () => {
  const { fields } = parseText(`Total HT  300,00 €
TVA 5,5 %  5,50 €
TVA 20 %  40,00 €
Total TTC  345,50 €`);
  assert.equal(fields.vatAmount, 45.5);
  assert.equal(fields.vatRate, null);
  assert.equal(fields.amount, 345.5);
});

test('leaves out what it cannot find, and gives the same answer every time', () => {
  const text = 'Merci de votre visite dans notre magasin';
  const { fields } = parseText(text);
  for (const key of ['amount', 'netAmount', 'vatAmount', 'vatRate', 'date', 'dueDate', 'invoiceNumber', 'currency']) {
    assert.equal(fields[key], null, key);
  }
  assert.deepEqual(parseText(FRENCH), parseText(FRENCH));
});

test("does not take the customer's own name as the supplier", () => {
  const { fields } = parseText(`Boulangerie Martin
Atelier Durand SARL
Total TTC 120,00 €`, { ownName: 'Boulangerie Martin' });
  assert.equal(fields.vendorName, 'Atelier Durand SARL');
});

test('reads labels that lost their accents', () => {
  const { fields, mentions } = parseText(`DATE D'EMISSION : 1er août 2026
Echéance : 31/08/2026
PENALITES DE RETARD : 10 %`);
  assert.equal(fields.date, '2026-08-01');
  assert.equal(fields.dueDate, '2026-08-31');
  assert.equal(mentions.latePenalty, true);
});
