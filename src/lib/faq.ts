import type { Locale } from "@/i18n/config";

type Row = { id: number; questionEn: string; questionFr: string; answerEn: string; answerFr: string; categoryEn: string; categoryFr: string };
export type FaqItem = { id: number; question: string; answer: string; category: string };
export type FaqGroup = { category: string; items: FaqItem[] };

/**
 * One language per question: the visitor's language when its question and
 * answer are both written, otherwise the other language (question and answer never mixed).
 */
export function localizeFaqs(rows: Row[], locale: Locale): FaqItem[] {
  return rows.flatMap((r) => {
    const fr = { question: r.questionFr, answer: r.answerFr };
    const en = { question: r.questionEn, answer: r.answerEn };
    const order = locale === "fr" ? [fr, en] : [en, fr];
    const pick = order.find((x) => x.question && x.answer);
    // The category follows the page language, so a question written in one language still joins its group.
    const category = locale === "fr" ? r.categoryFr || r.categoryEn : r.categoryEn || r.categoryFr;
    return pick ? [{ id: r.id, ...pick, category }] : [];
  });
}

/** Groups by category, in the order the categories first appear. Uncategorised questions form one group with an empty name. */
export function groupFaqs(items: FaqItem[]): FaqGroup[] {
  const map = new Map<string, FaqItem[]>();
  for (const it of items) {
    const k = it.category.trim();
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(it);
  }
  return [...map].map(([category, list]) => ({ category, items: list }));
}

/** schema.org FAQPage, safe to put in a <script> tag (no "<" left unescaped). */
export function faqJsonLd(items: FaqItem[]) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.question, acceptedAnswer: { "@type": "Answer", text: i.answer } })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
