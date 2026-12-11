/** Small, dependency-free classifiers for the analytics collector. */

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegrambot|discordbot|preview|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http|java\/|httpclient|phantom|puppeteer|playwright|selenium/i;

export const isBot = (ua: string) => !ua || ua.length < 20 || BOT.test(ua);

export function device(ua: string): "desktop" | "mobile" | "tablet" {
  if (/ipad|tablet|playbook|silk|kindle/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

export function browser(ua: string) {
  if (/edg(e|a|ios)?\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/samsungbrowser/i.test(ua)) return "Samsung Internet";
  if (/yabrowser/i.test(ua)) return "Yandex";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/crios|chrome|chromium/i.test(ua)) return "Chrome"; // Brave reports itself as Chrome
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}

export function os(ua: string) {
  if (/windows/i.test(ua)) return "Windows";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/mac os x|macintosh/i.test(ua)) return "macOS";
  if (/cros/i.test(ua)) return "ChromeOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

const SEARCH = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.[a-z.]+|yandex\.[a-z.]+|ecosia\.org|baidu\.com|qwant\.com|search\.brave\.com|startpage\.com|naver\.com)$/i;
const SOCIAL = /(^|\.)(facebook\.com|fb\.me|instagram\.com|linkedin\.com|lnkd\.in|t\.co|twitter\.com|x\.com|tiktok\.com|youtube\.com|youtu\.be|pinterest\.[a-z.]+|reddit\.com|whatsapp\.com|wa\.me|telegram\.org|t\.me|behance\.net|dribbble\.com|threads\.net|messenger\.com|upwork\.com|discord\.com)$/i;

export type Source = "search" | "social" | "referral" | "direct" | "internal";

/** Classify where a visit came from. `host` is our own host (internal navigation). */
export function source(referrer: string | null, host: string, utm: string | null): { source: Source; referrer: string | null } {
  if (utm) {
    const u = utm.toLowerCase().slice(0, 60);
    if (/google|bing|duckduckgo|yahoo|search/.test(u)) return { source: "search", referrer: u };
    if (/facebook|instagram|linkedin|twitter|x\b|tiktok|youtube|pinterest|reddit|whatsapp|telegram|behance|dribbble|social|upwork/.test(u)) return { source: "social", referrer: u };
    return { source: "referral", referrer: u };
  }
  if (!referrer) return { source: "direct", referrer: null };
  let h: string;
  try { h = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase(); } catch { return { source: "direct", referrer: null }; }
  if (!h) return { source: "direct", referrer: null };
  if (h === host.replace(/^www\./, "").toLowerCase()) return { source: "internal", referrer: null };
  if (/^(android-app|com\.google)/.test(h)) return { source: "search", referrer: "google.com" };
  if (SEARCH.test(h)) return { source: "search", referrer: h };
  if (SOCIAL.test(h)) return { source: "social", referrer: h };
  return { source: "referral", referrer: h.slice(0, 120) };
}
