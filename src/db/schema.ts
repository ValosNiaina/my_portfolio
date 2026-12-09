import {
  pgTable, serial, text, integer, boolean, timestamp, jsonb, date, pgEnum, index, uniqueIndex,
} from "drizzle-orm/pg-core";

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
});

export const serviceSubcategories = pgTable("service_subcategories", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => serviceCategories.id, { onDelete: "cascade" }),
  sort: integer("sort").notNull().default(0),
  titleEn: text("title_en").notNull(),
  titleFr: text("title_fr").notNull(),
  descriptionEn: text("description_en").notNull().default(""),
  descriptionFr: text("description_fr").notNull().default(""),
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
  priceMode: priceMode("price_mode").notNull().default("quote"),
  deliveryEn: text("delivery_en").notNull().default(""),
  deliveryFr: text("delivery_fr").notNull().default(""),
  active: boolean("active").notNull().default(true),
}, (t) => [index("services_category_idx").on(t.categoryId)]);

/* ── Projects ─────────────────────────────────────────── */

export const projectStatus = pgEnum("project_status", ["draft", "published"]);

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
  /** Work filter: brand, uiux, poster, illustration, 3d, motion, web */
  discipline: text("discipline").notNull().default("brand"),
  /** Example content shipped with the site; removable in one click from the dashboard */
  isSample: boolean("is_sample").notNull().default(false),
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

/* ── Orders ───────────────────────────────────────────── */

export const orderStatus = pgEnum("order_status", ["new", "in_progress", "completed", "cancelled"]);

export type OrderLine = { id: number; nameEn: string; nameFr: string; price: number | null; priceMode: string };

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
  emailSent: boolean("email_sent").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("orders_status_idx").on(t.status)]);
