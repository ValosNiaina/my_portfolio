/**
 * Starting email templates, added once (settings.email_templates) and then fully editable
 * in the dashboard. They hold no facts: only {variables} and neutral wording.
 * "order_received" is the text of the automatic confirmation the site already sent.
 */
export const STARTER_TEMPLATES = [
  {
    key: "order_received", name: "Request received (automatic)", sort: 0,
    subjectEn: "Your request {reference} · {my_name}",
    subjectFr: "Votre demande {référence} · {mon_nom}",
    bodyEn: "Hi {name},\n\nThanks for your request ({reference}). I'll reply within 48 hours.\n\n{services}\n\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nMerci pour votre demande ({référence}). Je vous réponds sous 48 heures.\n\n{services}\n\n{mon_nom}",
  },
  {
    key: "quote_sent", name: "Quote (sent with the link)", sort: 1,
    subjectEn: "Quote {quote_number} · {my_name}",
    subjectFr: "Devis {numéro_devis} · {mon_nom}",
    bodyEn: "Hi {name},\n\nHere is my quote {quote_number} for your request {reference}: {quote_total}.\n\nYou can view and download it here:\n{quote_link}\n\nThis quote is valid until {valid_until}.\n\nBest regards,\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nVoici mon devis {numéro_devis} pour votre demande {référence} : {total_devis}.\n\nVous pouvez le consulter et le télécharger ici :\n{lien_devis}\n\nCe devis est valable jusqu'au {valable_jusqu_au}.\n\nBien cordialement,\n{mon_nom}",
  },
  {
    key: "booking_received", name: "Call booked (automatic)", sort: 4,
    subjectEn: "Call request received · {my_name}",
    subjectFr: "Demande d'appel reçue · {mon_nom}",
    bodyEn: "Hi {name},\n\nThanks for booking a call. Requested time: {appointment}.\n\nI'll confirm it by email shortly.\n\nTo see or cancel this call:\n{manage_link}\n\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nMerci d'avoir réservé un appel. Horaire demandé : {rendez_vous}.\n\nJe vous le confirme très vite par e-mail.\n\nPour voir ou annuler cet appel :\n{lien_rendez_vous}\n\n{mon_nom}",
  },
  {
    key: "booking_confirmed", name: "Call confirmed", sort: 5,
    subjectEn: "Call confirmed · {appointment}",
    subjectFr: "Appel confirmé · {rendez_vous}",
    bodyEn: "Hi {name},\n\nOur call is confirmed: {appointment}.\n\n{meeting_info}\n\nThe calendar file is attached. To cancel:\n{manage_link}\n\nTalk soon,\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nNotre appel est confirmé : {rendez_vous}.\n\n{infos_appel}\n\nLe fichier calendrier est joint. Pour annuler :\n{lien_rendez_vous}\n\nÀ très vite,\n{mon_nom}",
  },
  {
    key: "booking_cancelled", name: "Call cancelled", sort: 6,
    subjectEn: "Call cancelled · {appointment}",
    subjectFr: "Appel annulé · {rendez_vous}",
    bodyEn: "Hi {name},\n\nThe call planned for {appointment} is cancelled. You can book another time on my website: {website}\n\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nL'appel prévu le {rendez_vous} est annulé. Vous pouvez choisir un autre horaire sur mon site : {site}\n\n{mon_nom}",
  },
  {
    key: "review_link", name: "Review link (client project)", sort: 7,
    subjectEn: "{project_title}: ready for your review · {my_name}",
    subjectFr: "{titre_projet} : prêt pour votre avis · {mon_nom}",
    bodyEn: "Hi {name},\n\nThe work for {project_title} is ready for your review. You can see it, leave comments and approve it or ask for changes here:\n{review_link}\n\nThis link is private: please don't share it.\n\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nLe travail pour {titre_projet} est prêt pour votre avis. Vous pouvez le voir, laisser des commentaires, puis le valider ou demander des modifications ici :\n{lien_validation}\n\nCe lien est privé : merci de ne pas le partager.\n\n{mon_nom}",
  },
  {
    key: "subscription_received", name: "Subscription request (automatic)", sort: 8,
    subjectEn: "Your subscription request · {my_name}",
    subjectFr: "Votre demande d'abonnement · {mon_nom}",
    bodyEn: "Hi {name},\n\nThanks for your interest in the {plan_name} plan ({plan_price}). I'll get back to you shortly to agree on the start date and the payment.\n\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nMerci pour votre intérêt pour la formule {formule} ({prix_formule}). Je reviens vers vous très vite pour convenir de la date de début et du paiement.\n\n{mon_nom}",
  },
  {
    key: null, name: "Ask for details", sort: 2,
    subjectEn: "About your request {reference}",
    subjectFr: "À propos de votre demande {référence}",
    bodyEn: "Hi {name},\n\nThank you for your request ({reference}). To prepare an accurate proposal, could you tell me a little more about:\n\n- \n- \n\nBest regards,\n{my_name}\n{website}",
    bodyFr: "Bonjour {nom},\n\nMerci pour votre demande ({référence}). Pour vous préparer une proposition précise, pourriez-vous m'en dire un peu plus sur :\n\n- \n- \n\nBien cordialement,\n{mon_nom}\n{site}",
  },
  {
    key: null, name: "Follow-up", sort: 3,
    subjectEn: "Following up on your request {reference}",
    subjectFr: "Suite à votre demande {référence}",
    bodyEn: "Hi {name},\n\nI'm following up on your request of {request_date} ({reference}). Do you have any questions, or would you like to move forward?\n\nBest regards,\n{my_name}",
    bodyFr: "Bonjour {nom},\n\nJe reviens vers vous au sujet de votre demande du {date_demande} ({référence}). Avez-vous des questions, ou souhaitez-vous avancer ?\n\nBien cordialement,\n{mon_nom}",
  },
];
