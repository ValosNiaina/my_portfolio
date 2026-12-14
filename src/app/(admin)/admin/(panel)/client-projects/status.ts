export const OVERALL: Record<string, { label: string; tone: "muted" | "ok" | "warn" | "info" | "danger" }> = {
  preparing: { label: "Preparing", tone: "muted" },
  in_review: { label: "Waiting for the client", tone: "info" },
  changes_requested: { label: "Changes requested", tone: "warn" },
  approved: { label: "Approved", tone: "ok" },
  closed: { label: "Closed", tone: "muted" },
};
export const DELIVERABLE: Record<string, { label: string; tone: "muted" | "ok" | "warn" | "info" | "danger" }> = {
  waiting: { label: "No version yet", tone: "muted" },
  in_review: { label: "Waiting for the client", tone: "info" },
  changes_requested: { label: "Changes requested", tone: "warn" },
  approved: { label: "Approved", tone: "ok" },
};
