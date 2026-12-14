import { z } from "zod";

const today = () => new Date().toISOString().slice(0, 10);

/** Shared by the order form (client) and /api/orders (server). Messages are error codes, translated in the UI. */
export const orderSchema = z.object({
  categoryId: z.number().int().positive({ message: "required" }),
  serviceIds: z.array(z.number().int().positive()).min(1, { message: "service" }).max(30),
  description: z.string().trim().min(20, { message: "min:20" }).max(5000),
  specifications: z.string().trim().max(5000).default(""),
  deadline: z.string().trim().default("").refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v > today()), { message: "date" }),
  budget: z.string().trim().max(200).default(""),
  name: z.string().trim().min(2, { message: "required" }).max(120),
  email: z.string().trim().email({ message: "email" }).max(200),
  phone: z.string().trim().max(40).default(""),
  company: z.string().trim().max(160).default(""),
  locale: z.enum(["en", "fr"]).default("en"),
  website: z.string().max(0).default(""), // honeypot
  // pseudonymous analytics id, sent only when the visitor accepted analytics
  visitorId: z.string().uuid().optional().catch(undefined),
});
export type OrderInput = z.input<typeof orderSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, { message: "required" }).max(120),
  email: z.string().trim().email({ message: "email" }).max(200),
  message: z.string().trim().min(10, { message: "min:10" }).max(5000),
  locale: z.enum(["en", "fr"]).default("en"),
  website: z.string().max(0).default(""),
});

export const subscribeSchema = z.object({
  planId: z.number().int().positive(),
  name: z.string().trim().min(2, { message: "required" }).max(120),
  email: z.string().trim().email({ message: "email" }).max(200),
  company: z.string().trim().max(160).default(""),
  message: z.string().trim().max(2000).default(""),
  locale: z.enum(["en", "fr"]).default("en"),
  website: z.string().max(0).default(""),
});

/** zod issues → { field: code } */
export function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Call booking (public form). The slot is re-checked on the server; the visitor's time zone is only used for display. */
export const bookingSchema = z.object({
  slot: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/, { message: "slot" }),
  name: z.string().trim().min(2, { message: "required" }).max(120),
  email: z.string().trim().email({ message: "email" }).max(200),
  topic: z.string().trim().max(1000).default(""),
  locale: z.enum(["en", "fr"]).default("en"),
  tz: z.string().max(64).default(""),
  website: z.string().max(500).default(""), // honeypot: filled by robots only
});
