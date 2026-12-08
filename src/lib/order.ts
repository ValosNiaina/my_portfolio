import { z } from "zod";
import { allServices } from "@/content/services";

export const orderSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  company: z.string().trim().max(120).optional().default(""),
  serviceIds: z.array(z.string()).min(1).max(30),
  budgetNote: z.string().trim().max(200).optional().default(""),
  deadline: z.string().trim().max(60).optional().default(""),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(0).optional().default(""), // honeypot
});

export type OrderInput = z.input<typeof orderSchema>;

/** Prices are always recomputed on the server from services.ts. */
export function priceOrder(ids: string[]) {
  const items = ids
    .map((id) => allServices.find((s) => s.id === id))
    .filter((s): s is (typeof allServices)[number] => Boolean(s));
  const total = items.reduce((sum, s) => sum + s.price, 0);
  return { items, total };
}
