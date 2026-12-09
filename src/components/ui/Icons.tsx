import { siUpwork, siWhatsapp } from "simple-icons";

type P = { className?: string; title?: string };
const Svg = ({ d, className = "h-[18px] w-[18px]", title }: P & { d: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
    {title && <title>{title}</title>}
    <path d={d} />
  </svg>
);

export const UpworkIcon = (p: P) => <Svg d={siUpwork.path} {...p} />;
export const WhatsappIcon = (p: P) => <Svg d={siWhatsapp.path} {...p} />;
/** Simple "in" mark drawn for this site (monochrome). */
export const LinkedinIcon = (p: P) => (
  <Svg {...p} d="M3 3h18a0 0 0 0 1 0 0v18H3V3zm4.2 6.8H5v8.4h2.2V9.8zM6.1 5.8a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm4 4v8.4h2.2v-4.4c0-1.2.4-2.2 1.7-2.2 1.2 0 1.4 1 1.4 2.1v4.5h2.2v-4.9c0-2.4-.6-3.7-3-3.7-1.2 0-2 .6-2.3 1.2v-1H10.1z" />
);
export const SunIcon = ({ className = "h-[18px] w-[18px]" }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>
);
export const MoonIcon = ({ className = "h-[18px] w-[18px]" }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" />
  </svg>
);
