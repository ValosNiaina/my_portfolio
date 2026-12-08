# Portfolio

Next.js 16 + Framer Motion portfolio with a Services page (fixed prices) and a working order flow.

> **Status: working draft.** Structure, content and ordering are complete. The visual design will be re-tuned to the reference site once it has been inspected.

## Edit your content

| What | File |
| --- | --- |
| Name, bio, hero text, projects, process, toolkit, numbers, availability, testimonials, socials | `src/content/site.ts` |
| Services, fixed prices (examples now), currency, delivery times | `src/content/services.ts` |
| Colours, fonts, spacing | `src/app/globals.css` (variables at the top) |
| Your photo / project images | `public/images/` |

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Orders and contact messages

`/api/order` and `/api/contact` validate the form, recompute prices on the server and email you through [Resend](https://resend.com). Copy `.env.example` to `.env.local` and set:

- `RESEND_API_KEY`
- `ORDER_TO_EMAIL` – where orders arrive
- `ORDER_FROM_EMAIL` – a sender on a domain verified in Resend

Without a key, orders are only printed in the server log. Deploy on Vercel (or any Node host) for the forms to work.

## Static demo (GitHub Pages)

`npm run build:pages` exports a static copy to `out/` with forms in demo mode (nothing is sent). It is published on the `gh-pages` branch.
