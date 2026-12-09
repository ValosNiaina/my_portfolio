import { Fragment } from "react";

/** Renders "*word*" segments in the accent colour (text colour only, no background). */
export function Accent({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("*") && p.endsWith("*") ? (
          <span key={i} className="accent">{p.slice(1, -1)}</span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export const plain = (t: string) => t.replace(/\*/g, "");
