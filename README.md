# Stillwater

Stillwater is an evening-calm mental wellness app for reflection, gentle thought reframing, and guided relaxation. It is a self-reflection tool and is not a replacement for professional medical care.

## Features

- **Landing page** — An introduction to Stillwater's reflection and relaxation tools.
- **Daily Mood & CBT Thought Reframer** — Record a mood, select emotion and trigger tags, write a private brain-dump, and optionally work through three guided reframing prompts.
- **Breathing pacer** — Follow Box Breathing, 4-7-8, or Physiological Sigh pacing with animated guidance, optional synthesized Web Audio chimes, and session controls.
- **5-4-3-2-1 Grounding Guide** — Work through the senses with checklists and optional notes.
- **Insights and demo mode** — Review reflection summaries, mood trends in a responsive SVG chart, and frequently selected tags. Load a sample journey to preview the dashboard without saving sample entries.
- **Local-first privacy and export** — Reflections are stored in the browser's local storage. Export saved entries as JSON or clear them from Insights.

## Tech stack

- [Next.js](https://nextjs.org/) App Router
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide React](https://lucide.dev/) icons

## Run locally

Install [Node.js](https://nodejs.org/) and npm, then from the project root run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Monetization Setup (Stripe)

Create a Stillwater Plus Payment Link in Stripe, then paste it into `.env.local`:

```env
NEXT_PUBLIC_STRIPE_PLUS_LINK=https://buy.stripe.com/...
```

Restart the dev server after changing the value. Without a link, the Plus
button opens a no-payment demo checkout preview.

Useful project scripts:

```bash
npm run lint
npm run build
npm run start
```

## Deploy to Vercel

1. Push the project to a Git provider supported by Vercel.
2. In [Vercel](https://vercel.com/), choose **Add New → Project** and import the repository.
3. Keep the detected Next.js framework settings. The build command is `npm run build`. To enable live Plus checkout, add `NEXT_PUBLIC_STRIPE_PLUS_LINK` in the project’s environment settings as described above.
4. Select **Deploy**. Vercel will build the app and provide a deployment URL.

Future pushes to the connected repository can trigger new deployments automatically.
