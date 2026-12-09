import type { Locale } from "./config";

const en = {
  nav: { work: "Work", services: "Services", about: "About", contact: "Contact", order: "Order a service" },
  header: { menu: "Menu", close: "Close", theme: { dark: "Dark", light: "Light", toggle: "Switch theme" }, language: "Language" },
  preloader: { portfolio: "Portfolio" },
  hero: {
    eyebrow: "Designer · Developer",
    scroll: "Scroll to explore",
    cta: "Order a service",
    headlines: [
      "Designing *brands* and building *digital products*.",
      "Crafting *visual identities* and creating *meaningful* experiences.",
      "Turning creative ideas into impactful *digital solutions*.",
    ],
    intro:
      "I help businesses and startups turn their ideas into impactful digital experiences through thoughtful UI/UX design, creative branding, and modern web development.",
  },
  about: { label: "About me", title: ["I design *brands*", "and build the web", "they live on."], photoAlt: "Portrait of" },
  work: {
    label: "Selected work", title: ["Recent *projects*", "I'm proud of"], all: "All work", allCategories: "All",
    pageTitle: ["Selected", "*work*"], projects: "projects", empty: "New projects are being prepared. Check back soon.",
    role: "Role", date: "Date", tools: "Tools", client: "Client", category: "Category", links: "Links", back: "Back to all work",
    next: "Next project",
  },
  services: {
    label: "Services", title: ["What I can do", "for *you*"], seeAll: "See services & order",
    pageLabel: "Services · pricing", pageTitle: ["Services", "& *pricing*"],
    pageIntro: "Choose a service, describe your project and send your request. I reply within 48 hours to confirm details and timing.",
    from: "from", quote: "On quote", requestQuote: "Request a quote", order: "Order", delivery: "Delivery",
    other: "Other",
  },
  process: {
    label: "My creative process", title: ["From first call", "to *launch* day"],
    steps: [
      { title: "Discover", text: "Briefing, research and goals." },
      { title: "Define", text: "Strategy, structure and scope." },
      { title: "Design", text: "Concepts, iterations and systems." },
      { title: "Deliver", text: "Build, handoff and launch." },
    ],
  },
  toolkit: { label: "My toolkit", title: ["Tools I use", "*every* day"] },
  numbers: { label: "By the numbers", title: ["A few *figures*", "so far"] },
  availability: {
    label: { available: "Currently available", busy: "Currently busy", unavailable: "Currently unavailable" },
    bookingFrom: "Booking from", cta: "Start a project",
    defaults: {
      available: "Available for new projects.",
      busy: "Busy, but taking bookings for upcoming projects.",
      unavailable: "Not taking new projects at the moment.",
    },
  },
  testimonials: { label: "Testimonials", title: ["Kind words", "from *clients*"], prev: "Previous", next: "Next" },
  cta: { label: "Let's work together", title: ["Have a project", "in *mind*?"], button: "Start a project" },
  contact: {
    label: "Contact", title: ["Let's start", "a *project*"], email: "Email", based: "Based in", socials: "Socials",
    languages: "Languages", languagesValue: "French, English",
    orderTitle: "Ready to order?", orderText: "Use the guided order form to choose a service and describe your project.",
    whatsapp: "Message on WhatsApp",
  },
  footer: { hello: "Say hello", menu: "Menu", socials: "Socials", rights: "All rights reserved." },
  order: {
    title: "Order a service", steps: ["Service", "Project", "Details", "Contact", "Review"],
    category: "Choose a category", service: "Choose one or more services", serviceHint: "You can pick several.",
    description: "Describe your project", descriptionHint: "Goals, audience, what you need delivered.",
    specs: "Specifications", specsHint: "Formats, sizes, pages, number of screens, brand assets you already have…",
    deadline: "Deadline", budget: "Budget", budgetHint: "Optional. A range is fine.",
    name: "Full name", email: "Email", phone: "Phone / WhatsApp", phoneHint: "Optional, with country code.", company: "Company",
    back: "Back", next: "Continue", submit: "Send request", sending: "Sending…",
    review: "Review your request", edit: "Edit", total: "Estimated total", quoteNote: "Some services are on quote. The final price will be confirmed by email.",
    done: "Thank you!", doneText: "Your request {ref} has been received. I'll reply within 48 hours.",
    followWhatsapp: "Follow up on WhatsApp", newOrder: "Send another request",
    demo: "Demo site: nothing was actually sent.",
    errors: {
      required: "This field is required.", email: "Enter a valid email address.", min: "Please write at least {n} characters.",
      service: "Choose at least one service.", date: "Choose a date in the future.", generic: "Something went wrong. Please try again or email me directly.",
      rate: "Too many requests. Please wait a few minutes.",
    },
    none: "None",
  },
  form: {
    name: "Your name", email: "Your email", message: "Your message", send: "Send message", sending: "Sending…",
    sent: "Thanks!", sentText: "I'll get back to you soon.",
  },
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  notFound: { title: "Page not found", back: "Back home" },
};

export type Dict = typeof en;

const fr: Dict = {
  nav: { work: "Projets", services: "Services", about: "À propos", contact: "Contact", order: "Commander un service" },
  header: { menu: "Menu", close: "Fermer", theme: { dark: "Sombre", light: "Clair", toggle: "Changer de thème" }, language: "Langue" },
  preloader: { portfolio: "Portfolio" },
  hero: {
    eyebrow: "Designer · Développeur",
    scroll: "Faites défiler",
    cta: "Commander un service",
    headlines: [
      "Concevoir des *marques* et créer des *produits digitaux*.",
      "Façonner des *identités visuelles* et créer des expériences *porteuses de sens*.",
      "Transformer des idées créatives en *solutions digitales* percutantes.",
    ],
    intro:
      "J'aide les entreprises et les startups à transformer leurs idées en expériences digitales percutantes, grâce à un design UI/UX réfléchi, un branding créatif et un développement web moderne.",
  },
  about: { label: "À propos", title: ["Je conçois des *marques*", "et le web", "qui les fait vivre."], photoAlt: "Portrait de" },
  work: {
    label: "Projets choisis", title: ["Des *projets*", "dont je suis fier"], all: "Tous les projets", allCategories: "Tous",
    pageTitle: ["Projets", "*choisis*"], projects: "projets", empty: "De nouveaux projets sont en préparation. Revenez bientôt.",
    role: "Rôle", date: "Date", tools: "Outils", client: "Client", category: "Catégorie", links: "Liens", back: "Retour aux projets",
    next: "Projet suivant",
  },
  services: {
    label: "Services", title: ["Ce que je peux", "faire pour *vous*"], seeAll: "Voir les services et commander",
    pageLabel: "Services · tarifs", pageTitle: ["Services", "& *tarifs*"],
    pageIntro: "Choisissez un service, décrivez votre projet et envoyez votre demande. Je réponds sous 48 heures pour confirmer les détails et les délais.",
    from: "à partir de", quote: "Sur devis", requestQuote: "Demander un devis", order: "Commander", delivery: "Délai",
    other: "Autres",
  },
  process: {
    label: "Mon processus créatif", title: ["Du premier appel", "au *lancement*"],
    steps: [
      { title: "Découvrir", text: "Brief, recherche et objectifs." },
      { title: "Définir", text: "Stratégie, structure et périmètre." },
      { title: "Concevoir", text: "Concepts, itérations et systèmes." },
      { title: "Livrer", text: "Développement, livraison et lancement." },
    ],
  },
  toolkit: { label: "Ma boîte à outils", title: ["Les outils que", "j'utilise *chaque* jour"] },
  numbers: { label: "En chiffres", title: ["Quelques *chiffres*", "à ce jour"] },
  availability: {
    label: { available: "Actuellement disponible", busy: "Actuellement occupé", unavailable: "Actuellement indisponible" },
    bookingFrom: "Réservations à partir de", cta: "Démarrer un projet",
    defaults: {
      available: "Disponible pour de nouveaux projets.",
      busy: "Occupé, mais j'accepte les réservations pour les prochains projets.",
      unavailable: "Je ne prends pas de nouveaux projets pour le moment.",
    },
  },
  testimonials: { label: "Témoignages", title: ["Ce que disent", "mes *clients*"], prev: "Précédent", next: "Suivant" },
  cta: { label: "Travaillons ensemble", title: ["Un projet", "en *tête* ?"], button: "Démarrer un projet" },
  contact: {
    label: "Contact", title: ["Démarrons", "un *projet*"], email: "E-mail", based: "Basé à", socials: "Réseaux",
    languages: "Langues", languagesValue: "Français, anglais",
    orderTitle: "Prêt à commander ?", orderText: "Utilisez le formulaire guidé pour choisir un service et décrire votre projet.",
    whatsapp: "Écrire sur WhatsApp",
  },
  footer: { hello: "Dites bonjour", menu: "Menu", socials: "Réseaux", rights: "Tous droits réservés." },
  order: {
    title: "Commander un service", steps: ["Service", "Projet", "Détails", "Contact", "Récapitulatif"],
    category: "Choisissez une catégorie", service: "Choisissez un ou plusieurs services", serviceHint: "Vous pouvez en choisir plusieurs.",
    description: "Décrivez votre projet", descriptionHint: "Objectifs, public cible, ce que vous attendez comme livrables.",
    specs: "Spécifications", specsHint: "Formats, dimensions, nombre de pages ou d'écrans, éléments de marque existants…",
    deadline: "Date limite", budget: "Budget", budgetHint: "Facultatif. Une fourchette suffit.",
    name: "Nom complet", email: "E-mail", phone: "Téléphone / WhatsApp", phoneHint: "Facultatif, avec l'indicatif du pays.", company: "Entreprise",
    back: "Retour", next: "Continuer", submit: "Envoyer la demande", sending: "Envoi…",
    review: "Vérifiez votre demande", edit: "Modifier", total: "Total estimé", quoteNote: "Certains services sont sur devis. Le prix final sera confirmé par e-mail.",
    done: "Merci !", doneText: "Votre demande {ref} a bien été reçue. Je vous réponds sous 48 heures.",
    followWhatsapp: "Faire le suivi sur WhatsApp", newOrder: "Envoyer une autre demande",
    demo: "Site de démonstration : rien n'a été envoyé.",
    errors: {
      required: "Ce champ est obligatoire.", email: "Saisissez une adresse e-mail valide.", min: "Écrivez au moins {n} caractères.",
      service: "Choisissez au moins un service.", date: "Choisissez une date future.", generic: "Une erreur est survenue. Réessayez ou écrivez-moi directement.",
      rate: "Trop de demandes. Merci de patienter quelques minutes.",
    },
    none: "Aucun",
  },
  form: {
    name: "Votre nom", email: "Votre e-mail", message: "Votre message", send: "Envoyer le message", sending: "Envoi…",
    sent: "Merci !", sentText: "Je vous réponds très vite.",
  },
  months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  notFound: { title: "Page introuvable", back: "Retour à l'accueil" },
};

const dicts = { en, fr };
export const getDict = (l: Locale): Dict => dicts[l];
