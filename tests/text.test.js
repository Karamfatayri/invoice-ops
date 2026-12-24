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

test('reads what was paid before and what is still to pay', () => {
  const { fields, payment } = parseText(`Facture n° FA-2026-118
Date : 20/12/2026
Total HT    3 534,00 €
TVA 20 %    706,80 €
Total TTC    4 240,80 €
Acompte versé le 05/10/2026 (facture d'acompte n° AC-2026-07)    -1 500,00 €
Reste à payer    2 740,80 €
Paiement par virement à 30 jours`);
  assert.equal(fields.amount, 4240.8, 'the total is not the rest to pay');
  assert.deepEqual(payment, { due: 2740.8, deposit: { amount: 1500, number: 'AC-2026-07', date: '2026-10-05' }, paid: null, termDays: 30, deliveryDate: null });
});

test('does not take a deposit to come, or a total without one, for a deposit paid', () => {
  const read = (text) => parseText(`Facture n° 12\nTotal TTC    120,00 €\n${text}`);
  assert.equal(read('Acompte de 30 % à verser à la commande : 36,00 €').payment.deposit, null);
  assert.equal(read('Net à payer    120,00 €\nAucun acompte : 0,00 €').payment.deposit, null);
  assert.deepEqual(read('Acompte reçu    20,00 €\nAcompte reçu    30,00 €\nNet à payer    70,00 €').payment.deposit, { amount: 50, number: null, date: null });
  // Without a total with VAT, the rest to pay and the deposit give it
  assert.equal(parseText('Facture n° 12\nAcompte versé    50,00 €\nReste à payer    70,00 €').fields.amount, 120);
});

test('reads that an invoice is paid, and the day of the work', () => {
  const { fields, payment } = parseText('FACTURE  N° F-2026-031\nDate : 22/12/2026\nDate d’intervention : 15/12/2026\nPayée par carte le 22/12/2026\nTotal TTC    80,00 €');
  assert.equal(fields.invoiceNumber, 'F-2026-031');
  assert.equal(fields.date, '2026-12-22');
  assert.deepEqual([payment.paid, payment.deliveryDate, payment.deposit], [{ date: '2026-12-22' }, '2026-12-15', null]);
  assert.equal(parseText('FACTURE\nN° 2026-031  Date : 12/12/2026').fields.invoiceNumber, '2026-031', 'the number under the title');
  assert.equal(parseText('Paiement à réception de facture').payment.termDays, 0);
  assert.equal(parseText('Paiement à 45 jours fin de mois').payment.termDays, null);
});
