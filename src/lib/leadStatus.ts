export const LEAD_STATUSES = ["new", "contacted", "in_discussion", "converted", "not_interested"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const leadLabel = (s: string) =>
  ({ new: "New", contacted: "Contacted", in_discussion: "In discussion", converted: "Converted", not_interested: "Not interested" })[s] ?? s;
export const leadTone = (s: string) =>
  (({ new: "ok", contacted: "info", in_discussion: "warn", converted: "muted", not_interested: "danger" }) as const)[s as LeadStatus] ?? "muted";
