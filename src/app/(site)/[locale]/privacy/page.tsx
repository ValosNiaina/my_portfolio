import { pageMeta } from "@/lib/seo";
import { getDict } from "@/i18n/dictionaries";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data";
import type { Locale } from "@/i18n/config";

const T = {
  en: {
    title: "Privacy",
    updated: "Last updated: 11 December 2026",
    sections: [
      ["Visit statistics (always on, anonymous)", [
        "To know how many people visit this portfolio, each page view is counted in my own database: the page, the time, the referring website, the type of device and browser, and the approximate country and city provided by the hosting service.",
        "No cookie is used and nothing is stored in your browser for this. Your IP address is never stored: it is only mixed, for a few milliseconds, into an anonymous code that changes every day, so I cannot recognise you from one day to the next.",
        "Robots, and visitors whose browser sends “Do Not Track” or “Global Privacy Control”, are not counted at all.",
      ]],
      ["Optional statistics (only if you click “Accept”)", [
        "If you accept, a random identifier is kept in your browser (local storage). It lets me see which pages, projects and services you looked at and which contact buttons you used, and link this history to a request if you decide to send one.",
        "It contains no name, email or other personal information, and it is not shared with anyone or used for advertising. If you decline, nothing of this is recorded. You can change your choice at any time with “Privacy settings” at the bottom of every page.",
      ]],
      ["Reactions (only when you click one)", [
        "When you react to my profile or a project (❤️ 👍 🔥 👏 💡), a separate random identifier is created in your browser (local storage) so that you can change or remove your reaction and so that each person counts once. It is not linked to the statistics above.",
        "On the server this identifier is stored only as a coded value, together with a coded version of your network address used to stop spam (the address itself is not stored, and the code is erased after 90 days). Nobody else can see who reacted: only the totals are public.",
      ]],
      ["Prices and currency", [
        "Prices are shown in Ariary to visitors in Madagascar, in US dollars (converted from the euro price with the European Central Bank reference rate) to visitors in countries that use the dollar, and in euros elsewhere. The country comes from the approximate location the hosting service derives from your connection; it is used only to choose the currency, and neither your IP address nor your country is stored for this. No precise location is ever requested.",
        "If you choose a currency with the € / $ / Ar switch, your choice is kept for one year in a small cookie (vn-cur) that contains only “EUR”, “USD” or “MGA”.",
      ]],
      ["Requests you send", [
        "When you use the order or contact form, the information you choose to give (name, email, optional WhatsApp number and company, the service, your description, budget and deadline) is used only to reply to you and prepare a quote. It is never sold or shared.",
      ]],
      ["Storage and retention", [
        "Data is stored in a private database (Neon, PostgreSQL) used only by this website, behind an authenticated dashboard that only I can access. Visit statistics are deleted automatically after about 13 months. Requests are kept until the project is finished or until you ask for their deletion.",
      ]],
      ["Your rights", [
        "You can ask me at any time to see, correct or delete the information linked to you. Write to the email address below; to remove the optional identifier yourself, choose “Decline” in Privacy settings.",
      ]],
    ],
    contact: "Contact",
  },
  fr: {
    title: "Confidentialité",
    updated: "Dernière mise à jour : 11 décembre 2026",
    sections: [
      ["Statistiques de visite (toujours actives, anonymes)", [
        "Pour savoir combien de personnes visitent ce portfolio, chaque page vue est comptée dans ma propre base de données : la page, l'heure, le site d'où vous venez, le type d'appareil et de navigateur, et le pays et la ville approximatifs fournis par l'hébergeur.",
        "Aucun cookie n'est utilisé et rien n'est enregistré dans votre navigateur pour cela. Votre adresse IP n'est jamais conservée : elle sert seulement, quelques millisecondes, à calculer un code anonyme qui change chaque jour, ce qui m'empêche de vous reconnaître d'un jour à l'autre.",
        "Les robots, ainsi que les visiteurs dont le navigateur envoie « Do Not Track » ou « Global Privacy Control », ne sont pas comptés du tout.",
      ]],
      ["Statistiques facultatives (seulement si vous cliquez sur « Accepter »)", [
        "Si vous acceptez, un identifiant aléatoire est conservé dans votre navigateur (stockage local). Il me permet de voir les pages, projets et services consultés et les boutons de contact utilisés, et de relier cet historique à une demande si vous choisissez d'en envoyer une.",
        "Il ne contient ni nom, ni e-mail, ni autre information personnelle, et il n'est partagé avec personne ni utilisé pour de la publicité. Si vous refusez, rien de tout cela n'est enregistré. Vous pouvez changer d'avis à tout moment avec « Préférences de confidentialité » en bas de chaque page.",
      ]],
      ["Réactions (seulement quand vous en cliquez une)", [
        "Quand vous réagissez à mon profil ou à un projet (❤️ 👍 🔥 👏 💡), un identifiant aléatoire distinct est créé dans votre navigateur (stockage local) pour que vous puissiez modifier ou retirer votre réaction et que chaque personne ne compte qu'une fois. Il n'est pas relié aux statistiques ci-dessus.",
        "Sur le serveur, cet identifiant est enregistré uniquement sous forme codée, avec une version codée de votre adresse réseau qui sert à bloquer le spam (l'adresse elle-même n'est pas conservée, et le code est effacé après 90 jours). Personne ne peut voir qui a réagi : seuls les totaux sont publics.",
      ]],
      ["Prix et devise", [
        "Les prix sont affichés en ariary aux visiteurs à Madagascar, en dollars américains (convertis depuis le prix en euros avec le taux de référence de la Banque centrale européenne) aux visiteurs des pays qui utilisent le dollar, et en euros ailleurs. Le pays provient de la localisation approximative que l'hébergeur déduit de votre connexion ; il sert uniquement à choisir la devise, et ni votre adresse IP ni votre pays ne sont enregistrés pour cela. Aucune localisation précise n'est jamais demandée.",
        "Si vous choisissez une devise avec le sélecteur € / $ / Ar, votre choix est conservé un an dans un petit cookie (vn-cur) qui contient seulement « EUR », « USD » ou « MGA ».",
      ]],
      ["Les demandes que vous envoyez", [
        "Quand vous utilisez le formulaire de commande ou de contact, les informations que vous choisissez de donner (nom, e-mail, numéro WhatsApp et entreprise facultatifs, service, description, budget et délai) servent uniquement à vous répondre et à préparer un devis. Elles ne sont jamais vendues ni partagées.",
      ]],
      ["Stockage et durée de conservation", [
        "Les données sont stockées dans une base privée (Neon, PostgreSQL) utilisée uniquement par ce site, derrière un tableau de bord protégé auquel je suis le seul à accéder. Les statistiques de visite sont supprimées automatiquement après environ 13 mois. Les demandes sont conservées jusqu'à la fin du projet ou jusqu'à ce que vous en demandiez la suppression.",
      ]],
      ["Vos droits", [
        "Vous pouvez à tout moment me demander de consulter, corriger ou supprimer les informations qui vous concernent. Écrivez à l'adresse ci-dessous ; pour retirer vous-même l'identifiant facultatif, choisissez « Refuser » dans les préférences de confidentialité.",
      ]],
    ],
    contact: "Contact",
  },
} as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "/privacy", { title: T[locale === "fr" ? "fr" : "en"].title, description: getDict(locale).seo.privacy, page: "privacy" });
}

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const locale = (await params).locale as Locale;
  const t = T[locale === "fr" ? "fr" : "en"];
  const profile = await getSetting("profile");
  return (
    <section className="wrap pt-40 md:pt-52 pb-32 max-w-3xl">
      <h1 className="h2 mb-3">{t.title}</h1>
      <p className="label mb-14">{t.updated}</p>
      <div className="grid gap-12">
        {t.sections.map(([h, ps]) => (
          <div key={h}>
            <h2 className="h3 mb-4">{h}</h2>
            <div className="grid gap-4 text-[var(--muted)] leading-[1.65]">{ps.map((p, i) => <p key={i}>{p}</p>)}</div>
          </div>
        ))}
        <div>
          <h2 className="h3 mb-4">{t.contact}</h2>
          <a href={`mailto:${profile.email}`} className="underline">{profile.email}</a>
        </div>
      </div>
    </section>
  );
}
