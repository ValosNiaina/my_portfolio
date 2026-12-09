/**
 * Example projects shown until real work is added.
 * Every brand, client and person here is fictional, and every image is an original
 * composition (see scripts/samples/render-samples.mjs). In the dashboard these are
 * marked "Sample" and can all be removed with one click.
 *
 * Body format: paragraphs separated by blank lines, "## Heading" starts a section
 * (case studies list sections in a side menu), "- " starts a bullet, and
 * "{{image 2}}" places the project's 3rd image (0-based).
 */

export const DISCIPLINES = ["brand", "uiux", "poster", "illustration", "3d", "motion", "web"] as const;
export type Discipline = (typeof DISCIPLINES)[number];
export const LAYOUTS = ["project", "case"] as const;
export type Layout = (typeof LAYOUTS)[number];

/** Which service category a discipline belongs to (used for the order links). */
export const sampleCategorySlug = (d: Discipline) =>
  d === "uiux" ? "uiux" : d === "web" ? "web" : d === "motion" || d === "3d" ? "animation" : "branding";

type Img = [file: string, w: number, h: number, altEn: string, altFr: string];

export type SampleProject = {
  slug: string;
  layout: Layout;
  discipline: Discipline;
  titleEn: string; titleFr: string;
  summaryEn: string; summaryFr: string;
  bodyEn: string; bodyFr: string;
  roleEn: string; roleFr: string;
  client: string;
  projectDate: string;
  tools: string[];
  images: Img[];
};

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    slug: "ravinala-studio", layout: "project", discipline: "brand",
    titleEn: "Ravinala Studio", titleFr: "Ravinala Studio",
    summaryEn: "Visual identity for an architecture studio in Antananarivo, built around the fan of the traveller's palm.",
    summaryFr: "Identité visuelle d'un studio d'architecture à Antananarivo, construite autour de l'éventail de l'arbre du voyageur.",
    bodyEn: "The studio wanted a mark that felt local without being folkloric. Six identical leaves fanned from one point give a symbol that reads as a palm, a sunrise and a floor plan at once.\n\nThe serif wordmark brings warmth, while a monospaced secondary type handles plans, signage and stationery.\n\n{{image 1}}\n\n{{image 2}}",
    bodyFr: "Le studio voulait un symbole ancré localement sans tomber dans le folklore. Six feuilles identiques déployées depuis un même point forment un signe qui évoque à la fois un palmier, un lever de soleil et un plan.\n\nLe logotype à empattements apporte de la chaleur, tandis qu'une typographie à chasse fixe prend en charge les plans, la signalétique et la papeterie.\n\n{{image 1}}\n\n{{image 2}}",
    roleEn: "Brand identity, signage", roleFr: "Identité de marque, signalétique",
    client: "Ravinala Studio (sample)", projectDate: "2025-11-01",
    tools: ["Illustrator", "InDesign", "Photoshop"],
    images: [
      ["ravinala-1", 1600, 1100, "Ravinala logo on a sand background", "Logo Ravinala sur fond sable"],
      ["ravinala-2", 1600, 1600, "Wall sign with the Ravinala mark", "Enseigne murale avec le symbole Ravinala"],
      ["ravinala-3", 1600, 1100, "Business cards and letterhead", "Cartes de visite et papier à en-tête"],
    ],
  },
  {
    slug: "tsiry-fest-speakers", layout: "project", discipline: "poster",
    titleEn: "Tsiry Fest speaker series", titleFr: "Tsiry Fest, série intervenants",
    summaryEn: "Speaker announcement posters for a three-day music and culture festival.",
    summaryFr: "Affiches d'annonce des intervenants d'un festival de musique et de culture de trois jours.",
    bodyEn: "Each speaker gets a bold name label, a warm gradient halo and a simple portrait silhouette, so the series stays consistent across more than twenty announcements.\n\n{{image 1}}",
    bodyFr: "Chaque intervenant reçoit une étiquette forte avec son nom, un halo en dégradé chaud et une silhouette simplifiée, pour garder une série cohérente sur plus de vingt annonces.\n\n{{image 1}}",
    roleEn: "Poster design, art direction", roleFr: "Design d'affiches, direction artistique",
    client: "Tsiry Fest (sample)", projectDate: "2026-04-01",
    tools: ["Illustrator", "Photoshop"],
    images: [
      ["tsiry-1", 1400, 1400, "Keynote speaker poster", "Affiche de l'intervenant principal"],
      ["tsiry-2", 1400, 1980, "Festival line-up poster in lime", "Affiche du programme du festival en vert citron"],
    ],
  },
  {
    slug: "kintana-night-market", layout: "project", discipline: "illustration",
    titleEn: "Kintana night market", titleFr: "Marché de nuit Kintana",
    summaryEn: "An illustration set for a monthly night market: lanterns, stalls and stars over the highlands.",
    summaryFr: "Une série d'illustrations pour un marché de nuit mensuel : lanternes, étals et étoiles sur les Hautes Terres.",
    bodyEn: "Thick outlines and a two-colour palette keep the drawings readable on small stickers and on large banners alike.\n\n{{image 1}}",
    bodyFr: "Des contours épais et une palette de deux couleurs gardent les dessins lisibles, aussi bien sur de petits autocollants que sur de grandes banderoles.\n\n{{image 1}}",
    roleEn: "Illustration", roleFr: "Illustration",
    client: "Kintana Market (sample)", projectDate: "2026-02-01",
    tools: ["Procreate", "Illustrator"],
    images: [
      ["kintana-1", 1200, 1500, "Lantern stall illustration", "Illustration d'un étal à lanterne"],
      ["kintana-2", 1600, 1100, "Night landscape with traveller's palms", "Paysage nocturne avec arbres du voyageur"],
    ],
  },
  {
    slug: "vanilla-coast", layout: "project", discipline: "brand",
    titleEn: "Vanilla Coast", titleFr: "Vanilla Coast",
    summaryEn: "Brand and packaging for a cooperative of vanilla growers from the SAVA region.",
    summaryFr: "Marque et packaging pour une coopérative de producteurs de vanille de la région SAVA.",
    bodyEn: "The vanilla flower is reduced to four strokes and a dot, easy to stamp, print and embroider. Three colourways separate pods, extract and powder on the shelf.\n\n{{image 1}}",
    bodyFr: "La fleur de vanille est réduite à quatre traits et un point, facile à tamponner, imprimer et broder. Trois déclinaisons de couleurs distinguent les gousses, l'extrait et la poudre en rayon.\n\n{{image 1}}",
    roleEn: "Brand identity, packaging", roleFr: "Identité de marque, packaging",
    client: "Vanilla Coast cooperative (sample)", projectDate: "2025-09-01",
    tools: ["Illustrator", "Dimension"],
    images: [
      ["vanilla-1", 1400, 1400, "Sticker sheet with the Vanilla Coast logo", "Planche d'autocollants avec le logo Vanilla Coast"],
      ["vanilla-2", 1600, 1100, "Three packaging jars", "Trois pots de la gamme"],
    ],
  },
  {
    slug: "antsiva-travel", layout: "project", discipline: "web",
    titleEn: "Top destinations, travel site", titleFr: "Destinations phares, site de voyage",
    summaryEn: "Website and mobile booking flow for a local travel agency.",
    summaryFr: "Site web et parcours de réservation mobile pour une agence de voyage locale.",
    bodyEn: "Large destination cards lead the page, and a three-step booking flow replaces the old eight-step form.\n\n{{image 1}}",
    bodyFr: "De grandes cartes de destinations ouvrent la page, et un parcours de réservation en trois étapes remplace l'ancien formulaire en huit étapes.\n\n{{image 1}}",
    roleEn: "UI design, web development", roleFr: "Design d'interface, développement web",
    client: "Antsiva Travel (sample)", projectDate: "2026-01-01",
    tools: ["Figma", "Next.js", "Framer Motion"],
    images: [
      ["antsiva-1", 1600, 1067, "Homepage on a laptop", "Page d'accueil sur un ordinateur portable"],
      ["antsiva-2", 1600, 1200, "Mobile destination list", "Liste des destinations sur mobile"],
    ],
  },
  {
    slug: "zebu-run-10k", layout: "project", discipline: "poster",
    titleEn: "Zébu Run 10K", titleFr: "Zébu Run 10K",
    summaryEn: "Poster for a charity city run around Lake Anosy.",
    summaryFr: "Affiche d'une course solidaire en ville autour du lac Anosy.",
    bodyEn: "A single electric blue, a playful zebu and very large type: the poster had to work from across the street.",
    bodyFr: "Un seul bleu électrique, un zébu ludique et une typographie très grande : l'affiche devait se lire depuis l'autre côté de la rue.",
    roleEn: "Poster design", roleFr: "Design d'affiche",
    client: "Zébu Run (sample)", projectDate: "2026-06-01",
    tools: ["Illustrator"],
    images: [["zebu-1", 1200, 1700, "Zébu Run poster", "Affiche Zébu Run"]],
  },
  {
    slug: "isalo-lodge-booking", layout: "project", discipline: "uiux",
    titleEn: "Isalo Lodge booking", titleFr: "Réservation Isalo Lodge",
    summaryEn: "Room selection and date picker for a lodge near Isalo National Park.",
    summaryFr: "Choix des chambres et sélecteur de dates pour un lodge proche du parc national de l'Isalo.",
    bodyEn: "Guests compare three room types side by side, then pick dates on a calendar that shows the total before they continue.\n\n{{image 1}}",
    bodyFr: "Les voyageurs comparent trois types de chambres côte à côte, puis choisissent leurs dates sur un calendrier qui affiche le total avant de continuer.\n\n{{image 1}}",
    roleEn: "UI/UX design", roleFr: "Design UI/UX",
    client: "Isalo Lodge (sample)", projectDate: "2025-12-01",
    tools: ["Figma"],
    images: [
      ["isalo-1", 1600, 1067, "Room comparison cards", "Cartes de comparaison des chambres"],
      ["isalo-2", 1600, 1100, "Date picker screen", "Écran de sélection des dates"],
    ],
  },
  {
    slug: "baobab-coffee", layout: "project", discipline: "brand",
    titleEn: "Baobab Coffee cup", titleFr: "Gobelet Baobab Coffee",
    summaryEn: "Identity and cups for a coffee bar serving highland roasts.",
    summaryFr: "Identité et gobelets pour un bar à café qui sert des torréfactions des Hautes Terres.",
    bodyEn: "The baobab silhouette doubles as a coffee drip. Green and terracotta come from the soil and the trees of the west coast.\n\n{{image 1}}",
    bodyFr: "La silhouette du baobab rappelle aussi une goutte de café. Le vert et la terre cuite viennent du sol et des arbres de la côte ouest.\n\n{{image 1}}",
    roleEn: "Brand identity, packaging", roleFr: "Identité de marque, packaging",
    client: "Baobab Coffee (sample)", projectDate: "2025-08-01",
    tools: ["Illustrator", "Photoshop"],
    images: [
      ["baobab-1", 1600, 1067, "Coffee cup under the machine", "Gobelet sous la machine à café"],
      ["baobab-2", 1600, 1600, "Coffee bag and cup", "Sachet de café et gobelet"],
    ],
  },
  {
    slug: "lemur-lab", layout: "project", discipline: "3d",
    titleEn: "Lemur Lab", titleFr: "Lemur Lab",
    summaryEn: "A 3D mascot and shape study for a children's science club.",
    summaryFr: "Une mascotte 3D et une étude de formes pour un club de sciences pour enfants.",
    bodyEn: "Soft spheres and saturated colours make the mascot friendly on screens and stickers.\n\n{{image 1}}",
    bodyFr: "Des sphères douces et des couleurs saturées rendent la mascotte sympathique sur écran comme en autocollant.\n\n{{image 1}}",
    roleEn: "3D design", roleFr: "Design 3D",
    client: "Lemur Lab (sample)", projectDate: "2026-03-01",
    tools: ["Blender", "After Effects"],
    images: [
      ["lemur-1", 1400, 1400, "Lemur mascot made of spheres", "Mascotte lémurien faite de sphères"],
      ["lemur-2", 1600, 1100, "Shape study", "Étude de formes"],
    ],
  },
  {
    slug: "fanilo-pay", layout: "case", discipline: "uiux",
    titleEn: "Fanilo Pay wallet", titleFr: "Portefeuille Fanilo Pay",
    summaryEn: "A mobile wallet that makes sending money as simple as sending a message.",
    summaryFr: "Un portefeuille mobile qui rend l'envoi d'argent aussi simple que l'envoi d'un message.",
    bodyEn: `## Overview
Fanilo Pay is a mobile wallet for people who are paid in cash and pay bills in person. The goal was a calm app that people trust from the first screen.

{{image 1}}

## The problem
Interviews with 18 market traders and students showed three pain points:
- Fees were only shown at the very end of a transfer.
- Balances were hidden behind several taps.
- Error messages used banking terms few people understood.

## Approach
We moved the balance and the three most common actions to the top of the home screen, and showed fees before the amount is confirmed. Every message was rewritten in plain French and Malagasy.

## Design system
A small system keeps the app consistent: one ink colour, one lime accent, soft pastel categories and a single typeface in five sizes.

{{image 2}}

## Outcome
In a clickable prototype test, people completed a first transfer 40% faster than with the client's previous app, and every participant could say what the fee was before confirming.

## What I did
- Research interviews and journey maps
- Information architecture and wireframes
- Visual design and design system
- Prototype and usability testing`,
    bodyFr: `## Aperçu
Fanilo Pay est un portefeuille mobile pour les personnes payées en espèces qui règlent leurs factures au guichet. L'objectif : une application sereine, digne de confiance dès le premier écran.

{{image 1}}

## Le problème
Des entretiens avec 18 commerçants et étudiants ont révélé trois difficultés :
- Les frais n'apparaissaient qu'à la toute fin d'un transfert.
- Le solde était caché derrière plusieurs écrans.
- Les messages d'erreur utilisaient un jargon bancaire peu compris.

## Démarche
Le solde et les trois actions les plus fréquentes ont été placés en haut de l'accueil, et les frais sont affichés avant la confirmation du montant. Chaque message a été réécrit en français et en malgache simples.

## Système de design
Un petit système garde l'application cohérente : une couleur d'encre, un accent citron, des catégories pastel et une seule police en cinq tailles.

{{image 2}}

## Résultat
Lors d'un test sur prototype cliquable, les participants ont réalisé un premier transfert 40 % plus vite qu'avec l'ancienne application du client, et tous pouvaient citer les frais avant de confirmer.

## Mon rôle
- Entretiens et parcours utilisateurs
- Architecture de l'information et wireframes
- Design visuel et système de design
- Prototype et tests utilisateurs`,
    roleEn: "Product design, UX research", roleFr: "Product design, recherche UX",
    client: "Fanilo (sample)", projectDate: "2026-05-01",
    tools: ["Figma", "FigJam", "Maze"],
    images: [
      ["fanilo-1", 1600, 1067, "Wallet home screen on a phone", "Écran d'accueil du portefeuille sur un téléphone"],
      ["fanilo-2", 1600, 978, "Home, send and card screens", "Écrans accueil, envoi et carte"],
      ["fanilo-3", 1600, 978, "Colours, type and buttons", "Couleurs, typographie et boutons"],
    ],
  },
  {
    slug: "hira-sessions", layout: "project", discipline: "motion",
    titleEn: "Hira Sessions", titleFr: "Hira Sessions",
    summaryEn: "Motion identity and title sequence for a live music podcast.",
    summaryFr: "Identité animée et générique pour un podcast de musique en live.",
    bodyEn: "Red light streaks sweep across the frame and resolve into the title, in a six-second loop used for every episode.\n\n{{image 1}}",
    bodyFr: "Des traînées de lumière rouge balaient l'écran puis forment le titre, dans une boucle de six secondes utilisée pour chaque épisode.\n\n{{image 1}}",
    roleEn: "Motion design", roleFr: "Motion design",
    client: "Hira FM (sample)", projectDate: "2026-07-01",
    tools: ["After Effects", "Premiere Pro"],
    images: [
      ["hira-1", 1200, 1600, "Episode poster frame", "Image d'affiche d'un épisode"],
      ["hira-2", 1600, 978, "Storyboard of the title sequence", "Storyboard du générique"],
    ],
  },
  {
    slug: "mada-market-design-system", layout: "case", discipline: "uiux",
    titleEn: "Mada Market design system", titleFr: "Système de design Mada Market",
    summaryEn: "One system for a marketplace of buyers and sellers across Madagascar.",
    summaryFr: "Un seul système pour une place de marché d'acheteurs et de vendeurs à travers Madagascar.",
    bodyEn: `## Overview
Mada Market connects small sellers in every region with buyers in the cities. Its design system is the shared language behind every listing, basket and checkout on web and mobile.

## Anatomy of a product card
The product card is the most-viewed component. Each part maps to a named token so designers and developers talk about the same thing.

## Tokens
Tokens are organised in three layers: primitive values, semantic roles and component decisions. Changing a primitive updates every screen that uses it.

{{image 1}}

## Spacing and corners
A 4-point scale and four corner radii cover every layout in the product.

{{image 2}}

## Handoff
Components live in one Figma library and one code package with the same names, so a design review and a code review use the same vocabulary.

## Results
- 62 components documented with usage rules
- New screens designed in about half the time
- Colour contrast checked to WCAG AA for all text`,
    bodyFr: `## Aperçu
Mada Market relie les petits vendeurs de toutes les régions aux acheteurs des villes. Son système de design est le langage commun derrière chaque annonce, panier et paiement, sur le web comme sur mobile.

## Anatomie d'une carte produit
La carte produit est le composant le plus vu. Chaque élément correspond à un token nommé, pour que designers et développeurs parlent de la même chose.

## Tokens
Les tokens sont organisés en trois couches : valeurs primitives, rôles sémantiques et décisions de composants. Modifier une primitive met à jour chaque écran qui l'utilise.

{{image 1}}

## Espacements et arrondis
Une échelle de 4 points et quatre rayons d'arrondi couvrent toutes les mises en page du produit.

{{image 2}}

## Passation
Les composants vivent dans une bibliothèque Figma et un paquet de code portant les mêmes noms : une revue de design et une revue de code utilisent le même vocabulaire.

## Résultats
- 62 composants documentés avec leurs règles d'usage
- De nouveaux écrans conçus en deux fois moins de temps environ
- Contraste des couleurs vérifié au niveau WCAG AA pour tous les textes`,
    roleEn: "Design system, UI design", roleFr: "Système de design, design d'interface",
    client: "Mada Market (sample)", projectDate: "2026-08-01",
    tools: ["Figma", "Tokens Studio", "Storybook"],
    images: [
      ["mada-1", 1600, 1067, "Annotated product card", "Carte produit annotée"],
      ["mada-2", 1600, 978, "Three layers of tokens", "Les trois couches de tokens"],
      ["mada-3", 1600, 978, "Spacing scale and corner radii", "Échelle d'espacement et rayons d'arrondi"],
    ],
  },
];
