/** Shared by the site, the API and the dashboard. */
export const REACTIONS = [
  { key: "love", emoji: "❤️", en: "Love", fr: "J'adore" },
  { key: "like", emoji: "👍", en: "Like", fr: "J'aime" },
  { key: "fire", emoji: "🔥", en: "Fire", fr: "Canon" },
  { key: "clap", emoji: "👏", en: "Clap", fr: "Bravo" },
  { key: "creative", emoji: "💡", en: "Creative", fr: "Créatif" },
] as const;
export type ReactionType = (typeof REACTIONS)[number]["key"];
export const REACTION_KEYS = REACTIONS.map((r) => r.key) as ReactionType[];
export const isReactionType = (x: unknown): x is ReactionType => typeof x === "string" && (REACTION_KEYS as string[]).includes(x);
export const reactionOf = (k: string) => REACTIONS.find((r) => r.key === k);

export type Counts = Partial<Record<ReactionType, number>>;
export const total = (c: Counts | undefined) => (c ? Object.values(c).reduce((a, b) => a + (b ?? 0), 0) : 0);
/** Most used reaction, or null when there is none or a tie for first place. */
export function topReaction(c: Counts | undefined): ReactionType | null {
  if (!c) return null;
  const list = REACTION_KEYS.map((k) => [k, c[k] ?? 0] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!list.length || (list[1] && list[1][1] === list[0][1])) return null;
  return list[0][0];
}

/** A "Most loved" label needs real engagement: at least this many reactions, and a clear lead. */
export const MOST_LOVED_MIN = 3;

/** "profile" or "project:<id>" */
export const TARGET = /^(profile|project:\d{1,9})$/;
