import * as si from "simple-icons";

type SimpleIcon = { path: string; title: string };
const lookup = (slug: string): SimpleIcon | undefined => {
  const key = "si" + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  return (si as unknown as Record<string, SimpleIcon>)[key];
};

/**
 * Monochrome tool logo (currentColor). Uses the Simple Icons set (CC0) when the
 * brand is available there, a custom uploaded image (URL) when provided, and
 * otherwise a typographic app tile with the tool's short code (e.g. "Ps").
 */
export function ToolIcon({ icon, name, className = "h-8 w-8" }: { icon: string; name: string; className?: string }) {
  if (/^(https?:)?\//.test(icon)) {
    return (
      <span
        aria-hidden
        className={`${className} inline-block bg-current`}
        style={{ mask: `url(${icon}) center/contain no-repeat`, WebkitMask: `url(${icon}) center/contain no-repeat` }}
      />
    );
  }
  const found = lookup(icon);
  if (found)
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        <path d={found.path} />
      </svg>
    );
  const code = (icon || name).slice(0, 2);
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="1.5" y="1.5" width="21" height="21" rx="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="currentColor" fontFamily="var(--font-display)">{code}</text>
    </svg>
  );
}
