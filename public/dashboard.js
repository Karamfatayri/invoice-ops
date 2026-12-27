// The signed-in part of the app. Everything shown here comes from the customer's own account.
// index.html provides API, T, currentLang, showPage and switchDash.

const DASHBOARD_TEXT = {
  en: {
    d_nav_check: 'Free invoice check',
    d_kpi_total: 'Invoices', d_kpi_confirm: 'Waiting for you to confirm', d_kpi_duplicates: 'Possible duplicates', d_kpi_spend: 'Confirmed this month (EUR)',
    d_chart_spend: 'Confirmed spend by month (EUR)', d_chart_vendors: 'Confirmed spend by supplier (EUR)',
    d_status_pending: 'To confirm', d_status_processed: 'Confirmed', d_status_flagged: 'Needs a look', d_status_rejected: 'Rejected',
    d_no_invoices: 'No invoices yet. Upload a PDF, a photo or an e-invoice to start.', d_no_match: 'No invoices match.',
    d_no_vendors: 'Suppliers appear here after your first invoice.', d_no_audit: 'Nothing has happened yet.', d_no_keys: 'No API keys yet.',
    d_supplier_number: 'Invoice number', d_total: 'Total with VAT', d_currency: 'Currency', d_vat: 'VAT', d_due: 'Due date',
    d_confirm: 'Confirm', d_open_file: 'Open the file', d_delete: 'Delete', d_close: 'Close', d_save: 'Save', d_saved: 'Saved',
    d_check_read: 'These details were read from your file. Compare them with the invoice, correct any mistake, then confirm.',
    d_check_scan: 'These details were read from a picture, so check each one carefully before you confirm.',
    d_check_xml: 'These details come from the e-invoice data in your file.',
    d_check_missing: 'Some details could not be read. Fill in the empty fields, then confirm.',
    d_check_duplicate: 'You may already have this invoice. Delete it, or confirm if it is a different one.',
    d_check_done: 'This invoice is confirmed.',
    d_delete_sure: 'Delete this invoice and its file? This cannot be undone.',
    d_reading: 'Reading the invoice…', d_failed: 'Something went wrong. Please try again.', d_unknown: 'Not read',
    d_page: 'Page', d_prev: 'Previous', d_next: 'Next', d_other: 'Other',
    d_trial: 'Free trial until', d_trial_over: 'Your free trial has ended.', d_plan: 'Plan:',
    d_key_name: 'Name', d_key_permission: 'What it can do', d_perm_read: 'Read only', d_perm_write: 'Read and change invoices', d_perm_admin: 'Everything, including keys and settings',
    d_key_once: 'Copy this key now. It is not shown again.', d_key_never: 'never', d_revoke: 'Turn off', d_revoke_sure: 'Turn off this key? Programs that use it stop working.',
  },
  fr: {
    d_nav_check: 'Vérification gratuite',
    d_kpi_total: 'Factures', d_kpi_confirm: 'À confirmer', d_kpi_duplicates: 'Doublons possibles', d_kpi_spend: 'Confirmé ce mois-ci (EUR)',
    d_chart_spend: 'Dépenses confirmées par mois (EUR)', d_chart_vendors: 'Dépenses confirmées par fournisseur (EUR)',
    d_status_pending: 'À confirmer', d_status_processed: 'Confirmée', d_status_flagged: 'À vérifier', d_status_rejected: 'Refusée',
    d_no_invoices: 'Aucune facture pour le moment. Ajoutez un PDF, une photo ou une facture électronique pour commencer.', d_no_match: 'Aucune facture ne correspond.',
    d_no_vendors: 'Vos fournisseurs apparaissent ici après la première facture.', d_no_audit: 'Aucune activité pour le moment.', d_no_keys: 'Aucune clé API pour le moment.',
    d_supplier_number: 'Numéro de facture', d_total: 'Total TTC', d_currency: 'Devise', d_vat: 'TVA', d_due: 'Échéance',
    d_confirm: 'Confirmer', d_open_file: 'Ouvrir le fichier', d_delete: 'Supprimer', d_close: 'Fermer', d_save: 'Enregistrer', d_saved: 'Enregistré',
    d_check_read: 'Ces informations ont été lues dans votre fichier. Comparez-les avec la facture, corrigez si besoin, puis confirmez.',
    d_check_scan: 'Ces informations ont été lues sur une image. Vérifiez chacune d’elles avant de confirmer.',
    d_check_xml: 'Ces informations viennent des données de facture électronique de votre fichier.',
    d_check_missing: 'Certaines informations n’ont pas pu être lues. Complétez les champs vides, puis confirmez.',
    d_check_duplicate: 'Vous avez peut-être déjà cette facture. Supprimez-la, ou confirmez s’il s’agit d’une autre.',
    d_check_done: 'Cette facture est confirmée.',
    d_delete_sure: 'Supprimer cette facture et son fichier ? Cette action est définitive.',
    d_reading: 'Lecture de la facture…', d_failed: 'Une erreur est survenue. Veuillez réessayer.', d_unknown: 'Non lu',
    d_page: 'Page', d_prev: 'Précédent', d_next: 'Suivant', d_other: 'Autre',
    d_trial: 'Essai gratuit jusqu’au', d_trial_over: 'Votre essai gratuit est terminé.', d_plan: 'Offre :',
    d_key_name: 'Nom', d_key_permission: 'Ce qu’elle permet', d_perm_read: 'Lire seulement', d_perm_write: 'Lire et modifier les factures', d_perm_admin: 'Tout, y compris les clés et les réglages',
    d_key_once: 'Copiez cette clé maintenant. Elle ne sera plus affichée.', d_key_never: 'jamais', d_revoke: 'Désactiver', d_revoke_sure: 'Désactiver cette clé ? Les programmes qui l’utilisent cesseront de fonctionner.',
  },
  es: {
    d_nav_check: 'Revisión gratuita',
    d_kpi_total: 'Facturas', d_kpi_confirm: 'Pendientes de confirmar', d_kpi_duplicates: 'Posibles duplicados', d_kpi_spend: 'Confirmado este mes (EUR)',
    d_chart_spend: 'Gasto confirmado por mes (EUR)', d_chart_vendors: 'Gasto confirmado por proveedor (EUR)',
    d_status_pending: 'Por confirmar', d_status_processed: 'Confirmada', d_status_flagged: 'Por revisar', d_status_rejected: 'Rechazada',
    d_no_invoices: 'Todavía no hay facturas. Suba un PDF, una foto o una factura electrónica para empezar.', d_no_match: 'Ninguna factura coincide.',
    d_no_vendors: 'Sus proveedores aparecen aquí después de la primera factura.', d_no_audit: 'Todavía no hay actividad.', d_no_keys: 'Todavía no hay claves API.',
    d_supplier_number: 'Número de factura', d_total: 'Total con IVA', d_currency: 'Moneda', d_vat: 'IVA', d_due: 'Vencimiento',
    d_confirm: 'Confirmar', d_open_file: 'Abrir el archivo', d_delete: 'Eliminar', d_close: 'Cerrar', d_save: 'Guardar', d_saved: 'Guardado',
    d_check_read: 'Estos datos se han leído de su archivo. Compárelos con la factura, corrija lo necesario y confirme.',
    d_check_scan: 'Estos datos se han leído de una imagen. Revise cada uno antes de confirmar.',
    d_check_xml: 'Estos datos vienen de la factura electrónica incluida en su archivo.',
    d_check_missing: 'Algunos datos no se han podido leer. Complete los campos vacíos y confirme.',
    d_check_duplicate: 'Es posible que ya tenga esta factura. Elimínela, o confirme si es otra distinta.',
    d_check_done: 'Esta factura está confirmada.',
    d_delete_sure: '¿Eliminar esta factura y su archivo? No se puede deshacer.',
    d_reading: 'Leyendo la factura…', d_failed: 'Algo ha fallado. Inténtelo de nuevo.', d_unknown: 'No leído',
    d_page: 'Página', d_prev: 'Anterior', d_next: 'Siguiente', d_other: 'Otro',
    d_trial: 'Prueba gratuita hasta el', d_trial_over: 'Su prueba gratuita ha terminado.', d_plan: 'Plan:',
    d_key_name: 'Nombre', d_key_permission: 'Qué puede hacer', d_perm_read: 'Solo leer', d_perm_write: 'Leer y modificar facturas', d_perm_admin: 'Todo, incluidas las claves y los ajustes',
    d_key_once: 'Copie esta clave ahora. No se volverá a mostrar.', d_key_never: 'nunca', d_revoke: 'Desactivar', d_revoke_sure: '¿Desactivar esta clave? Los programas que la usan dejarán de funcionar.',
  },
};

const $ = (id) => document.getElementById(id);
const tr = (key) => T[currentLang][key] || T.en[key] || key;
const LOCALES = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };

// Names and numbers come from invoices written by others, so they are never used as HTML
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function money(amount, currency = 'EUR') {
  try {
    return new Intl.NumberFormat(LOCALES[currentLang], { style: 'currency', currency }).format(amount);
  } catch { return `${amount} ${currency}`; }
}
function day(value) {
  return value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(LOCALES[currentLang], { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}
// The server stores times in UTC, without saying so
const moment = (value) => (value ? new Date(`${value.replace(' ', 'T')}Z`).toLocaleString(LOCALES[currentLang], { dateStyle: 'medium', timeStyle: 'short' }) : '');

let account = null;
let openInvoice = null;
let invoiceSearch = '';
let charts = [];

let toastTimer;
function toast(message, isError) {
  const el = $('dash-toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.classList.toggle('error', Boolean(isError));
  el.hidden = !message;
  if (message && message !== tr('d_reading')) toastTimer = setTimeout(() => { el.hidden = true; }, 6000);
}

/** Runs something that talks to the server, and shows the reason when it fails. */
async function attempt(action) {
  try { return await action(); } catch (e) { if (!e.stale) toast(e.error || tr('d_failed'), true); return null; }
}

// === OPENING THE DASHBOARD ===
async function openDashboard() {
  if (!API.token) return showPage('login');
  await attempt(async () => {
    account = await API.get('/auth/me');
    document.querySelectorAll('.avatar').forEach((a) => {
      a.textContent = account.user.fullName.split(/\s+/).map((n) => n[0]).join('').slice(0, 2).toUpperCase();
    });
    updateClientMode();
    openView(account.tenant.isOffice ? 'clients' : 'einvoices'); // where the work is
  });
}

function loadDashView(view) {
  const loaders = {
    overview: loadOverview, invoices: () => loadInvoices(1), einvoices: () => loadEInvoices(1), clients: () => loadClients(1), vendors: loadVendors,
    settings: showSettings, audit: () => loadAudit(1), apikeys: loadApiKeys,
  };
  $('new-key').textContent = '';
  if (API.token && loaders[view]) attempt(loaders[view]);
}

const currentView = () => document.querySelector('.sidebar-nav a.active')?.dataset.dash;

/** Called after the language changes. */
function refreshDashboardText() {
  if (account && $('dashboard-page').classList.contains('active')) loadDashView(currentView());
}

/** Empties the views, so that nothing of one company stays on the screen for the next. */
function clearViews() {
  openInvoice = null;
  eInvoice = null;
  eDirty = false;
  invoiceSearch = '';
  $('dash-search').value = '';
  $('invoice-status').value = '';
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  toast('');
  charts.forEach((c) => c.destroy());
  charts = [];
  ['recent-invoices', 'all-invoices', 'invoice-pager', 'e-table', 'e-pager', 'e-title', 'e-form', 'e-questions', 'e-problems', 'vendors-grid'].forEach((id) => { $(id).textContent = ''; });
  ['kpi-total', 'kpi-confirm', 'kpi-duplicates', 'kpi-spend'].forEach((id) => { $(id).textContent = '–'; });
}

/** Nothing of one account may stay on the page for the next person who signs in. */
function clearDashboard() {
  clearViews();
  account = null;
  workingFor = null;
  clientDetails = null;
  listToAdd = null;
  clientState = '';
  API.clientId = null;
  $('client-search').value = '';
  $('ca-list').value = '';
  $('accountant-code').value = '';
  updateClientMode();
  ['client-states', 'client-table', 'client-pager', 'client-code', 'cd-title', 'cd-fields', 'ca-result', 'accountant-list', 'audit-table', 'audit-pager', 'apikey-list', 'new-key', 'subscription-note'].forEach((id) => { $(id).textContent = ''; });
  document.querySelectorAll('.avatar').forEach((a) => { a.textContent = ''; });
}

// === OVERVIEW ===
async function loadOverview() {
  const [kpi, recent, trend, vendors] = await Promise.all([
    API.get('/analytics/overview'), API.get('/invoices?limit=5'), API.get('/analytics/spend-trend'), API.get('/analytics/vendor-breakdown'),
  ]);
  $('kpi-total').textContent = kpi.totalInvoices;
  $('kpi-confirm').textContent = kpi.toConfirm;
  $('kpi-duplicates').textContent = kpi.possibleDuplicates;
  $('kpi-spend').textContent = money(kpi.monthlySpend);
  renderInvoices('recent-invoices', recent.items, 'd_no_invoices');
  drawCharts(trend, vendors);
}

function drawCharts(trend, vendors) {
  charts.forEach((c) => c.destroy());
  charts = [];
  $('overview-charts').hidden = trend.length === 0 || typeof Chart === 'undefined';
  if ($('overview-charts').hidden) return;

  const axis = { grid: { color: 'rgba(30,45,74,0.3)' }, ticks: { color: '#8899b4', font: { size: 11 } } };
  const label = { callbacks: { label: (c) => money(c.raw) } };
  const base = { responsive: true, maintainAspectRatio: false };
  const month = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString(LOCALES[currentLang], { month: 'short', year: '2-digit' });
  charts.push(new Chart($('spendChart'), {
    type: 'bar',
    data: { labels: trend.map((d) => month(d.month)), datasets: [{ data: trend.map((d) => d.total), backgroundColor: '#3b82f6', borderRadius: 4, maxBarThickness: 48 }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: label }, scales: { x: axis, y: { ...axis, beginAtZero: true } } },
  }));
  charts.push(new Chart($('vendorChart'), {
    type: 'bar',
    data: { labels: vendors.map((v) => v.vendor), datasets: [{ data: vendors.map((v) => v.spend), backgroundColor: '#3b82f6', borderRadius: 4, maxBarThickness: 28 }] },
    options: { ...base, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: label }, scales: { x: { ...axis, beginAtZero: true }, y: axis } },
  }));
}

// === INVOICES ===
const STATUS = { pending: 'd_status_pending', processed: 'd_status_processed', flagged: 'd_status_flagged', rejected: 'd_status_rejected' };

function renderInvoices(id, items, emptyKey) {
  if (!items.length) {
    $(id).innerHTML = `<p class="dash-empty">${esc(tr(emptyKey))}</p>`;
    return;
  }
  const notRead = `<span class="badge badge-orange">${esc(tr('d_unknown'))}</span>`;
  $(id).innerHTML = `<table><thead><tr>
      <th>${esc(tr('th_vendor'))}</th><th>${esc(tr('d_supplier_number'))}</th><th>${esc(tr('th_date'))}</th><th class="amount">${esc(tr('th_amount'))}</th><th>${esc(tr('th_status'))}</th>
    </tr></thead><tbody>${items.map((inv) => `<tr data-id="${esc(inv.id)}" tabindex="0">
      <td>${inv.vendor_name ? esc(inv.vendor_name) : notRead}</td>
      <td class="mono">${esc(inv.supplier_invoice_number || inv.invoice_number)}</td>
      <td class="muted">${inv.date ? esc(day(inv.date)) : notRead}</td>
      <td class="mono amount">${inv.amount ? esc(money(inv.amount, inv.currency)) : notRead}</td>
      <td class="status-${esc(inv.status)}"><span class="status-dot"></span>${esc(tr(STATUS[inv.status] || inv.status))}</td>
    </tr>`).join('')}</tbody></table>`;
  $(id).querySelectorAll('tr[data-id]').forEach((row) => {
    const open = () => attempt(async () => showInvoice(await API.get(`/invoices/${row.dataset.id}`)));
    row.onclick = open;
    row.onkeydown = (e) => { if (e.key === 'Enter') open(); };
  });
}

function renderPager(id, { page, pages }, load) {
  $(id).textContent = '';
  if (pages < 2) return;
  const button = (key, target, disabled) => {
    const b = document.createElement('button');
    b.className = 'btn btn-secondary btn-sm';
    b.textContent = tr(key);
    b.disabled = disabled;
    b.onclick = () => attempt(() => load(target));
    return b;
  };
  $(id).append(button('d_prev', page - 1, page <= 1), `${tr('d_page')} ${page} / ${pages}`, button('d_next', page + 1, page >= pages));
}

async function loadInvoices(page) {
  const query = new URLSearchParams({ page, limit: 20 });
  if ($('invoice-status').value) query.set('status', $('invoice-status').value);
  if (invoiceSearch) query.set('search', invoiceSearch);
  const result = await API.get(`/invoices?${query}`);
  renderInvoices('all-invoices', result.items, query.has('status') || invoiceSearch ? 'd_no_match' : 'd_no_invoices');
  renderPager('invoice-pager', result, loadInvoices);
}

function searchInvoices(text) {
  invoiceSearch = text.trim();
  switchDash(document.querySelector('.sidebar-nav a[data-dash="invoices"]'), 'invoices');
}

function handleUploadInvoice() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.xml';
  input.onchange = async () => {
    if (!input.files[0]) return;
    const form = new FormData();
    form.append('file', input.files[0]);
    const buttons = document.querySelectorAll('[data-upload]');
    buttons.forEach((b) => { b.disabled = true; });
    toast(tr('d_reading'));
    const invoice = await attempt(() => API.post('/invoices', form, true));
    buttons.forEach((b) => { b.disabled = false; });
    if (!invoice) return;
    toast('');
    showInvoice(invoice);
    loadDashView(currentView());
  };
  input.click();
}

function showInvoice(invoice) {
  openInvoice = invoice;
  const isScan = invoice.read_from === 'ocr';
  const isXml = invoice.read_from === 'xml' || invoice.read_from === 'pdf-xml';
  const note = invoice.is_duplicate ? 'd_check_duplicate'
    : invoice.status === 'processed' ? 'd_check_done'
      : invoice.missing.length ? 'd_check_missing'
        : isScan ? 'd_check_scan' : isXml ? 'd_check_xml' : invoice.read_from ? 'd_check_read' : '';

  $('inv-title').textContent = invoice.original_filename || invoice.invoice_number;
  $('inv-note').textContent = note ? tr(note) : '';
  $('inv-error').textContent = '';
  $('inv-vendor').value = invoice.vendor_name || '';
  $('inv-number').value = invoice.supplier_invoice_number || '';
  $('inv-amount').value = invoice.amount || '';
  $('inv-currency').value = invoice.currency;
  $('inv-vat').value = invoice.vat_amount || '';
  $('inv-date').value = invoice.date || '';
  $('inv-due').value = invoice.due_date || '';
  $('inv-file').hidden = !invoice.has_file;
  if (!$('invoice-dialog').open) $('invoice-dialog').showModal();
}

async function confirmInvoice(event) {
  event.preventDefault();
  $('inv-error').textContent = '';
  try {
    const invoice = await API.post(`/invoices/${openInvoice.id}/approve`, {
      vendorName: $('inv-vendor').value,
      supplierInvoiceNumber: $('inv-number').value.trim() || null,
      amount: Number($('inv-amount').value),
      currency: $('inv-currency').value,
      vatAmount: Number($('inv-vat').value) || 0,
      date: $('inv-date').value,
      dueDate: $('inv-due').value || null,
    });
    if (invoice.status === 'processed') $('invoice-dialog').close();
    else showInvoice(invoice); // the corrections showed that it may be a duplicate
    loadDashView(currentView());
  } catch (e) {
    if (!e.stale) $('inv-error').textContent = e.details ? e.details.map((d) => d.message).join(' ') : e.error || tr('d_failed');
  }
}

async function openInvoiceFile() {
  const tab = window.open('', '_blank');
  try {
    const res = await fetch(`/api/invoices/${openInvoice.id}/file`, { headers: API.headers() });
    if (!res.ok) throw new Error();
    const file = await res.blob();
    // An XML file could contain a script, so it opens as plain text
    const type = /^(application\/pdf|image\/(png|jpeg))$/.test(file.type) ? file.type : 'text/plain;charset=utf-8';
    const url = URL.createObjectURL(new Blob([file], { type }));
    tab.location = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    if (tab) tab.close();
    $('inv-error').textContent = tr('d_failed');
  }
}

async function deleteInvoice() {
  if (!window.confirm(tr('d_delete_sure'))) return;
  const done = await attempt(() => API.del(`/invoices/${openInvoice.id}`));
  if (!done) return;
  $('invoice-dialog').close();
  loadDashView(currentView());
}

// === SUPPLIERS ===
async function loadVendors() {
  const vendors = await API.get('/vendors');
  $('vendors-grid').innerHTML = vendors.length ? vendors.map((v) => {
    const color = /^#[0-9a-f]{3,8}$/i.test(v.icon_color) ? v.icon_color : '#3b82f6';
    return `<div class="vendor-card">
      <div class="vendor-icon" style="background:${color}20;color:${color}">${esc(v.icon_letter || v.name[0])}</div>
      <h4>${esc(v.name)}</h4>
      <div class="vendor-cat">${esc(T[currentLang][`vendor_cat_${v.category}`] || v.category || tr('d_other'))}</div>
      <div class="vendor-meta"><span class="amount">${esc(money(v.total_spend))}</span><span class="invoices">${v.invoice_count} ${esc(tr('vendor_invoices'))}</span></div>
    </div>`;
  }).join('') : `<p class="dash-empty">${esc(tr('d_no_vendors'))}</p>`;
}

// === SETTINGS ===
function showSettings() {
  $('set-office').checked = account.tenant.isOffice;
  attempt(loadAccountants);
  $('set-company').value = account.tenant.name;
  $('set-vat').value = account.tenant.vatNumber || '';
  $('set-email').value = account.user.email;
  $('account-note').textContent = '';
  const sub = account.subscription;
  const trialEnds = sub?.status === 'trialing' && sub.trialEndsAt ? new Date(sub.trialEndsAt) : null;
  $('subscription-note').textContent = !sub ? ''
    : !trialEnds ? `${tr('d_plan')} ${sub.finopsPlan} (${sub.status})`
      : trialEnds < new Date() ? tr('d_trial_over') : `${tr('d_trial')} ${day(sub.trialEndsAt)}`;
}

async function saveAccount(event) {
  event.preventDefault();
  const tenant = await attempt(() => API.patch('/settings/account', { companyName: $('set-company').value, vatNumber: $('set-vat').value }));
  if (!tenant) return;
  account.tenant.name = tenant.name;
  account.tenant.vatNumber = tenant.vat_number;
  $('account-note').textContent = tr('d_saved');
}

// === AUDIT LOG ===
async function loadAudit(page) {
  const log = await API.get(`/audit?limit=20&page=${page}`);
  $('audit-table').innerHTML = log.items.length ? `<table><thead><tr>
      <th>${esc(tr('audit_th_time'))}</th><th>${esc(tr('c_who'))}</th><th>${esc(tr('audit_th_action'))}</th><th>${esc(tr('audit_th_details'))}</th>
    </tr></thead><tbody>${log.items.map((e) => `<tr>
      <td class="mono muted">${esc(moment(e.timestamp))}</td>
      <td>${esc([e.user_name, e.office_name].filter(Boolean).join(', ') || '–')}</td>
      <td class="mono">${esc(e.action)}</td>
      <td class="muted wrap">${esc(Object.entries(JSON.parse(e.details || '{}')).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · '))}</td>
    </tr>`).join('')}</tbody></table>` : `<p class="dash-empty">${esc(tr('d_no_audit'))}</p>`;
  renderPager('audit-pager', log, loadAudit);
}

// === API KEYS ===
async function loadApiKeys() {
  const keys = await API.get('/api-keys');
  $('apikey-list').innerHTML = keys.length ? keys.map((k) => `<div class="apikey-card">
      <div class="apikey-info"><h4>${esc(k.name)}</h4><div class="key-prefix">${esc(k.key_prefix)}…</div></div>
      <div class="apikey-meta">
        <span>${esc(tr(`d_perm_${['admin', 'write', 'read'].find((p) => k.permissions.includes(p))}`))}</span>
        <span>${esc(tr('apikey_last_used'))} ${esc(moment(k.last_used_at) || tr('d_key_never'))}</span>
        ${k.is_active ? `<button class="btn btn-secondary btn-sm" data-revoke="${esc(k.id)}">${esc(tr('d_revoke'))}</button>` : `<span class="badge badge-orange">${esc(tr('apikey_inactive'))}</span>`}
      </div>
    </div>`).join('') : `<p class="dash-empty">${esc(tr('d_no_keys'))}</p>`;
  $('apikey-list').querySelectorAll('[data-revoke]').forEach((button) => {
    button.onclick = () => attempt(async () => {
      if (!window.confirm(tr('d_revoke_sure'))) return;
      await API.del(`/api-keys/${button.dataset.revoke}`);
      await loadApiKeys();
    });
  });
}

async function createApiKey(event) {
  event.preventDefault();
  const key = await attempt(() => API.post('/api-keys', { name: $('key-name').value, permissions: [$('key-permission').value] }));
  if (!key) return;
  const code = document.createElement('code');
  code.textContent = key.key;
  $('new-key').replaceChildren(tr('d_key_once'), code);
  $('key-name').value = '';
  attempt(loadApiKeys);
}

// Someone who is still signed in goes straight to their account
window.addEventListener('DOMContentLoaded', () => { if (API.token) showPage('dashboard'); });
