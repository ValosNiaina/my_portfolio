// Renders the example artwork used by the sample projects (public/samples/*.webp).
// Every image is an original HTML/CSS composition: no third-party photos or assets.
// Usage (needs Playwright + Chromium installed locally): node scripts/samples/render-samples.mjs
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve("public/samples");
mkdirSync(OUT, { recursive: true });

const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Anton&family=Bricolage+Grotesque:wght@400;600;800&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&family=Space+Mono:wght@400;700&family=Unbounded:wght@500;800&display=block" rel="stylesheet">`;
const page = (w, h, css, body) => `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${w}px;height:${h}px;overflow:hidden}
body{font-family:'Inter Tight',sans-serif;-webkit-font-smoothing:antialiased}
.grain::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.18;mix-blend-mode:overlay;
background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/></filter><rect width='200' height='200' filter='url(%23n)'/></svg>")}
${css}</style></head><body>${body}</body></html>`;

/* ── Reusable marks (original geometric logos) ─────────────────────── */
const ravinalaMark = (c = "#1d1d1b", s = 120) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><g fill="${c}">
${[-60, -36, -12, 12, 36, 60].map((a) => `<path transform="rotate(${a} 50 78)" d="M50 78 C44 58 44 30 50 8 C56 30 56 58 50 78Z"/>`).join("")}
<rect x="47" y="76" width="6" height="20" rx="2"/></g></svg>`;
const vanillaMark = (c = "#2b1a0e", s = 120) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><g fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round">
<path d="M50 50 C30 40 22 18 34 10 C46 4 52 30 50 50Z"/><path d="M50 50 C70 40 78 18 66 10 C54 4 48 30 50 50Z"/>
<path d="M50 50 C32 62 26 84 40 90"/><path d="M50 50 C68 62 74 84 60 90"/></g><circle cx="50" cy="50" r="6" fill="${c}"/></svg>`;
const baobabMark = (c = "#f4efe6", s = 120) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><g fill="${c}">
<path d="M40 92 L42 48 C30 46 20 40 18 30 C26 34 34 34 40 30 C36 22 38 14 44 10 C46 20 50 24 50 24 C50 24 54 20 56 10 C62 14 64 22 60 30 C66 34 74 34 82 30 C80 40 70 46 58 48 L60 92Z"/></g></svg>`;
const faniloMark = (c = "#0b0b0b", s = 64) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><rect width="100" height="100" rx="28" fill="${c}"/><path d="M30 72 L30 30 L70 30" stroke="#c6ff3d" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M30 52 L58 52" stroke="#c6ff3d" stroke-width="12" stroke-linecap="round"/></svg>`;
const madaMark = (s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#ff5a36"/><path d="M24 70 L24 32 L50 56 L76 32 L76 70" stroke="#fff" stroke-width="11" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

/* ── Small UI helpers ─────────────────────────────────────── */
const phone = (inner, w = 300, bezel = "#111", glow = "") => `<div style="width:${w}px;height:${w * 2.05}px;border-radius:${w * 0.16}px;background:${bezel};padding:${w * 0.035}px;box-shadow:0 40px 80px rgba(0,0,0,.35)${glow}">
<div style="width:100%;height:100%;border-radius:${w * 0.13}px;overflow:hidden;position:relative;background:#fff">${inner}
<div style="position:absolute;top:${w * 0.03}px;left:50%;transform:translateX(-50%);width:${w * 0.3}px;height:${w * 0.08}px;border-radius:99px;background:#000"></div></div></div>`;

const walletScreen = (accent = "#c6ff3d") => `<div style="padding:56px 18px 18px;font-family:'Inter Tight';height:100%;background:#f6f6f3">
<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#555"><span>Hi, Miora</span>${faniloMark("#0b0b0b", 28)}</div>
<div style="margin-top:16px;background:#0b0b0b;border-radius:20px;padding:18px;color:#fff">
<div style="font-size:11px;opacity:.6">Total balance</div><div style="font-size:28px;font-weight:700;letter-spacing:-.03em;margin-top:4px">Ar 2 450 800</div>
<div style="display:flex;gap:8px;margin-top:14px"><span style="background:${accent};color:#000;font-size:11px;font-weight:600;padding:7px 12px;border-radius:99px">Send</span><span style="background:#222;font-size:11px;padding:7px 12px;border-radius:99px">Top up</span><span style="background:#222;font-size:11px;padding:7px 12px;border-radius:99px">Bills</span></div></div>
<div style="font-size:12px;font-weight:600;margin:18px 0 8px">Recent</div>
${[["JIRAMA bill", "- Ar 86 000", "#ffd2c2"], ["From Haja R.", "+ Ar 150 000", "#d9f7c4"], ["Taxi-be", "- Ar 1 200", "#e3e3ff"], ["Market Analakely", "- Ar 32 500", "#fff0b8"]].map(([a, b, c]) => `<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #e6e6e1"><span style="width:30px;height:30px;border-radius:10px;background:${c}"></span><span style="flex:1;font-size:12px">${a}<br><span style="color:#888;font-size:10px">Today</span></span><span style="font-size:12px;font-weight:600">${b}</span></div>`).join("")}
</div>`;

const sendScreen = `<div style="padding:56px 18px 18px;height:100%;background:#0b0b0b;color:#fff">
<div style="font-size:13px;opacity:.6">Send money</div><div style="font-size:40px;font-weight:700;letter-spacing:-.04em;margin-top:30px;text-align:center">Ar 50 000</div>
<div style="text-align:center;font-size:11px;opacity:.5;margin-top:6px">Fee: Ar 0 · Arrives instantly</div>
<div style="margin-top:34px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;font-size:20px;text-align:center">${"123456789·0←".split("").map((k) => `<span style="padding:12px 0;border-radius:14px;background:#161616">${k}</span>`).join("")}</div>
<div style="margin-top:18px;background:#c6ff3d;color:#000;text-align:center;padding:14px;border-radius:99px;font-weight:600;font-size:13px">Continue</div></div>`;

const cardScreen = `<div style="padding:56px 18px;height:100%;background:linear-gradient(160deg,#eef8d8,#f6f6f3 45%)">
<div style="font-size:13px;color:#555">Cards</div>
<div style="margin-top:18px;height:160px;border-radius:20px;background:linear-gradient(135deg,#0b0b0b,#2a2a2a);color:#fff;padding:18px;position:relative;overflow:hidden">
<div style="position:absolute;right:-30px;top:-30px;width:140px;height:140px;border-radius:50%;background:#c6ff3d;opacity:.9"></div>
<div style="font-size:11px;opacity:.6">Virtual card</div><div style="position:absolute;bottom:18px;left:18px;font-family:'Space Mono';font-size:14px;letter-spacing:.12em">•••• 4821</div></div>
${["Freeze card", "Spending limit", "Online payments", "Show PIN"].map((x, i) => `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:${i ? 10 : 22}px;background:#fff;padding:14px;border-radius:14px;font-size:12px">${x}<span style="width:34px;height:20px;border-radius:99px;background:${i === 2 ? "#0b0b0b" : "#ddd"};position:relative"><span style="position:absolute;top:2px;${i === 2 ? "right" : "left"}:2px;width:16px;height:16px;border-radius:50%;background:${i === 2 ? "#c6ff3d" : "#fff"}"></span></span></div>`).join("")}</div>`;

const browser = (inner, w, h, dark = false) => `<div style="width:${w}px;height:${h}px;border-radius:14px;overflow:hidden;background:${dark ? "#121212" : "#fff"};box-shadow:0 50px 100px rgba(0,0,0,.45)">
<div style="height:34px;display:flex;align-items:center;gap:7px;padding:0 14px;background:${dark ? "#1c1c1c" : "#f1f1ee"}">${["#ff6159", "#ffbd2e", "#28c941"].map((c) => `<span style="width:11px;height:11px;border-radius:50%;background:${c}"></span>`).join("")}
<span style="margin-left:16px;height:20px;flex:0 0 40%;border-radius:6px;background:${dark ? "#2a2a2a" : "#e2e2dd"}"></span></div><div style="height:calc(100% - 34px);position:relative;overflow:hidden">${inner}</div></div>`;

const scenic = (a, b, c) => `background:radial-gradient(circle at 70% 30%,${c} 0 12%,transparent 13%),linear-gradient(180deg,${a},${b})`;
const antsivaSite = `<div style="padding:26px 34px;font-family:'Inter Tight';height:100%;background:#fbfaf7">
<div style="display:flex;justify-content:space-between;font-size:13px"><b style="font-family:'Unbounded';letter-spacing:-.02em">antsiva</b><span style="color:#777">Destinations&nbsp;&nbsp; Stays&nbsp;&nbsp; Journal&nbsp;&nbsp; <span style="background:#0e3b2e;color:#fff;padding:6px 12px;border-radius:99px">Book a trip</span></span></div>
<div style="font-size:44px;font-weight:700;letter-spacing:-.04em;line-height:1;margin-top:28px">Top places to<br>go in Madagascar</div>
<div style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:12px;margin-top:22px;height:250px">
<div style="border-radius:14px;${scenic("#f6b26b", "#b4552d", "#ffe9a8")};position:relative"><svg style="position:absolute;bottom:0;left:0" width="100%" height="60%" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 60 L0 40 Q20 20 35 38 Q50 10 70 34 Q85 22 100 30 L100 60Z" fill="#5a2a18"/>${[20, 40, 62, 80].map((x) => `<rect x="${x}" y="18" width="3" height="40" fill="#2b130b"/><ellipse cx="${x + 1.5}" cy="18" rx="9" ry="4" fill="#2b130b"/>`).join("")}</svg><span style="position:absolute;left:14px;bottom:12px;color:#fff;font-weight:600">Allée des Baobabs</span></div>
<div style="border-radius:14px;${scenic("#8fd3e8", "#1d6f8f", "#fffbe0")};position:relative"><svg style="position:absolute;bottom:0" width="100%" height="45%" viewBox="0 0 100 45" preserveAspectRatio="none"><path d="M0 45 L0 20 Q50 5 100 22 L100 45Z" fill="#f1dfb5"/></svg><span style="position:absolute;left:14px;bottom:12px;color:#173;font-weight:600">Nosy Be</span></div>
<div style="border-radius:14px;${scenic("#c9b6e6", "#3e2b63", "#fff")};position:relative"><svg style="position:absolute;bottom:0" width="100%" height="70%" viewBox="0 0 100 70" preserveAspectRatio="none">${[8, 26, 44, 62, 80].map((x, i) => `<path d="M${x} 70 L${x + 6} ${10 + (i % 2) * 14} L${x + 12} 70Z" fill="#1f1433"/>`).join("")}</svg><span style="position:absolute;left:14px;bottom:12px;color:#fff;font-weight:600">Tsingy</span></div></div></div>`;

/* ── Images ─────────────────────────────────────── */
const IMAGES = [
  // 1 Ravinala Studio — brand (landscape card + signage + stationery)
  ["ravinala-1", 1600, 1100, page(1600, 1100, `body{background:#e9e4d8;display:grid;place-items:center}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="display:flex;align-items:center;gap:36px">${ravinalaMark("#23312a", 190)}<div><div style="font-family:'Instrument Serif';font-size:150px;line-height:.9;color:#23312a">Ravinala</div><div style="font-family:'Space Mono';font-size:22px;letter-spacing:.5em;color:#7a6b4f;margin-top:10px">ARCHITECTURE STUDIO</div></div></div>`)],
  ["ravinala-2", 1600, 1600, page(1600, 1600, `body{background:linear-gradient(120deg,#d7d2c8,#f4f1ea 60%,#cfc8ba)}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="position:absolute;left:0;top:0;bottom:0;width:38%;background:linear-gradient(90deg,#bfb6a6,#ddd6c9)"></div>
<div style="position:absolute;left:46%;top:26%;width:560px;height:560px;border-radius:40px;background:#f7f3ea;box-shadow:30px 40px 0 #8a6b3d,60px 90px 120px rgba(0,0,0,.35);display:grid;place-items:center;transform:perspective(1200px) rotateY(-18deg)"><div style="text-align:center">${ravinalaMark("#23312a", 230)}<div style="font-family:'Instrument Serif';font-size:84px;color:#23312a;margin-top:8px">Ravinala</div><div style="font-family:'Space Mono';font-size:15px;letter-spacing:.4em;color:#7a6b4f">ARCHITECTURE STUDIO</div></div></div>`)],
  ["ravinala-3", 1600, 1100, page(1600, 1100, `body{background:#23312a}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:150px;top:180px;width:620px;height:360px;background:#f4efe4;border-radius:10px;transform:rotate(-8deg);box-shadow:0 40px 80px rgba(0,0,0,.4);padding:44px;display:flex;flex-direction:column;justify-content:space-between">${ravinalaMark("#23312a", 80)}<div style="font-family:'Instrument Serif';font-size:40px;color:#23312a">Hanta Rabe<div style="font-family:'Space Mono';font-size:13px;letter-spacing:.3em;color:#7a6b4f;margin-top:6px">PRINCIPAL ARCHITECT</div></div></div>
<div style="position:absolute;right:170px;top:330px;width:620px;height:360px;background:#c79a55;border-radius:10px;transform:rotate(6deg);box-shadow:0 40px 80px rgba(0,0,0,.4);display:grid;place-items:center">${ravinalaMark("#f4efe4", 170)}</div>
<div style="position:absolute;left:520px;bottom:90px;width:520px;height:300px;background:#f4efe4;transform:rotate(2deg);box-shadow:0 40px 80px rgba(0,0,0,.4);padding:36px;font-family:'Space Mono';font-size:12px;color:#7a6b4f;line-height:1.8">Lot II M 45 Analakely<br>101 Antananarivo<br>hello@ravinala.studio<div style="position:absolute;right:30px;bottom:26px">${ravinalaMark("#23312a", 56)}</div></div>`)],

  // 2 Tsiry Festival — speaker poster (square)
  ["tsiry-1", 1400, 1400, page(1400, 1400, `body{background:#141414;color:#fff;position:relative}`,
    `<div class="grain" style="position:absolute;inset:0;z-index:3"></div>
<div style="position:absolute;left:50%;top:52%;width:900px;height:900px;transform:translate(-50%,-50%);border-radius:50%;background:conic-gradient(from 200deg,#7a3cff,#ff3d8b,#ffb13d,#7a3cff)"></div>
<div style="position:absolute;left:50%;top:56%;width:560px;height:700px;transform:translate(-50%,-50%);border-radius:280px 280px 0 0;background:linear-gradient(#2b2b2b,#0c0c0c);box-shadow:0 -10px 0 #fff inset"></div>
<svg style="position:absolute;left:50%;top:39%;transform:translateX(-50%);z-index:2" width="520" height="624" viewBox="0 0 100 120"><circle cx="50" cy="40" r="26" fill="#d2a47c"/><path d="M14 120 Q14 78 50 74 Q86 78 86 120Z" fill="#1a1a1a"/><path d="M24 36 Q26 8 50 10 Q76 8 76 36 Q70 22 50 22 Q32 22 24 36Z" fill="#111"/></svg>
<div style="position:absolute;top:110px;left:0;right:0;text-align:center"><div style="font-family:'Space Mono';font-size:22px;letter-spacing:.4em">KEYNOTE SPEAKER</div><div style="font-family:'Anton';font-size:150px;line-height:1;margin-top:10px;transform:rotate(-4deg);background:#fff;color:#141414;display:inline-block;padding:4px 40px;border-radius:16px">NIRINA ANDRY</div><div style="font-family:'Space Mono';font-size:20px;margin-top:22px;color:#ffb13d">HEAD OF SOUND · TSIRY LABS</div></div>
<div style="position:absolute;right:70px;bottom:80px;font-family:'Anton';font-size:68px;line-height:.9;text-align:right;color:#c6ff3d;z-index:2">TSIRY<br>FEST 26</div>
<div style="position:absolute;left:70px;bottom:90px;font-family:'Space Mono';font-size:18px;z-index:2">12–14 JUNE<br>ANTANANARIVO</div>`)],
  ["tsiry-2", 1400, 1980, page(1400, 1980, `body{background:#c6ff3d;color:#111}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="padding:90px">
<div style="font-family:'Anton';font-size:330px;line-height:.82;letter-spacing:-.01em">TSIRY<br>FEST<br><span style="-webkit-text-stroke:5px #111;color:transparent">2026</span></div>
<div style="display:flex;justify-content:space-between;margin-top:70px;font-family:'Space Mono';font-size:30px;font-weight:700"><span>12—14.06</span><span>ANTANANARIVO</span></div>
<div style="margin-top:60px;border-top:4px solid #111;padding-top:40px;font-family:'Bricolage Grotesque';font-weight:800;font-size:64px;line-height:1.08">MAHALEO SOUND · RIJA B<br>LOVA SYSTEM · DJ MIA<br>KINTANA BAND · SOA</div>
<div style="margin-top:80px;display:flex;gap:18px;font-family:'Space Mono';font-size:24px">${["AFROHOUSE", "SALEGY", "ELECTRO", "TSAPIKY"].map((x) => `<span style="border:3px solid #111;padding:10px 20px;border-radius:99px">${x}</span>`).join("")}</div></div>`)],

  // 3 Kintana — illustration (portrait cream)
  ["kintana-1", 1200, 1500, page(1200, 1500, `body{background:#e7e0d1}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<svg style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)" width="620" height="620" viewBox="0 0 200 200" fill="none" stroke="#111" stroke-width="4" stroke-linejoin="round">
<path d="M40 150 L60 70 L140 70 L160 150Z" fill="#f8f4ea"/><path d="M60 70 L80 40 L120 40 L140 70Z" fill="#111"/><path d="M100 40 L100 150" />
<circle cx="100" cy="112" r="24" fill="#f8f4ea"/><path d="M90 112 a10 10 0 0 1 20 0" /><path d="M150 40 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#111" stroke="none"/>
<path d="M30 60 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" fill="#111" stroke="none"/><path d="M76 40 Q100 4 124 40" stroke-width="5"/></svg>
<div style="position:absolute;bottom:70px;left:0;right:0;text-align:center;font-family:'Space Mono';font-size:20px;letter-spacing:.3em;color:#111">KINTANA · NIGHT MARKET</div>`)],
  ["kintana-2", 1600, 1100, page(1600, 1100, `body{background:#141a3a}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
${Array.from({ length: 70 }, (_, i) => `<span style="position:absolute;left:${(i * 137) % 1600}px;top:${(i * 71) % 700}px;width:${2 + (i % 3)}px;height:${2 + (i % 3)}px;border-radius:50%;background:#f6efd9;opacity:${0.4 + (i % 5) / 8}"></span>`).join("")}
<div style="position:absolute;right:220px;top:120px;width:220px;height:220px;border-radius:50%;background:#f6efd9;box-shadow:0 0 120px rgba(246,239,217,.5)"></div><div style="position:absolute;right:180px;top:100px;width:200px;height:200px;border-radius:50%;background:#141a3a"></div>
<svg style="position:absolute;bottom:0;left:0" width="1600" height="520" viewBox="0 0 160 52" preserveAspectRatio="none"><path d="M0 52 L0 30 Q20 18 40 28 Q60 12 80 26 Q100 16 120 28 Q140 20 160 26 L160 52Z" fill="#0b0f26"/>
${[18, 52, 96, 130].map((x) => `<rect x="${x}" y="22" width="2" height="30" fill="#05081a"/><path d="M${x + 1} 22 ${[-50, -25, 0, 25, 50].map((a) => `M${x + 1} 22 l${Math.sin((a * Math.PI) / 180) * 8} ${-Math.cos((a * Math.PI) / 180) * 8}`).join(" ")}" stroke="#05081a" stroke-width="2.4" stroke-linecap="round"/>`).join("")}
${[30, 70, 110, 146].map((x) => `<rect x="${x}" y="38" width="7" height="6" fill="#f6c560" opacity=".9"/>`).join("")}</svg>
<div style="position:absolute;left:90px;top:110px;font-family:'Instrument Serif';font-style:italic;font-size:120px;color:#f6efd9;line-height:.9">Kintana<div style="font-family:'Space Mono';font-style:normal;font-size:18px;letter-spacing:.35em;margin-top:18px">STARS OVER THE HIGHLANDS</div></div>`)],

  // 4 Vanilla Coast — sticker pattern (square)
  ["vanilla-1", 1400, 1400, page(1400, 1400, `body{background:#fffdf7}`,
    Array.from({ length: 30 }, (_, i) => {
      const x = (i % 5) * 290 - 40 + ((Math.floor(i / 5) % 2) * 120), y = Math.floor(i / 5) * 250 - 30, r = ((i * 47) % 50) - 25;
      const kind = i % 3;
      const bg = ["#2b1a0e", "#e8a33d", "#f4e2b8"][kind], fg = ["#f4e2b8", "#2b1a0e", "#2b1a0e"][kind];
      return kind === 1
        ? `<div style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${r}deg);width:150px;height:150px;border-radius:50%;background:${bg};display:grid;place-items:center;border:6px solid #fff;box-shadow:0 6px 12px rgba(0,0,0,.12)">${vanillaMark(fg, 100)}</div>`
        : `<div style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${r}deg);background:${bg};color:${fg};border:6px solid #fff;box-shadow:0 6px 12px rgba(0,0,0,.12);border-radius:14px;padding:10px 20px;font-family:'Bricolage Grotesque';font-weight:800;font-size:46px;line-height:.9">Vanilla<br>Coast</div>`;
    }).join(""))],
  ["vanilla-2", 1600, 1100, page(1600, 1100, `body{background:linear-gradient(160deg,#f2e3c4,#e0c690)}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
${[0, 1, 2].map((i) => `<div style="position:absolute;left:${300 + i * 360}px;bottom:${150 + (i === 1 ? 40 : 0)}px;width:280px;height:${i === 1 ? 560 : 480}px;border-radius:40px 40px 24px 24px;background:linear-gradient(90deg,rgba(255,255,255,.25),rgba(255,255,255,.65) 30%,rgba(255,255,255,.2));box-shadow:0 40px 60px rgba(80,50,10,.25);border:2px solid rgba(255,255,255,.7)">
<div style="position:absolute;top:-56px;left:50px;right:50px;height:70px;border-radius:12px;background:#2b1a0e"></div>
<div style="position:absolute;left:18px;right:18px;top:${i === 1 ? 190 : 150}px;background:${["#2b1a0e", "#e8a33d", "#f7efe0"][i]};border-radius:16px;padding:22px;text-align:center;color:${["#f4e2b8", "#2b1a0e", "#2b1a0e"][i]}">${vanillaMark(["#f4e2b8", "#2b1a0e", "#2b1a0e"][i], 80)}<div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:34px;line-height:.95;margin-top:6px">Vanilla<br>Coast</div><div style="font-family:'Space Mono';font-size:12px;margin-top:10px;letter-spacing:.2em">${["PODS · 3 PCS", "EXTRACT 100ML", "POWDER 50G"][i]}</div></div></div>`).join("")}`)],

  // 5 Antsiva — laptop/browser (landscape, dark)
  ["antsiva-1", 1800, 1200, page(1800, 1200, `body{background:radial-gradient(circle at 60% 40%,#3a3a3a,#0c0c0c 70%)}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="position:absolute;left:50%;top:48%;transform:translate(-50%,-50%) perspective(2000px) rotateX(10deg) rotateY(-14deg)">${browser(antsivaSite, 1200, 720)}</div>
<div style="position:absolute;left:50%;top:83%;transform:translateX(-50%);width:1400px;height:40px;border-radius:0 0 30px 30px;background:linear-gradient(#bdbdbd,#6d6d6d);box-shadow:0 30px 60px rgba(0,0,0,.6)"></div>`)],
  ["antsiva-2", 1600, 1200, page(1600, 1200, `body{background:#0e3b2e}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="position:absolute;left:180px;top:150px">${phone(`<div style="padding:60px 16px;font-size:12px"><b style="font-family:'Unbounded'">antsiva</b><div style="font-size:26px;font-weight:700;letter-spacing:-.03em;margin:16px 0">Where to next?</div>${["Allée des Baobabs", "Nosy Be", "Tsingy de Bemaraha", "Isalo"].map((x, i) => `<div style="height:92px;border-radius:14px;margin-top:10px;${[scenic("#f6b26b", "#b4552d", "#ffe9a8"), scenic("#8fd3e8", "#1d6f8f", "#fffbe0"), scenic("#c9b6e6", "#3e2b63", "#fff"), scenic("#f3c98b", "#8a4b2a", "#fff3c4")][i]};position:relative"><span style="position:absolute;left:12px;bottom:10px;color:#fff;font-weight:600">${x}</span></div>`).join("")}</div>`, 320)}</div>
<div style="position:absolute;right:150px;top:240px;width:760px;color:#f2efe6"><div style="font-family:'Space Mono';font-size:18px;letter-spacing:.3em;color:#9fd6b5">MOBILE FIRST</div><div style="font-size:84px;font-weight:700;letter-spacing:-.04em;line-height:.95;margin-top:20px">Plan a full trip in under three minutes.</div></div>`)],

  // 6 Zébu Run — poster (portrait)
  ["zebu-1", 1200, 1700, page(1200, 1700, `body{background:#1f3cff;color:#fff}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;inset:0;background:repeating-linear-gradient(115deg,transparent 0 60px,rgba(255,255,255,.07) 60px 62px)"></div>
<svg style="position:absolute;right:-80px;top:260px" width="900" height="900" viewBox="0 0 100 100"><path d="M20 40 Q10 20 24 14 Q22 26 30 32 L70 32 Q78 26 76 14 Q90 20 80 40 Q86 46 82 56 L74 60 L74 86 L66 86 L64 64 L36 64 L34 86 L26 86 L26 60 L18 56 Q14 46 20 40Z" fill="#ff4f2e"/><circle cx="40" cy="44" r="3" fill="#1f3cff"/><circle cx="60" cy="44" r="3" fill="#1f3cff"/></svg>
<div style="position:absolute;left:80px;top:90px;font-family:'Anton';font-size:250px;line-height:.85">ZÉBU<br>RUN</div>
<div style="position:absolute;left:80px;bottom:300px;font-family:'Bricolage Grotesque';font-weight:800;font-size:120px;color:#c6ff3d;transform:rotate(-6deg)">10K ⚡</div>
<div style="position:absolute;left:80px;bottom:90px;font-family:'Space Mono';font-size:30px;line-height:1.4">SUNDAY 21 SEPT · 6:30 AM<br>MAHAMASINA → ANOSY LAKE</div>`)],

  // 7 Isalo Lodge — booking UI (light landscape)
  ["isalo-1", 1800, 1200, page(1800, 1200, `body{background:#f2f1ee;display:grid;place-items:center}`,
    `<div style="width:1500px;font-family:'Inter Tight'"><div style="text-align:center"><div style="font-size:52px;font-weight:700;letter-spacing:-.03em">Choose your stay</div><div style="color:#777;font-size:20px;margin-top:10px">All rooms include breakfast and a guided sunrise walk.</div>
<div style="display:inline-flex;margin-top:26px;background:#e4e2dc;border-radius:99px;padding:5px;font-size:16px"><span style="background:#fff;padding:10px 22px;border-radius:99px">Per night</span><span style="padding:10px 22px;color:#777">Per week</span></div></div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:26px;margin-top:46px">${[["Canyon room", "€85", "#fff", "#111"], ["Sunset suite", "€140", "#1d1a16", "#fff"], ["Family bungalow", "€190", "#fff", "#111"]].map(([n, p, bg, c], i) => `<div style="background:${bg};color:${c};border-radius:24px;padding:30px;box-shadow:0 20px 50px rgba(0,0,0,.08);${i === 1 ? "transform:translateY(-16px)" : ""}">
<div style="height:170px;border-radius:16px;${[scenic("#f3c98b", "#8a4b2a", "#fff3c4"), scenic("#ff9e6b", "#6b2340", "#ffd9a0"), scenic("#b9d98a", "#3f6b2e", "#fffbe0")][i]}"></div>
<div style="font-size:22px;font-weight:600;margin-top:22px">${n}</div><div style="font-size:46px;font-weight:700;letter-spacing:-.03em;margin-top:8px">${p}<span style="font-size:16px;opacity:.6"> / night</span></div>
${["Private terrace", "King bed", "Canyon view", "Late check-out"].map((f) => `<div style="font-size:15px;opacity:.75;margin-top:10px">✓ ${f}</div>`).join("")}
<div style="margin-top:24px;text-align:center;padding:14px;border-radius:99px;font-weight:600;background:${i === 1 ? "#e9b44c" : "#111"};color:${i === 1 ? "#111" : "#fff"}">Reserve</div></div>`).join("")}</div></div>`)],
  ["isalo-2", 1600, 1100, page(1600, 1100, `body{background:#1d1a16}`,
    `<div class="grain" style="position:absolute;inset:0"></div><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">${browser(`<div style="display:grid;grid-template-columns:1fr 1fr;height:100%"><div style="${scenic("#ff9e6b", "#6b2340", "#ffd9a0")};position:relative"><div style="position:absolute;left:40px;bottom:40px;color:#fff;font-family:'Instrument Serif';font-size:72px;line-height:.9">Isalo<br>Lodge</div></div>
<div style="padding:40px;font-size:15px"><div style="font-weight:600;font-size:22px">Select your dates</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:22px;text-align:center">${"MTWTFSS".split("").map((d) => `<span style="color:#999">${d}</span>`).join("")}${Array.from({ length: 31 }, (_, i) => `<span style="padding:10px 0;border-radius:10px;${i >= 11 && i <= 15 ? "background:#e9b44c;font-weight:600" : ""}">${i + 1}</span>`).join("")}</div>
<div style="margin-top:26px;display:flex;justify-content:space-between;border-top:1px solid #eee;padding-top:18px"><span>4 nights · 2 guests</span><b>€560</b></div><div style="margin-top:18px;background:#111;color:#fff;text-align:center;padding:14px;border-radius:99px">Continue</div></div></div>`, 1200, 720)}</div>`)],

  // 8 Baobab Coffee — cup on dark (landscape)
  ["baobab-1", 1800, 1200, page(1800, 1200, `body{background:radial-gradient(circle at 50% 30%,#4a3a2c,#120d09 70%)}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:repeating-linear-gradient(90deg,#2a2a2a 0 14px,#111 14px 22px);transform:perspective(600px) rotateX(55deg);transform-origin:bottom"></div>
<div style="position:absolute;left:50%;top:40px;width:240px;height:200px;transform:translateX(-50%);background:linear-gradient(90deg,#555,#bbb 40%,#444);border-radius:0 0 30px 30px"></div>
<div style="position:absolute;left:calc(50% - 6px);top:230px;width:12px;height:250px;background:linear-gradient(#3b1f0c,#6b3a17);border-radius:6px;opacity:.9"></div>
<div style="position:absolute;left:50%;top:430px;transform:translateX(-50%);width:480px;height:560px;clip-path:polygon(0 0,100% 0,88% 100%,12% 100%);background:linear-gradient(90deg,#d9d4cb,#fbf9f4 35%,#e6e1d8 70%,#bdb7ad);display:grid;place-items:center">
<div style="text-align:center;color:#1f3b2b">${baobabMark("#1f3b2b", 150)}<div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:64px;line-height:.9">Baobab<br><span style="color:#d0662d">Coffee</span></div></div></div>
<div style="position:absolute;left:50%;top:418px;transform:translateX(-50%);width:500px;height:28px;border-radius:50%;background:#f4f0e8"></div>`)],
  ["baobab-2", 1600, 1600, page(1600, 1600, `body{background:#d0662d}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:250px;top:330px;width:520px;height:780px;background:linear-gradient(90deg,#efe8dc,#fffdf8 40%,#e2d9ca);clip-path:polygon(8% 0,92% 0,100% 8%,100% 100%,0 100%,0 8%);box-shadow:0 40px 80px rgba(0,0,0,.3);display:grid;place-items:center;text-align:center;color:#1f3b2b"><div>${baobabMark("#1f3b2b", 200)}<div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:80px;line-height:.9">Baobab</div><div style="font-family:'Space Mono';font-size:18px;letter-spacing:.3em;margin-top:16px">HIGHLAND ROAST · 250G</div></div></div>
<div style="position:absolute;right:250px;top:640px;width:420px;height:470px;clip-path:polygon(0 0,100% 0,90% 100%,10% 100%);background:linear-gradient(90deg,#173022,#2c5940 40%,#173022);display:grid;place-items:center">${baobabMark("#f4efe6", 160)}</div>`)],

  // 9 Lemur Lab — 3D (square, blue)
  ["lemur-1", 1400, 1400, page(1400, 1400, `body{background:linear-gradient(160deg,#2f5bff,#1530b8)}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
${[[700, 760, 520, "#f2f2f2", "#9aa3b8"], [470, 520, 170, "#111", "#000"], [930, 520, 170, "#111", "#000"], [700, 860, 150, "#ffcf3a", "#c98a00"]].map(([x, y, s, a, b]) => `<div style="position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 4%,${a} 30%,${b} 100%);box-shadow:0 ${s / 6}px ${s / 3}px rgba(0,0,0,.35)"></div>`).join("")}
${[[560, 700], [840, 700]].map(([x, y]) => `<div style="position:absolute;left:${x - 70}px;top:${y - 70}px;width:140px;height:140px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff 0 8%,#ffb000 20%,#7a4300 70%);box-shadow:0 0 0 18px #111"></div><div style="position:absolute;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;background:#111"></div>`).join("")}
<div style="position:absolute;left:600px;top:1100px;width:200px;height:200px;border-radius:50%;border:34px solid #111;border-top-color:transparent;transform:rotate(30deg)"></div>
<div style="position:absolute;left:80px;bottom:80px;font-family:'Unbounded';font-weight:800;font-size:64px;color:#fff">LEMUR<br>LAB</div>`)],
  ["lemur-2", 1600, 1100, page(1600, 1100, `body{background:#ece9ff}`,
    `${[[300, 560, 300, "#2f5bff", "#0d1f80"], [800, 500, 420, "#ff5a36", "#8a1d06"], [1250, 600, 260, "#c6ff3d", "#5a7f00"], [560, 860, 140, "#111", "#000"], [1060, 230, 120, "#ffcf3a", "#9a6a00"]].map(([x, y, s, a, b]) => `<div style="position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;border-radius:${s > 300 ? "38%" : "50%"};background:radial-gradient(circle at 35% 30%,#fff 0 3%,${a} 32%,${b} 100%);box-shadow:0 ${s / 5}px ${s / 2.5}px rgba(40,30,120,.3)"></div>`).join("")}
<div style="position:absolute;left:70px;top:60px;font-family:'Space Mono';font-size:20px;letter-spacing:.3em;color:#2f5bff">LEMUR LAB · SHAPE STUDY 03</div>`)],

  // 10 Fanilo Pay — case study (phone in hands-like composition)
  ["fanilo-1", 1800, 1200, page(1800, 1200, `body{background:linear-gradient(180deg,#f3f3f0,#dedfda)}`,
    `<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-4deg)">${phone(walletScreen(), 380, "#c6ff3d", ",0 0 0 6px #0b0b0b")}</div>
<div style="position:absolute;left:120px;bottom:110px;font-family:'Space Mono';font-size:18px;letter-spacing:.3em;color:#555">FANILO · MOBILE WALLET</div>`)],
  ["fanilo-2", 1800, 1100, page(1800, 1100, `body{background:#0b0b0b}`,
    `<div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:center;gap:60px">${[walletScreen(), sendScreen, cardScreen].map((s, i) => `<div style="transform:translateY(${i === 1 ? -30 : 30}px)">${phone(s, 330, "#1e1e1e")}</div>`).join("")}</div>`)],
  ["fanilo-3", 1800, 1100, page(1800, 1100, `body{background:#f6f6f3;font-family:'Inter Tight'}`,
    `<div style="padding:90px 110px;display:grid;grid-template-columns:1fr 1fr;gap:80px">
<div><div style="font-family:'Space Mono';font-size:16px;letter-spacing:.3em;color:#777">COLOUR</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:24px">${[["#0b0b0b", "Ink 900", "#fff"], ["#c6ff3d", "Lime 400", "#000"], ["#f6f6f3", "Paper 50", "#000"], ["#ffd2c2", "Coral 100", "#000"], ["#d9f7c4", "Leaf 100", "#000"], ["#e3e3ff", "Iris 100", "#000"]].map(([c, n, t]) => `<div style="height:170px;border-radius:20px;background:${c};color:${t};padding:16px;display:flex;flex-direction:column;justify-content:flex-end;border:1px solid #e2e2dc"><b style="font-size:16px">${n}</b><span style="font-family:'Space Mono';font-size:12px;opacity:.7">${c.toUpperCase()}</span></div>`).join("")}</div></div>
<div><div style="font-family:'Space Mono';font-size:16px;letter-spacing:.3em;color:#777">TYPE</div><div style="display:flex;align-items:flex-end;gap:30px;margin-top:20px"><span style="font-size:220px;font-weight:700;letter-spacing:-.06em;line-height:.8">Aa</span><div style="font-size:15px;color:#555;line-height:1.7">Inter Tight<br>Display 40 / 44<br>Title 24 / 30<br>Body 15 / 22<br>Caption 12 / 16</div></div>
<div style="margin-top:40px;display:flex;gap:12px;flex-wrap:wrap">${["Primary", "Secondary", "Ghost"].map((b, i) => `<span style="padding:14px 26px;border-radius:99px;font-weight:600;font-size:15px;${["background:#0b0b0b;color:#c6ff3d", "background:#c6ff3d;color:#0b0b0b", "border:1.5px solid #0b0b0b"][i]}">${b}</span>`).join("")}</div></div></div>`)],

  // 11 Hira Sessions — motion (portrait, dark red streaks)
  ["hira-1", 1200, 1600, page(1200, 1600, `body{background:#0d0607;color:#fff}`,
    `<div style="position:absolute;inset:0;filter:blur(22px)">${Array.from({ length: 16 }, (_, i) => `<div style="position:absolute;left:-200px;right:-200px;top:${i * 100 + 20}px;height:${30 + (i % 4) * 22}px;background:linear-gradient(90deg,transparent,${["#ff2e4d", "#a3122a", "#ff7a3d", "#5c0a18"][i % 4]} ${20 + (i * 13) % 50}%,transparent)"></div>`).join("")}</div>
<div class="grain" style="position:absolute;inset:0"></div>
<div style="position:absolute;top:90px;left:0;right:0;text-align:center;font-family:'Space Mono';font-size:22px;letter-spacing:.35em">EPISODE 12 · LIVE FROM ANALAKELY</div>
<div style="position:absolute;top:50%;left:0;right:0;transform:translateY(-50%);text-align:center;font-family:'Anton';font-size:250px;line-height:.85;letter-spacing:.01em">HIRA<br><span style="-webkit-text-stroke:4px #fff;color:transparent">SESSIONS</span></div>
<div style="position:absolute;bottom:90px;left:90px;right:90px;display:flex;justify-content:space-between;font-family:'Space Mono';font-size:22px"><span>FRI 03.10</span><span>20:00</span><span>HIRA.FM</span></div>`)],
  ["hira-2", 1800, 1100, page(1800, 1100, `body{background:#0d0607;color:#fff;font-family:'Space Mono'}`,
    `<div style="padding:70px;display:grid;grid-template-columns:repeat(4,1fr);gap:24px">${Array.from({ length: 8 }, (_, i) => `<div><div style="height:300px;border-radius:14px;overflow:hidden;position:relative;background:#1a0b0d"><div style="position:absolute;inset:0;filter:blur(${10 + i * 2}px);background:linear-gradient(${i * 40}deg,transparent 20%,#ff2e4d ${40 + i * 3}%,transparent 80%)"></div><div style="position:absolute;inset:0;display:grid;place-items:center;font-family:'Anton';font-size:${[40, 70, 110, 90, 60, 120, 80, 50][i]}px;opacity:${0.3 + i / 10}">${["H", "HI", "HIRA", "HIRA", "SES", "HIRA", "EP.12", "●"][i]}</div></div><div style="font-size:14px;margin-top:10px;opacity:.6">0${i + 1} · ${(i * 0.4).toFixed(1)}s</div></div>`).join("")}</div>`)],

  // 12 Mada Market — design system (case study)
  ["mada-1", 1800, 1200, page(1800, 1200, `body{background:#ededea;font-family:'Inter Tight'}`,
    `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:440px;background:#fff;border-radius:26px;padding:20px;box-shadow:0 30px 70px rgba(0,0,0,.12)">
<div style="height:300px;border-radius:18px;background:radial-gradient(circle at 50% 45%,#fff,#dcdcd6);position:relative;overflow:hidden"><span style="position:absolute;left:14px;top:14px;background:#ff5a36;color:#fff;font-size:13px;font-weight:700;padding:5px 10px;border-radius:8px">-20%</span>
<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:170px;height:170px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe7a8,#e3a03b 45%,#8a5310);box-shadow:0 30px 40px rgba(0,0,0,.25)"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:50%;background:repeating-linear-gradient(135deg,rgba(255,90,54,.10) 0 8px,transparent 8px 16px);border-top:2px dashed #ff5a36"></div></div>
<div style="font-size:20px;font-weight:600;margin-top:16px">Woven raffia basket</div><div style="display:flex;gap:10px;align-items:baseline;margin-top:6px"><b style="font-size:26px">Ar 48 000</b><s style="color:#999">Ar 60 000</s></div><div style="margin-top:8px;font-size:14px;color:#2e9b5b">● In stock · Mahajanga seller</div></div>
<div style="position:absolute;left:50%;top:0;bottom:0;width:2px;background:#ff5a36"></div>
${[["tag.discount · coral.500", 640, 390, "right"], ["card.radius · xl / 26", 640, 520, "right"], ["price.now · title.lg", 1160, 820, "left"], ["badge.stock · leaf.600", 1160, 880, "left"]].map(([t, x, y, side]) => `<div style="position:absolute;${side === "right" ? `right:${1800 - x + 10}px` : `left:${x + 10}px`};top:${y}px;background:#fff;border:1px solid #ddd;border-radius:99px;padding:8px 14px;font-family:'Space Mono';font-size:14px;display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:3px;background:#ff5a36"></span>${t}</div>`).join("")}
<div style="position:absolute;left:80px;top:70px;display:flex;align-items:center;gap:14px">${madaMark(44)}<b style="font-size:22px">Mada Market DS</b></div>`)],
  ["mada-2", 1800, 1100, page(1800, 1100, `body{background:#141414;color:#fff;font-family:'Inter Tight'}`,
    `<div style="padding:90px 110px"><div style="font-family:'Space Mono';font-size:16px;letter-spacing:.3em;color:#888">TOKENS · 3 LAYERS</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:30px;margin-top:40px">${[["Primitive", ["coral.500  #FF5A36", "leaf.600  #2E9B5B", "sand.100  #F4EFE6", "ink.900  #141414"]], ["Semantic", ["action.primary → coral.500", "status.success → leaf.600", "surface.base → sand.100", "text.strong → ink.900"]], ["Component", ["button.bg → action.primary", "badge.stock → status.success", "card.surface → surface.base", "price.now → text.strong"]]].map(([h, rows]) => `<div style="background:#1d1d1d;border-radius:22px;padding:30px"><b style="font-size:24px">${h}</b>${rows.map((r) => `<div style="font-family:'Space Mono';font-size:15px;margin-top:16px;padding-top:16px;border-top:1px solid #2c2c2c;color:#cfcfcf">${r}</div>`).join("")}</div>`).join("")}</div>
<div style="display:flex;gap:14px;margin-top:50px">${["#FF5A36", "#FF8A6B", "#FFC2B2", "#2E9B5B", "#7CCB9A", "#F4EFE6", "#141414"].map((c) => `<div style="flex:1;height:130px;border-radius:16px;background:${c};border:1px solid #333"></div>`).join("")}</div></div>`)],
  ["mada-3", 1800, 1100, page(1800, 1100, `body{background:#f4efe6;font-family:'Inter Tight'}`,
    `<div style="padding:100px 120px;display:grid;grid-template-columns:1fr 1fr;gap:90px;align-items:center">
<div><div style="font-family:'Space Mono';font-size:16px;letter-spacing:.3em;color:#888">SPACING & CORNERS</div>${[4, 8, 12, 16, 24, 32, 48].map((s) => `<div style="display:flex;align-items:center;gap:20px;margin-top:16px"><span style="width:${s * 6}px;height:22px;background:#ff5a36;border-radius:4px"></span><span style="font-family:'Space Mono';font-size:15px">space.${s} · ${s}px</span></div>`).join("")}</div>
<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:26px">${[["sm", 8], ["md", 14], ["lg", 20], ["xl", 26]].map(([n, r]) => `<div style="height:190px;background:#fff;border-radius:${r}px;border:2px solid #141414;padding:18px;display:flex;align-items:flex-end;font-family:'Space Mono';font-size:15px">radius.${n} · ${r}</div>`).join("")}</div></div>`)],
];

const browserInst = await chromium.launch();
const ctx = await browserInst.newContext({ deviceScaleFactor: 1 });
const only = process.argv.slice(2);
for (const [name, w, h, html] of IMAGES.filter(([n]) => !only.length || only.includes(n))) {
  const pg = await ctx.newPage();
  await pg.setViewportSize({ width: w, height: h });
  await pg.setContent(html, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  const png = await pg.screenshot({ type: "png" });
  await sharp(png).resize({ width: Math.min(w, 1600), withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(OUT, `${name}.webp`));
  await pg.close();
  console.log("ok", name);
}
await browserInst.close();
