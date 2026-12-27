// Turning an invoice into a legal e-invoice: upload it, answer what is unclear, download the file.
// Uses the helpers of dashboard.js.

const E_INVOICE_TEXT = {
  en: {
    e_nav: 'Create e-invoices', e_upload: 'Upload an invoice', e_blank: 'Write one here',
    e_intro: 'Upload an invoice you want to send, as a PDF, Word or Excel file. We read it, ask you about anything unclear, and make an e-invoice file that follows the French rules. Your own page stays as it is whenever it can. Sending it from here is not available yet.',
    e_intro_linked: 'Upload an invoice you want to send, as a PDF, Word or Excel file. We read it, ask you about anything unclear, and make an e-invoice file that follows the French rules. Your own page stays as it is whenever it can. Then you send it from here.',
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
    e_send: 'Send to your customer', e_sending: 'Sending…',
    e_send_sure: 'Send invoice {number} to {buyer}? Once it is sent, it can no longer be changed or deleted here. A mistake is then corrected with a credit note.',
    e_send_sure_test: 'Test mode: invoice {number} goes to the test service of the platform and reaches no real company. Send it?',
    e_linked: 'You can send this invoice from here: this account is linked to the registered platform Super PDP for {company} ({number}).',
    e_linked_test: 'The link is in test mode: what you send goes to the test service of the platform and reaches no real company.',
    e_link_broken: 'The platform no longer accepts the link with this account. Nothing can be sent from here for now.',
    e_sent_on: 'Sent through the platform on {date}.', e_sent_test: 'Sent in test mode on {date}. It reached no real company.', e_sent_steps: 'What happened since:',
    e_sent_unknown: 'The platform did not answer when this invoice was sent, so it is not known yet whether it has it. Check again in a few minutes. Until then the invoice stays as it is.', e_sent_check: 'Check again',
    e_sent_rejected: 'This invoice was rejected on the way and did not reach your customer. Change it to correct the fault, make the file again and send it again.',
    e_sent_refused: 'Your customer refused this invoice. It stays as it is and can no longer be changed here. A refusal takes the invoice out of the tax office’s VAT count, so ask your accountant how to cancel it in your books before you make a credit note or a new invoice.',
    e_sent_reason: 'Reason given: {reason}', e_sent_more: 'Only the last {shown} steps are shown.',
    e_send_faults: 'The platform’s checker finds these faults, so the invoice was not sent. They are given in its own words.', e_send_fault_unknown: 'The checker says that the file is not valid, without saying why.',
    e_send_refused: 'The platform did not take this invoice. Its reason: {reason}',
    e_send_no_address: 'The platform cannot find where this customer receives e-invoices, so it did not take the invoice. Press “Change it”, check the customer’s e-invoice address, make the file again and send it again.',
    e_send_other_company: 'This account is linked to {company} ({number}), and this invoice is from another company. Nothing was sent.',
    e_send_person: 'An invoice to a private person does not go through the platform. Download it and send it yourself.',
    e_send_mandate: 'Record the billing mandate of this client first. Without it you may not send invoices in its name.',
    e_send_down: 'The platform does not answer at the moment. The invoice was not sent. Try again later.', e_send_unlinked: 'The platform no longer accepts the link with this account. Nothing was sent.',
    e_send_changed: 'This invoice was changed at the same time. Open it again.', e_send_busy: 'This invoice is being sent right now. Wait a moment.',
    e_status_sent: 'Sent', e_status_unknown: 'Sending not confirmed', e_status_rejected: 'Rejected, to correct', e_test_tag: 'test',
    e_st_api_uploaded: 'Taken by the platform', e_st_api_validated: 'Checked by the platform', e_st_api_invalid: 'Fault found by the platform: not sent',
    e_st_api_sent: 'Sent to your customer’s platform', e_st_api_rejected: 'Rejected by your customer’s platform', e_st_api_acknowledged: 'Receipt confirmed by your customer’s platform', e_st_api_accepted: 'Accepted by your customer’s platform',
    e_st_fr_200: 'Submitted', e_st_fr_201: 'Sent by the platform', e_st_fr_202: 'Received by your customer’s platform', e_st_fr_203: 'Made available to your customer', e_st_fr_204: 'Taken in hand by your customer',
    e_st_fr_205: 'Approved by your customer', e_st_fr_206: 'Partly approved', e_st_fr_207: 'Disputed', e_st_fr_208: 'On hold', e_st_fr_209: 'Completed', e_st_fr_210: 'Refused by your customer',
    e_st_fr_211: 'Payment sent by your customer', e_st_fr_212: 'Payment received', e_st_fr_213: 'Rejected', e_st_fr_501: 'Inadmissible',
  },
  fr: {
    e_nav: 'Créer des factures', e_upload: 'Ajouter une facture', e_blank: 'La saisir ici',
    e_intro: 'Ajoutez une facture à envoyer, en PDF, Word ou Excel. Nous la lisons, nous vous posons des questions sur ce qui n’est pas clair, puis nous créons un fichier de facture électronique conforme aux règles françaises. Votre propre page est conservée chaque fois que c’est possible. L’envoi depuis cette page n’est pas encore possible.',
    e_intro_linked: 'Ajoutez une facture à envoyer, en PDF, Word ou Excel. Nous la lisons, nous vous posons des questions sur ce qui n’est pas clair, puis nous créons un fichier de facture électronique conforme aux règles françaises. Votre propre page est conservée chaque fois que c’est possible. Vous l’envoyez ensuite d’ici.',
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
    e_send: 'Envoyer à votre client', e_sending: 'Envoi en cours…',
    e_send_sure: 'Envoyer la facture {number} à {buyer} ? Une fois envoyée, elle ne peut plus être modifiée ni supprimée ici. Une erreur se corrige alors par un avoir.',
    e_send_sure_test: 'Mode test : la facture {number} part vers le service de test de la plateforme et n’arrive chez aucune vraie entreprise. L’envoyer ?',
    e_linked: 'Vous pouvez envoyer cette facture d’ici : ce compte est relié à la plateforme agréée Super PDP pour {company} ({number}).',
    e_linked_test: 'Le lien est en mode test : ce que vous envoyez part vers le service de test de la plateforme et n’arrive chez aucune vraie entreprise.',
    e_link_broken: 'La plateforme n’accepte plus le lien avec ce compte. Rien ne peut être envoyé d’ici pour le moment.',
    e_sent_on: 'Envoyée via la plateforme le {date}.', e_sent_test: 'Envoyée en mode test le {date}. Elle n’est arrivée chez aucune vraie entreprise.', e_sent_steps: 'Ce qui s’est passé depuis :',
    e_sent_unknown: 'La plateforme n’a pas répondu au moment de l’envoi : on ne sait pas encore si elle a reçu cette facture. Vérifiez de nouveau dans quelques minutes. D’ici là, la facture reste telle quelle.', e_sent_check: 'Vérifier de nouveau',
    e_sent_rejected: 'Cette facture a été rejetée en chemin et n’est pas arrivée chez votre client. Modifiez-la pour corriger l’erreur, recréez le fichier et envoyez-la de nouveau.',
    e_sent_refused: 'Votre client a refusé cette facture. Elle reste telle quelle et ne peut plus être modifiée ici. Un refus annule le précomptage de TVA de la facture : voyez avec votre expert-comptable comment l’annuler dans vos comptes avant d’émettre un avoir ou une nouvelle facture.',
    e_sent_reason: 'Motif indiqué : {reason}', e_sent_more: 'Seules les {shown} dernières étapes sont affichées.',
    e_send_faults: 'Le contrôle de la plateforme relève les erreurs ci-dessous : la facture n’a pas été envoyée. Elles sont données dans ses propres termes.', e_send_fault_unknown: 'Le contrôle indique que le fichier n’est pas valide, sans préciser pourquoi.',
    e_send_refused: 'La plateforme n’a pas pris cette facture. Son motif : {reason}',
    e_send_no_address: 'La plateforme ne trouve pas l’adresse à laquelle ce client reçoit ses factures électroniques : elle n’a pas pris la facture. Cliquez sur « Modifier », vérifiez l’adresse de facturation électronique du client, recréez le fichier et envoyez-la de nouveau.',
    e_send_other_company: 'Ce compte est relié à {company} ({number}), et cette facture vient d’une autre entreprise. Rien n’a été envoyé.',
    e_send_person: 'Une facture à un particulier ne passe pas par la plateforme. Téléchargez-la et envoyez-la vous-même.',
    e_send_mandate: 'Enregistrez d’abord le mandat de facturation de ce client. Sans lui, vous ne pouvez pas envoyer de factures en son nom.',
    e_send_down: 'La plateforme ne répond pas pour le moment. La facture n’a pas été envoyée. Réessayez plus tard.', e_send_unlinked: 'La plateforme n’accepte plus le lien avec ce compte. Rien n’a été envoyé.',
    e_send_changed: 'Cette facture a été modifiée au même moment. Ouvrez-la de nouveau.', e_send_busy: 'Cette facture est en cours d’envoi. Patientez un instant.',
    e_status_sent: 'Envoyée', e_status_unknown: 'Envoi à confirmer', e_status_rejected: 'Rejetée, à corriger', e_test_tag: 'test',
    e_st_api_uploaded: 'Prise par la plateforme', e_st_api_validated: 'Contrôlée par la plateforme', e_st_api_invalid: 'Erreur relevée par la plateforme : non envoyée',
    e_st_api_sent: 'Envoyée à la plateforme de votre client', e_st_api_rejected: 'Rejetée par la plateforme de votre client', e_st_api_acknowledged: 'Réception confirmée par la plateforme de votre client', e_st_api_accepted: 'Acceptée par la plateforme de votre client',
    e_st_fr_200: 'Déposée', e_st_fr_201: 'Émise par la plateforme', e_st_fr_202: 'Reçue par la plateforme de votre client', e_st_fr_203: 'Mise à disposition de votre client', e_st_fr_204: 'Prise en charge par votre client',
    e_st_fr_205: 'Approuvée par votre client', e_st_fr_206: 'Approuvée partiellement', e_st_fr_207: 'En litige', e_st_fr_208: 'Suspendue', e_st_fr_209: 'Complétée', e_st_fr_210: 'Refusée par votre client',
    e_st_fr_211: 'Paiement transmis par votre client', e_st_fr_212: 'Encaissée', e_st_fr_213: 'Rejetée', e_st_fr_214: 'Visée', e_st_fr_501: 'Irrecevable',
  },
  es: {
    e_nav: 'Crear facturas', e_upload: 'Subir una factura', e_blank: 'Escribirla aquí',
    e_intro: 'Suba una factura que quiera enviar, en PDF, Word o Excel. La leemos, le preguntamos lo que no esté claro y creamos un archivo de factura electrónica según las normas francesas. Su propia página se conserva siempre que es posible. Todavía no es posible enviarla desde aquí.',
    e_intro_linked: 'Suba una factura que quiera enviar, en PDF, Word o Excel. La leemos, le preguntamos lo que no esté claro y creamos un archivo de factura electrónica según las normas francesas. Su propia página se conserva siempre que es posible. Después la envía desde aquí.',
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
    e_send: 'Enviar a su cliente', e_sending: 'Enviando…',
    e_send_sure: '¿Enviar la factura {number} a {buyer}? Una vez enviada, ya no se puede modificar ni eliminar aquí. Un error se corrige entonces con una factura rectificativa.',
    e_send_sure_test: 'Modo de prueba: la factura {number} va al servicio de pruebas de la plataforma y no llega a ninguna empresa real. ¿Enviarla?',
    e_linked: 'Puede enviar esta factura desde aquí: esta cuenta está vinculada a la plataforma registrada Super PDP para {company} ({number}).',
    e_linked_test: 'El vínculo está en modo de prueba: lo que envíe va al servicio de pruebas de la plataforma y no llega a ninguna empresa real.',
    e_link_broken: 'La plataforma ya no acepta el vínculo con esta cuenta. Por ahora no se puede enviar nada desde aquí.',
    e_sent_on: 'Enviada a través de la plataforma el {date}.', e_sent_test: 'Enviada en modo de prueba el {date}. No ha llegado a ninguna empresa real.', e_sent_steps: 'Lo que ha pasado desde entonces:',
    e_sent_unknown: 'La plataforma no respondió en el momento del envío, así que todavía no se sabe si tiene esta factura. Compruébelo de nuevo dentro de unos minutos. Hasta entonces la factura se queda como está.', e_sent_check: 'Comprobar de nuevo',
    e_sent_rejected: 'Esta factura fue rechazada por el camino y no llegó a su cliente. Modifíquela para corregir el error, cree de nuevo el archivo y envíela otra vez.',
    e_sent_refused: 'Su cliente ha rechazado esta factura. Queda como está y ya no se puede modificar aquí. Un rechazo anula el cómputo previo del IVA de la factura: consulte con su asesor contable cómo anularla en sus cuentas antes de emitir una factura rectificativa o una nueva factura.',
    e_sent_reason: 'Motivo indicado: {reason}', e_sent_more: 'Solo se muestran los últimos {shown} pasos.',
    e_send_faults: 'El control de la plataforma encuentra estos errores, así que la factura no se ha enviado. Se dan con sus propias palabras.', e_send_fault_unknown: 'El control indica que el archivo no es válido, sin decir por qué.',
    e_send_refused: 'La plataforma no ha aceptado esta factura. Su motivo: {reason}',
    e_send_no_address: 'La plataforma no encuentra la dirección en la que este cliente recibe sus facturas electrónicas, así que no ha aceptado la factura. Pulse «Modificar», compruebe la dirección de facturación electrónica del cliente, cree de nuevo el archivo y envíela otra vez.',
    e_send_other_company: 'Esta cuenta está vinculada a {company} ({number}), y esta factura es de otra empresa. No se ha enviado nada.',
    e_send_person: 'Una factura a un particular no pasa por la plataforma. Descárguela y envíela usted mismo.',
    e_send_mandate: 'Registre primero el mandato de facturación de este cliente. Sin él no puede enviar facturas en su nombre.',
    e_send_down: 'La plataforma no responde en este momento. La factura no se ha enviado. Inténtelo más tarde.', e_send_unlinked: 'La plataforma ya no acepta el vínculo con esta cuenta. No se ha enviado nada.',
    e_send_changed: 'Esta factura se ha modificado al mismo tiempo. Ábrala de nuevo.', e_send_busy: 'Esta factura se está enviando ahora mismo. Espere un momento.',
    e_status_sent: 'Enviada', e_status_unknown: 'Envío sin confirmar', e_status_rejected: 'Rechazada, por corregir', e_test_tag: 'prueba',
    e_st_api_uploaded: 'Recibida por la plataforma', e_st_api_validated: 'Comprobada por la plataforma', e_st_api_invalid: 'Error detectado por la plataforma: no enviada',
    e_st_api_sent: 'Enviada a la plataforma de su cliente', e_st_api_rejected: 'Rechazada por la plataforma de su cliente', e_st_api_acknowledged: 'Recepción confirmada por la plataforma de su cliente', e_st_api_accepted: 'Aceptada por la plataforma de su cliente',
    e_st_fr_200: 'Depositada', e_st_fr_201: 'Emitida por la plataforma', e_st_fr_202: 'Recibida por la plataforma de su cliente', e_st_fr_203: 'Puesta a disposición de su cliente', e_st_fr_204: 'En tramitación por su cliente',
    e_st_fr_205: 'Aprobada por su cliente', e_st_fr_206: 'Aprobada parcialmente', e_st_fr_207: 'En litigio', e_st_fr_208: 'Suspendida', e_st_fr_209: 'Completada', e_st_fr_210: 'Rechazada por su cliente',
    e_st_fr_211: 'Pago enviado por su cliente', e_st_fr_212: 'Cobrada', e_st_fr_213: 'Rechazada por una plataforma', e_st_fr_501: 'Inadmisible',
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
let eSending = false; // the invoice on the screen is being handed over to the platform
let eSendTrouble = ''; // why the last try to send the invoice on the screen failed, as HTML
let eNewsAt = 0; // when the platform was last asked what became of the invoices that were sent
let eFollowing = []; // the next looks for news of the invoice that was just sent

// === LIST ===
async function loadEInvoices(page = 1) {
  if (eInvoice) return renderEInvoice(); // still open, for example after a change of language
  $('e-list').hidden = false;
  $('e-editor').hidden = true;
  const result = await API.get(`/e-invoices?page=${page}`);
  // The introduction says whether this account can send from here
  const intro = $('e-list').querySelector('.e-intro');
  intro.dataset.i18n = result.platform?.working ? 'e_intro_linked' : 'e_intro';
  intro.textContent = tr(intro.dataset.i18n);
  $('e-table').innerHTML = result.items.length ? `<table><thead><tr>
      <th>${esc(tr('e_customer'))}</th><th>${esc(tr('e_number'))}</th><th>${esc(tr('th_date'))}</th><th class="amount">${esc(tr('e_gross'))}</th><th>${esc(tr('th_status'))}</th>
    </tr></thead><tbody>${result.items.map((e) => `<tr data-id="${esc(e.id)}" tabindex="0">
      <td>${esc(e.buyerName || '–')}</td><td class="mono">${esc(e.number || '–')}</td><td class="muted">${esc(day(e.issueDate) || '–')}</td>
      <td class="mono amount">${e.total === null ? '–' : esc(money(e.type === 'credit' ? -e.total : e.total, e.currency || 'EUR'))}</td>
      ${eStatusCell(e)}
    </tr>`).join('')}</tbody></table>` : `<p class="dash-empty">${esc(tr('e_empty'))}</p>`;
  $('e-table').querySelectorAll('tr[data-id]').forEach((row) => {
    const open = () => attempt(async () => showEInvoice(await API.get(`/e-invoices/${row.dataset.id}`)));
    row.onclick = open;
    row.onkeydown = (event) => { if (event.key === 'Enter') open(); };
  });
  renderPager('e-pager', result, loadEInvoices);
  // What the platform knows by now shows a moment later
  if (result.items.some((e) => e.sent)) eNews(() => { if (!eInvoice && !$('e-list').hidden) loadEInvoices(page); });
}

/** Where an invoice stands, for the list: as made here, or the latest that the platform told about it. */
function eStatusCell({ status, sent }) {
  if (!sent) return `<td class="status-${status === 'ready' ? 'processed' : 'pending'}"><span class="status-dot"></span>${esc(tr(`e_status_${status}`))}</td>`;
  const bad = sent.state === 'rejected' || ['fr:207', 'fr:210'].includes(sent.last);
  const label = sent.state === 'sent' ? eEvent(sent.last, tr('e_status_sent')) : tr(`e_status_${sent.state}`);
  return `<td class="wrap status-${sent.state === 'unknown' ? 'pending' : bad ? 'flagged' : 'processed'}"><span class="status-dot"></span>${esc(label)}${sent.test ? ` <span class="muted">(${esc(tr('e_test_tag'))})</span>` : ''}</td>`;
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
  eFollowing.forEach(clearTimeout);
  attempt(() => loadEInvoices(1));
}

// === FORM ===
const eText = (key, values) => Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, () => v), tr(key));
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
  eSendTrouble = '';
  eFollowing.forEach(clearTimeout);
  renderEInvoice();
  window.scrollTo(0, 0);
  if (record.sent) eNews(eRefresh);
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
  // Once it is with the platform, an invoice stays as it is, unless it was rejected on the way
  const isIssued = Boolean(eInvoice.sent) && eInvoice.sent.state !== 'rejected';
  $('e-download').hidden = !isReady;
  $('e-change').hidden = !isReady || isIssued;
  $('e-delete').hidden = isIssued;
  $('e-original').hidden = !eInvoice.originalFilename;
  renderQuestions();
  renderPage();
  renderSent();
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
  eSendTrouble = '';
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

// === SENDING THROUGH THE PLATFORM ===
const eMoment = (value) => { const at = new Date(value); return Number.isNaN(at.getTime()) ? '' : at.toLocaleString(LOCALES[currentLang], { dateStyle: 'medium', timeStyle: 'short' }); };
/** What happened to an invoice, in our words where we know the event. Otherwise `other`: the platform's own words. */
const eEvent = (code, other) => { const key = `e_st_${String(code).replace(/\W/g, '_')}`; return T[currentLang][key] || T.en[key] || other || code; };
const E_STEPS_SHOWN = 30;

/** Says whether the invoice on the screen can be sent from here, and what became of it once it was. */
function renderSent() {
  const { platform, sent, status, data } = eInvoice;
  const box = $('e-sent');
  box.hidden = status !== 'ready' || !(platform || sent);
  if (box.hidden) return;

  const say = (key, values = {}, kind = '') => `<p${kind ? ` class="${kind}"` : ''}>${esc(eText(key, values))}</p>`;
  const button = (id, key, kind = 'secondary') => `<button type="button" class="btn btn-${kind} btn-sm" id="${id}"${eSending ? ' disabled' : ''}>${esc(tr(key))}</button>`;
  let html;
  if (!sent) {
    html = !platform.working ? say('e_link_broken') : data.buyer.person ? say('e_send_person')
      : say('e_linked', platform) + (platform.test ? say('e_linked_test') : '') + `<p class="e-act">${button('e-send', eSending ? 'e_sending' : 'e_send', 'primary')}</p>`;
  } else if (sent.state === 'unknown') {
    html = `<p>${esc(tr('e_sent_unknown'))} ${button('e-send-check', eSending ? 'e_sending' : 'e_sent_check')}</p>`;
  } else {
    const steps = sent.events.slice(-E_STEPS_SHOWN);
    html = say(sent.test ? 'e_sent_test' : 'e_sent_on', { date: eMoment(sent.at) }, sent.state === 'sent' ? 'e-good' : '')
      + (sent.state === 'rejected' ? say('e_sent_rejected', {}, 'e-bad') : sent.events.some((event) => event.code === 'fr:210') ? say('e_sent_refused', {}, 'e-bad') : '')
      + (steps.length ? `${say('e_sent_steps')}<ol class="e-events">${steps.map((event) => `<li><time>${esc(eMoment(event.at))}</time> ${esc(eEvent(event.code, event.label))}
          ${event.reason ? `<span class="e-reason">${esc(eText('e_sent_reason', { reason: event.reason }))}</span>` : ''}</li>`).join('')}</ol>` : '')
      + (sent.events.length > steps.length ? say('e_sent_more', { shown: steps.length }) : '')
      + (sent.state === 'rejected' ? `<p class="e-act">${button('e-send-change', 'e_change')}</p>` : '');
  }
  box.innerHTML = html + (eSendTrouble ? `<div class="e-trouble" role="alert">${eSendTrouble}</div>` : '');
  for (const id of ['e-send', 'e-send-check']) if ($(id)) $(id).onclick = () => sendEInvoice();
  if ($('e-send-change')) $('e-send-change').onclick = changeEInvoice;
}

/** Why the invoice was not sent, in the customer's language where the server gives a reason that we know. */
function eSendProblem(e) {
  if (e.code === 'faults') {
    const faults = (e.faults || []).map((fault) => [fault.rule, fault.message].filter(Boolean).join(': ')).filter(Boolean);
    return `<p>${esc(tr('e_send_faults'))}</p><ul>${(faults.length ? faults : [tr('e_send_fault_unknown')]).map((fault) => `<li>${esc(fault)}</li>`).join('')}</ul>`;
  }
  if (e.code === 'platform_refused') {
    return `<p>${esc(/receiver address does not exist/i.test(e.reason || '') ? tr('e_send_no_address') : eText('e_send_refused', { reason: e.reason || '' }))}</p>`;
  }
  const known = {
    other_company: 'e_send_other_company', private_person: 'e_send_person', no_mandate: 'e_send_mandate', platform_unlinked: 'e_send_unlinked', not_linked: 'e_send_unlinked',
    changed: 'e_send_changed', sending: 'e_send_busy', unknown: 'e_sent_unknown', platform_unavailable: e.unknown ? 'e_sent_unknown' : 'e_send_down',
  }[e.code];
  return `<p>${esc(known ? eText(known, { company: e.company || '', number: e.number || '' }) : e.error || tr('d_failed'))}</p>`;
}

/** Hands the invoice on the screen over to the platform, or looks again whether an earlier try got there. */
async function sendEInvoice() {
  const { id, data, platform, sent } = eInvoice;
  if (eSending) return;
  if (!sent && !window.confirm(eText(platform.test ? 'e_send_sure_test' : 'e_send_sure', { number: data.number, buyer: data.buyer.name }))) return;
  eSending = true;
  eSendTrouble = '';
  renderSent();
  let result = null;
  let problem = null;
  try {
    result = await API.post(`/e-invoices/${id}/send`);
  } catch (e) {
    if (e.stale) return;
    problem = e;
    // Whatever went wrong, the server knows where the invoice stands now
    result = await API.get(`/e-invoices/${id}`).catch(() => null);
  } finally {
    eSending = false;
  }
  if (eInvoice?.id !== id) return;
  if (result) eInvoice = result;
  // When it is not known whether the platform has the invoice, the screen says so by itself
  eSendTrouble = problem && eInvoice.sent?.state !== 'unknown' ? eSendProblem(problem) : '';
  renderEInvoice();
  $('e-sent').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  // The first news comes within seconds, the rest when the customer's side acts
  if (!problem && eInvoice.sent) eFollowing = [3, 10, 30, 90].map((seconds) => setTimeout(() => eNews(eRefresh), seconds * 1000));
}

/** Shows the invoice on the screen as the server has it now, unless something is being typed or sent. */
async function eRefresh() {
  const id = eInvoice?.id;
  if (!id || eDirty || eSending) return;
  const fresh = await API.get(`/e-invoices/${id}`).catch(() => null);
  if (!fresh || eInvoice?.id !== id || eDirty || eSending) return;
  eInvoice = fresh;
  renderEInvoice();
}

/** Has the server ask the platform what became of the invoices that were sent, and runs `then` if there is news. */
async function eNews(then) {
  if (Date.now() - eNewsAt < 2000) return;
  eNewsAt = Date.now();
  const news = await API.post('/e-invoices/news').catch(() => null);
  if (news?.added) then();
}

function changeEInvoice() {
  if (window.confirm(tr('e_change_sure'))) saveEInvoice();
}

async function deleteEInvoice() {
  if (!window.confirm(tr('e_delete_sure'))) return;
  if (await attempt(() => API.del(`/e-invoices/${eInvoice.id}`))) closeEInvoice();
}
