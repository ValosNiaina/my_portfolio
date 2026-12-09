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
  photoUrl: null,
  photoKey: null,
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
  ] },
  { groupEn: "Motion", groupFr: "Animation", items: [{ name: "After Effects", icon: "Ae" }, { name: "Framer Motion", icon: "framer" }] },
  { groupEn: "Development", groupFr: "Développement", items: [
    { name: "React", icon: "react" }, { name: "Next.js", icon: "nextdotjs" }, { name: "WordPress", icon: "wordpress" }, { name: "TypeScript", icon: "typescript" },
  ] },
];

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
