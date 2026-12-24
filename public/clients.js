// For accounting offices: all clients on one screen, and working in the account of one of them.
// Also the part of the settings where a company gives its accountant access.
// Uses the helpers of dashboard.js.

const CLIENT_TEXT = {
  en: {
    c_nav: 'Clients', c_add: 'Add clients', c_search: 'Search by name or SIREN', c_client: 'Client', c_drafts: 'To complete', c_ready: 'Ready', c_confirm: 'Received, to confirm', c_last: 'Last activity',
    c_state_all: 'All clients', c_state_todo: 'Invoices to finish', c_state_setup: 'Company details missing', c_state_ok: 'Nothing to do',
    c_empty: 'No clients yet. Add them one by one, or paste a list from Excel.', c_no_match: 'No clients match.',
    c_details: 'Company details', c_edit: 'Details', c_working: 'You are working for', c_back: 'Back to all clients', c_lost: 'You no longer have access to this client.',
    c_add_intro: 'Paste a list from Excel with one client on each line: name, SIREN or SIRET, address, postcode, town and VAT number. Only the name is required. You can complete the rest later.',
    c_list: 'Client list', c_example: 'Boulangerie Martin	552100554	3 place du Marché	75011	Paris', c_check: 'Check the list', c_add_n: 'Add {n}', c_found: 'Clients found: {n}. Check that each detail is in the right column.',
    c_line: 'Line {n}', c_bad_siren: 'this SIREN is not valid', c_no_name: 'the name is missing', c_known: 'already in your list', c_skipped: 'Left out:', c_added: 'Clients added: {n}', c_more: 'and {n} more',
    c_invite: 'Does a client already have an Invoice Ops account? Give them this code. They enter it under Settings, and can take the access back at any time.',
    c_details_note: 'These details go on every invoice of this client.', c_own: 'has its own account',
    c_remove: 'Remove from my clients', c_remove_sure: 'Remove {name} from your clients?', c_has_invoices: 'This client has invoices, which have to be kept, so it cannot be removed.',
    c_office: 'We are an accounting office, or manage invoices for other companies',
    c_accountant: 'Your accountant', c_accountant_intro: 'Your accountant can work on your invoices here if you agree. Enter the code they gave you.', c_code: 'Code from your accountant', c_continue: 'Continue',
    c_agree: 'Give {name} access to your invoices? They can see, add, change and delete them, and change the company details printed on them. They cannot see your settings, keys or payment. You can take the access back here at any time.',
    c_since: 'has had access since {date}', c_revoke: 'Take back access', c_revoke_sure: 'Take back the access of {name}?', c_who: 'Who',
    e_differs: 'The uploaded file shows another company number ({stated}). Is this the right company?', e_right_company: 'Yes, it is right',
  },
  fr: {
    c_nav: 'Clients', c_add: 'Ajouter des clients', c_search: 'Rechercher un nom ou un SIREN', c_client: 'Client', c_drafts: 'À compléter', c_ready: 'Prêtes', c_confirm: 'Reçues, à confirmer', c_last: 'Dernière activité',
    c_state_all: 'Tous les clients', c_state_todo: 'Factures à terminer', c_state_setup: 'Informations manquantes', c_state_ok: 'Rien à faire',
    c_empty: 'Aucun client pour le moment. Ajoutez-les un par un, ou collez une liste depuis Excel.', c_no_match: 'Aucun client ne correspond.',
    c_details: 'Informations de l’entreprise', c_edit: 'Détails', c_working: 'Vous travaillez pour', c_back: 'Retour à tous les clients', c_lost: 'Vous n’avez plus accès à ce client.',
    c_add_intro: 'Collez une liste depuis Excel, avec un client par ligne : nom, SIREN ou SIRET, adresse, code postal, ville et numéro de TVA. Seul le nom est obligatoire. Vous pourrez compléter le reste plus tard.',
    c_list: 'Liste des clients', c_example: 'Boulangerie Martin	552100554	3 place du Marché	75011	Paris', c_check: 'Vérifier la liste', c_add_n: 'Ajouter {n}', c_found: 'Clients trouvés : {n}. Vérifiez que chaque information est dans la bonne colonne.',
    c_line: 'Ligne {n}', c_bad_siren: 'ce SIREN n’est pas valide', c_no_name: 'le nom manque', c_known: 'déjà dans votre liste', c_skipped: 'Non ajoutés :', c_added: 'Clients ajoutés : {n}', c_more: 'et {n} autres',
    c_invite: 'Un client a déjà un compte Invoice Ops ? Donnez-lui ce code. Il le saisit dans ses paramètres et peut retirer l’accès à tout moment.',
    c_details_note: 'Ces informations figurent sur toutes les factures de ce client.', c_own: 'a son propre compte',
    c_remove: 'Retirer de mes clients', c_remove_sure: 'Retirer {name} de vos clients ?', c_has_invoices: 'Ce client a des factures, qui doivent être conservées. Il ne peut donc pas être retiré.',
    c_office: 'Nous sommes un cabinet comptable, ou gérons les factures d’autres entreprises',
    c_accountant: 'Votre comptable', c_accountant_intro: 'Votre comptable peut travailler sur vos factures ici si vous êtes d’accord. Saisissez le code qu’il vous a donné.', c_code: 'Code de votre comptable', c_continue: 'Continuer',
    c_agree: 'Donner à {name} l’accès à vos factures ? Il pourra les voir, en ajouter, les modifier et les supprimer, et changer les informations de l’entreprise qui y figurent. Il ne verra ni vos paramètres, ni vos clés, ni votre paiement. Vous pouvez retirer cet accès ici à tout moment.',
    c_since: 'a accès depuis le {date}', c_revoke: 'Retirer l’accès', c_revoke_sure: 'Retirer l’accès de {name} ?', c_who: 'Qui',
    e_differs: 'Le fichier ajouté indique un autre numéro d’entreprise ({stated}). Est-ce la bonne entreprise ?', e_right_company: 'Oui, c’est la bonne',
  },
  es: {
    c_nav: 'Clientes', c_add: 'Añadir clientes', c_search: 'Buscar por nombre o SIREN', c_client: 'Cliente', c_drafts: 'Por completar', c_ready: 'Listas', c_confirm: 'Recibidas, por confirmar', c_last: 'Última actividad',
    c_state_all: 'Todos los clientes', c_state_todo: 'Facturas por terminar', c_state_setup: 'Faltan datos de la empresa', c_state_ok: 'Nada pendiente',
    c_empty: 'Todavía no hay clientes. Añádalos uno a uno o pegue una lista de Excel.', c_no_match: 'Ningún cliente coincide.',
    c_details: 'Datos de la empresa', c_edit: 'Datos', c_working: 'Está trabajando para', c_back: 'Volver a todos los clientes', c_lost: 'Ya no tiene acceso a este cliente.',
    c_add_intro: 'Pegue una lista de Excel con un cliente por línea: nombre, SIREN o SIRET, dirección, código postal, ciudad y número de IVA. Solo el nombre es obligatorio. Puede completar el resto más tarde.',
    c_list: 'Lista de clientes', c_example: 'Boulangerie Martin	552100554	3 place du Marché	75011	Paris', c_check: 'Revisar la lista', c_add_n: 'Añadir {n}', c_found: 'Clientes encontrados: {n}. Compruebe que cada dato está en su columna.',
    c_line: 'Línea {n}', c_bad_siren: 'este SIREN no es válido', c_no_name: 'falta el nombre', c_known: 'ya está en su lista', c_skipped: 'No añadidos:', c_added: 'Clientes añadidos: {n}', c_more: 'y {n} más',
    c_invite: '¿Un cliente ya tiene cuenta en Invoice Ops? Dele este código. Lo introduce en su configuración y puede retirar el acceso en cualquier momento.',
    c_details_note: 'Estos datos figuran en todas las facturas de este cliente.', c_own: 'tiene su propia cuenta',
    c_remove: 'Quitar de mis clientes', c_remove_sure: '¿Quitar a {name} de sus clientes?', c_has_invoices: 'Este cliente tiene facturas que deben conservarse, así que no se puede quitar.',
    c_office: 'Somos una asesoría contable o gestionamos facturas de otras empresas',
    c_accountant: 'Su contable', c_accountant_intro: 'Su contable puede trabajar aquí con sus facturas si usted está de acuerdo. Introduzca el código que le ha dado.', c_code: 'Código de su contable', c_continue: 'Continuar',
    c_agree: '¿Dar a {name} acceso a sus facturas? Podrá verlas, añadirlas, modificarlas y eliminarlas, y cambiar los datos de la empresa que figuran en ellas. No verá su configuración, sus claves ni su pago. Puede retirar el acceso aquí en cualquier momento.',
    c_since: 'tiene acceso desde el {date}', c_revoke: 'Retirar el acceso', c_revoke_sure: '¿Retirar el acceso de {name}?', c_who: 'Quién',
    e_differs: 'El archivo subido muestra otro número de empresa ({stated}). ¿Es la empresa correcta?', e_right_company: 'Sí, es la correcta',
  },
};
for (const [lang, text] of Object.entries(CLIENT_TEXT)) Object.assign(DASHBOARD_TEXT[lang], text);

const fill = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, () => v), tr(key));

let workingFor = null; // the client whose account is open, or null in one's own
let clientState = '';
let clientDetails = null;
let listToAdd = null;

// === WHO WE ARE WORKING FOR ===
/** Shows only the parts of the app that fit: an office's own account, or that of one client. */
function updateClientMode() {
  const isOffice = Boolean(account?.tenant.isOffice);
  document.querySelectorAll('.sidebar-nav [data-dash]').forEach((link) => {
    const view = link.dataset.dash;
    link.hidden = view === 'clients' ? !isOffice || Boolean(workingFor) : Boolean(workingFor) && ['settings', 'audit', 'apikeys'].includes(view);
  });
  $('client-bar').hidden = !workingFor;
  $('client-name').textContent = workingFor?.name || '';
}

function openView(view) {
  switchDash(document.querySelector(`.sidebar-nav a[data-dash="${view}"]`), view);
}

function openClient(client, view = 'einvoices') {
  clearViews(); // nothing of one company may stay on the screen of another
  workingFor = client;
  API.clientId = client.id;
  updateClientMode();
  openView(view);
}

function closeClient() {
  clearViews();
  workingFor = null;
  API.clientId = null;
  updateClientMode();
  openView('clients');
}

// === ALL CLIENTS ===
const CLIENT_STATES = ['all', 'todo', 'setup', 'ok'];
const STATE_COLOR = { todo: 'pending', setup: 'flagged', ok: 'processed' };

async function loadClients(page = 1) {
  const query = new URLSearchParams({ page });
  if (clientState) query.set('state', clientState);
  if ($('client-search').value.trim()) query.set('search', $('client-search').value.trim());
  const result = await API.get(`/clients?${query}`);

  $('client-states').innerHTML = CLIENT_STATES.map((s) => `<button type="button" class="kpi-card c-state" data-state="${s}" aria-pressed="${(clientState || 'all') === s}">
    <span class="kpi-label">${esc(tr(`c_state_${s}`))}</span><span class="kpi-value">${result.counts[s]}</span></button>`).join('');
  $('client-states').querySelectorAll('[data-state]').forEach((b) => {
    b.onclick = () => { clientState = b.dataset.state === 'all' ? '' : b.dataset.state; attempt(() => loadClients(1)); };
  });

  $('client-code').textContent = result.code;
  const number = (n) => (n ? String(n) : '<span class="muted">0</span>');
  $('client-table').innerHTML = result.items.length ? `<table><thead><tr>
      <th>${esc(tr('c_client'))}</th><th>SIREN</th><th>${esc(tr('th_status'))}</th><th class="amount">${esc(tr('c_drafts'))}</th><th class="amount">${esc(tr('c_ready'))}</th>
      <th class="amount">${esc(tr('c_confirm'))}</th><th>${esc(tr('c_last'))}</th><th></th>
    </tr></thead><tbody>${result.items.map((c, i) => `<tr data-id="${esc(c.id)}">
      <td class="wrap"><button type="button" class="e-go" data-open="${i}">${esc(c.name)}</button>${c.managed ? '' : ` <span class="muted">${esc(tr('c_own'))}</span>`}</td>
      <td class="mono">${esc(c.siren || '–')}</td>
      <td class="status-${STATE_COLOR[c.state]}"><span class="status-dot"></span>${esc(tr(`c_state_${c.state}`))}</td>
      <td class="amount">${number(c.drafts)}</td><td class="amount">${number(c.ready)}</td><td class="amount">${number(c.toConfirm)}</td>
      <td class="muted">${esc(day(c.lastActivity) || '–')}</td>
      <td><button type="button" class="btn btn-secondary btn-sm" data-details="${i}" title="${esc(tr('c_details'))}">${esc(tr('c_edit'))}</button></td>
    </tr>`).join('')}</tbody></table>` : `<p class="dash-empty">${esc(tr(result.counts.all ? 'c_no_match' : 'c_empty'))}</p>`;
  $('client-table').querySelectorAll('tr[data-id]').forEach((row, i) => {
    const client = result.items[i];
    // Open the part that has something to finish
    const open = () => openClient(client, !client.drafts && client.toConfirm ? 'invoices' : 'einvoices');
    row.onclick = open;
    row.querySelector('[data-details]').onclick = (event) => { event.stopPropagation(); attempt(() => showClientDetails(client.id)); };
  });
  renderPager('client-pager', result, loadClients);
}

let clientSearchTimer;
function searchClients() {
  clearTimeout(clientSearchTimer);
  clientSearchTimer = setTimeout(() => attempt(() => loadClients(1)), 250);
}

// === COMPANY DETAILS ===
const COMPANY_FIELDS = ['name', 'siren', 'vatId', 'street', 'postcode', 'city', 'legal'];

async function showClientDetails(id) {
  clientDetails = await API.get(`/clients/${id}`);
  $('cd-title').textContent = clientDetails.name;
  $('cd-error').textContent = '';
  $('cd-fields').innerHTML = [...COMPANY_FIELDS, 'iban'].map((key) => `<div class="form-group${['name', 'street', 'legal', 'iban'].includes(key) ? ' wide' : ''}">
    <label for="cd-${key}">${esc(tr(`e_${key}`))}</label><input id="cd-${key}" maxlength="${key === 'legal' ? 300 : key === 'iban' ? 50 : key === 'city' ? 100 : key === 'postcode' ? 10 : ['siren', 'vatId'].includes(key) ? 20 : 200}"${key === 'name' ? ' required' : ''}
      value="${esc(key === 'iban' ? clientDetails.iban : clientDetails.seller[key])}"></div>`).join('');
  $('client-details').showModal();
}

async function saveClientDetails(event) {
  event.preventDefault();
  const seller = Object.fromEntries(COMPANY_FIELDS.map((key) => [key, $(`cd-${key}`).value.trim() || null]));
  try {
    await API.request('PUT', `/clients/${clientDetails.id}`, { seller, iban: $('cd-iban').value.trim() || null });
    $('client-details').close();
    attempt(() => loadClients(1));
  } catch (e) {
    if (!e.stale) $('cd-error').textContent = e.details?.some((d) => d.field === 'seller.siren') ? `${tr('e_siren')}: ${tr('c_bad_siren')}` : e.error || tr('d_failed');
  }
}

async function removeClient() {
  if (!window.confirm(fill('c_remove_sure', { name: clientDetails.name }))) return;
  try {
    await API.del(`/clients/${clientDetails.id}`);
    $('client-details').close();
    attempt(() => loadClients(1));
  } catch (e) {
    if (!e.stale) $('cd-error').textContent = e.code === 'has_invoices' ? tr('c_has_invoices') : e.error || tr('d_failed');
  }
}

// === ADDING CLIENTS ===
const LIST_COLUMNS = ['name', 'siren', 'street', 'postcode', 'city', 'vatId'];
const LIST_HEADING = /^(?:nom|name|client|raison sociale|entreprise|soci[ée]t[ée]|nombre|empresa)\b/i;

function sirenIsValid(siren) {
  return /^\d{9}$/.test(siren) && [...siren].reverse().reduce((sum, d, i) => {
    const n = i % 2 ? d * 2 : Number(d);
    return sum + (n > 9 ? n - 9 : n);
  }, 0) % 10 === 0;
}

/** Reads a list copied from Excel (tabs) or from a CSV file (semicolons). */
function readClientList(text) {
  const clients = [];
  const problems = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line.split(line.includes('\t') ? '\t' : ';').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
    if (!clients.length && !problems.length && LIST_HEADING.test(cells[0]) && !/\d{9}/.test(line.replace(/\s/g, ''))) return; // the headings
    const client = Object.fromEntries(LIST_COLUMNS.map((key, c) => [key, cells[c] || null]));
    const digits = (client.siren || '').replace(/[\s.\u00a0\u202f]/g, '');
    client.siren = digits ? (digits.length === 14 ? digits.slice(0, 9) : digits) : null;
    // Excel drops the zero at the start of a postcode
    if (/^\d{4}$/.test(client.postcode || '')) client.postcode = `0${client.postcode}`;
    const problem = !client.name ? 'c_no_name' : client.siren && !sirenIsValid(client.siren) ? 'c_bad_siren' : null;
    if (problem) problems.push(`${fill('c_line', { n: i + 1 })}, ${client.name || '–'}: ${tr(problem)}`);
    else clients.push(client);
  });
  return { clients, problems };
}

const shortList = (items) => (items.length ? `<ul>${items.slice(0, 20).map((p) => `<li>${esc(p)}</li>`).join('')}${items.length > 20 ? `<li>${esc(fill('c_more', { n: items.length - 20 }))}</li>` : ''}</ul>` : '');

function showAddClients() {
  $('ca-list').value = '';
  resetClientList();
  $('client-add').showModal();
}

function resetClientList() {
  listToAdd = null;
  $('ca-result').textContent = '';
  $('ca-error').textContent = '';
  $('ca-button').textContent = tr('c_check');
}

/** First shows what was understood, then adds it. */
async function addClients(event) {
  event.preventDefault();
  if (!listToAdd) {
    const { clients, problems } = readClientList($('ca-list').value);
    const rows = clients.slice(0, 5).map((c) => `<tr>${LIST_COLUMNS.map((key) => `<td>${esc(c[key] || '–')}</td>`).join('')}</tr>`).join('');
    $('ca-result').innerHTML = (clients.length ? `<p>${esc(fill('c_found', { n: clients.length }))}</p>
      <div class="table-scroll"><table><thead><tr>${LIST_COLUMNS.map((key) => `<th>${esc(key === 'siren' ? 'SIREN' : tr(`e_${key}`))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      ${clients.length > 5 ? `<p>${esc(fill('c_more', { n: clients.length - 5 }))}</p>` : ''}` : '')
      + (problems.length ? `<p>${esc(tr('c_skipped'))}</p>${shortList(problems)}` : '');
    if (clients.length) {
      listToAdd = clients;
      $('ca-button').textContent = fill('c_add_n', { n: clients.length });
    }
    return;
  }

  $('ca-button').disabled = true;
  try {
    let added = 0;
    const skipped = [];
    while (listToAdd.length) {
      const result = await API.post('/clients', { clients: listToAdd.slice(0, 500) });
      listToAdd = listToAdd.slice(500); // what was added is not sent again if a later part fails
      added += result.added.length;
      skipped.push(...result.skipped.map((s) => `${s.name}: ${tr('c_known')}`));
    }
    $('client-add').close();
    attempt(() => loadClients(1));
    toast(fill('c_added', { n: added }) + (skipped.length ? `. ${tr('c_skipped')} ${skipped.slice(0, 3).join(', ')}${skipped.length > 3 ? ` ${fill('c_more', { n: skipped.length - 3 })}` : ''}` : ''));
  } catch (e) {
    if (!e.stale) $('ca-error').textContent = e.details ? e.details.map((d) => d.message).join(' ') : e.error || tr('d_failed');
  } finally {
    $('ca-button').disabled = false;
  }
}

// === IN THE SETTINGS OF A COMPANY ===
async function loadAccountants() {
  const offices = await API.get('/accountants');
  $('accountant-list').innerHTML = offices.map((o, i) => `<p class="c-office"><span><strong>${esc(o.name)}</strong> ${esc(fill('c_since', { date: day(o.since) }))}</span>
    <button type="button" class="btn btn-secondary btn-sm" data-office="${i}">${esc(tr('c_revoke'))}</button></p>`).join('');
  $('accountant-list').querySelectorAll('[data-office]').forEach((b) => {
    const office = offices[b.dataset.office];
    b.onclick = () => attempt(async () => {
      if (!window.confirm(fill('c_revoke_sure', { name: office.name }))) return;
      await API.del(`/accountants/${office.id}`);
      await loadAccountants();
    });
  });
}

function addAccountant(event) {
  event.preventDefault();
  attempt(async () => {
    const code = $('accountant-code').value;
    const { name } = await API.post('/accountants', { code });
    if (!window.confirm(fill('c_agree', { name }))) return;
    await API.post('/accountants', { code, agree: true });
    $('accountant-code').value = '';
    await loadAccountants();
  });
}

async function saveOffice() {
  const saved = await attempt(() => API.patch('/settings/account', { isOffice: $('set-office').checked }));
  if (saved) account.tenant.isOffice = Boolean(saved.is_office);
  $('set-office').checked = account.tenant.isOffice;
  updateClientMode();
}
