/**
 * Turns a project body into sections and blocks.
 *   "## Title"     starts a section (case studies list them in a side menu)
 *   "- item"       bullet list
 *   "{{image 2}}"  the project's 3rd image (0-based)
 *   blank line     paragraph break
 */
export type Block = { type: "p"; text: string } | { type: "ul"; items: string[] } | { type: "img"; index: number };
export type BodySection = { id: string; title: string | null; blocks: Block[] };

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

export function parseBody(text: string): BodySection[] {
  const sections: BodySection[] = [];
  let cur: BodySection = { id: "intro", title: null, blocks: [] };
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) cur.blocks.push({ type: "p", text: para.join(" ") });
    if (list.length) cur.blocks.push({ type: "ul", items: list });
    para = [];
    list = [];
  };
  const used = new Set<string>();
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    const h = /^##\s+(.+)$/.exec(line);
    const img = /^\{\{\s*image\s+(\d+)\s*\}\}$/.exec(line);
    if (h) {
      flush();
      if (cur.title || cur.blocks.length) sections.push(cur);
      let id = slug(h[1]);
      while (used.has(id)) id += "-2";
      used.add(id);
      cur = { id, title: h[1], blocks: [] };
    } else if (img) {
      flush();
      cur.blocks.push({ type: "img", index: Number(img[1]) });
    } else if (line.startsWith("- ")) {
      if (para.length) { cur.blocks.push({ type: "p", text: para.join(" ") }); para = []; }
      list.push(line.slice(2));
    } else if (!line) {
      flush();
    } else {
      if (list.length) { cur.blocks.push({ type: "ul", items: list }); list = []; }
      para.push(line);
    }
  }
  flush();
  if (cur.title || cur.blocks.length) sections.push(cur);
  return sections;
}

/** Image indexes already placed in the body, so the gallery doesn't repeat them. */
export const placedImages = (sections: BodySection[]) =>
  new Set(sections.flatMap((s) => s.blocks.filter((b) => b.type === "img").map((b) => (b as { index: number }).index)));
