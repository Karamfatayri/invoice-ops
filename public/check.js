const TEXT = {
  fr: {
    pageTitle: 'Vérification gratuite de facture | Invoice Ops',
    title: 'Votre facture est-elle prête pour la facturation électronique ?',
    lead: 'Les petites entreprises devront envoyer des factures électroniques à partir du 1er septembre 2027. Ajoutez une facture française que vous avez envoyée et voyez ce qui manque.',
    choose: 'Choisissez une facture ou déposez-la ici', formats: 'PDF, Word, Excel, photo ou XML, 5 Mo maximum',
    privacy: 'Gratuit et sans compte. Votre fichier est lu sur notre serveur, puis supprimé tout de suite.',
    reading: 'Lecture de votre facture… Une photo peut prendre jusqu’à une minute.',
    failed: 'La vérification n’a pas fonctionné. Veuillez réessayer.',
    e400: 'Utilisez un fichier PDF, Word (.docx), Excel (.xlsx), PNG, JPG ou XML.', e413: 'Ce fichier dépasse 5 Mo.', e422: 'Ce fichier n’a pas pu être ouvert. Vérifiez qu’il n’est pas protégé par un mot de passe.', e429: 'Vous avez vérifié beaucoup de factures. Réessayez dans dix minutes.', e503: 'Beaucoup de factures sont en cours de lecture. Réessayez dans une minute.',
    noneMissing: 'Nous avons trouvé toutes les informations recherchées', oneMissing: 'Nous n’avons pas trouvé 1 information', manyMissing: 'Nous n’avons pas trouvé {n} informations',
    isStructured: 'Ce fichier contient des données de facture électronique. Un envoi par une plateforme agréée reste nécessaire.',
    notStructured: 'Ce fichier n’est pas encore une facture électronique : un logiciel ne peut pas lire ses données directement. Il faudra le convertir et l’envoyer par une plateforme agréée.',
    scanned: 'Il a été lu comme une image, donc certaines informations ont pu nous échapper.',
    currentRules: 'Déjà demandé aujourd’hui', newRules: 'Nouveau avec la réforme',
    newRulesNote: 'Obligatoire à partir du 1er septembre 2027 pour les petites entreprises. L’adresse de livraison, si elle est différente, et l’option pour la TVA sur les débits s’ajoutent dans certains cas.',
    limits: 'Cette vérification automatique cherche les informations principales pour une vente entre entreprises. Elle peut se tromper et ne remplace pas l’avis de votre comptable.', source: 'Voir la liste officielle',
    waitTitle: 'Soyez prévenu quand l’envoi sera prêt', waitLead: 'Nous construisons un outil qui transforme vos factures Word, Excel ou PDF en factures électroniques et les envoie. Laissez votre adresse pour l’essayer parmi les premiers.',
    email: 'Adresse e-mail', profile: 'Vous êtes', pBusiness: 'Une entreprise', pAccountant: 'Un cabinet comptable', pSoftware: 'Un éditeur de logiciel', pAssociation: 'Une association professionnelle', pOther: 'Autre',
    clients: 'Nombre de clients (facultatif)', join: 'Me prévenir',
    waitPrivacy: 'Nous utilisons votre adresse uniquement pour vous parler d’Invoice Ops. Vous pouvez demander sa suppression à tout moment.',
    joined: 'Merci. Nous vous écrirons quand l’envoi sera prêt.', joinFailed: 'Votre adresse n’a pas été enregistrée. Vérifiez-la et réessayez.',
    found: 'Trouvé', missing: 'Non trouvé', review: 'À vérifier',
    number: ['Numéro de facture', 'Chaque facture a besoin d’un numéro unique, dans une suite continue.'],
    date: ['Date de la facture', 'Indiquez la date d’émission.'],
    seller: ['Votre numéro SIREN', 'Indiquez les 9 chiffres de votre SIREN, ou votre SIRET.'],
    sellerVat: ['Votre numéro de TVA', 'Il commence par FR. Il n’est pas demandé jusqu’à 150 € hors taxes, ni si vous ne facturez pas la TVA.'],
    net: ['Total hors taxes', 'Indiquez le total avant TVA.'],
    vat: ['Montant de la TVA', 'Indiquez la TVA pour chaque taux. Sans TVA, écrivez la raison, par exemple « TVA non applicable, art. 293 B du CGI ».'],
    total: ['Total TTC', 'Indiquez le total à payer, TVA comprise.'],
    sums: ['Les totaux concordent', 'Le total hors taxes et la TVA ne donnent pas le total TTC. Vérifiez les montants.'],
    dueDate: ['Date de paiement', 'Indiquez la date limite de paiement.'],
    latePenalty: ['Pénalités de retard', 'Indiquez le taux appliqué en cas de retard de paiement.'],
    recoveryFee: ['Indemnité de 40 €', 'Pour un client professionnel, mentionnez l’indemnité forfaitaire de 40 € pour frais de recouvrement.'],
    earlyPayment: ['Escompte', 'Sans remise pour paiement anticipé, écrivez « Escompte pour paiement anticipé : néant ».'],
    buyerId: ['Numéro SIREN du client', 'Demandez dès maintenant leur SIREN à vos clients professionnels.'],
    operationType: ['Nature de l’opération', 'Précisez s’il s’agit d’une livraison de biens, d’une prestation de services ou des deux.'],
  },
  en: {
    pageTitle: 'Free invoice check | Invoice Ops',
    title: 'Is your invoice ready for e-invoicing in France?',
    lead: 'Small businesses in France must send e-invoices from 1 September 2027. Add a French invoice you have sent and see what is missing.',
    choose: 'Choose an invoice or drop it here', formats: 'PDF, Word, Excel, photo or XML, up to 5 MB',
    privacy: 'Free, with no account. Your file is read on our server and deleted right after.',
    reading: 'Reading your invoice… A photo can take up to a minute.',
    failed: 'The check did not work. Please try again.',
    e400: 'Please use a PDF, Word (.docx), Excel (.xlsx), PNG, JPG or XML file.', e413: 'This file is larger than 5 MB.', e422: 'This file could not be opened. Check that it has no password.', e429: 'You have checked many invoices. Try again in ten minutes.', e503: 'Many invoices are being read right now. Try again in a minute.',
    noneMissing: 'We found every detail we looked for', oneMissing: 'We did not find 1 detail', manyMissing: 'We did not find {n} details',
    isStructured: 'This file contains e-invoice data. It still has to be sent through an approved platform.',
    notStructured: 'This file is not an e-invoice yet: software cannot read its data directly. It will have to be converted and sent through an approved platform.',
    scanned: 'It was read as a picture, so we may have missed some details.',
    currentRules: 'Already required today', newRules: 'New with the reform',
    newRulesNote: 'Required from 1 September 2027 for small businesses. A different delivery address and the choice to pay VAT on invoicing are added in some cases.',
    limits: 'This automatic check looks for the main details of a sale between businesses. It can make mistakes and does not replace advice from your accountant.', source: 'See the official list (in French)',
    waitTitle: 'Hear from us when sending is ready', waitLead: 'We are building a tool that turns your Word, Excel or PDF invoices into e-invoices and sends them. Leave your address to be among the first to try it.',
    email: 'Email address', profile: 'You are', pBusiness: 'A business', pAccountant: 'An accounting office', pSoftware: 'A software maker', pAssociation: 'A trade association', pOther: 'Other',
    clients: 'Number of clients (optional)', join: 'Let me know',
    waitPrivacy: 'We use your address only to tell you about Invoice Ops. You can ask us to delete it at any time.',
    joined: 'Thank you. We will write to you when sending is ready.', joinFailed: 'Your address was not saved. Check it and try again.',
    found: 'Found', missing: 'Not found', review: 'Please check',
    number: ['Invoice number', 'Each invoice needs a unique number in an unbroken sequence.'],
    date: ['Invoice date', 'Add the date of issue.'],
    seller: ['Your company number (SIREN)', 'Add the 9 digits of your SIREN, or your SIRET.'],
    sellerVat: ['Your VAT number', 'It starts with FR. It is not required up to €150 before VAT, or if you do not charge VAT.'],
    net: ['Total before VAT', 'Add the total before VAT.'],
    vat: ['VAT amount', 'Show the VAT for each rate. If you charge none, write the reason, such as “TVA non applicable, art. 293 B du CGI”.'],
    total: ['Total with VAT', 'Add the total to pay, including VAT.'],
    sums: ['The totals add up', 'The total before VAT and the VAT do not add up to the total. Check the amounts.'],
    dueDate: ['Payment date', 'Add the date by which the invoice must be paid.'],
    latePenalty: ['Late payment penalties', 'State the rate that applies when payment is late.'],
    recoveryFee: ['€40 recovery fee', 'For a business customer, mention the fixed €40 fee for recovery costs.'],
    earlyPayment: ['Early payment discount', 'If you offer none, write “Escompte pour paiement anticipé : néant”.'],
    buyerId: ['Your customer’s company number (SIREN)', 'Start asking your business customers for their SIREN now.'],
    operationType: ['Type of sale', 'State whether it is goods, services or both.'],
  },
};

const $ = (id) => document.getElementById(id);
const saved = localStorage.getItem('invoice-ops-lang');
let lang = TEXT[saved] ? saved : (navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
let report = null;
let status = {};

function show(id, key, isError) {
  status[id] = key && { key, isError };
  $(id).textContent = key ? TEXT[lang][key] : '';
  $(id).classList.toggle('error', Boolean(isError));
}

function setLanguage(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = TEXT[lang].pageTitle;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = TEXT[lang][el.dataset.t]; });
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  if ($('file').files[0]) $('file-name').textContent = $('file').files[0].name;
  for (const [id, s] of Object.entries(status)) if (s) show(id, s.key, s.isError);
  if (report) showReport();
}

function display({ id, value }) {
  if (value === null) return '';
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  if (['net', 'vat', 'total'].includes(id)) {
    try { return new Intl.NumberFormat(locale, { style: 'currency', currency: report.currency || 'EUR' }).format(value); } catch { return String(value); }
  }
  if (['date', 'dueDate'].includes(id)) return new Date(`${value}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return String(value);
}

function row(result) {
  const t = TEXT[lang];
  const [name, advice] = t[result.id];
  const li = document.createElement('li');
  li.className = result.status;
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = { found: '✓', missing: '✕', review: '!' }[result.status];
  const body = document.createElement('div');
  const title = document.createElement('b');
  title.textContent = name;
  const value = document.createElement('span');
  value.className = 'value';
  // "The totals add up" already says it all
  value.textContent = result.id === 'sums' && result.status === 'found' ? '' : ` ${display(result) || t[result.status]}`;
  body.append(title, value);
  if (result.status !== 'found') {
    const p = document.createElement('p');
    p.textContent = advice;
    body.append(p);
  }
  li.append(mark, body);
  return li;
}

function showReport() {
  const t = TEXT[lang];
  const n = report.missing;
  $('report-title').textContent = n === 0 ? t.noneMissing : n === 1 ? t.oneMissing : t.manyMissing.replace('{n}', n);
  $('report-format').textContent = `${report.structured ? t.isStructured : t.notStructured}${report.source === 'ocr' ? ` ${t.scanned}` : ''}`;
  // What needs work comes first
  const order = { missing: 0, review: 1, found: 2 };
  const rows = (group) => report.results.filter((r) => r.group === group).sort((a, b) => order[a.status] - order[b.status]).map(row);
  $('current-rules').replaceChildren(...rows('current'));
  $('new-rules').replaceChildren(...rows('new'));
  $('report').hidden = false;
}

let checking = false;
async function check(file) {
  if (!file || checking) return;
  checking = true;
  report = null;
  $('report').hidden = true;
  $('file-name').textContent = file.name;
  if (file.size > 5 * 1024 * 1024) {
    show('check-status', 'e413', true);
    checking = false;
    return;
  }
  show('check-status', 'reading');
  try {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/check', { method: 'POST', body: form });
    if (!res.ok) {
      show('check-status', TEXT[lang][`e${res.status}`] ? `e${res.status}` : 'failed', true);
      return;
    }
    report = await res.json();
    show('check-status', '');
    showReport();
    $('report-title').focus();
  } catch {
    show('check-status', 'failed', true);
  } finally {
    checking = false;
  }
}

$('file').onchange = () => check($('file').files[0]);
$('file').onclick = () => { $('file').value = ''; };
$('drop').ondragover = (e) => { e.preventDefault(); $('drop').classList.add('over'); };
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = (e) => { e.preventDefault(); $('drop').classList.remove('over'); check(e.dataTransfer.files[0]); };

$('profile').onchange = () => { $('clients-field').hidden = $('profile').value !== 'accountant'; };
$('waitlist-form').onsubmit = async (e) => {
  e.preventDefault();
  const button = e.target.querySelector('button');
  button.disabled = true;
  const clients = $('profile').value === 'accountant' && $('clients').value !== '' ? Number($('clients').value) : null;
  try {
    const res = await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: $('email').value, profile: $('profile').value, clients, language: lang }),
    });
    if (!res.ok) throw new Error();
    $('waitlist-form').hidden = true;
    show('wait-status', 'joined');
  } catch {
    show('wait-status', 'joinFailed', true);
    button.disabled = false;
  }
};

document.querySelectorAll('[data-lang]').forEach((b) => {
  b.onclick = () => { localStorage.setItem('invoice-ops-lang', b.dataset.lang); setLanguage(b.dataset.lang); };
});
setLanguage(lang);
