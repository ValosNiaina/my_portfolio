/**
 * Initial content. It seeds the database (npm run db:seed) and is the fallback
 * when no database is configured (e.g. the static GitHub Pages demo).
 * Once the database is live, edit everything from /admin instead.
 */

export type Profile = {
  artistName: string;
  fullName: string;
  role: { en: string; fr: string };
  bio: { en: string[]; fr: string[] };
  location: string;
  email: string;
  photoUrl: string | null;
  photoKey: string | null;
};

export type Socials = { upwork: string; linkedin: string; whatsapp: string /* digits with country code */ };

export type Availability = {
  status: "available" | "busy" | "unavailable";
  month: number | null; // 1-12
  year: number | null;
  messageEn: string;
  messageFr: string;
};

export type Stat = { value: number; prefix: string; suffix: string; labelEn: string; labelFr: string };
export type ToolGroup = { groupEn: string; groupFr: string; items: { name: string; icon: string }[] };
export type SiteSettings = { currency: string; siteUrl: string; defaultTheme: "dark" | "light"; orderNotifyEmail: string };

export const defaultProfile: Profile = {
  artistName: "Valōs Niaina",
  fullName: "Herinavalona RAKOTONIAINA",
  role: { en: "Designer & Web Developer", fr: "Designer & Développeur web" },
  location: "Antananarivo, Madagascar",
  email: "rakotoniainaherinavalona28@gmail.com",
  photoUrl: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/static/valos-niaina.webp`,
  photoKey: "static/valos-niaina.webp",
  bio: {
    en: [
      "I'm Herinavalona RAKOTONIAINA, a multidisciplinary designer and web developer, a graduate of the National School of Computer Science (ENI) in Fianarantsoa, currently based in Antananarivo, Madagascar.\nWith an academic background in computer science and several years of experience in the creative and digital industries, I combine strategic thinking, artistic vision, and technical expertise to transform ideas into strong visual identities and meaningful digital experiences.",
      "I believe good design goes beyond aesthetics. Above all, it is about solving problems, creating intuitive experiences and communicating ideas with clarity and relevance. Whether I'm designing a brand identity or a digital interface, or developing a website, I pay close attention to every detail to deliver thoughtful, functional and impactful solutions.",
    ],
    fr: [
      "Je suis Herinavalona RAKOTONIAINA, designer multidisciplinaire et développeur web, diplômé de l'École Nationale d'Informatique (ENI) de Fianarantsoa et actuellement basé à Antananarivo, Madagascar.\nIssu d'une formation en informatique et fort de plusieurs années d'expérience dans les domaines créatif et numérique, je combine réflexion stratégique, sens artistique et expertise technique pour transformer des idées en identités visuelles fortes et en expériences digitales pertinentes.",
      "Je suis convaincu qu'un bon design ne se limite pas à l'esthétique. Il s'agit avant tout de résoudre des problèmes, de créer des expériences intuitives et de transmettre des idées avec clarté et pertinence. Qu'il s'agisse de concevoir une identité de marque, une interface digitale ou de développer un site web, j'accorde une attention particulière à chaque détail afin de proposer des solutions réfléchies, fonctionnelles et impactantes.",
    ],
  },
};

export const defaultSocials: Socials = { upwork: "", linkedin: "", whatsapp: "" };

export const defaultAvailability: Availability = { status: "available", month: null, year: null, messageEn: "", messageFr: "" };

export const defaultStats: Stat[] = [
  { value: 30, prefix: "+", suffix: "", labelEn: "Projects delivered", labelFr: "Projets livrés" },
  { value: 10, prefix: "+", suffix: "", labelEn: "Happy clients", labelFr: "Clients satisfaits" },
  { value: 6, prefix: "", suffix: "", labelEn: "Years of experience", labelFr: "Années d'expérience" },
  { value: 80, prefix: "", suffix: "%", labelEn: "Repeat clients", labelFr: "Clients fidèles" },
];

export const defaultToolkit: ToolGroup[] = [
  { groupEn: "Design", groupFr: "Design", items: [
    { name: "Figma", icon: "figma" }, { name: "Illustrator", icon: "Ai" }, { name: "Photoshop", icon: "Ps" }, { name: "InDesign", icon: "Id" },
    { name: "Canva", icon: "Cv" }, { name: "Adobe XD", icon: "Xd" },
  ] },
  { groupEn: "Video Animation", groupFr: "Animation vidéo", items: [
    { name: "After Effects", icon: "Ae" }, { name: "Premiere Pro", icon: "Pr" }, { name: "DaVinci Resolve", icon: "davinciresolve" }, { name: "CapCut", icon: "Cc" },
  ] },
  { groupEn: "Development", groupFr: "Développement", items: [
    { name: "React", icon: "react" }, { name: "Next.js", icon: "nextdotjs" }, { name: "WordPress", icon: "wordpress" }, { name: "TypeScript", icon: "typescript" },
    { name: "Python", icon: "python" }, { name: "Framer Motion", icon: "framer" },
  ] },
  { groupEn: "Animation & Illustration", groupFr: "Animation & illustration", items: [
    { name: "Clip Studio Paint", icon: "Cs" }, { name: "Moho Animation", icon: "Mo" }, { name: "Krita", icon: "krita" },
  ] },
];

/** Display options of the "Trusted brands" section. */
export type BrandsDisplay = {
  direction: "left" | "right"; speed: number; pauseOnHover: boolean; marqueeOnMobile: boolean;
};
export const defaultBrandsDisplay: BrandsDisplay = { direction: "left", speed: 40, pauseOnHover: true, marqueeOnMobile: true };

/** Whether service prices are shown on the public website (prices stay stored either way). */
/** visible: prices shown on the public site. hiddenLabel: what replaces them when hidden. */
/** showMga: false = Madagascar visitors see no price (on quote) instead of Ariary prices. */
export type PricingDisplay = { visible: boolean; hiddenLabel: "quote" | "contact"; showMga?: boolean };
export const defaultPricing: PricingDisplay = { visible: true, hiddenLabel: "quote", showMga: true };

/** USD display for visitors in dollar countries, converted from the EUR prices (never stored as a price). */
export type FxSettings = { usdEnabled: boolean };
export const defaultFx: FxSettings = { usdEnabled: true };
/** Last EUR→USD rate fetched by the server (written only by src/lib/fx.ts). */
export type FxState = { rate: number | null; rateDate: string | null; provider: string | null; fetchedAt: string | null; lastAttemptAt: string | null; lastError: string | null };
export const defaultFxState: FxState = { rate: null, rateDate: null, provider: null, fetchedAt: null, lastAttemptAt: null, lastError: null };

/** Dashboard notifications: which events also send you an email. */
export type NotificationSettings = { email: { order: boolean; message: boolean; booking?: boolean; client?: boolean; subscription?: boolean } };
export const defaultNotifications: NotificationSettings = { email: { order: true, message: true, booking: true, client: true, subscription: true } };

/** Search engines & social sharing. Empty texts fall back to the profile (name, role, hero intro). */
export type SeoSettings = {
  titleEn: string; titleFr: string; descriptionEn: string; descriptionFr: string;
  imageUrl: string | null; imageKey: string | null; imageAltEn: string; imageAltFr: string;
  indexing: boolean; googleVerification: string;
};
export const defaultSeo: SeoSettings = {
  titleEn: "", titleFr: "", descriptionEn: "", descriptionFr: "",
  imageUrl: null, imageKey: null, imageAltEn: "", imageAltFr: "",
  indexing: true, googleVerification: "",
};

/** Quote (devis) defaults. Empty texts are simply not printed: nothing legal or bank-related is pre-filled. */
export type QuoteSettings = {
  validityDays: number;
  conditionsEn: string; conditionsFr: string;
  issuerDetails: string;   // e.g. address, NIF / STAT numbers, as the owner writes them
  paymentDetails: string;  // e.g. Mobile Money / bank details, as the owner writes them
};
export const defaultQuoteSettings: QuoteSettings = { validityDays: 30, conditionsEn: "", conditionsFr: "", issuerDetails: "", paymentDetails: "" };

/** Follow-up reminders: automatic suggestion after an unanswered quote (0 = off) and the morning recap email. */
export type ReminderSettings = { quoteFollowUpDays: number; recapEmail: boolean };
export const defaultReminders: ReminderSettings = { quoteFollowUpDays: 3, recapEmail: true };

/**
 * CV and portfolio PDFs offered on the public site: the storage key of the
 * owner's own file per language (media library row). Empty until they upload one.
 */
export type DownloadSlots = { en: string | null; fr: string | null };
export type DownloadSettings = { cv: DownloadSlots; portfolio: DownloadSlots };
export const defaultDownloads: DownloadSettings = { cv: { en: null, fr: null }, portfolio: { en: null, fr: null } };

/** One opening window, Madagascar time ("09:00" to "12:00"). */
export type BookingWindow = { start: string; end: string };
/**
 * Call booking. Off and without hours until the owner sets them: the public
 * page only exists once it is enabled and has at least one opening window.
 * hours: ISO weekday ("1" = Monday … "7" = Sunday) → windows, Madagascar time.
 */
export type BookingSettings = {
  enabled: boolean;
  duration: number;      // minutes
  buffer: number;        // minutes between two calls
  noticeHours: number;   // earliest booking from now
  daysAhead: number;     // latest booking
  hours: Record<string, BookingWindow[]>;
  blocked: string[];     // YYYY-MM-DD (Madagascar dates)
  meetingEn: string; meetingFr: string; // how the call happens, sent in the emails
};
export const defaultBooking: BookingSettings = {
  enabled: false, duration: 30, buffer: 15, noticeHours: 24, daysAhead: 21, hours: {}, blocked: [], meetingEn: "", meetingFr: "",
};

export const defaultSite: SiteSettings = {
  currency: "EUR",
  siteUrl: "https://valosniaina.github.io/my_portfolio",
  defaultTheme: "dark",
  orderNotifyEmail: "",
};

/* ── Services catalogue (no prices: every service starts "on quote") ── */

type S = [en: string, fr: string];
type Sub = { en: string; fr: string; dEn: string; dFr: string; items: S[] };
export type CatalogCategory = { slug: string; en: string; fr: string; sEn: string; sFr: string; subs: Sub[]; items: S[] };

export const catalog: CatalogCategory[] = [
  {
    slug: "branding", en: "Graphic Design & Branding", fr: "Design graphique & branding",
    sEn: "Visual identities, print and digital communication designed to make your brand recognisable and consistent.",
    sFr: "Identités visuelles et supports de communication imprimés et digitaux pour une marque reconnaissable et cohérente.",
    items: [["Other graphic design services", "Autres services de design graphique"]],
    subs: [
      { en: "Brand & Stationery Design", fr: "Identité & papeterie",
        dEn: "Visual identity and custom communication materials.", dFr: "Identité visuelle et supports de communication personnalisés.",
        items: [["Logo & brand identity", "Logo & identité de marque"], ["Business cards", "Cartes de visite"], ["Loyalty cards", "Cartes de fidélité"], ["Greeting cards", "Cartes de vœux"], ["Invitations", "Faire-part et invitations"], ["Professional stationery", "Papeterie professionnelle"], ["Professional badges", "Badges professionnels"]] },
      { en: "Advertising & Print Design", fr: "Publicité & impression",
        dEn: "Printed advertising and communication materials.", dFr: "Création de supports publicitaires et de communication imprimés.",
        items: [["Posters (all formats)", "Affiches (tous formats)"], ["Flyers", "Flyers"], ["Brochures", "Brochures"], ["Advertising banners", "Banderoles publicitaires"], ["Advertising panels & billboards", "Panneaux publicitaires"], ["X-Banners", "X-Banners"], ["Roll-ups", "Roll-ups"]] },
      { en: "Packaging Design", fr: "Packaging",
        dEn: "Graphic and visual design for product packaging.", dFr: "Conception graphique et visuelle d'emballages de produits.",
        items: [["Product packaging", "Emballage de produit"], ["Product labels", "Étiquettes de produit"], ["Boxes & packaging", "Boîtes et emballages"], ["Product visual wrapping", "Habillage visuel de produit"]] },
      { en: "Editorial & Publication Design", fr: "Édition & mise en page",
        dEn: "Layout and design of editorial documents.", dFr: "Mise en page et conception de documents éditoriaux.",
        items: [["Magazines", "Magazines"], ["Catalogues", "Catalogues"], ["Books", "Livres"], ["Agendas", "Agendas"], ["Book covers", "Couvertures de livres"]] },
      { en: "Illustration & Digital Art", fr: "Illustration & art numérique",
        dEn: "Original illustrations and artwork.", dFr: "Création d'illustrations et d'œuvres graphiques originales.",
        items: [["2D illustrations", "Illustrations 2D"], ["Vector illustrations", "Illustrations vectorielles"], ["Pencil portraits", "Portraits au crayon"]] },
      { en: "Social Media & Digital Design", fr: "Réseaux sociaux & design digital",
        dEn: "Visual content for digital platforms and social networks.", dFr: "Création de contenus visuels pour les plateformes numériques et les réseaux sociaux.",
        items: [["Social media posts (Facebook, Instagram, LinkedIn…)", "Publications réseaux sociaux (Facebook, Instagram, LinkedIn…)"], ["Stories & covers", "Stories et couvertures"], ["Informative & promotional carousels", "Carrousels informatifs et promotionnels"], ["Digital advertising visuals", "Visuels publicitaires digitaux"], ["Social media banners & headers", "Bannières et en-têtes de réseaux sociaux"], ["Social media templates & visual guidelines", "Templates et charte visuelle pour réseaux sociaux"], ["Marketing campaign visuals", "Visuels de campagnes marketing"], ["Infographics & educational visuals", "Infographies et visuels pédagogiques"]] },
    ],
  },
  {
    slug: "uiux", en: "UI/UX Design", fr: "Design UI/UX",
    sEn: "Research-driven interfaces for websites and mobile apps, from first wireframes to tested prototypes.",
    sFr: "Des interfaces web et mobiles fondées sur la recherche, des premiers wireframes aux prototypes testés.",
    subs: [],
    items: [["UX research", "Recherche UX"], ["Wireframes", "Wireframes"], ["Website & mobile app interfaces", "Interfaces de sites web et d'applications mobiles"], ["Prototyping", "Prototypage"], ["Design systems", "Design systems"]],
  },
  {
    slug: "figma", en: "Figma Expertise", fr: "Expertise Figma",
    sEn: "Clean, scalable Figma files your team and developers can actually work with.",
    sFr: "Des fichiers Figma propres et évolutifs, faciles à utiliser pour votre équipe et vos développeurs.",
    subs: [],
    items: [["Auto Layout", "Auto Layout"], ["Components & variants", "Composants et variantes"], ["Design systems", "Design systems"], ["Interactive prototypes", "Prototypes interactifs"], ["Developer handoff", "Passation aux développeurs"]],
  },
  {
    slug: "web", en: "Web Development", fr: "Développement web",
    sEn: "Fast, responsive websites and landing pages built with modern front-end tools or WordPress.",
    sFr: "Des sites web et landing pages rapides et responsives, réalisés avec des outils front-end modernes ou WordPress.",
    subs: [],
    items: [["Website development", "Développement de sites web"], ["Landing pages", "Landing pages"], ["Front-end development", "Développement front-end"], ["React development", "Développement React"], ["WordPress websites", "Sites WordPress"], ["Responsive websites", "Sites responsives"]],
  },
  {
    slug: "animation", en: "Animation", fr: "Animation",
    sEn: "2D animation, motion design and promotional video content.",
    sFr: "Animation 2D, motion design et contenus vidéo promotionnels.",
    items: [],
    subs: [
      { en: "2D Animation & Motion Design", fr: "Animation 2D & motion design",
        dEn: "Graphic animation and animated visual content.", dFr: "Animation graphique et création de contenus visuels animés.",
        items: [["2D cartoons", "Dessins animés 2D"], ["Character animation", "Animation de personnages"], ["Motion design", "Motion design"], ["Logo & graphic element animation", "Animation de logos et d'éléments graphiques"]] },
      { en: "Video & Commercial Production", fr: "Vidéo & production publicitaire",
        dEn: "Audiovisual content with a promotional purpose.", dFr: "Conception de contenus audiovisuels à vocation promotionnelle.",
        items: [["Advertising spots", "Spots publicitaires"], ["Promotional videos", "Vidéos promotionnelles"], ["Animated advertisements", "Publicités animées"]] },
    ],
  },
];

/**
 * Suggested starting prices (EUR), set for a mid-level freelancer with about six
 * years of experience selling internationally. Benchmarks used (Dec 2026):
 * mid-level freelance designers charge about $45–85/h, a freelance logo costs
 * about $200–800 and a brand identity $1,000–3,000 (ManyPixels 2026), small
 * business websites built by freelancers cost about $1,500–5,000 (Upwork 2026),
 * custom motion design runs about $1,000–5,000 per finished minute (ManyPixels 2026).
 * All are "from" prices and can be changed in the dashboard.
 * Key = English service name. [price, description EN, description FR, delivery EN, delivery FR]
 */
export type Suggested = [number, string, string, string, string];
export const suggestedPrices: Record<string, Suggested> = {
  "Logo & brand identity": [450, "Logo with usage guide. Full identity system from €1,200.", "Logo avec guide d'utilisation. Identité complète à partir de 1 200 €.", "7–10 days", "7 à 10 jours"],
  "Business cards": [60, "Two-sided design, print-ready files.", "Recto verso, fichiers prêts à imprimer.", "2–3 days", "2 à 3 jours"],
  "Loyalty cards": [60, "Two-sided design, print-ready files.", "Recto verso, fichiers prêts à imprimer.", "2–3 days", "2 à 3 jours"],
  "Greeting cards": [50, "One design, print or digital.", "Un visuel, impression ou digital.", "2–3 days", "2 à 3 jours"],
  "Invitations": [60, "One design, print or digital.", "Un visuel, impression ou digital.", "2–3 days", "2 à 3 jours"],
  "Professional stationery": [180, "Letterhead, envelope and email signature.", "Papier à en-tête, enveloppe et signature e-mail.", "4–5 days", "4 à 5 jours"],
  "Professional badges": [50, "Badge template with name variations.", "Modèle de badge avec déclinaisons de noms.", "2 days", "2 jours"],
  "Posters (all formats)": [120, "One poster, any size.", "Une affiche, tous formats.", "3–4 days", "3 à 4 jours"],
  "Flyers": [80, "One or two sides.", "Recto ou recto verso.", "2–3 days", "2 à 3 jours"],
  "Brochures": [250, "Tri-fold or up to 8 pages.", "Trois volets ou jusqu'à 8 pages.", "5–7 days", "5 à 7 jours"],
  "Advertising banners": [100, "Large-format print banner.", "Banderole grand format.", "3 days", "3 jours"],
  "Advertising panels & billboards": [180, "Panel or billboard design.", "Panneau ou affiche grand format.", "4–5 days", "4 à 5 jours"],
  "X-Banners": [90, "Print-ready, standard sizes.", "Prêt à imprimer, formats standards.", "2–3 days", "2 à 3 jours"],
  "Roll-ups": [100, "Print-ready, standard sizes.", "Prêt à imprimer, formats standards.", "2–3 days", "2 à 3 jours"],
  "Product packaging": [400, "One product, dieline provided by you.", "Un produit, gabarit fourni par vous.", "7–10 days", "7 à 10 jours"],
  "Product labels": [150, "One label. Extra flavours or sizes from €60 each.", "Une étiquette. Déclinaisons à partir de 60 € chacune.", "4–5 days", "4 à 5 jours"],
  "Boxes & packaging": [350, "One box design.", "Une boîte.", "7 days", "7 jours"],
  "Product visual wrapping": [300, "Wrap design for one product.", "Habillage d'un produit.", "5–7 days", "5 à 7 jours"],
  "Magazines": [35, "Per page, from 12 pages.", "Par page, à partir de 12 pages.", "On schedule", "Selon le planning"],
  "Catalogues": [30, "Per page, from 12 pages.", "Par page, à partir de 12 pages.", "On schedule", "Selon le planning"],
  "Books": [400, "Interior layout up to 120 pages.", "Mise en page intérieure jusqu'à 120 pages.", "2–3 weeks", "2 à 3 semaines"],
  "Agendas": [300, "Cover and monthly/weekly pages.", "Couverture et pages mensuelles ou hebdomadaires.", "1–2 weeks", "1 à 2 semaines"],
  "Book covers": [180, "Front cover. Full wrap from €250.", "Première de couverture. Couverture complète à partir de 250 €.", "5 days", "5 jours"],
  "2D illustrations": [150, "One illustration, simple scene.", "Une illustration, scène simple.", "4–6 days", "4 à 6 jours"],
  "Vector illustrations": [100, "One vector illustration or icon set of 6.", "Une illustration vectorielle ou un set de 6 icônes.", "3–5 days", "3 à 5 jours"],
  "Pencil portraits": [90, "One person, A4.", "Une personne, A4.", "4–5 days", "4 à 5 jours"],
  "Social media posts (Facebook, Instagram, LinkedIn…)": [30, "Per post. Pack of 10 from €250.", "Par publication. Pack de 10 à partir de 250 €.", "2–3 days", "2 à 3 jours"],
  "Stories & covers": [25, "Per visual.", "Par visuel.", "2 days", "2 jours"],
  "Informative & promotional carousels": [60, "Up to 6 slides.", "Jusqu'à 6 slides.", "2–3 days", "2 à 3 jours"],
  "Digital advertising visuals": [60, "One visual in 3 sizes.", "Un visuel en 3 formats.", "2–3 days", "2 à 3 jours"],
  "Social media banners & headers": [50, "One network.", "Un réseau.", "2 days", "2 jours"],
  "Social media templates & visual guidelines": [350, "10 editable templates and a short guide.", "10 modèles modifiables et un guide court.", "1 week", "1 semaine"],
  "Marketing campaign visuals": [300, "Key visual plus 5 adaptations.", "Visuel principal et 5 déclinaisons.", "1 week", "1 semaine"],
  "Infographics & educational visuals": [120, "One infographic.", "Une infographie.", "3–4 days", "3 à 4 jours"],
  "UX research": [600, "Interviews or audit with a findings report.", "Entretiens ou audit avec rapport de conclusions.", "1–2 weeks", "1 à 2 semaines"],
  "Wireframes": [60, "Per screen.", "Par écran.", "Depends on scope", "Selon le périmètre"],
  "Website & mobile app interfaces": [120, "Per screen, desktop and mobile.", "Par écran, desktop et mobile.", "Depends on scope", "Selon le périmètre"],
  "Prototyping": [300, "Clickable prototype of the main flow.", "Prototype cliquable du parcours principal.", "3–5 days", "3 à 5 jours"],
  "Design systems": [1500, "Tokens, components and documentation.", "Tokens, composants et documentation.", "3–4 weeks", "3 à 4 semaines"],
  "Auto Layout": [150, "Rebuild of up to 10 screens with Auto Layout.", "Reconstruction de 10 écrans en Auto Layout.", "2–3 days", "2 à 3 jours"],
  "Components & variants": [250, "Up to 15 components with variants.", "Jusqu'à 15 composants avec variantes.", "3–5 days", "3 à 5 jours"],
  "Interactive prototypes": [300, "Main flow with transitions.", "Parcours principal avec transitions.", "3–5 days", "3 à 5 jours"],
  "Developer handoff": [200, "Specs, assets and a walkthrough.", "Spécifications, ressources et présentation.", "2–3 days", "2 à 3 jours"],
  "Website development": [1800, "Up to 5 pages, responsive, CMS on request.", "Jusqu'à 5 pages, responsive, CMS sur demande.", "2–4 weeks", "2 à 4 semaines"],
  "Landing pages": [600, "One page, responsive, form included.", "Une page, responsive, formulaire inclus.", "1 week", "1 semaine"],
  "Front-end development": [40, "Per hour.", "Par heure.", "Depends on scope", "Selon le périmètre"],
  "React development": [45, "Per hour.", "Par heure.", "Depends on scope", "Selon le périmètre"],
  "WordPress websites": [900, "Up to 5 pages with an editable theme.", "Jusqu'à 5 pages avec un thème modifiable.", "2–3 weeks", "2 à 3 semaines"],
  "Responsive websites": [700, "Make an existing site work on every screen.", "Adapter un site existant à tous les écrans.", "1–2 weeks", "1 à 2 semaines"],
  "2D cartoons": [1500, "Per finished minute.", "Par minute finalisée.", "3–5 weeks", "3 à 5 semaines"],
  "Character animation": [400, "10–15 seconds, existing character.", "10 à 15 secondes, personnage existant.", "1–2 weeks", "1 à 2 semaines"],
  "Motion design": [300, "15–30 second animation.", "Animation de 15 à 30 secondes.", "1 week", "1 semaine"],
  "Logo & graphic element animation": [120, "3–8 second logo animation.", "Animation de logo de 3 à 8 secondes.", "3–5 days", "3 à 5 jours"],
  "Advertising spots": [600, "Up to 30 seconds.", "Jusqu'à 30 secondes.", "2–3 weeks", "2 à 3 semaines"],
  "Promotional videos": [500, "Up to 60 seconds, edited from your footage.", "Jusqu'à 60 secondes, montée à partir de vos images.", "1–2 weeks", "1 à 2 semaines"],
  "Animated advertisements": [150, "Animated ad in 3 sizes.", "Publicité animée en 3 formats.", "3–5 days", "3 à 5 jours"],
};

/** Price fields for a service name, or "on quote" when there is no suggestion. */
export function suggestedFields(nameEn: string) {
  const s = suggestedPrices[nameEn];
  if (!s) return { price: null, priceMode: "quote" as const, descriptionEn: "", descriptionFr: "", deliveryEn: "", deliveryFr: "" };
  return { price: s[0], priceMode: "from" as const, descriptionEn: s[1], descriptionFr: s[2], deliveryEn: s[3], deliveryFr: s[4] };
}
