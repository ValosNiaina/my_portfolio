export const ORDER_STATUSES = ["new", "in_progress", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const statusLabel = (s: string) => ({ new: "New", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" })[s] ?? s;
export const statusTone = (s: string) => (({ new: "ok", in_progress: "info", completed: "muted", cancelled: "danger" }) as const)[s as OrderStatus] ?? "muted";
