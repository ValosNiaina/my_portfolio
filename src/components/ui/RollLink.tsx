import Link from "next/link";
import type { ReactNode } from "react";

/** Text that rolls up to a copy of itself on hover. */
export function Roll({ children }: { children: ReactNode }) {
  return (
    <span className="roll">
      <span>{children}</span>
      <span aria-hidden>{children}</span>
    </span>
  );
}

export function RollLink({
  href,
  children,
  className = "",
  onClick,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const external = href.startsWith("http") || href.startsWith("mailto:");
  if (external)
    return (
      <a href={href} className={className} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
        <Roll>{children}</Roll>
      </a>
    );
  return (
    <Link href={href} className={className} onClick={onClick}>
      <Roll>{children}</Roll>
    </Link>
  );
}
