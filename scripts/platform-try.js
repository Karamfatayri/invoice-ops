#!/usr/bin/env node
// Tries the test service of the platform with the two made-up companies of a test account: reads
// both companies, lets the platform make test invoices up, sends one of them and one made by this
// app from the first company to the second, and watches what happens on both sides.
//
//   node scripts/platform-try.js <folder for what it downloads>
//
// It needs one application for each company, in SUPERPDP_SELLER_CLIENT_ID,
// SUPERPDP_SELLER_CLIENT_SECRET, SUPERPDP_BUYER_CLIENT_ID and SUPERPDP_BUYER_CLIENT_SECRET.
// It stops when a company is not in test mode, and it never prints a key.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const platform = require('../src/services/platform/superpdp');
const { invoiceSchema } = require('../src/services/einvoice/invoice');
const { toXml } = require('../src/services/einvoice/xml');
const { toPdf } = require('../src/services/einvoice/pdf');

const folder = process.argv[2];
const WATCH_MS = Number(process.env.TRY_WATCH_SECONDS || 90) * 1000;
const say = (...words) => console.log(...words);
const short = (value, most = 600) => { const text = typeof value === 'string' ? value : JSON.stringify(value) ?? String(value); return text.length > most ? `${text.slice(0, most)}…` : text; };
const save = (name, content) => { fs.writeFileSync(path.join(folder, name), Buffer.isBuffer(content) ? content : typeof content === 'string' ? content : JSON.stringify(content, null, 2)); return name; };
const sum = (file) => crypto.createHash('sha256').update(file).digest('hex').slice(0, 16);
const why = (err) => `${err.constructor.name}: ${err.message}${err.status ? ` (status ${err.status}${err.code ? `, code ${err.code}` : ''})` : ''}`;

function linkOf(role) {
  const clientId = process.env[`SUPERPDP_${role}_CLIENT_ID`];
  const clientSecret = process.env[`SUPERPDP_${role}_CLIENT_SECRET`];
  if (!clientId || !clientSecret) throw new Error(`SUPERPDP_${role}_CLIENT_ID and SUPERPDP_${role}_CLIENT_SECRET are not both set`);
  return { id: `try-${role.toLowerCase()}`, clientId, clientSecret };
}

/** A step that may fail without ending the rest. */
async function step(title, work) {
  say(`\n== ${title}`);
  try {
    return await work();
  } catch (err) {
    say(`   FAILED ${why(err)}`);
    return null;
  }
}

/** Every invoice or event after `after`, page by page. */
async function allOf(ask, after) {
  const found = [];
  for (let from = after, pages = 0; pages < 50; pages += 1) {
    const { data, more } = await ask(from);
    found.push(...data);
    if (!more || !data.length) break;
    from = data.at(-1).id;
  }
  return found;
}
const last = (list) => (list.length ? list.at(-1).id : undefined);
const partyOf = (party) => (party ? `${party.name} | legal ${party.legal_registration_identifier?.scheme}:${party.legal_registration_identifier?.value} | address ${party.electronic_address?.scheme}:${party.electronic_address?.value} | VAT ${party.vat_identifier || '-'} | ${party.postal_address?.address_line1 || ''}, ${party.postal_address?.post_code || ''} ${party.postal_address?.city || ''} ${party.postal_address?.country_code || ''}` : '(none)');

/** Shows what is new on both sides for a while: events of the seller's invoice, invoices and events that reach the buyer. */
async function watch(sides, marks, { until, sentId }) {
  const seen = { received: null };
  while (Date.now() < until) {
    for (const [name, link] of Object.entries(sides)) {
      const events = await allOf((after) => platform.events(link, { after }), marks[name].event).catch((err) => { say(`   ${name}: events FAILED ${why(err)}`); return []; });
      for (const event of events) say(`   ${name}: event ${event.id} on invoice ${event.invoice_id}: ${event.status_code} "${event.status_text}"${event.data?.reason ? ` reason: ${short(event.data.reason, 300)}` : ''}${event.details ? ` details: ${short(event.details, 300)}` : ''}`);
      if (events.length) marks[name].event = last(events);
    }
    const arrived = await allOf((after) => platform.invoices(sides.buyer, { after, direction: 'in' }), marks.buyer.invoice).catch((err) => { say(`   buyer: invoices FAILED ${why(err)}`); return []; });
    for (const invoice of arrived) {
      say(`   buyer: invoice ${invoice.id} arrived (${invoice.processing_rule || 'no rule'}), external_id ${invoice.external_id ?? '-'}`);
      seen.received = invoice.id;
    }
    if (arrived.length) marks.buyer.invoice = last(arrived);
    if (seen.received && sentId && seen.settled) break;
    if (seen.received) seen.settled = true; // one more round after the invoice arrived
    await sleep(4000);
  }
  return seen.received;
}

/** An invoice made by this app, with the parties of an invoice that the platform made up. */
async function ourInvoice(theirs, stamp) {
  const party = (p) => ({
    name: p.name, siren: p.legal_registration_identifier?.value, vatId: p.vat_identifier || null,
    street: p.postal_address?.address_line1 || '1 rue du Test', postcode: p.postal_address?.post_code || '75001', city: p.postal_address?.city || 'Paris',
  });
  const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const data = invoiceSchema.parse({
    number: `ESSAI-${stamp}`, issueDate: day(0), dueDate: day(30), currency: 'EUR', operation: 'services',
    latePenalty: 'Pénalités de retard : trois fois le taux d’intérêt légal.', earlyPayment: 'Pas d’escompte pour paiement anticipé.',
    seller: party(theirs.seller), buyer: party(theirs.buyer),
    lines: [{ description: 'Essai d’envoi par la plateforme', quantity: 1, unitPrice: 100, vatRate: 20 }],
  });
  let xml = toXml(data);
  // In test mode the platform's addresses need not start with the number of the company: theirs are written in
  const changed = [];
  for (const [tag, theirsParty, ours] of [['SellerTradeParty', theirs.seller, data.seller], ['BuyerTradeParty', theirs.buyer, data.buyer]]) {
    const address = theirsParty.electronic_address;
    const block = new RegExp(`(<ram:${tag}>.*?<ram:URIID schemeID=")[^"]*(">)[^<]*(</ram:URIID>)`, 's');
    if (address && block.test(xml) && address.value !== ours.siren) {
      xml = xml.replace(block, `$1${address.scheme}$2${address.value}$3`);
      changed.push(`${tag}: ${address.scheme}:${address.value}`);
    }
  }
  return { data, xml, pdf: await toPdf(data, xml), changed };
}

(async () => {
  if (!folder) throw new Error('Give a folder for what is downloaded: node scripts/platform-try.js <folder>');
  fs.mkdirSync(folder, { recursive: true });
  const sides = { seller: linkOf('SELLER'), buyer: linkOf('BUYER') };
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  say(`Platform: ${platform.serviceUrl()}   run ${stamp}   folder ${folder}`);

  // 1. Who the two companies are
  const companies = {};
  for (const [name, link] of Object.entries(sides)) {
    companies[name] = await step(`The company of the ${name}`, async () => {
      const company = await platform.company(link);
      save(`${name}-company.json`, company);
      say(`   ${company.formal_name} | number ${company.number_scheme}:${company.number} | env ${company.env} | id ${company.id} | VAT regime ${short(company.vat_regime)} | ${company.address}, ${company.postcode} ${company.city} ${company.country}`);
      const session = await platform.session(link);
      say(`   session: company ${session.company_verification_status}, user ${session.user_identity_verification_status ?? '-'}`);
      const { data } = await platform.addresses(link);
      save(`${name}-addresses.json`, data);
      for (const entry of data) say(`   receives at ${entry.identifier} | directory ${short(entry.directory)} | ${entry.status}${entry.is_replyto ? ' | reply-to only' : ''}`);
      return company;
    });
    if (!companies[name]) throw new Error(`The ${name}'s company could not be read`);
    if (companies[name].env !== 'sandbox') throw new Error(`The ${name}'s company is not in test mode (${companies[name].env}). Nothing was sent.`);
  }

  // 2. Invoices that the platform makes up, to see what it expects
  const made = {};
  for (const b2c of [false, true]) {
    const kind = b2c ? 'b2c' : 'b2b';
    await step(`A test invoice of the platform, ${b2c ? 'to a private person' : 'between companies'}`, async () => {
      made[kind] = await platform.testInvoice(sides.seller, { format: 'en16931', b2c });
      save(`their-${kind}.json`, made[kind]);
      say(`   number ${made[kind].number} | type ${made[kind].type_code} | process ${short(made[kind].process_control)}`);
      say(`   seller: ${partyOf(made[kind].seller)}`);
      say(`   buyer:  ${partyOf(made[kind].buyer)}`);
      say(`   notes: ${short(made[kind].notes || [])}`);
      say(`   delivery: ${short({ information: made[kind].delivery_information, address: made[kind].deliver_to_address })}`);
      for (const format of ['cii', 'factur-x']) {
        const { file, type } = await platform.testInvoice(sides.seller, { format, b2c });
        say(`   as ${format}: ${type}, ${file.length} bytes, saved as ${save(`their-${kind}.${format === 'cii' ? 'xml' : 'pdf'}`, file)}`);
      }
    });
  }

  // Where each side stands before anything is sent
  const marks = {};
  for (const [name, link] of Object.entries(sides)) {
    marks[name] = {
      event: last(await allOf((after) => platform.events(link, { after, limit: 1000 }))),
      invoice: last(await allOf((after) => platform.invoices(link, { after, limit: 1000 }))),
    };
  }
  say(`\nBefore sending: ${short(marks)}`);

  // 3. The platform's own invoice goes from the seller to the buyer
  await step('Sending the platform\'s own test invoice', async () => {
    const { file } = await platform.testInvoice(sides.seller, { format: 'factur-x' });
    const sent = await platform.send(sides.seller, file, { externalId: `theirs-${stamp}` });
    save('sent-theirs.json', sent);
    say(`   taken as invoice ${sent.id} (${sent.processing_rule || 'no rule'}); events: ${sent.events?.map((e) => e.status_code).join(', ')}`);
    const received = await watch(sides, marks, { until: Date.now() + WATCH_MS, sentId: sent.id });
    say(received ? `   the buyer has it as invoice ${received}` : '   the buyer did not get it in time');
  });

  // 4. An invoice made by this app, with the same two parties
  const ours = made.b2b && await step('An invoice made by this app', async () => {
    const invoice = await ourInvoice(made.b2b, stamp);
    save('ours.xml', invoice.xml);
    save('ours.pdf', invoice.pdf);
    say(`   number ${invoice.data.number}, ${invoice.pdf.length} bytes${invoice.changed.length ? `; addresses written as the platform has them: ${invoice.changed.join('; ')}` : ''}`);
    const [report] = await platform.reportOn(invoice.pdf, 'ours.pdf');
    save('ours-report.json', report);
    say(`   the platform's checker: ${report.is_valid ? 'valid' : 'NOT valid'} (${report.format})`);
    for (const part of report.subreports || []) {
      for (const failure of part.failures || []) say(`     fails ${failure.rule}: ${short(failure.message, 300)}`);
      for (const message of part.messages || []) say(`     note: ${short(message, 300)}`);
    }
    return invoice;
  });
  const sentOurs = ours && await step('Sending the invoice made by this app', async () => {
    const sent = await platform.send(sides.seller, ours.pdf, { externalId: `ours-${stamp}` });
    save('sent-ours.json', sent);
    say(`   taken as invoice ${sent.id} (${sent.processing_rule || 'no rule'}); events: ${sent.events?.map((e) => e.status_code).join(', ')}`);
    const received = await watch(sides, marks, { until: Date.now() + WATCH_MS, sentId: sent.id });
    say(received ? `   the buyer has it as invoice ${received}` : '   the buyer did not get it in time');
    return { sent, received };
  });

  // 5. What the buyer holds, and whether it is the file that was sent
  if (sentOurs?.received) {
    await step('The invoice as the buyer has it', async () => {
      const original = await platform.fileOf(sides.buyer, sentOurs.received, 'original');
      save(`received-original.${original.type === 'application/pdf' ? 'pdf' : 'xml'}`, original.file);
      say(`   original: ${original.type}, ${original.file.length} bytes, ${sum(original.file) === sum(ours.pdf) ? 'the same file as was sent' : `NOT the same bytes as sent (${sum(original.file)} against ${sum(ours.pdf)})`}`);
      const details = await platform.invoice(sides.buyer, sentOurs.received);
      save('received.json', details);
      say(`   read by the platform: number ${details.en_invoice?.number}, total ${short(details.en_invoice?.totals)}`);
      say(`   seller: ${partyOf(details.en_invoice?.seller)}`);
      say(`   buyer:  ${partyOf(details.en_invoice?.buyer)}`);
    });
    // 6. The two sides answer each other
    for (const [name, id, code, meaning] of [['buyer', sentOurs.received, 'fr:204', 'acknowledged'], ['buyer', sentOurs.received, 'fr:205', 'accepted'], ['seller', sentOurs.sent.id, 'fr:212', 'payment received']]) {
      await step(`The ${name} says "${meaning}" (${code})`, async () => {
        const event = await platform.addEvent(sides[name], id, code);
        say(`   event ${event.id}: ${event.status_code} "${event.status_text}"`);
      });
    }
    await step('What both sides see afterwards', () => watch(sides, marks, { until: Date.now() + Math.min(WATCH_MS, 40000) }));
  }

  // 7. Sending the same invoice a second time: does the platform take it twice?
  if (sentOurs) {
    await step('Sending the same invoice once more', async () => {
      const again = await platform.send(sides.seller, ours.pdf, { externalId: `ours-${stamp}` });
      say(`   TAKEN AGAIN as invoice ${again.id}: the platform does not refuse a second copy by itself`);
      await watch(sides, marks, { until: Date.now() + Math.min(WATCH_MS, 40000), sentId: again.id });
    });
  }

  // 8. After a lost answer the app looks for an invoice in this list, so its order has to be as the guide says
  await step('The latest invoices that the seller sent, newest first', async () => {
    const { data, earlier } = await platform.lastSent(sides.seller, { limit: 2 });
    say(`   two at a time: ${data.map((i) => `${i.id} (external_id ${i.external_id ?? '-'}, ${i.created_at})`).join(', ') || 'none'}; older ones exist: ${earlier}`);
    if (data.length === 2) {
      say(BigInt(data[0].id) > BigInt(data[1].id) ? '   newest first, as the app needs' : '   NOT newest first: the app would not find an invoice again after a lost answer');
      const older = await platform.lastSent(sides.seller, { limit: 2, before: data[1].id });
      say(`   before ${data[1].id}: ${older.data.map((i) => i.id).join(', ') || 'none'}; older ones exist: ${older.earlier}`);
      say(older.data.every((i) => BigInt(i.id) < BigInt(data[1].id)) ? '   going back works' : '   going back does NOT work: numbers came back that are not smaller');
    }
    say(`   our own name comes back with the invoice: ${data.some((i) => typeof i.external_id === 'string' && i.external_id.endsWith(`-${stamp}`)) ? 'yes' : 'NO, not on these'}`);
  });
  say('\nDone.');
})().catch((err) => {
  console.error(`\nStopped: ${err.message}`);
  process.exitCode = 1;
});
