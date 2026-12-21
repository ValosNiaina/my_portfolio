import {
  customType, pgTable, serial, text, integer, boolean, timestamp, jsonb, date, pgEnum, index, uniqueIndex, primaryKey, real,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ── Auth ─────────────────────────────────────────────── */

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Session id is the SHA-256 of the random cookie token, so a DB leak can't be replayed. */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  adminId: integer("admin_id").notNull().references(() => admins.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(), // ip or email
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
});

/* ── Key/value settings: profile, socials, availability, numbers, toolkit, site ── */

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ── Services ─────────────────────────────────────────── */

export const priceMode = pgEnum("price_mode", ["fixed", "from", "quote"]);

export const serviceCategories = pgTable("service_categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  sort: integer("sort").notNull().default(0),
  titleEn: text("title_en").notNull(),
  titleFr: text("title_fr").notNull(),
  summaryEn: text("summary_en").notNull().default(""),
  summaryFr: text("summary_fr").notNull().default(""),
  active: boolean("active").notNull().default(true),
  /** Optional "starting at" price shown for the whole category (international / Madagascar). null = lowest service price. */
  fromPrice: integer("from_price"),
  fromPriceMga: integer("from_price_mga"),
});

export const serviceSubcategories = pgTable("service_subcategories", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => serviceCategories.id, { onDelete: "cascade" }),
  sort: integer("sort").notNull().default(0),
  titleEn: text("title_en").notNull(),
  titleFr: text("title_fr").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  /** Optional "starting at" price shown next to the subcategory (international / Madagascar). */
  fromPrice: integer("from_price"),
  fromPriceMga: integer("from_price_mga"),
});

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => serviceCategories.id, { onDelete: "cascade" }),
  subcategoryId: integer("subcategory_id").references(() => serviceSubcategories.id, { onDelete: "set null" }),
  sort: integer("sort").notNull().default(0),
  nameEn: text("name_en").notNull(),
  nameFr: text("name_fr").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  /** Whole currency units. null = no price set yet → shown as "request a quote". */
  price: integer("price"),
  /** Madagascar price in Ariary, set independently (never converted). null = on quote in Madagascar. */
  priceMga: integer("price_mga"),
  priceMode: priceMode("price_mode").notNull().default("quote"),
  deliveryEn: text("delivery_en").notNull().default(""),
  deliveryFr: text("delivery_fr").notNull().default(""),
  active: boolean("active").notNull().default(true),
}, (t) => [index("services_category_idx").on(t.categoryId)]);

/* ── Projects ─────────────────────────────────────────── */

export type CaseSections = { objectives?: string; challenges?: string; process?: string; solution?: string };
/** value as typed ("+38 %", "2x", "1 200"), label per language, optional source (where the number comes from) */
export type CaseResult = { value: string; labelEn: string; labelFr: string; source: string };
/** Optional search/social texts for one project; empty = title and summary are used. */
export type ProjectSeo = { titleEn?: string; titleFr?: string; descriptionEn?: string; descriptionFr?: string };
export type CaseStudy = { en: CaseSections; fr: CaseSections; results: CaseResult[] };

export const projectStatus = pgEnum("project_status", ["draft", "published"]);

/** Portfolio categories: the filters of the public Work page, managed in the dashboard. */
export const projectCategories = pgTable("project_categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameFr: text("name_fr").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  /** optional emoji or short symbol shown before the name */
  icon: text("icon").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  /** false = filter hidden on the site; its projects stay published and appear under "All" */
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull(),
  status: projectStatus("status").notNull().default("draft"),
  sort: integer("sort").notNull().default(0),
  categoryId: integer("category_id").references(() => serviceCategories.id, { onDelete: "set null" }),
  titleEn: text("title_en").notNull(),
  titleFr: text("title_fr").notNull(),
  summaryEn: text("summary_en").notNull().default(""),
  summaryFr: text("summary_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  bodyFr: text("body_fr").notNull().default(""),
  roleEn: text("role_en").notNull().default(""),
  roleFr: text("role_fr").notNull().default(""),
  client: text("client").notNull().default(""),
  projectDate: date("project_date"),
  tools: jsonb("tools").$type<string[]>().notNull().default([]),
  links: jsonb("links").$type<{ label: string; url: string }[]>().notNull().default([]),
  /** "project" = image + info page, "case" = long case study with a side menu */
  layout: text("layout").notNull().default("project"),
  /** Portfolio category (Work filter). Every image of the project is shown under it. */
  projectCategoryId: integer("project_category_id").references(() => projectCategories.id, { onDelete: "set null" }),
  /** Example content shipped with the site; removable in one click from the dashboard */
  isSample: boolean("is_sample").notNull().default(false),
  /** Structured case study (shown with layout "case"): text sections per language + measured results */
  caseStudy: jsonb("case_study").$type<CaseStudy>().notNull().default({ en: {}, fr: {}, results: [] }),
  seo: jsonb("seo").$type<ProjectSeo>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("projects_slug_idx").on(t.slug)]);

export const projectImages = pgTable("project_images", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  key: text("key").notNull(),
  width: integer("width"),
  height: integer("height"),
  altEn: text("alt_en").notNull().default(""),
  altFr: text("alt_fr").notNull().default(""),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("project_images_project_idx").on(t.projectId)]);

/* ── Testimonials ─────────────────────────────────────── */

export const testimonials = pgTable("testimonials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  textEn: text("text_en").notNull().default(""),
  textFr: text("text_fr").notNull().default(""),
  photoUrl: text("photo_url"),
  photoKey: text("photo_key"),
  published: boolean("published").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ── FAQ ─────────────────────────────────────────────── */

/** Questions & answers written by the owner. Never seeded: the section stays hidden until one is published. */
export const faqs = pgTable("faqs", {
  id: serial("id").primaryKey(),
  questionEn: text("question_en").notNull().default(""),
  questionFr: text("question_fr").notNull().default(""),
  answerEn: text("answer_en").notNull().default(""),
  answerFr: text("answer_fr").notNull().default(""),
  categoryEn: text("category_en").notNull().default(""),
  categoryFr: text("category_fr").notNull().default(""),
  onHome: boolean("on_home").notNull().default(false),
  published: boolean("published").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("faqs_sort_idx").on(t.sort)]);

/* ── Trusted brands ───────────────────────────────────── */

/** Companies the owner has really worked with (or has permission to show). Never seeded. */
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull().default(""),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  altText: text("alt_text").notNull().default(""),
  /** optional collaboration date, "YYYY" or "YYYY-MM" */
  since: text("since").notNull().default(""),
  logoUrl: text("logo_url"),
  logoKey: text("logo_key"),
  logoWidth: integer("logo_width"),
  logoHeight: integer("logo_height"),
  /** dark logo on a transparent background: shown light in dark theme */
  invertDark: boolean("invert_dark").notNull().default(false),
  /** owner confirmed a real collaboration or permission to show the logo */
  permission: boolean("permission").notNull().default(false),
  published: boolean("published").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ── Orders ───────────────────────────────────────────── */

export const orderStatus = pgEnum("order_status", ["new", "in_progress", "completed", "cancelled"]);

/**
 * One ordered service, frozen at submission time. price = what the visitor was
 * charged (after any promotion), in the order's currency; originalPrice and
 * the promotion fields record the discount that applied.
 */
export type OrderLine = {
  id: number; nameEn: string; nameFr: string; price: number | null; priceMode: string;
  currency?: string; originalPrice?: number | null; discountPct?: number | null; promotionId?: number | null; promotionName?: string | null;
  /** USD orders: the EUR prices the USD amounts were converted from (after / before the promotion) */
  basePrice?: number | null; baseOriginalPrice?: number | null; baseCurrency?: string;
};
/** Exchange rate used when prices were shown converted (EUR → USD); null = no conversion. */
export type FxSnapshot = { baseCurrency: string; currency: string; rate: number; rateDate: string; provider: string; convertedAt: string; baseTotal?: number | null; baseAmount?: number | null };

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  ref: text("ref").notNull().unique(),
  status: orderStatus("status").notNull().default("new"),
  locale: text("locale").notNull().default("en"),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  company: text("company").notNull().default(""),
  categoryId: integer("category_id").references(() => serviceCategories.id, { onDelete: "set null" }),
  categoryTitle: text("category_title").notNull().default(""),
  items: jsonb("items").$type<OrderLine[]>().notNull().default([]),
  description: text("description").notNull(),
  specifications: text("specifications").notNull().default(""),
  deadline: date("deadline"),
  budget: text("budget").notNull().default(""),
  total: integer("total"),
  /** Currency and market the visitor saw when ordering (EUR/intl or MGA/mg), and whether prices were shown. */
  currency: text("currency").notNull().default("EUR"),
  market: text("market").notNull().default("intl"),
  pricesShown: boolean("prices_shown").notNull().default(true),
  fx: jsonb("fx").$type<FxSnapshot | null>(),
  emailSent: boolean("email_sent").notNull().default(false),
  /** Sales pipeline: new | contacted | in_discussion | converted | not_interested */
  leadStatus: text("lead_status").notNull().default("new"),
  /** Pseudonymous browser id, only when the visitor accepted analytics; links the lead to its activity. */
  visitorId: text("visitor_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("orders_status_idx").on(t.status)]);

/* ── Email templates ──────────────────────────────────── */

/**
 * Reusable emails in FR/EN with {variables}. `key` marks a template used
 * automatically by the site (e.g. "order_received"); those cannot be deleted.
 */
export const emailTemplates = pgTable("email_templates", {
  id: serial("id").primaryKey(),
  key: text("key").unique(),
  name: text("name").notNull(),
  subjectEn: text("subject_en").notNull().default(""),
  subjectFr: text("subject_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  bodyFr: text("body_fr").notNull().default(""),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Every email sent to a client or as a test: to whom, when, which template, and what Resend answered. */
export const emailLog = pgTable("email_log", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  toEmail: text("to_email").notNull(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  templateId: integer("template_id").references(() => emailTemplates.id, { onDelete: "set null" }),
  templateName: text("template_name").notNull().default(""),
  kind: text("kind").notNull().default("reply"), // reply | test | auto
  locale: text("locale").notNull().default("en"),
  subject: text("subject").notNull(),
  body: text("body").notNull().default(""),
  status: text("status").notNull(), // sent | failed | not_configured
  providerId: text("provider_id"),
  error: text("error"),
}, (t) => [index("email_log_order_idx").on(t.orderId), index("email_log_created_idx").on(t.createdAt)]);

/* ── Quotes ────────────────────────────────────────────── */

/**
 * Quotes (devis). Amounts are integers in minor units: cents for EUR (and other
 * 2-decimal currencies), whole Ariary for MGA. Totals are always computed on
 * the server from the lines. A sent quote is frozen; `linkVersion` changes
 * when it goes back to draft, which cancels links already sent.
 */
export const quotes = pgTable("quotes", {
  id: serial("id").primaryKey(),
  number: text("number").notNull().unique(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  status: text("status").notNull().default("draft"), // draft | sent | accepted | refused
  locale: text("locale").notNull().default("fr"),
  currency: text("currency").notNull().default("EUR"),
  /** copied from the request when its prices were converted (EUR → USD) */
  fx: jsonb("fx").$type<FxSnapshot | null>(),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").notNull().default(""),
  clientCompany: text("client_company").notNull().default(""),
  title: text("title").notNull().default(""),
  intro: text("intro").notNull().default(""),
  conditions: text("conditions").notNull().default(""),
  validUntil: date("valid_until").notNull(),
  discountPct: integer("discount_pct").notNull().default(0),
  subtotal: integer("subtotal").notNull().default(0),
  discount: integer("discount").notNull().default(0),
  total: integer("total").notNull().default(0),
  linkVersion: integer("link_version").notNull().default(1),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("quotes_order_idx").on(t.orderId), index("quotes_status_idx").on(t.status)]);

export const quoteLines = pgTable("quote_lines", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  sort: integer("sort").notNull().default(0),
  label: text("label").notNull(),
  details: text("details").notNull().default(""),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: integer("unit_price").notNull().default(0),
  discountPct: integer("discount_pct").notNull().default(0),
  total: integer("total").notNull().default(0),
  serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
}, (t) => [index("quote_lines_quote_idx").on(t.quoteId)]);

/**
 * Payments you received, recorded by hand (nothing is collected online).
 * Amounts in minor units of their own currency (cents, or whole Ariary); never converted.
 */
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  quoteId: integer("quote_id").references(() => quotes.id, { onDelete: "restrict" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  client: text("client").notNull().default(""),    // name as recorded (kept if the request is deleted)
  label: text("label").notNull().default(""),      // quote number / request ref / free text
  amount: integer("amount").notNull(),
  currency: text("currency").notNull(),
  paidOn: date("paid_on").notNull(),
  method: text("method").notNull(),                // bank_transfer | mobile_money | cash | paypal | card | other
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("payments_quote_idx").on(t.quoteId), index("payments_paid_on_idx").on(t.paidOn)]);

/**
 * Discovery calls booked on the public site. Times are stored in UTC; the slot
 * grid is computed in Madagascar time. The partial unique index makes a double
 * booking of the same start impossible; overlaps are also checked in a locked transaction.
 */
export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("pending"), // pending | confirmed | cancelled | done
  name: text("name").notNull(),
  email: text("email").notNull(),
  topic: text("topic").notNull().default(""),
  locale: text("locale").notNull().default("fr"),
  visitorTz: text("visitor_tz").notNull().default(""),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  note: text("note").notNull().default(""),            // private
  linkVersion: integer("link_version").notNull().default(1),
  cancelledBy: text("cancelled_by"),                    // client | owner
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("appointments_active_start_uq").on(t.startsAt).where(sql`${t.status} in ('pending', 'confirmed')`),
  index("appointments_starts_idx").on(t.startsAt),
]);

/**
 * Follow-up reminders for you (never sent to clients). due_on is a Madagascar date.
 * auto: key of an automatic suggestion (e.g. "quote-noreply:12"), unique so it is made once.
 */
export const reminders = pgTable("reminders", {
  id: serial("id").primaryKey(),
  dueOn: date("due_on").notNull(),
  note: text("note").notNull().default(""),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }),
  quoteId: integer("quote_id").references(() => quotes.id, { onDelete: "cascade" }),
  auto: text("auto").unique(),
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("reminders_due_idx").on(t.dueOn), index("reminders_order_idx").on(t.orderId)]);

/**
 * Media library: one row per stored file (images from every editor, plus PDFs and short videos
 * uploaded in the library). The file itself lives in the bucket; this is its catalogue entry.
 */
export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  url: text("url").notNull(),
  kind: text("kind").notNull(),                 // image | pdf | video
  mime: text("mime").notNull().default(""),
  bytes: integer("bytes"),
  width: integer("width"),
  height: integer("height"),
  name: text("name").notNull().default(""),     // original file name
  altEn: text("alt_en").notNull().default(""),
  altFr: text("alt_fr").notNull().default(""),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  folder: text("folder").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("media_kind_idx").on(t.kind), index("media_created_idx").on(t.createdAt)]);

/* ── Analytics (first-party, cookieless) ───────────────── */

/**
 * One row per page view. No IP address, cookie or personal data is stored:
 * `visitor` is a hash of (daily rotating secret + IP + user agent), so the same
 * person cannot be recognised from one day to the next.
 */
export const analyticsPageviews = pgTable("analytics_pageviews", {
  id: text("id").primaryKey(),                 // random UUID made by the browser for this view
  ts: timestamp("ts", { withTimezone: true }).defaultNow().notNull(),
  lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
  path: text("path").notNull(),
  visitor: text("visitor").notNull(),
  source: text("source").notNull(),            // search | social | referral | direct | internal
  referrer: text("referrer"),                  // referring host (external only)
  country: text("country"),                    // ISO-3166 alpha-2 from the hosting edge
  city: text("city"),                          // approximate, from the hosting edge (no IP kept)
  vid: text("vid"),                            // pseudonymous id, only with the visitor's consent
  device: text("device").notNull(),            // desktop | mobile | tablet
  browser: text("browser").notNull(),
  os: text("os").notNull(),
  engagedMs: integer("engaged_ms").notNull().default(0),
}, (t) => [
  index("analytics_ts_idx").on(t.ts),
  index("analytics_visitor_ts_idx").on(t.visitor, t.ts),
  index("analytics_last_seen_idx").on(t.lastSeen),
  index("analytics_vid_idx").on(t.vid),
]);

/** Interactions (CTA clicks, service interest), recorded only for visitors who accepted analytics. */
export const analyticsEvents = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).defaultNow().notNull(),
  vid: text("vid").notNull(),
  pageviewId: text("pageview_id"),
  type: text("type").notNull(),                // click | service_interest
  label: text("label").notNull(),
  target: text("target"),
  path: text("path").notNull(),
}, (t) => [index("analytics_events_vid_idx").on(t.vid, t.ts), index("analytics_events_ts_idx").on(t.ts)]);

/* ── Reactions (❤️ 👍 🔥 👏 💡) on the profile and on projects ── */

/**
 * One active reaction per visitor and per item (unique index). `visitor` is a
 * keyed hash of a random id kept in the visitor's browser: never shown publicly
 * and not linked to analytics. `ipHash` (keyed hash, no IP stored) is only used
 * to spot spam from one network and is cleared after 90 days.
 */
export const reactions = pgTable("reactions", {
  id: serial("id").primaryKey(),
  target: text("target").notNull(),            // "profile" | "project:<id>"
  visitor: text("visitor").notNull(),
  type: text("type").notNull(),                // love | like | fire | clap | creative
  ipHash: text("ip_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("reactions_target_visitor_idx").on(t.target, t.visitor),
  index("reactions_target_type_idx").on(t.target, t.type),
  index("reactions_ip_idx").on(t.ipHash),
  index("reactions_created_idx").on(t.createdAt),
]);

/** History of every reaction change, plus blocked attempts (spam signals). */
export const reactionEvents = pgTable("reaction_events", {
  id: serial("id").primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).defaultNow().notNull(),
  target: text("target").notNull(),
  visitor: text("visitor").notNull(),
  action: text("action").notNull(),            // add | change | remove | blocked | admin_remove
  type: text("type"),
  prevType: text("prev_type"),
  ipHash: text("ip_hash"),
  reason: text("reason"),                      // for blocked: rate | network | invalid
}, (t) => [
  index("reaction_events_ts_idx").on(t.ts),
  index("reaction_events_target_ts_idx").on(t.target, t.ts),
  index("reaction_events_ip_ts_idx").on(t.ipHash, t.ts),
]);

/* ── Promotions ───────────────────────────────────────── */

/**
 * A percentage discount over a period. state: draft (not live), on (live
 * between startsAt and endsAt), off (disabled). Scheduled / active / expired
 * are worked out from the dates at request time, so nothing has to run when a
 * promotion starts or ends.
 */
export const promotions = pgTable("promotions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  discountPct: integer("discount_pct").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  /** all | mg | intl */
  market: text("market").notNull().default("all"),
  allServices: boolean("all_services").notNull().default(false),
  serviceIds: jsonb("service_ids").$type<number[]>().notNull().default([]),
  subcategoryIds: jsonb("subcategory_ids").$type<number[]>().notNull().default([]),
  /** draft | on | off */
  state: text("state").notNull().default("draft"),
  /** higher wins when two live promotions cover the same service and market */
  priority: integer("priority").notNull().default(0),
  showEndDate: boolean("show_end_date").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ── Dashboard notifications ──────────────────────────── */

/**
 * One row per real event (a new order, a new contact message, an email that
 * could not be sent). The text is built in the dashboard from type + data, so
 * it follows the dashboard language. Linked to the order so deleting the order
 * removes its notifications.
 */
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  /** order | message | mail_failed */
  type: text("type").notNull(),
  data: jsonb("data").$type<Record<string, string | number | null>>().notNull().default({}),
  /** internal dashboard path only (always starts with /admin) */
  href: text("href").notNull().default("/admin/notifications"),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("notifications_created_idx").on(t.createdAt),
  index("notifications_unread_idx").on(t.readAt),
  index("notifications_order_idx").on(t.orderId),
]);

/* ── Activity log (who changed what in the dashboard) ─── */

/**
 * Append-only: the dashboard can read it but never edit or delete it.
 * No passwords, tokens or full IP addresses are stored (IP = keyed hash).
 * Rows older than 12 months are removed automatically.
 */
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  ts: timestamp("ts", { withTimezone: true }).defaultNow().notNull(),
  /** email of the signed-in admin; empty for a failed sign-in (the typed email is not stored) */
  actor: text("actor").notNull().default(""),
  /** e.g. projects, services, settings, auth */
  module: text("module").notNull(),
  /** e.g. create, update, delete, publish, sign_in, sign_in_failed */
  action: text("action").notNull(),
  entityId: text("entity_id"),
  /** human label of the item (project title, service name…) */
  target: text("target").notNull().default(""),
  /** before/after of the fields that changed, for important edits */
  changes: jsonb("changes").$type<{ field: string; from: unknown; to: unknown }[]>(),
  ipHash: text("ip_hash"),
}, (t) => [
  index("audit_log_ts_idx").on(t.ts),
  index("audit_log_module_ts_idx").on(t.module, t.ts),
]);

/* ── Backups ──────────────────────────────────────────── */

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/**
 * Gzipped JSON export of the content tables (see src/lib/backup.ts), kept in
 * the database (never in the public image bucket). kind: auto | manual |
 * before_restore | uploaded. The 30 most recent are kept.
 */
export const backups = pgTable("backups", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  kind: text("kind").notNull(),
  /** ok | failed */
  status: text("status").notNull().default("ok"),
  sizeBytes: integer("size_bytes").notNull().default(0),
  /** rows per table, shown in the list and the restore preview */
  counts: jsonb("counts").$type<Record<string, number>>().notNull().default({}),
  error: text("error"),
  createdBy: text("created_by").notNull().default(""),
  data: bytea("data"),
}, (t) => [index("backups_created_idx").on(t.createdAt)]);

/**
 * Images removed in the dashboard are only really deleted after 30 days, so a
 * restored backup still finds its pictures. Purged by the daily job, unless a
 * restore put the image back in use.
 */
export const fileTrash = pgTable("file_trash", {
  key: text("key").primaryKey(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * CV / portfolio PDF downloads, counted per document, language and day.
 * Nothing about the visitor is stored: no IP, no browser, no cookie.
 */
export const downloadCounts = pgTable("download_counts", {
  doc: text("doc").notNull(),   // cv | portfolio
  lang: text("lang").notNull(), // en | fr
  day: date("day", { mode: "string" }).notNull(),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.doc, t.lang, t.day] })]);

/**
 * Client review space (feedback & approval). Separate from the public
 * portfolio projects. The client opens a private link: only the SHA-256 of
 * its token is stored, with an expiry; a new link replaces the old one.
 */
export const clientProjects = pgTable("client_projects", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  clientName: text("client_name").notNull().default(""),
  clientEmail: text("client_email").notNull().default(""),
  lang: text("lang").notNull().default("en"), // en | fr
  intro: text("intro").notNull().default(""),
  /** active | closed (closed = the link shows everything read-only) */
  status: text("status").notNull().default("active"),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  quoteId: integer("quote_id").references(() => quotes.id, { onDelete: "set null" }),
  tokenHash: text("token_hash").unique(),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  linkCreatedAt: timestamp("link_created_at", { withTimezone: true }),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  /** comments and decisions from the client not yet seen in the dashboard */
  unseen: integer("unseen").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const deliverables = pgTable("deliverables", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => clientProjects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  /** waiting (no version yet) | in_review | changes_requested | approved */
  status: text("status").notNull().default("waiting"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("deliverables_project_idx").on(t.projectId)]);

export const deliverableVersions = pgTable("deliverable_versions", {
  id: serial("id").primaryKey(),
  deliverableId: integer("deliverable_id").notNull().references(() => deliverables.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  fileKey: text("file_key").notNull(),
  fileUrl: text("file_url").notNull(),
  kind: text("kind").notNull(), // image | pdf | video
  mime: text("mime").notNull().default(""),
  bytes: integer("bytes").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  name: text("name").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("deliverable_versions_num_idx").on(t.deliverableId, t.number)]);

export const clientComments = pgTable("client_comments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => clientProjects.id, { onDelete: "cascade" }),
  deliverableId: integer("deliverable_id").notNull().references(() => deliverables.id, { onDelete: "cascade" }),
  versionId: integer("version_id").references(() => deliverableVersions.id, { onDelete: "cascade" }),
  /** client | owner */
  author: text("author").notNull(),
  authorName: text("author_name").notNull().default(""),
  body: text("body").notNull(),
  /** pin on an image, 0..1 from the top-left corner */
  x: real("x"),
  y: real("y"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("client_comments_deliverable_idx").on(t.deliverableId)]);

/** Each "Approve" / "Request changes" from the client: who (name typed), when, which version. Never edited. */
export const approvals = pgTable("approvals", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => clientProjects.id, { onDelete: "cascade" }),
  deliverableId: integer("deliverable_id").notNull().references(() => deliverables.id, { onDelete: "cascade" }),
  versionId: integer("version_id").notNull().references(() => deliverableVersions.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  /** approved | changes_requested */
  decision: text("decision").notNull(),
  name: text("name").notNull(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Design subscription plans (e.g. "X requests per month"). Prices are entered
 * by the owner per market, in whole units like services: price = international
 * (site currency), priceMga = Madagascar. Never converted; empty = on request.
 */
export const plans = pgTable("plans", {
  id: serial("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameFr: text("name_fr").notNull().default(""),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
  /** one feature per line */
  featuresEn: text("features_en").notNull().default(""),
  featuresFr: text("features_fr").notNull().default(""),
  /** requests included per month; null = not counted */
  requestsPerMonth: integer("requests_per_month"),
  price: integer("price"),
  priceMga: integer("price_mga"),
  active: boolean("active").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * A client's subscription. Starts as a request from the site; the owner
 * activates it once the first payment is agreed. Payment is tracked by hand.
 * status: requested | active | paused | cancelled
 */
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id").notNull().references(() => plans.id, { onDelete: "restrict" }),
  planName: text("plan_name").notNull(), // as it was when subscribing
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").notNull(),
  company: text("company").notNull().default(""),
  message: text("message").notNull().default(""),
  locale: text("locale").notNull().default("en"),
  market: text("market").notNull().default("intl"),
  currency: text("currency").notNull(),
  /** monthly price in minor units, decided on the server from the plan (null = on quote, set by the owner) */
  amount: integer("amount"),
  requestsPerMonth: integer("requests_per_month"),
  fx: jsonb("fx").$type<FxSnapshot | null>(),
  status: text("status").notNull().default("requested"),
  startedOn: date("started_on"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("subscriptions_status_idx").on(t.status)]);

/** One month of a subscription: dates, amount due, requests used, and the payment that settled it. */
export const subscriptionPeriods = pgTable("subscription_periods", {
  id: serial("id").primaryKey(),
  subscriptionId: integer("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(), // last day included
  amount: integer("amount"),
  currency: text("currency").notNull(),
  requestsUsed: integer("requests_used").notNull().default(0),
  paymentId: integer("payment_id").references(() => payments.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("subscription_periods_start_idx").on(t.subscriptionId, t.startsOn)]);
