import type { ReactNode } from "react";

/** Standard section header: small index label + title row, shared by every section. */
export function SectionHead({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-6 md:grid-cols-12 md:gap-8 mb-14 md:mb-24">
      <p className="label md:col-span-3 pt-3">{label}</p>
      <div className="md:col-span-9">{children}</div>
    </div>
  );
}
