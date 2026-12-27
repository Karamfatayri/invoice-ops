// Turning an invoice into a legal e-invoice: upload it, answer what is unclear, download the file.
// Uses the helpers of dashboard.js.

const E_INVOICE_TEXT = {
  en: {
    e_nav: 'Create e-invoices', e_upload: 'Upload an invoice', e_blank: 'Write one here',
    e_intro: 'Upload an invoice you want to send, as a PDF, Word or Excel file. We read it, ask you about anything unclear, and make an e-invoice file that follows the French rules. Your own page stays as it is whenever it can. Sending it from here is not available yet.',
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
    e_type_deposit: 'Deposit invoice', e_person: 'This customer is a private person, not a business',
    e_person_note: 'A private person gets this invoice as a normal PDF. It does not go through the e-invoice network. The tax office has to be told about such sales in another way (e-reporting), which this app does not do yet.',
    e_has_deposit: 'A deposit was already paid on this invoice', e_dep_amount: 'Deposit paid, VAT included', e_dep_number: 'Number of your deposit invoice, if you made one', e_dep_date: 'Date of the deposit',
    e_prepaid: 'Already paid', e_due: 'Still to pay', e_above: 'The deposit is higher than the total', e_person_reverse: 'A private person cannot pay the VAT in your place. Choose another reason, or untick “private person”.',
    e_mismatch_intro: 'Your file and these lines do not give the same amounts:', e_mismatch_line: '{label}: your file says {stated}, these lines give {calculated}', e_mismatch_end: 'Correct the lines, or accept the new amounts.',
    e_page: 'The page of your invoice', e_page_own: 'The e-invoice will show your own page, as you uploaded it.', e_page_added: 'We add these lines under it, because an e-invoice needs them and your page does not have them:',
    e_page_standard: 'The e-invoice will show our standard page with these details, not the page you uploaded.', e_use_standard: 'Use the standard page instead', e_use_own: 'Keep my own page',
    e_page_changed: 'These details are not what we read on your page: {fields}. Does your page show them as they are entered here?', e_page_yes: 'Yes, keep my page', e_page_no: 'No, use the standard page',
    e_page_kept: 'It shows your own page.', e_page_not_kept: 'Your own page could not be kept, so it shows our standard page.', e_paid_short: 'Paid',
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
    e_accept: 'The new amounts are right', e_suggest: 'Use {value}',
    e_find: 'Find this customer’s SIREN', e_find_note: 'We look in the French state’s register of companies. The name and the postcode of your customer are sent to it.',
    e_find_name: 'Enter the name of your customer first.', e_find_wait: 'Searching…',
    e_find_failed: 'The register of companies does not answer at the moment. Try again later, or enter the SIREN yourself.',
    e_found_none: 'No company with this name was found. Check the name and the postcode, or ask your customer for its SIREN.',
    e_found_pick: 'Which one is your customer?', e_found_elsewhere: 'No company with this name was found with the postcode {postcode}. Is your customer one of these?',
    e_found_use: 'This one', e_found_closed: 'closed', e_found_dormant: 'no open establishment', e_found_source: 'Source: Annuaire des Entreprises, the French state’s register of companies.',
    e_check: 'Check that this customer can receive e-invoices', e_check_note: 'We ask the French state’s directory of e-invoice addresses, through the registered platform Super PDP. The SIREN of your customer is sent to it.',
    e_check_siren: 'Enter the 9-digit SIREN of your customer first.', e_check_wait: 'Asking the directory…', e_check_failed: 'The directory does not answer at the moment. Try again later.',
    e_check_unlisted: 'The directory has no company with the SIREN {siren}, so an e-invoice cannot be delivered to it. Check the number with your customer. A company that has closed, or an organisation that is not subject to VAT, is not in the directory.',
    e_check_no_address: '{name} is in the directory but has not chosen a platform to receive its e-invoices yet. An e-invoice cannot be delivered to it for now.',
    e_check_siren_ok: '{name} receives its e-invoices at its SIREN. That is the address in this invoice.', e_check_one: '{name} receives its e-invoices at the address {address}. It is now in this invoice.',
    e_check_several: '{name} has {count} e-invoice addresses. The first one, its SIREN, is the usual one. Choose another only if your customer gave it to you.',
    e_check_which: '{name} has {count} e-invoice addresses, and none is its SIREN alone. Ask your customer which one to use.', e_check_more: 'Only the first {shown} are shown.',
    e_check_use: 'Use this address', e_address_now: 'E-invoice address of this customer: {address}', e_electronicAddress: 'E-invoice address',
    e_check_source: 'Source: annuaire de la facturation électronique, the French tax office’s directory, read through Super PDP.',
  },
  fr: {
    e_nav: 'Créer des factures', e_upload: 'Ajouter une facture', e_blank: 'La saisir ici',
    e_intro: 'Ajoutez une facture à envoyer, en PDF, Word ou Excel. Nous la lisons, nous vous posons des questions sur ce qui n’est pas clair, puis nous créons un fichier de facture électronique conforme aux règles françaises. Votre propre page est conservée chaque fois que c’est possible. L’envoi depuis cette page n’est pas encore possible.',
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
    e_type_deposit: 'Facture d’acompte', e_person: 'Ce client est un particulier, pas une entreprise',
    e_person_note: 'Un particulier reçoit cette facture comme un PDF ordinaire. Elle ne passe pas par le réseau de facturation électronique. Ces ventes doivent être déclarées autrement à l’administration (e-reporting), ce que cette application ne fait pas encore.',
    e_has_deposit: 'Un acompte a déjà été versé sur cette facture', e_dep_amount: 'Acompte versé, TTC', e_dep_number: 'Numéro de votre facture d’acompte, si vous en avez fait une', e_dep_date: 'Date de l’acompte',
    e_prepaid: 'Déjà versé', e_due: 'Reste à payer', e_above: 'L’acompte est supérieur au total', e_person_reverse: 'Un particulier ne peut pas autoliquider la TVA. Choisissez un autre motif ou décochez « particulier ».',
    e_mismatch_intro: 'Votre fichier et ces lignes ne donnent pas les mêmes montants :', e_mismatch_line: '{label} : votre fichier indique {stated}, ces lignes donnent {calculated}', e_mismatch_end: 'Corrigez les lignes ou acceptez les nouveaux montants.',
    e_page: 'La page de votre facture', e_page_own: 'La facture électronique montrera votre propre page, telle que vous l’avez ajoutée.', e_page_added: 'Nous ajoutons ces lignes en dessous, car une facture électronique en a besoin et votre page ne les contient pas :',
    e_page_standard: 'La facture électronique montrera notre page standard avec ces informations, et non la page que vous avez ajoutée.', e_use_standard: 'Utiliser plutôt la page standard', e_use_own: 'Garder ma propre page',
    e_page_changed: 'Ces informations ne sont pas celles lues sur votre page : {fields}. Votre page les indique-t-elle telles qu’elles sont saisies ici ?', e_page_yes: 'Oui, garder ma page', e_page_no: 'Non, utiliser la page standard',
    e_page_kept: 'Elle montre votre propre page.', e_page_not_kept: 'Votre page n’a pas pu être conservée : le fichier montre notre page standard.', e_paid_short: 'Payée',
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
    e_accept: 'Les nouveaux montants sont corrects', e_suggest: 'Utiliser {value}',
    e_find: 'Trouver le SIREN de ce client', e_find_note: 'Nous cherchons dans l’annuaire des entreprises de l’État. Le nom et le code postal de votre client lui sont transmis.',
    e_find_name: 'Indiquez d’abord le nom de votre client.', e_find_wait: 'Recherche en cours…',
    e_find_failed: 'L’annuaire des entreprises ne répond pas pour le moment. Réessayez plus tard ou saisissez le SIREN vous-même.',
    e_found_none: 'Aucune entreprise de ce nom n’a été trouvée. Vérifiez le nom et le code postal, ou demandez son SIREN à votre client.',
    e_found_pick: 'Laquelle est votre client ?', e_found_elsewhere: 'Aucune entreprise de ce nom n’a été trouvée avec le code postal {postcode}. Votre client est-il l’une de celles-ci ?',
    e_found_use: 'Celle-ci', e_found_closed: 'fermée', e_found_dormant: 'aucun établissement ouvert', e_found_source: 'Source : Annuaire des Entreprises, le service de l’État.',
    e_check: 'Vérifier que ce client peut recevoir des factures électroniques', e_check_note: 'Nous interrogeons l’annuaire de la facturation électronique de l’État, par l’intermédiaire de la plateforme agréée Super PDP. Le SIREN de votre client lui est transmis.',
    e_check_siren: 'Indiquez d’abord le SIREN à 9 chiffres de votre client.', e_check_wait: 'Consultation de l’annuaire…', e_check_failed: 'L’annuaire ne répond pas pour le moment. Réessayez plus tard.',
    e_check_unlisted: 'L’annuaire ne connaît aucune entreprise avec le SIREN {siren} : une facture électronique ne peut donc pas lui être remise. Vérifiez le numéro auprès de votre client. Une entreprise fermée ou un organisme non assujetti à la TVA ne figure pas dans l’annuaire.',
    e_check_no_address: '{name} figure dans l’annuaire mais n’a pas encore choisi de plateforme pour recevoir ses factures électroniques. Une facture électronique ne peut pas lui être remise pour le moment.',
    e_check_siren_ok: '{name} reçoit ses factures électroniques à son SIREN. C’est l’adresse inscrite dans cette facture.', e_check_one: '{name} reçoit ses factures électroniques à l’adresse {address}. Elle est maintenant inscrite dans cette facture.',
    e_check_several: '{name} a {count} adresses de facturation électronique. La première, son SIREN, est l’adresse habituelle. N’en choisissez une autre que si votre client vous l’a indiquée.',
    e_check_which: '{name} a {count} adresses de facturation électronique, et aucune n’est son SIREN seul. Demandez à votre client laquelle utiliser.', e_check_more: 'Seules les {shown} premières sont affichées.',
    e_check_use: 'Utiliser cette adresse', e_address_now: 'Adresse de facturation électronique de ce client : {address}', e_electronicAddress: 'Adresse de facturation électronique',
    e_check_source: 'Source : annuaire de la facturation électronique (DGFiP), consulté par l’intermédiaire de Super PDP.',
  },
  es: {
    e_nav: 'Crear facturas', e_upload: 'Subir una factura', e_blank: 'Escribirla aquí',
    e_intro: 'Suba una factura que quiera enviar, en PDF, Word o Excel. La leemos, le preguntamos lo que no esté claro y creamos un archivo de factura electrónica según las normas francesas. Su propia página se conserva siempre que es posible. Todavía no es posible enviarla desde aquí.',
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
    e_type_deposit: 'Factura de anticipo', e_person: 'Este cliente es un particular, no una empresa',
    e_person_note: 'Un particular recibe esta factura como un PDF normal. No pasa por la red de facturación electrónica. Estas ventas deben declararse a la administración de otra forma (e-reporting), algo que esta aplicación todavía no hace.',
    e_has_deposit: 'Ya se pagó un anticipo de esta factura', e_dep_amount: 'Anticipo pagado, IVA incluido', e_dep_number: 'Número de su factura de anticipo, si hizo una', e_dep_date: 'Fecha del anticipo',
    e_prepaid: 'Ya pagado', e_due: 'Pendiente de pago', e_above: 'El anticipo es mayor que el total', e_person_reverse: 'Un particular no puede pagar el IVA en su lugar. Elija otro motivo o desmarque «particular».',
    e_mismatch_intro: 'Su archivo y estas líneas no dan los mismos importes:', e_mismatch_line: '{label}: su archivo indica {stated}, estas líneas dan {calculated}', e_mismatch_end: 'Corrija las líneas o acepte los nuevos importes.',
    e_page: 'La página de su factura', e_page_own: 'La factura electrónica mostrará su propia página, tal como la subió.', e_page_added: 'Añadimos estas líneas debajo, porque una factura electrónica las necesita y su página no las tiene:',
    e_page_standard: 'La factura electrónica mostrará nuestra página estándar con estos datos, no la página que subió.', e_use_standard: 'Usar la página estándar', e_use_own: 'Conservar mi página',
    e_page_changed: 'Estos datos no son los que leímos en su página: {fields}. ¿Su página los muestra tal como están escritos aquí?', e_page_yes: 'Sí, conservar mi página', e_page_no: 'No, usar la página estándar',
    e_page_kept: 'Muestra su propia página.', e_page_not_kept: 'No se pudo conservar su página, así que muestra nuestra página estándar.', e_paid_short: 'Pagada',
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
    e_accept: 'Los nuevos importes son correctos', e_suggest: 'Usar {value}',
    e_find: 'Buscar el SIREN de este cliente', e_find_note: 'Buscamos en el registro de empresas del Estado francés. Se le envían el nombre y el código postal de su cliente.',
    e_find_name: 'Indique primero el nombre de su cliente.', e_find_wait: 'Buscando…',
    e_find_failed: 'El registro de empresas no responde en este momento. Inténtelo más tarde o escriba el SIREN usted mismo.',
    e_found_none: 'No se ha encontrado ninguna empresa con este nombre. Compruebe el nombre y el código postal, o pida el SIREN a su cliente.',
    e_found_pick: '¿Cuál es su cliente?', e_found_elsewhere: 'No se ha encontrado ninguna empresa con este nombre con el código postal {postcode}. ¿Su cliente es una de estas?',
    e_found_use: 'Esta', e_found_closed: 'cerrada', e_found_dormant: 'sin establecimiento abierto', e_found_source: 'Fuente: Annuaire des Entreprises, el registro de empresas del Estado francés.',
    e_check: 'Comprobar que este cliente puede recibir facturas electrónicas', e_check_note: 'Consultamos el directorio de facturación electrónica del Estado francés, a través de la plataforma registrada Super PDP. Se le envía el SIREN de su cliente.',
    e_check_siren: 'Indique primero el SIREN de 9 cifras de su cliente.', e_check_wait: 'Consultando el directorio…', e_check_failed: 'El directorio no responde en este momento. Inténtelo más tarde.',
    e_check_unlisted: 'El directorio no tiene ninguna empresa con el SIREN {siren}, por lo que no se le puede entregar una factura electrónica. Compruebe el número con su cliente. Una empresa cerrada o un organismo no sujeto al IVA no figura en el directorio.',
    e_check_no_address: '{name} figura en el directorio, pero aún no ha elegido una plataforma para recibir sus facturas electrónicas. Por ahora no se le puede entregar una factura electrónica.',
    e_check_siren_ok: '{name} recibe sus facturas electrónicas en su SIREN. Es la dirección que figura en esta factura.', e_check_one: '{name} recibe sus facturas electrónicas en la dirección {address}. Ya figura en esta factura.',
    e_check_several: '{name} tiene {count} direcciones de facturación electrónica. La primera, su SIREN, es la habitual. Elija otra solo si su cliente se la ha indicado.',
    e_check_which: '{name} tiene {count} direcciones de facturación electrónica, y ninguna es su SIREN solo. Pregunte a su cliente cuál debe usar.', e_check_more: 'Solo se muestran las {shown} primeras.',
    e_check_use: 'Usar esta dirección', e_address_now: 'Dirección de facturación electrónica de este cliente: {address}', e_electronicAddress: 'Dirección de facturación electrónica',
    e_check_source: 'Fuente: annuaire de la facturation électronique, el directorio de la administración tributaria francesa, consultado a través de Super PDP.',
  },
};
for (const [lang, text] of Object.entries(E_INVOICE_TEXT)) Object.assign(DASHBOARD_TEXT[lang], text);

const VAT_CHOICES = [20, 10, 5.5, 2.1, 0, 8.5, 1.05, 1.75, 0.9, 13];
const UNIT_CHOICES = ['C62', 'HUR', 'DAY', 'MON', 'MTR', 'MTK', 'KGM', 'LTR', 'LS'];

let eInvoice = null; // the e-invoice on the screen, as the server last sent it
let eDirty = false; // the customer typed something that is not saved yet
let eCompanyNumbers = null; // the SIREN and VAT number that were on the screen before "private person" was ticked
let eFinding = false; // the register of companies is being asked
let eChecking = false; // the directory of e-invoice addresses is being asked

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
  <label for="${eId(path)}">${esc(tr(options.label || `e_${path.split('.').pop()}`))}</label>${eInput(path, options)}<p class="e-note" id="${eId(path)}-note"></p></div>`;
const eTick = (path, label) => `<label class="e-tick"><input type="checkbox" id="${eId(path)}" data-path="${path}" data-kind="tick"${valueAt(eInvoice.data, path) ? ' checked' : ''}> ${esc(tr(label))}</label>`;
const eSection = (title, content) => `<fieldset class="settings-section e-section"><legend>${esc(tr(title))}</legend>${content}</fieldset>`;
const eParty = (side, isPerson) => `<div class="dash-form-grid">${eField(`${side}.name`, { wide: true })}${isPerson ? '' : eField(`${side}.siren`, { max: 20 }) + eField(`${side}.vatId`, { max: 20 })}${eField(`${side}.street`, { wide: true })}${eField(`${side}.postcode`, { max: 10 })}${eField(`${side}.city`, { max: 100 })}${side === 'seller' ? eField('seller.legal', { wide: true, max: 300 }) : ''}</div>`;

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
      ${eField('type', { choices: ['invoice', 'deposit', 'credit'].map((t) => [t, tr(`e_type_${t}`)]) })}${eField('number', { max: 100 })}
      ${eField('issueDate', { type: 'date' })}${eField('dueDate', { type: 'date' })}
      ${isCredit ? eField('originalNumber', { max: 100 }) + eField('originalDate', { type: 'date' }) : ''}
      ${eField('operation', { choices: [['', tr('e_choose')], ...['goods', 'services', 'mixed'].map((o) => [o, tr(`e_${o}`)])] })}${eField('deliveryDate', { type: 'date' })}
      ${data.currency === 'EUR' ? '' : eField('currency', { max: 3 })}
    </div>${eTick('paid', 'e_paid')}
    ${data.type === 'invoice' && !data.paid ? `<label class="e-tick"><input type="checkbox" id="e-has-deposit"${data.deposit ? ' checked' : ''}> ${esc(tr('e_has_deposit'))}</label>` : ''}
    ${data.type === 'invoice' && !data.paid && data.deposit ? `<div class="dash-form-grid">${eField('deposit.amount', { kind: 'number', label: 'e_dep_amount' })}${eField('deposit.date', { type: 'date', label: 'e_dep_date' })}${eField('deposit.number', { wide: true, max: 100, label: 'e_dep_number' })}</div>` : ''}`)
    + eSection('e_seller', eParty('seller'))
    + eSection('e_buyer', `${eTick('buyer.person', 'e_person')}${data.buyer.person ? `<p class="dash-note e-person">${esc(tr('e_person_note'))}</p>` : ''}
      ${eParty('buyer', data.buyer.person)}${data.buyer.person ? '' : `<p class="e-find"><button type="button" class="btn btn-secondary btn-sm" id="e-find">${esc(tr('e_find'))}</button> <span>${esc(tr('e_find_note'))}</span></p>
      <div class="e-found" id="e-found" role="status"></div>
      <p class="e-find"><button type="button" class="btn btn-secondary btn-sm" id="e-check">${esc(tr('e_check'))}</button> <span>${esc(tr('e_check_note'))}</span></p>
      <div class="e-found" id="e-checked" role="status">${data.buyer.electronicAddress ? `<p>${esc(eText('e_address_now', { address: data.buyer.electronicAddress }))}</p>` : ''}</div>`}<label class="e-tick"><input type="checkbox" id="e-delivered"${data.delivery ? ' checked' : ''}> ${esc(tr('e_delivered'))}</label>
      ${data.delivery ? `<div class="dash-form-grid">${eField('delivery.street', { wide: true })}${eField('delivery.postcode', { max: 10 })}${eField('delivery.city', { max: 100 })}</div>` : ''}`)
    + eSection('e_lines', `<div id="e-lines">${data.lines.map(eLine).join('')}</div>
      <button type="button" class="btn btn-secondary btn-sm" id="e-add">${esc(tr('e_add'))}</button>
      ${noVat ? `<div class="dash-form-grid">${eField('exemption', { wide: true, choices: [['', tr('e_choose')], ...['franchise', 'reverse', 'other'].map((x) => [x, tr(`e_ex_${x}`)])] })}${data.exemption === 'other' ? eField('exemptionText', { wide: true, max: 300 }) : ''}</div>` : ''}
      <dl class="e-totals">${['net', 'vat', 'gross'].map((k) => `<dt>${esc(tr(`e_${k}`))}</dt><dd>${totals ? esc(money(totals[k])) : '–'}</dd>`).join('')}
        ${totals && totals.due !== totals.gross ? `<dt>${esc(tr('e_prepaid'))}</dt><dd>${esc(money(totals.due - totals.gross))}</dd><dt>${esc(tr('e_due'))}</dt><dd>${esc(money(totals.due))}</dd>` : ''}</dl>`)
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
const E_LABELS = { 'deposit.amount': 'e_dep_amount', 'deposit.number': 'e_dep_number', 'deposit.date': 'e_dep_date', layout: 'e_page', paid: 'e_paid_short', due: 'e_due' };

function eReason({ field, reason, stated, differences, changed }) {
  if (reason === 'mismatch') {
    const lines = differences.map((d) => eText('e_mismatch_line', { label: tr(`e_${d.key}`), stated: money(d.stated), calculated: money(d.calculated) }));
    return `${tr('e_mismatch_intro')} ${lines.join('; ')}. ${tr('e_mismatch_end')}`;
  }
  if (reason === 'changed') return eText('e_page_changed', { fields: eLabels(changed) });
  if (reason === 'above') return tr('e_above');
  if (reason === 'person') return tr('e_person_reverse');
  if (reason === 'differs') return eText('e_differs', { stated });
  if (reason === 'negative') return tr(field === 'total' ? 'e_negative_total' : 'e_negative_price');
  if (reason === 'mixed') return tr('e_mixed_vat');
  if (field === 'lines') return tr('e_missing_lines');
  if (field === 'buyer.siren' && reason === 'invalid' && eInvoice.data.buyer.siren === eInvoice.data.seller.siren) return tr('e_same');
  return tr(`e_${reason}`);
}

function eLabel(field) {
  if (E_LABELS[field]) return tr(E_LABELS[field]);
  const [group, index, key] = field.split('.');
  if (group === 'lines' && key) return `${tr('e_line')} ${Number(index) + 1}, ${tr(`e_${key}`)}`;
  return index ? `${tr(`e_${group}`)}, ${tr(`e_${index}`)}` : tr(`e_${group}`);
}

/** "Your company (name, town), invoice number": several details, grouped by the part of the invoice they are in. */
function eLabels(fields) {
  const parts = new Map();
  for (const field of fields) {
    const [group, key] = field.split('.');
    const inParty = ['seller', 'buyer'].includes(group) && key;
    const part = inParty ? tr(`e_${group}`) : eLabel(field);
    parts.set(part, (parts.get(part) || []).concat(inParty ? tr(`e_${key}`) : []));
  }
  return [...parts].map(([part, details]) => (details.length ? `${part} (${details.join(', ')})` : part)).join(', ');
}

function renderQuestions() {
  const { questions, status, readFrom } = eInvoice;
  const box = $('e-questions');
  $('e-form').querySelectorAll('.e-note').forEach((note) => { note.textContent = ''; });
  $('e-form').querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));

  if (status === 'ready') { box.innerHTML = `<p class="e-good">${esc(tr('e_ready'))}</p>`; return; }
  const compare = readFrom ? `<p>${esc(tr(['ocr', 'photo'].includes(readFrom) ? 'e_compare_scan' : 'e_compare'))}</p>` : '';
  if (!questions.length) { box.innerHTML = compare + `<p class="e-good">${esc(tr('e_none'))}</p>`; return; }

  box.innerHTML = `${compare}<h3>${esc(tr('e_to_answer'))} (${questions.length})</h3><ul>${questions.map((q, i) => `<li>
    <button type="button" class="e-go" data-go="${i}">${esc(eLabel(q.field))}</button> <span>${esc(eReason(q))}</span>
    ${q.suggestion ? `<button type="button" class="btn btn-secondary btn-sm" data-suggest="${i}">${esc(eText('e_suggest', { value: q.suggestion }))}</button>` : ''}
    ${q.field === 'buyer.siren' && q.reason === 'missing' ? `<button type="button" class="btn btn-secondary btn-sm" data-find>${esc(tr('e_find'))}</button>` : ''}
    ${q.reason === 'differs' ? `<button type="button" class="btn btn-secondary btn-sm" data-confirm-seller>${esc(tr('e_right_company'))}</button>` : ''}
    ${q.reason === 'mismatch' ? `<button type="button" class="btn btn-secondary btn-sm" data-accept="${i}">${esc(tr('e_accept'))}</button>` : ''}
    ${q.reason === 'changed' ? `<button type="button" class="btn btn-secondary btn-sm" data-layout="own">${esc(tr('e_page_yes'))}</button><button type="button" class="btn btn-secondary btn-sm" data-layout="standard">${esc(tr('e_page_no'))}</button>` : ''}
  </li>`).join('')}</ul>`;

  for (const q of questions) {
    const input = $(eId(q.field));
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    $(`${input.id}-note`).textContent = eReason(q);
  }
  box.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => {
      const q = questions[b.dataset.go];
      const input = $(eId(q.reason === 'changed' ? q.changed[0] : q.field)) || $('e-lines');
      input.scrollIntoView({ block: 'center', behavior: 'smooth' });
      input.focus({ preventScroll: true });
    };
  });
  box.querySelectorAll('[data-suggest]').forEach((b) => {
    b.onclick = () => { const q = questions[b.dataset.suggest]; $(eId(q.field)).value = q.suggestion; saveEInvoice(); };
  });
  box.querySelectorAll('[data-layout]').forEach((b) => { b.onclick = () => chooseLayout(b.dataset.layout); });
  box.querySelectorAll('[data-find]').forEach((b) => {
    b.onclick = () => { $('e-find').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('e-find').focus({ preventScroll: true }); findBuyer(); };
  });
  box.querySelectorAll('[data-confirm-seller]').forEach((b) => { b.onclick = () => saveEInvoice((data) => { data.sellerConfirmed = true; }); });
  box.querySelectorAll('[data-accept]').forEach((b) => {
    b.onclick = () => saveEInvoice((data) => { data.accepted = questions[b.dataset.accept].calculated; });
  });
}

/** Says which page the file shows, and lets the customer choose the other one. */
function renderPage() {
  const { page, status } = eInvoice;
  const box = $('e-page');
  box.hidden = !page.possible;
  if (!page.possible) return;
  if (status === 'ready') {
    box.innerHTML = `<p>${esc(tr(page.keep ? 'e_page_kept' : page.wanted ? 'e_page_not_kept' : 'e_page_standard'))}</p>`;
    return;
  }
  box.innerHTML = `<p>${esc(tr(page.keep ? 'e_page_own' : 'e_page_standard'))}
      <button type="button" class="btn btn-secondary btn-sm" data-layout="${page.keep ? 'standard' : 'own'}">${esc(tr(page.keep ? 'e_use_standard' : 'e_use_own'))}</button></p>
    ${page.added.length ? `<p>${esc(tr('e_page_added'))}</p><ul lang="fr">${page.added.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}`;
}

/** The customer chooses the page. A choice for their own page holds for the changes made so far. */
function chooseLayout(layout) {
  saveEInvoice((data) => { data.layout = layout; data.layoutFor = null; }, layout === 'own');
}

// === REGISTER OF COMPANIES ===
const plainText = (value) => (value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Takes the SIREN of a company, and the parts of its address that the invoice lacks if the rest is the same place. */
function useCompany(buyer, company) {
  buyer.siren = company.siren;
  const samePlace = buyer.postcode ? buyer.postcode === company.postcode : !buyer.city || plainText(company.city).startsWith(plainText(buyer.city));
  if (samePlace) for (const key of ['street', 'postcode', 'city']) buyer[key] ??= company[key];
}

/** Looks the customer up in the state's register of companies. The right company is for the user to choose. */
async function findBuyer() {
  const { name, postcode } = readEForm().buyer;
  if (!name || name.length < 3) {
    $('e-found').textContent = tr('e_find_name');
    return $(eId('buyer.name')).focus();
  }
  if (eFinding) return;
  const { id } = eInvoice;
  eFinding = true;
  $('e-found').textContent = tr('e_find_wait');
  let found = null;
  try {
    found = await API.get(`/e-invoices/companies?${new URLSearchParams({ name, postcode: postcode || '' })}`);
  } catch (e) {
    if (e.stale) return;
  } finally {
    eFinding = false;
  }
  const box = $('e-found');
  if (eInvoice?.id !== id || !box) return; // another invoice was opened in the meantime
  if (!found?.companies.length) { box.textContent = tr(found ? 'e_found_none' : 'e_find_failed'); return; }

  const address = (c) => [c.street, [c.postcode, c.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const elsewhere = found.near !== 'postcode' && /^\d{5}$/.test(postcode || '');
  box.innerHTML = `<p>${esc(elsewhere ? eText('e_found_elsewhere', { postcode }) : tr('e_found_pick'))}</p>
    <ul>${found.companies.map((c, i) => `<li><button type="button" class="btn btn-secondary btn-sm" data-company="${i}">${esc(tr('e_found_use'))}</button>
      <span><strong>${esc(c.name || '–')}</strong>${c.sign ? ` · ${esc(c.sign)}` : ''}${c.closed || c.dormant ? ` <em>(${esc(tr(c.closed ? 'e_found_closed' : 'e_found_dormant'))})</em>` : ''}<br>SIREN ${esc(c.siren.replace(/(\d{3})(?=\d)/g, '$1 '))}${address(c) ? ` · ${esc(address(c))}` : ''}</span></li>`).join('')}</ul>
    <p class="e-source">${esc(tr('e_found_source'))}</p>`;
  box.querySelectorAll('[data-company]').forEach((b) => {
    b.onclick = () => saveEInvoice(({ buyer }) => useCompany(buyer, found.companies[b.dataset.company]));
  });
}

// === DIRECTORY OF E-INVOICE ADDRESSES ===
/**
 * Asks the state's directory whether the customer can receive e-invoices, and at which address.
 * The address goes into the invoice: at once when there is only one, else when the user has chosen.
 */
async function checkBuyer() {
  const buyer = readEForm().buyer;
  const siren = (buyer.siren || '').replace(/[\s.]/g, '');
  if (!/^\d{9}$/.test(siren)) {
    $('e-checked').textContent = tr('e_check_siren');
    return $(eId('buyer.siren')).focus();
  }
  if (eChecking) return;
  const { id } = eInvoice;
  eChecking = true;
  $('e-checked').textContent = tr('e_check_wait');
  let found = null;
  let refused = false;
  try {
    found = await API.get(`/e-invoices/directory?${new URLSearchParams({ siren })}`);
  } catch (e) {
    if (e.stale) return;
    refused = e.status === 400;
  } finally {
    eChecking = false;
  }
  if (eInvoice?.id !== id || !$('e-checked')) return; // another invoice was opened in the meantime
  if (!found) { $('e-checked').textContent = tr(refused ? 'e_check_siren' : 'e_check_failed'); return; }

  const who = { name: found.name || buyer.name || siren, siren: siren.replace(/(\d{3})(?=\d)/g, '$1 ') };
  const source = `<p class="e-source">${esc(tr('e_check_source'))}</p>`;
  // The screen is drawn again after each save, so the place of the answer is looked up each time
  const say = (key, values) => { if (eInvoice?.id === id && $('e-checked')) $('e-checked').innerHTML = `<p>${esc(eText(key, { ...who, ...values }))}</p>${source}`; };
  /** Writes the address in the invoice. The SIREN alone is the address of an invoice that names no other. */
  const use = async (address) => {
    const wanted = address === siren ? null : address;
    if ((buyer.electronicAddress || null) !== wanted && !await saveEInvoice((data) => { data.buyer.electronicAddress = wanted; })) return;
    say(wanted ? 'e_check_one' : 'e_check_siren_ok', { address });
  };

  if (!found.listed) return say('e_check_unlisted');
  if (!found.addresses.length) return say('e_check_no_address');
  if (found.addresses.length === 1) return use(found.addresses[0]);

  // Several addresses: the one in the invoice is shown, else the SIREN alone. Without either, nothing is chosen for the user.
  const usual = found.addresses[0] === siren;
  const now = found.addresses.includes(buyer.electronicAddress) ? buyer.electronicAddress : usual ? siren : '';
  $('e-checked').innerHTML = `<p>${esc(eText(usual ? 'e_check_several' : 'e_check_which', { ...who, count: found.addresses.length + found.more }))}${found.more ? ` ${esc(eText('e_check_more', { shown: found.addresses.length }))}` : ''}</p>
    <p class="e-find"><select id="e-address" aria-label="${esc(tr('e_electronicAddress'))}">${now ? '' : `<option value="">${esc(tr('e_choose'))}</option>`}${found.addresses.map((a) => `<option value="${esc(a)}"${a === now ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <button type="button" class="btn btn-secondary btn-sm" id="e-address-use">${esc(tr('e_check_use'))}</button></p>${source}`;
  $('e-address-use').onclick = () => ($('e-address').value ? use($('e-address').value) : $('e-address').focus());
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
  renderPage();
  $('e-page').querySelectorAll('[data-layout]').forEach((b) => { b.onclick = () => chooseLayout(b.dataset.layout); });

  // Some answers decide which other fields are needed, so these are saved at once
  const reload = ['type', 'exemption', 'paid'].map(eId).concat([...$('e-form').querySelectorAll('[data-path$=".vatRate"]')].map((s) => s.id));
  reload.forEach((id) => { if ($(id)) $(id).onchange = () => saveEInvoice(); });
  // A tick by mistake must not cost the company numbers that were read
  $(eId('buyer.person')).onchange = () => saveEInvoice(({ buyer }) => {
    if (buyer.person) eCompanyNumbers = { id: eInvoice.id, siren: buyer.siren, vatId: buyer.vatId };
    else if (eCompanyNumbers?.id === eInvoice.id) Object.assign(buyer, { siren: eCompanyNumbers.siren, vatId: eCompanyNumbers.vatId });
  });
  if ($('e-find')) $('e-find').onclick = findBuyer;
  if ($('e-check')) $('e-check').onclick = checkBuyer;
  $('e-delivered').onchange = () => saveEInvoice((data) => { data.delivery = $('e-delivered').checked ? {} : null; });
  if ($('e-has-deposit')) $('e-has-deposit').onchange = () => saveEInvoice((data) => { data.deposit = $('e-has-deposit').checked ? {} : null; });
  $('e-add').onclick = () => saveEInvoice((data) => { data.lines.push({ quantity: 1, vatRate: data.lines.at(-1)?.vatRate ?? null }); });
  $('e-form').querySelectorAll('[data-remove]').forEach((b) => {
    b.onclick = () => saveEInvoice((data) => { data.lines.splice(Number(b.dataset.remove), 1); });
  });
  $('e-form').oninput = () => { eDirty = true; };
}

/** Saves what is on the screen, after an optional change to it, and shows what is still open. */
async function saveEInvoice(change, keepOwnPage = false) {
  const data = readEForm();
  if (change) change(data);
  const { id } = eInvoice;
  const focused = document.activeElement?.id;
  let saved = await attempt(() => API.request('PUT', `/e-invoices/${id}`, data));
  // "Keep my page" is an answer for the details that differ from the page right now
  if (saved && keepOwnPage && saved.page.changed.length) {
    saved = await attempt(() => API.request('PUT', `/e-invoices/${id}`, { ...saved.data, layoutFor: saved.page.changed.join(',') }));
  }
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
