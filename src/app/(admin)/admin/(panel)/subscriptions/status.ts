export const SUB_STATUS_LABEL: Record<string, { label: string; tone: "muted" | "ok" | "warn" | "info" | "danger" }> = {
  requested: { label: "New request", tone: "info" },
  active: { label: "Active", tone: "ok" },
  paused: { label: "Paused", tone: "warn" },
  cancelled: { label: "Ended", tone: "muted" },
};
