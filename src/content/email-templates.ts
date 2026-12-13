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
