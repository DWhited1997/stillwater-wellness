# Stillwater

Stillwater is an evening-calm mental wellness app for reflection, gentle thought reframing, and guided relaxation. It is a self-reflection tool and is not a replacement for professional medical care.

## Features

- **Landing page** — An introduction to Stillwater's reflection and relaxation tools.
- **Daily Mood & CBT Thought Reframer** — Record a mood, select emotion and trigger tags, write a private brain-dump, and optionally work through three guided reframing prompts.
- **Breathing pacer** — Follow Box Breathing, 4-7-8, or Physiological Sigh pacing with animated guidance, optional synthesized Web Audio chimes, and session controls.
- **5-4-3-2-1 Grounding Guide** — Work through the senses with checklists and optional notes.
- **Insights and demo mode** — Review reflection summaries, mood trends in a responsive SVG chart, and frequently selected tags. Load a sample journey to preview the dashboard without saving sample entries.
- **Wellness report sharing** — Download insights as a PDF or PNG, or email the report through Resend.
- **Local-first privacy and export** — Reflections are stored in account-separated browser storage. Export saved entries as JSON or clear them from Insights.
- **Email and phone authentication** — Register or sign in with a password or one-time code using Supabase Auth, or try the local interactive demo mode.

## Tech stack

- [Next.js](https://nextjs.org/) App Router
- [TypeScript](https://www.typescriptlang.org/)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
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

## Authentication Setup (Supabase)

Add your Supabase project URL and anon key to `.env.local` to enable email and
phone authentication:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Enable the Email and Phone providers in Supabase Auth. For email code entry,
configure the confirmation email template to show the OTP token (`{{ .Token }}`);
configure an SMS provider for phone verification. Restart the dev server after
changing environment values. When either value is missing, Stillwater uses
interactive demo auth and displays generated codes on screen. Demo accounts and
reflections are stored only in this browser; they do not sync across devices.

## Report Email Setup (Resend)

Add your Resend API key to `.env.local` to enable report delivery:

```env
RESEND_API_KEY=re_your_api_key
RESEND_FROM_EMAIL=Stillwater Reports <reports@your-verified-domain.com>
```

`RESEND_FROM_EMAIL` is optional; when omitted, the app uses Resend's
`onboarding@resend.dev` sender, which is intended for testing. Verify your
sending domain with Resend before using a custom sender in production. Without
an API key, the app runs in demo mode and downloads the report instead of
sending email. Restart the dev server after changing environment values.

Useful project scripts:

```bash
npm run lint
npm run build
npm run start
```

## Deploy to Vercel

1. Push the project to a Git provider supported by Vercel.
2. In [Vercel](https://vercel.com/), choose **Add New → Project** and import the repository.
3. Keep the detected Next.js framework settings. The build command is `npm run build`. Add `NEXT_PUBLIC_STRIPE_PLUS_LINK` for live Plus checkout, both Supabase Auth variables for live registration and sign-in, and `RESEND_API_KEY` (plus optional `RESEND_FROM_EMAIL`) for report email delivery, as described above.
4. Select **Deploy**. Vercel will build the app and provide a deployment URL.

Future pushes to the connected repository can trigger new deployments automatically.
