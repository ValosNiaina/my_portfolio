/**
 * SERVICES & FIXED PRICES — edit prices here.
 * `price` is in the currency below, whole units (e.g. 450 = 450 EUR).
 */
export const currency = { code: "EUR", symbol: "€" };

export type Service = {
  id: string;
  name: string;
  price: number;
  delivery: string; // e.g. "5 days"
  description: string;
};

export type ServiceCategory = {
  id: string;
  number: string;
  title: string;
  summary: string;
  services: Service[];
};

export const categories: ServiceCategory[] = [
  {
    id: "branding",
    number: "01",
    title: "Graphic Design & Branding",
    summary: "Placeholder summary for branding and graphic design.",
    services: [
      { id: "logo-identity", name: "Logo & brand identity", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "visual-communication", name: "Visual communication", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "advertising", name: "Advertising design", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "infographics", name: "Infographics", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "editorial", name: "Editorial design", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "illustration", name: "Illustration", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "motion", name: "Motion design", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "graphic-other", name: "Other graphic design", price: 0, delivery: "— days", description: "Placeholder" },
    ],
  },
  {
    id: "uiux",
    number: "02",
    title: "UI/UX Design",
    summary: "Placeholder summary for UI/UX design.",
    services: [
      { id: "ux-research", name: "UX research", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "wireframes", name: "Wireframes", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "web-app-ui", name: "Website & mobile app interfaces", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "prototyping", name: "Prototyping", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "ui-design-system", name: "Design systems", price: 0, delivery: "— days", description: "Placeholder" },
    ],
  },
  {
    id: "figma",
    number: "03",
    title: "Figma Expertise",
    summary: "Placeholder summary for Figma services.",
    services: [
      { id: "auto-layout", name: "Auto Layout", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "components-variants", name: "Components & variants", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "figma-design-system", name: "Design systems", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "interactive-prototypes", name: "Interactive prototypes", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "dev-handoff", name: "Developer handoff", price: 0, delivery: "— days", description: "Placeholder" },
    ],
  },
  {
    id: "web",
    number: "04",
    title: "Web Development",
    summary: "Placeholder summary for web development.",
    services: [
      { id: "website", name: "Website development", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "landing-page", name: "Landing page", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "front-end", name: "Front-end development", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "react", name: "React development", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "wordpress", name: "WordPress website", price: 0, delivery: "— days", description: "Placeholder" },
      { id: "responsive", name: "Responsive website", price: 0, delivery: "— days", description: "Placeholder" },
    ],
  },
];

export const allServices = categories.flatMap((c) =>
  c.services.map((s) => ({ ...s, categoryId: c.id, categoryTitle: c.title })),
);

export const formatPrice = (n: number) =>
  `${currency.symbol}${n.toLocaleString("en-US")}`;
