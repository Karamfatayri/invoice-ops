// Turning an invoice into a legal e-invoice: upload it, answer what is unclear, download the file.
// Uses the helpers of dashboard.js.

const E_INVOICE_TEXT = {
  en: {
    e_nav: 'Create e-invoices', e_upload: 'Upload an invoice', e_blank: 'Write one here',
    e_intro: 'Upload an invoice you want to send, as a PDF, Word or Excel file. We read it, ask you about anything unclear, and make an e-invoice file that follows the French rules. Sending it from here is not available yet.',
    e_empty: 'No e-invoices yet. Upload an invoice to make your first one.',
    e_status_draft: 'To complete', e_status_ready: 'Ready', e_customer: 'Customer', e_back: 'All e-invoices',
    e_to_answer: 'Please answer these points', e_none: 'Nothing is missing. Compare the details with your invoice, then make the file.',
    e_compare: 'We read these details from your file, so compare them with it before you make the e-invoice.',
    e_compare_scan: 'We read these details from a picture, so check each one carefully.',
    e_ready: 'Your e-invoice is ready. It passed the European and French rules built into this app.',
    e_problems: 'The official rules refuse this invoice for the reasons below. They are given in the words of the rules.',
    e_make: 'Make the e-invoice', e_save: 'Save for later', e_download: 'Download the e-invoice', e_original: 'Open the uploaded file', e_change: 'Change it', e_delete: 'Delete',
    e_change_sure: 'Change this e-invoice? The file is removed and has to be made again. If you already sent it to your customer, make a credit note instead.',
    e_delete_sure: 'Delete this e-invoice and its files? This cannot be undone.',
    e_main: 'Invoice', e_seller: 'Your company', e_buyer: 'Your customer', e_lines: 'What you are invoicing', e_payment: 'Payment and legal wording',
    e_type: 'Type', e_type_invoice: 'Invoice', e_type_credit: 'Credit note', e_number: 'Invoice number', e_issueDate: 'Invoice date', e_dueDate: 'Due date', e_deliveryDate: 'Delivery or end of service, if on another day', e_currency: 'Currency',
    e_operation: 'What you sell', e_goods: 'Goods', e_services: 'Services', e_mixed: 'Goods and services', e_choose: 'Choose…',
    e_paid: 'Already paid in full (put the payment date as the due date)', e_onDebits: 'You chose to pay VAT when you invoice (“d’après les débits”)',
    e_originalNumber: 'Number of the invoice it corrects', e_originalDate: 'Date of the invoice it corrects',
    e_name: 'Name', e_siren: 'SIREN (9 digits)', e_vatId: 'VAT number', e_street: 'Address', e_postcode: 'Postcode', e_city: 'Town', e_legal: 'Legal form, capital and trade register',
    e_delivered: 'Goods delivered to another address', e_delivery: 'Delivery address',
    e_description: 'Description', e_quantity: 'Quantity', e_unit: 'Unit', e_unitPrice: 'Price without VAT', e_vatRate: 'VAT %', e_lineTotal: 'Total', e_add: 'Add a line', e_remove: 'Remove this line', e_line: 'Line',
    e_unit_C62: 'unit', e_unit_HUR: 'hour', e_unit_DAY: 'day', e_unit_MON: 'month', e_unit_MTR: 'metre', e_unit_MTK: 'm²', e_unit_KGM: 'kg', e_unit_LTR: 'litre', e_unit_LS: 'fixed price',
    e_net: 'Total without VAT', e_vat: 'VAT', e_gross: 'Total with VAT', e_total: 'Total',
    e_exemption: 'Why there is no VAT', e_ex_franchise: 'Small business without VAT (art. 293 B)', e_ex_reverse: 'The customer pays the VAT (autoliquidation)', e_ex_other: 'Another reason', e_exemptionText: 'Legal reason, as written on the invoice',
    e_iban: 'IBAN', e_latePenalty: 'Late payment penalties', e_earlyPayment: 'Early payment discount, or that there is none',
    e_missing: 'Missing', e_invalid: 'This does not look right', e_unsupported: 'Only euros are possible for now', e_before: 'The due date is before the invoice date', e_mixed_vat: 'A business without VAT cannot charge VAT on other lines',
    e_negative_price: 'Use a negative quantity instead of a negative price', e_negative_total: 'The total is below zero. Make a credit note instead.', e_used: 'You already used this number', e_missing_lines: 'Add at least one line', e_same: 'Seller and customer have the same SIREN',
    e_mismatch: 'Your file says {stated}, but these lines add up to {calculated}. Correct the lines, or accept the new total.', e_accept: 'The new total is right', e_suggest: 'Use {value}',
  },
  fr: {
    e_nav: 'Créer des factures', e_upload: 'Ajouter une facture', e_blank: 'La saisir ici',
    e_intro: 'Ajoutez une facture à envoyer, en PDF, Word ou Excel. Nous la lisons, nous vous posons des questions sur ce qui n’est pas clair, puis nous créons un fichier de facture électronique conforme aux règles françaises. L’envoi depuis cette page n’est pas encore possible.',
    e_empty: 'Aucune facture électronique pour le moment. Ajoutez une facture pour créer la première.',
    e_status_draft: 'À compléter', e_status_ready: 'Prête', e_customer: 'Client', e_back: 'Toutes les factures',
    e_to_answer: 'Merci de compléter ces points', e_none: 'Il ne manque rien. Comparez avec votre facture, puis créez le fichier.',
    e_compare: 'Ces informations ont été lues dans votre fichier. Comparez-les avant de créer la facture électronique.',
    e_compare_scan: 'Ces informations ont été lues sur une image. Vérifiez chacune d’elles.',
    e_ready: 'Votre facture électronique est prête. Elle a passé les règles européennes et françaises intégrées à cette application.',
    e_problems: 'Les règles officielles refusent cette facture pour les raisons ci-dessous, données dans les termes des règles.',
    e_make: 'Créer la facture électronique', e_save: 'Enregistrer pour plus tard', e_download: 'Télécharger la facture électronique', e_original: 'Ouvrir le fichier ajouté', e_change: 'Modifier', e_delete: 'Supprimer',
    e_change_sure: 'Modifier cette facture ? Le fichier est supprimé et devra être recréé. Si vous l’avez déjà envoyée à votre client, faites plutôt un avoir.',
    e_delete_sure: 'Supprimer cette facture électronique et ses fichiers ? Cette action est définitive.',
    e_main: 'Facture', e_seller: 'Votre entreprise', e_buyer: 'Votre client', e_lines: 'Ce que vous facturez', e_payment: 'Paiement et mentions légales',
    e_type: 'Type', e_type_invoice: 'Facture', e_type_credit: 'Avoir', e_number: 'Numéro de facture', e_issueDate: 'Date de facture', e_dueDate: 'Échéance', e_deliveryDate: 'Livraison ou fin de prestation, si un autre jour', e_currency: 'Devise',
    e_operation: 'Ce que vous vendez', e_goods: 'Des biens', e_services: 'Des services', e_mixed: 'Des biens et des services', e_choose: 'Choisir…',
    e_paid: 'Déjà payée en totalité (indiquez la date de paiement comme échéance)', e_onDebits: 'Vous avez opté pour la TVA d’après les débits',
    e_originalNumber: 'Numéro de la facture corrigée', e_originalDate: 'Date de la facture corrigée',
    e_name: 'Nom', e_siren: 'SIREN (9 chiffres)', e_vatId: 'Numéro de TVA', e_street: 'Adresse', e_postcode: 'Code postal', e_city: 'Ville', e_legal: 'Forme juridique, capital et RCS',
    e_delivered: 'Biens livrés à une autre adresse', e_delivery: 'Adresse de livraison',
    e_description: 'Désignation', e_quantity: 'Quantité', e_unit: 'Unité', e_unitPrice: 'Prix HT', e_vatRate: 'TVA %', e_lineTotal: 'Total', e_add: 'Ajouter une ligne', e_remove: 'Supprimer cette ligne', e_line: 'Ligne',
    e_unit_C62: 'unité', e_unit_HUR: 'heure', e_unit_DAY: 'jour', e_unit_MON: 'mois', e_unit_MTR: 'mètre', e_unit_MTK: 'm²', e_unit_KGM: 'kg', e_unit_LTR: 'litre', e_unit_LS: 'forfait',
    e_net: 'Total HT', e_vat: 'TVA', e_gross: 'Total TTC', e_total: 'Total',
    e_exemption: 'Pourquoi il n’y a pas de TVA', e_ex_franchise: 'Franchise en base (art. 293 B du CGI)', e_ex_reverse: 'Autoliquidation par le client', e_ex_other: 'Une autre raison', e_exemptionText: 'Motif légal, tel qu’écrit sur la facture',
    e_iban: 'IBAN', e_latePenalty: 'Pénalités de retard', e_earlyPayment: 'Escompte pour paiement anticipé, ou son absence',
    e_missing: 'À compléter', e_invalid: 'Cette information semble incorrecte', e_unsupported: 'Seul l’euro est possible pour le moment', e_before: 'L’échéance est avant la date de facture', e_mixed_vat: 'En franchise de TVA, aucune ligne ne peut avoir de TVA',
    e_negative_price: 'Utilisez une quantité négative plutôt qu’un prix négatif', e_negative_total: 'Le total est inférieur à zéro. Faites plutôt un avoir.', e_used: 'Vous avez déjà utilisé ce numéro', e_missing_lines: 'Ajoutez au moins une ligne', e_same: 'Le vendeur et le client ont le même SIREN',
    e_mismatch: 'Votre fichier indique {stated}, mais le total de ces lignes est de {calculated}. Corrigez les lignes ou acceptez le nouveau total.', e_accept: 'Le nouveau total est correct', e_suggest: 'Utiliser {value}',
  },
  es: {
    e_nav: 'Crear facturas', e_upload: 'Subir una factura', e_blank: 'Escribirla aquí',
    e_intro: 'Suba una factura que quiera enviar, en PDF, Word o Excel. La leemos, le preguntamos lo que no esté claro y creamos un archivo de factura electrónica según las normas francesas. Todavía no es posible enviarla desde aquí.',
    e_empty: 'Todavía no hay facturas electrónicas. Suba una factura para crear la primera.',
    e_status_draft: 'Por completar', e_status_ready: 'Lista', e_customer: 'Cliente', e_back: 'Todas las facturas',
    e_to_answer: 'Complete estos puntos', e_none: 'No falta nada. Compare los datos con su factura y cree el archivo.',
    e_compare: 'Estos datos se han leído de su archivo. Compárelos antes de crear la factura electrónica.',
    e_compare_scan: 'Estos datos se han leído de una imagen. Revise cada uno.',
    e_ready: 'Su factura electrónica está lista. Ha superado las normas europeas y francesas incluidas en esta aplicación.',
    e_problems: 'Las normas oficiales rechazan esta factura por los motivos siguientes, con las palabras de las propias normas.',
    e_make: 'Crear la factura electrónica', e_save: 'Guardar para más tarde', e_download: 'Descargar la factura electrónica', e_original: 'Abrir el archivo subido', e_change: 'Modificar', e_delete: 'Eliminar',
    e_change_sure: '¿Modificar esta factura? El archivo se elimina y habrá que crearlo de nuevo. Si ya la envió a su cliente, haga una factura rectificativa.',
    e_delete_sure: '¿Eliminar esta factura electrónica y sus archivos? No se puede deshacer.',
    e_main: 'Factura', e_seller: 'Su empresa', e_buyer: 'Su cliente', e_lines: 'Lo que factura', e_payment: 'Pago y textos legales',
    e_type: 'Tipo', e_type_invoice: 'Factura', e_type_credit: 'Abono', e_number: 'Número de factura', e_issueDate: 'Fecha de factura', e_dueDate: 'Vencimiento', e_deliveryDate: 'Entrega o fin del servicio, si es otro día', e_currency: 'Moneda',
    e_operation: 'Lo que vende', e_goods: 'Bienes', e_services: 'Servicios', e_mixed: 'Bienes y servicios', e_choose: 'Elegir…',
    e_paid: 'Ya pagada por completo (indique la fecha de pago como vencimiento)', e_onDebits: 'Ha optado por pagar el IVA al facturar («d’après les débits»)',
    e_originalNumber: 'Número de la factura corregida', e_originalDate: 'Fecha de la factura corregida',
    e_name: 'Nombre', e_siren: 'SIREN (9 cifras)', e_vatId: 'Número de IVA', e_street: 'Dirección', e_postcode: 'Código postal', e_city: 'Ciudad', e_legal: 'Forma jurídica, capital y registro',
    e_delivered: 'Bienes entregados en otra dirección', e_delivery: 'Dirección de entrega',
    e_description: 'Descripción', e_quantity: 'Cantidad', e_unit: 'Unidad', e_unitPrice: 'Precio sin IVA', e_vatRate: 'IVA %', e_lineTotal: 'Total', e_add: 'Añadir una línea', e_remove: 'Quitar esta línea', e_line: 'Línea',
    e_unit_C62: 'unidad', e_unit_HUR: 'hora', e_unit_DAY: 'día', e_unit_MON: 'mes', e_unit_MTR: 'metro', e_unit_MTK: 'm²', e_unit_KGM: 'kg', e_unit_LTR: 'litro', e_unit_LS: 'precio fijo',
    e_net: 'Total sin IVA', e_vat: 'IVA', e_gross: 'Total con IVA', e_total: 'Total',
    e_exemption: 'Por qué no lleva IVA', e_ex_franchise: 'Pequeña empresa sin IVA (art. 293 B)', e_ex_reverse: 'El cliente paga el IVA (autoliquidation)', e_ex_other: 'Otro motivo', e_exemptionText: 'Motivo legal, tal como figura en la factura',
    e_iban: 'IBAN', e_latePenalty: 'Penalización por retraso', e_earlyPayment: 'Descuento por pronto pago, o su ausencia',
    e_missing: 'Falta', e_invalid: 'Este dato no parece correcto', e_unsupported: 'De momento solo es posible en euros', e_before: 'El vencimiento es anterior a la fecha de factura', e_mixed_vat: 'Una empresa sin IVA no puede cobrar IVA en otras líneas',
    e_negative_price: 'Use una cantidad negativa en lugar de un precio negativo', e_negative_total: 'El total es inferior a cero. Haga un abono.', e_used: 'Ya ha usado este número', e_missing_lines: 'Añada al menos una línea', e_same: 'El vendedor y el cliente tienen el mismo SIREN',
    e_mismatch: 'Su archivo indica {stated}, pero estas líneas suman {calculated}. Corrija las líneas o acepte el nuevo total.', e_accept: 'El nuevo total es correcto', e_suggest: 'Usar {value}',
  },
};
for (const [lang, text] of Object.entries(E_INVOICE_TEXT)) Object.assign(DASHBOARD_TEXT[lang], text);

const VAT_CHOICES = [20, 10, 5.5, 2.1, 0, 8.5, 1.05, 1.75, 0.9, 13];
const UNIT_CHOICES = ['C62', 'HUR', 'DAY', 'MON', 'MTR', 'MTK', 'KGM', 'LTR', 'LS'];

let eInvoice = null; // the e-invoice on the screen, as the server last sent it
let eDirty = false; // the customer typed something that is not saved yet

// === LIST ===
async function loadEInvoices(page = 1) {
  if (eInvoice) return renderEInvoice(); // still open, for example after a change of language
  $('e-list').hidden = false;
  $('e-editor').hidden = true;
  const result = await API.get(`/e-invoices?page=${page}`);
  $('e-table').innerHTML = result.items.length ? `<table><thead><tr>
      <th>${esc(tr('e_customer'))}</th><th>${esc(tr('e_number'))}</th><th>${esc(tr('th_date'))}</th><th class="amount">${esc(tr('e_gross'))}</th><th>${esc(tr('th_status'))}</th>
    </tr></thead><tbody>${result.items.map((e) => `<tr data-id="${esc(e.id)}" tabindex="0">
      <td>${esc(e.buyerName || '–')}</td><td class="mono">${esc(e.number || '–')}</td><td class="muted">${esc(day(e.issueDate) || '–')}</td>
      <td class="mono amount">${e.total === null ? '–' : esc(money(e.type === 'credit' ? -e.total : e.total, e.currency || 'EUR'))}</td>
      <td class="status-${e.status === 'ready' ? 'processed' : 'pending'}"><span class="status-dot"></span>${esc(tr(`e_status_${e.status}`))}</td>
    </tr>`).join('')}</tbody></table>` : `<p class="dash-empty">${esc(tr('e_empty'))}</p>`;
  $('e-table').querySelectorAll('tr[data-id]').forEach((row) => {
    const open = () => attempt(async () => showEInvoice(await API.get(`/e-invoices/${row.dataset.id}`)));
    row.onclick = open;
    row.onkeydown = (event) => { if (event.key === 'Enter') open(); };
  });
  renderPager('e-pager', result, loadEInvoices);
}

function uploadEInvoice() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.pdf,.docx,.xlsx,.png,.jpg,.jpeg';
  input.onchange = () => {
    if (!input.files[0]) return;
    const form = new FormData();
    form.append('file', input.files[0]);
    startEInvoice(form);
  };
  input.click();
}

async function startEInvoice(form = new FormData()) {
  const buttons = $('e-list').querySelectorAll('.table-actions button');
  buttons.forEach((b) => { b.disabled = true; });
  toast(tr('d_reading'));
  const created = await attempt(() => API.post('/e-invoices', form, true));
  buttons.forEach((b) => { b.disabled = false; });
  if (!created) return;
  toast('');
  showEInvoice(created);
}

function closeEInvoice() {
  eInvoice = null;
  eDirty = false;
  attempt(() => loadEInvoices(1));
}

// === FORM ===
const eText = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), tr(key));
const eId = (path) => `e-${path.replace(/\./g, '-')}`;
const valueAt = (data, path) => path.split('.').reduce((o, key) => o?.[key], data);

function eInput(path, options = {}) {
  const value = valueAt(eInvoice.data, path);
  const id = eId(path);
  const common = `id="${id}" data-path="${path}" aria-describedby="${id}-note"`;
  if (options.choices) {
    return `<select ${common} data-kind="${options.kind || 'text'}">${options.choices.map(([v, label]) => `<option value="${esc(v)}"${String(value ?? '') === String(v) ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  }
  if (options.kind === 'number') return `<input ${common} data-kind="number" inputmode="decimal" value="${esc(value === null ? '' : String(value).replace('.', currentLang === 'en' ? '.' : ','))}">`;
  if (options.area) return `<textarea ${common} rows="2" maxlength="${options.max || 1000}">${esc(value)}</textarea>`;
  return `<input ${common} type="${options.type || 'text'}" maxlength="${options.max || 200}" value="${esc(value)}">`;
}

const eField = (path, options = {}) => `<div class="form-group${options.wide ? ' wide' : ''}">
  <label for="${eId(path)}">${esc(tr(`e_${path.split('.').pop()}`))}</label>${eInput(path, options)}<p class="e-note" id="${eId(path)}-note"></p></div>`;
const eTick = (path, label) => `<label class="e-tick"><input type="checkbox" id="${eId(path)}" data-path="${path}" data-kind="tick"${valueAt(eInvoice.data, path) ? ' checked' : ''}> ${esc(tr(label))}</label>`;
const eSection = (title, content) => `<fieldset class="settings-section e-section"><legend>${esc(tr(title))}</legend>${content}</fieldset>`;
const eParty = (side) => `<div class="dash-form-grid">${eField(`${side}.name`, { wide: true })}${eField(`${side}.siren`, { max: 20 })}${eField(`${side}.vatId`, { max: 20 })}${eField(`${side}.street`, { wide: true })}${eField(`${side}.postcode`, { max: 10 })}${eField(`${side}.city`, { max: 100 })}${side === 'seller' ? eField('seller.legal', { wide: true, max: 300 }) : ''}</div>`;

function eLine(line, i) {
  const cell = (key, options) => `<div class="e-cell e-${key}"><label for="${eId(`lines.${i}.${key}`)}">${esc(tr(`e_${key}`))}</label>${eInput(`lines.${i}.${key}`, options)}<p class="e-note" id="${eId(`lines.${i}.${key}`)}-note"></p></div>`;
  const total = eInvoice.lineTotals[i];
  return `<div class="e-line" role="group" aria-label="${esc(tr('e_line'))} ${i + 1}">
    ${cell('description', { area: true })}${cell('quantity', { kind: 'number' })}
    ${cell('unit', { choices: UNIT_CHOICES.map((u) => [u, tr(`e_unit_${u}`)]) })}${cell('unitPrice', { kind: 'number' })}
    ${cell('vatRate', { kind: 'number', choices: [['', tr('e_choose')], ...VAT_CHOICES.map((r) => [r, `${r.toLocaleString(LOCALES[currentLang])} %`])] })}
    <div class="e-cell e-total"><span>${esc(tr('e_lineTotal'))}</span><output>${total === null ? '–' : esc(money(total))}</output></div>
    <button type="button" class="e-remove" data-remove="${i}" aria-label="${esc(tr('e_remove'))}" title="${esc(tr('e_remove'))}">×</button>
  </div>`;
}

function eForm() {
  const { data, totals } = eInvoice;
  const isCredit = data.type === 'credit';
  const noVat = data.lines.some((l) => l.vatRate === 0);
  return eSection('e_main', `<div class="dash-form-grid">
      ${eField('type', { choices: [['invoice', tr('e_type_invoice')], ['credit', tr('e_type_credit')]] })}${eField('number', { max: 100 })}
      ${eField('issueDate', { type: 'date' })}${eField('dueDate', { type: 'date' })}
      ${isCredit ? eField('originalNumber', { max: 100 }) + eField('originalDate', { type: 'date' }) : ''}
      ${eField('operation', { choices: [['', tr('e_choose')], ...['goods', 'services', 'mixed'].map((o) => [o, tr(`e_${o}`)])] })}${eField('deliveryDate', { type: 'date' })}
      ${data.currency === 'EUR' ? '' : eField('currency', { max: 3 })}
    </div>${eTick('paid', 'e_paid')}`)
    + eSection('e_seller', eParty('seller'))
    + eSection('e_buyer', `${eParty('buyer')}<label class="e-tick"><input type="checkbox" id="e-delivered"${data.delivery ? ' checked' : ''}> ${esc(tr('e_delivered'))}</label>
      ${data.delivery ? `<div class="dash-form-grid">${eField('delivery.street', { wide: true })}${eField('delivery.postcode', { max: 10 })}${eField('delivery.city', { max: 100 })}</div>` : ''}`)
    + eSection('e_lines', `<div id="e-lines">${data.lines.map(eLine).join('')}</div>
      <button type="button" class="btn btn-secondary btn-sm" id="e-add">${esc(tr('e_add'))}</button>
      ${noVat ? `<div class="dash-form-grid">${eField('exemption', { wide: true, choices: [['', tr('e_choose')], ...['franchise', 'reverse', 'other'].map((x) => [x, tr(`e_ex_${x}`)])] })}${data.exemption === 'other' ? eField('exemptionText', { wide: true, max: 300 }) : ''}</div>` : ''}
      <dl class="e-totals">${['net', 'vat', 'gross'].map((k) => `<dt>${esc(tr(`e_${k}`))}</dt><dd>${totals ? esc(money(totals[k])) : '–'}</dd>`).join('')}</dl>`)
    + eSection('e_payment', `<div class="dash-form-grid">${eField('iban', { wide: true, max: 50 })}${eField('latePenalty', { wide: true, area: true, max: 500 })}${eField('earlyPayment', { wide: true, area: true, max: 500 })}</div>${eTick('onDebits', 'e_onDebits')}`);
}

/** The invoice as it is on the screen. */
function readEForm() {
  const data = structuredClone(eInvoice.data);
  $('e-form').querySelectorAll('[data-path]').forEach((input) => {
    const keys = input.dataset.path.split('.');
    const target = keys.slice(0, -1).reduce((o, key) => o[key], data);
    let value = input.value.trim() || null;
    if (input.dataset.kind === 'tick') value = input.checked;
    if (input.dataset.kind === 'number' && value !== null) {
      value = Number(value.replace(/[\s\u202f]/g, '').replace(',', '.'));
      if (!Number.isFinite(value)) value = null;
    }
    target[keys.at(-1)] = value;
  });
  return data;
}

// === QUESTIONS ===
function eReason({ field, reason, stated, calculated }) {
  if (reason === 'mismatch') return eText('e_mismatch', { stated: money(stated), calculated: money(calculated) });
  if (reason === 'differs') return eText('e_differs', { stated });
  if (reason === 'negative') return tr(field === 'total' ? 'e_negative_total' : 'e_negative_price');
  if (reason === 'mixed') return tr('e_mixed_vat');
  if (field === 'lines') return tr('e_missing_lines');
  if (field === 'buyer.siren' && reason === 'invalid' && eInvoice.data.buyer.siren === eInvoice.data.seller.siren) return tr('e_same');
  return tr(`e_${reason}`);
}

function eLabel(field) {
  const [group, index, key] = field.split('.');
  if (group === 'lines' && key) return `${tr('e_line')} ${Number(index) + 1}, ${tr(`e_${key}`)}`;
  return index ? `${tr(`e_${group}`)}, ${tr(`e_${index}`)}` : tr(`e_${group}`);
}

function renderQuestions() {
  const { questions, status, readFrom } = eInvoice;
  const box = $('e-questions');
  $('e-form').querySelectorAll('.e-note').forEach((note) => { note.textContent = ''; });
  $('e-form').querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));

  if (status === 'ready') { box.innerHTML = `<p class="e-good">${esc(tr('e_ready'))}</p>`; return; }
  const compare = readFrom ? `<p>${esc(tr(readFrom === 'ocr' ? 'e_compare_scan' : 'e_compare'))}</p>` : '';
  if (!questions.length) { box.innerHTML = compare + `<p class="e-good">${esc(tr('e_none'))}</p>`; return; }

  box.innerHTML = `${compare}<h3>${esc(tr('e_to_answer'))} (${questions.length})</h3><ul>${questions.map((q, i) => `<li>
    <button type="button" class="e-go" data-go="${i}">${esc(eLabel(q.field))}</button> <span>${esc(eReason(q))}</span>
    ${q.suggestion ? `<button type="button" class="btn btn-secondary btn-sm" data-suggest="${i}">${esc(eText('e_suggest', { value: q.suggestion }))}</button>` : ''}
    ${q.reason === 'differs' ? `<button type="button" class="btn btn-secondary btn-sm" data-confirm-seller>${esc(tr('e_right_company'))}</button>` : ''}
    ${q.reason === 'mismatch' ? `<button type="button" class="btn btn-secondary btn-sm" data-accept="${i}">${esc(tr('e_accept'))}</button>` : ''}
  </li>`).join('')}</ul>`;

  for (const q of questions) {
    const input = $(eId(q.field));
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    $(`${input.id}-note`).textContent = eReason(q);
  }
  box.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => {
      const input = $(eId(questions[b.dataset.go].field)) || $('e-lines');
      input.scrollIntoView({ block: 'center', behavior: 'smooth' });
      input.focus({ preventScroll: true });
    };
  });
  box.querySelectorAll('[data-suggest]').forEach((b) => {
    b.onclick = () => { const q = questions[b.dataset.suggest]; $(eId(q.field)).value = q.suggestion; saveEInvoice(); };
  });
  box.querySelectorAll('[data-confirm-seller]').forEach((b) => { b.onclick = () => saveEInvoice((data) => { data.sellerConfirmed = true; }); });
  box.querySelectorAll('[data-accept]').forEach((b) => {
    b.onclick = () => saveEInvoice((data) => { data.acceptedTotal = questions[b.dataset.accept].calculated; });
  });
}

// === EDITOR ===
function showEInvoice(record) {
  eInvoice = record;
  eDirty = false;
  renderEInvoice();
  window.scrollTo(0, 0);
}

function renderEInvoice() {
  const isReady = eInvoice.status === 'ready';
  if (eDirty) eInvoice.data = readEForm(); // keep what was typed when the language changes
  $('e-list').hidden = true;
  $('e-editor').hidden = false;
  $('e-title').textContent = [tr(`e_type_${eInvoice.data.type}`), eInvoice.data.number].filter(Boolean).join(' ');
  $('e-problems').textContent = '';
  $('e-form').innerHTML = eForm();
  $('e-form').querySelectorAll('input, select, textarea, button').forEach((input) => { input.disabled = isReady; });
  $('e-make').hidden = isReady;
  $('e-save').hidden = isReady;
  $('e-download').hidden = !isReady;
  $('e-change').hidden = !isReady;
  $('e-original').hidden = !eInvoice.originalFilename;
  renderQuestions();

  // Some answers decide which other fields are needed, so these are saved at once
  const reload = ['type', 'exemption'].map(eId).concat([...$('e-form').querySelectorAll('[data-path$=".vatRate"]')].map((s) => s.id));
  reload.forEach((id) => { if ($(id)) $(id).onchange = () => saveEInvoice(); });
  $('e-delivered').onchange = () => saveEInvoice((data) => { data.delivery = $('e-delivered').checked ? {} : null; });
  $('e-add').onclick = () => saveEInvoice((data) => { data.lines.push({ quantity: 1, vatRate: data.lines.at(-1)?.vatRate ?? null }); });
  $('e-form').querySelectorAll('[data-remove]').forEach((b) => {
    b.onclick = () => saveEInvoice((data) => { data.lines.splice(Number(b.dataset.remove), 1); });
  });
  $('e-form').oninput = () => { eDirty = true; };
}

/** Saves what is on the screen, after an optional change to it, and shows what is still open. */
async function saveEInvoice(change) {
  const data = readEForm();
  if (change) change(data);
  const { id } = eInvoice;
  const focused = document.activeElement?.id;
  const saved = await attempt(() => API.request('PUT', `/e-invoices/${id}`, data));
  if (!saved || eInvoice?.id !== id) return null;
  eInvoice = saved;
  eDirty = false;
  renderEInvoice();
  if (focused && $(focused)) $(focused).focus({ preventScroll: true });
  return saved;
}

async function makeEInvoice() {
  $('e-make').disabled = true;
  try {
    const saved = await saveEInvoice();
    if (!saved) return;
    if (saved.questions.length) return $('e-questions').scrollIntoView({ block: 'start', behavior: 'smooth' });
    showEInvoice(await API.post(`/e-invoices/${saved.id}/issue`));
  } catch (e) {
    if (e.stale) return;
    if (e.questions) { eInvoice.questions = e.questions; renderQuestions(); }
    if (e.problems) {
      $('e-problems').innerHTML = `<p>${esc(tr('e_problems'))}</p><ul>${e.problems.map((p) => `<li>${esc(p.message)}</li>`).join('')}</ul>`;
    } else toast(e.error || tr('d_failed'), true);
  } finally {
    $('e-make').disabled = false;
  }
}

async function eFile(kind) {
  const res = await fetch(`/api/e-invoices/${eInvoice.id}/${kind}`, { headers: API.headers() });
  if (!res.ok) throw await res.json();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await res.blob());
  link.download = kind === 'pdf' ? `${eInvoice.data.number.replace(/[^\w+-]/g, '_')}.pdf` : eInvoice.originalFilename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function changeEInvoice() {
  if (window.confirm(tr('e_change_sure'))) saveEInvoice();
}

async function deleteEInvoice() {
  if (!window.confirm(tr('e_delete_sure'))) return;
  if (await attempt(() => API.del(`/e-invoices/${eInvoice.id}`))) closeEInvoice();
}
