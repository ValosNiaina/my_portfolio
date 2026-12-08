/**
 * ─────────────────────────────────────────────────────────────
 *  ALL PERSONAL CONTENT LIVES HERE.
 *  Edit this file to change your name, bio, numbers, toolkit,
 *  testimonials, availability and social links.
 *  Service names and prices live in ./services.ts
 * ─────────────────────────────────────────────────────────────
 */

export const site = {
  name: "Your Name",
  shortName: "YN",
  role: "Designer & Front-end Developer",
  location: "City, Country",
  email: "hello@example.com",
  url: "https://example.com",

  nav: [
    { label: "Work", href: "/work" },
    { label: "Services", href: "/services" },
    { label: "About", href: "/#about" },
    { label: "Contact", href: "/contact" },
  ],

  socials: [
    { label: "Behance", href: "https://behance.net/" },
    { label: "Dribbble", href: "https://dribbble.com/" },
    { label: "LinkedIn", href: "https://linkedin.com/" },
    { label: "Instagram", href: "https://instagram.com/" },
  ],

  hero: {
    eyebrow: "Designer · Developer",
    title: ["Designing brands", "and building", "digital products."],
    intro:
      "Placeholder intro. One or two sentences about what you do and who you do it for.",
  },

  /** Selected work. Put images in /public/images/work and set `image`. */
  projects: [
    { slug: "project-one", title: "Project One", category: "Brand identity", year: "2026", color: "#d9ff3f", image: "" },
    { slug: "project-two", title: "Project Two", category: "UI/UX · Mobile app", year: "2026", color: "#ff6b3d", image: "" },
    { slug: "project-three", title: "Project Three", category: "Web development", year: "2025", color: "#7c9cff", image: "" },
    { slug: "project-four", title: "Project Four", category: "Editorial design", year: "2025", color: "#f2e8d5", image: "" },
  ],

  about: {
    heading: "About me",
    paragraphs: [
      "Placeholder bio paragraph one. Who you are, where you are based and how you started.",
      "Placeholder bio paragraph two. What you care about in design and code.",
    ],
    portrait: "/images/portrait.jpg", // put your photo in /public/images
  },

  process: [
    { step: "01", title: "Discover", text: "Placeholder: briefing, research and goals." },
    { step: "02", title: "Define", text: "Placeholder: strategy, structure and scope." },
    { step: "03", title: "Design", text: "Placeholder: concepts, iterations and systems." },
    { step: "04", title: "Deliver", text: "Placeholder: build, handoff and launch." },
  ],

  toolkit: [
    { group: "Design", items: ["Figma", "Illustrator", "Photoshop", "InDesign"] },
    { group: "Motion", items: ["After Effects", "Framer Motion"] },
    { group: "Development", items: ["React", "Next.js", "WordPress", "TypeScript"] },
  ],

  numbers: [
    { value: 0, suffix: "+", label: "Projects delivered" },
    { value: 0, suffix: "+", label: "Happy clients" },
    { value: 0, suffix: "", label: "Years of experience" },
    { value: 0, suffix: "%", label: "Repeat clients" },
  ],

  availability: {
    available: true,
    label: "Currently available for new projects",
    detail: "Placeholder: booking from Month YYYY.",
  },

  testimonials: [
    { quote: "Placeholder testimonial.", name: "Client Name", role: "Role, Company" },
    { quote: "Placeholder testimonial.", name: "Client Name", role: "Role, Company" },
    { quote: "Placeholder testimonial.", name: "Client Name", role: "Role, Company" },
  ],

  cta: {
    heading: ["Have a project", "in mind?"],
    button: "Start a project",
    href: "/services",
  },
} as const;

export type Site = typeof site;
