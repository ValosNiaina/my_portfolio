export const QUOTE_STATUS: Record<string, { label: string; tone: "muted" | "info" | "ok" | "danger" }> = {
  draft: { label: "Draft", tone: "muted" },
  sent: { label: "Sent", tone: "info" },
  accepted: { label: "Accepted", tone: "ok" },
  refused: { label: "Refused", tone: "danger" },
};
