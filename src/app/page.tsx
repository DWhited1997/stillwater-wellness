import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock3,
  Heart,
  LockKeyhole,
  MoonStar,
  Sparkles,
  Waves,
} from "lucide-react";

const features = [
  {
    icon: Sparkles,
    title: "3-Minute CBT Thought Reframing",
    description:
      "Meet a stressful thought with curiosity, find a gentler fact, and choose one small thing to set down for tonight.",
    label: "A clearer perspective",
  },
  {
    icon: Waves,
    title: "Somatic 4-7-8 & Box Breathing",
    description:
      "Follow a soft visual rhythm and optional singing-bowl chimes as your breath finds a steadier pace.",
    label: "A softer landing",
  },
  {
    icon: LockKeyhole,
    title: "Local-First Private Insights",
    description:
      "See the patterns in your reflections over time. Your entries stay in your browser, under your control.",
    label: "Yours, always",
  },
];

const freeFeatures = [
  "Daily Check-In",
  "Box Breathing",
  "7-Day History",
];

const plusFeatures = [
  "Unlimited CBT Reframing",
  "4-7-8 Audio Chimes",
  "Full Trends & Export",
];

export default function Home() {
  return (
    <main className="landing-page">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="eyebrow">
            <MoonStar size={15} strokeWidth={1.8} aria-hidden="true" />
            A GENTLER END TO THE DAY
          </p>
          <h1>Quiet the noise before sleep.</h1>
          <p className="landing-hero-description">
            Stillwater brings together a three-minute evening anxiety check-in,
            a gentle CBT thought reframer, and a guided breathing sanctuary to
            help you settle into your own pace.
          </p>
          <div className="landing-hero-actions">
            <Link className="landing-primary-button" href="/check-in">
              Start Evening Check-In
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="landing-secondary-button" href="/breathe">
              <Waves size={16} aria-hidden="true" />
              Try Breathing Pacer
            </Link>
          </div>
          <div className="landing-reassurance">
            <LockKeyhole size={14} strokeWidth={1.8} aria-hidden="true" />
            No account needed. Your reflections stay on your device.
          </div>
        </div>

        <div
          aria-label="A softly glowing breathing circle beneath a crescent moon"
          className="landing-hero-art"
          role="img"
        >
          <div className="hero-art-glow" aria-hidden="true" />
          <div className="hero-art-moon" aria-hidden="true">
            <MoonStar size={27} strokeWidth={1.4} />
          </div>
          <div className="hero-breath-rings" aria-hidden="true">
            <span />
            <span />
            <span />
            <span className="hero-breath-orb">
              <Waves size={27} strokeWidth={1.5} />
            </span>
          </div>
          <div className="hero-art-caption">
            <span className="hero-caption-icon" aria-hidden="true">
              <Clock3 size={15} />
            </span>
            <span>
              <strong>One small pause</strong>
              <small>Just for tonight</small>
            </span>
            <Sparkles
              className="hero-caption-sparkle"
              size={16}
              aria-hidden="true"
            />
          </div>
          <span className="hero-art-star hero-art-star-one" aria-hidden="true" />
          <span className="hero-art-star hero-art-star-two" aria-hidden="true" />
          <span className="hero-art-star hero-art-star-three" aria-hidden="true" />
        </div>
      </section>

      <section
        aria-labelledby="features-heading"
        className="landing-features"
        id="how-it-helps"
      >
        <div className="landing-section-heading">
          <p className="card-kicker">A LITTLE SUPPORT, WHEN YOU NEED IT</p>
          <h2 id="features-heading">Make room for a quieter evening.</h2>
          <p>
            Small, thoughtful practices to help you notice what&apos;s here and
            decide what can wait until tomorrow.
          </p>
        </div>
        <div className="feature-grid">
          {features.map(({ icon: Icon, title, description, label }) => (
            <article className="feature-card" key={title}>
              <span className="feature-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={1.7} />
              </span>
              <p className="feature-label">{label}</p>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="privacy-banner" aria-labelledby="privacy-heading">
        <span className="privacy-banner-icon" aria-hidden="true">
          <LockKeyhole size={22} strokeWidth={1.7} />
        </span>
        <div>
          <p className="card-kicker">YOUR SPACE, YOURS ALONE</p>
          <h2 id="privacy-heading">Private by design. On your terms.</h2>
          <p>
            Your reflections stay 100% on your device in this browser. No
            accounts, no cloud tracking, and no one else reading over your
            shoulder.
          </p>
        </div>
        <span className="privacy-banner-check" aria-hidden="true">
          <Check size={18} strokeWidth={2} />
        </span>
      </section>

      <section
        aria-labelledby="pricing-heading"
        className="landing-pricing"
        id="pricing"
      >
        <div className="landing-section-heading">
          <p className="card-kicker">SIMPLE, GENTLE PLANS</p>
          <h2 id="pricing-heading">Start where you are.</h2>
          <p>
            Begin with the essentials. Choose more room when it feels right.
          </p>
        </div>
        <div className="pricing-grid">
          <article className="pricing-card">
            <div className="pricing-card-heading">
              <div>
                <p className="pricing-plan-label">A thoughtful place to begin</p>
                <h3>Stillwater Free</h3>
              </div>
              <span className="pricing-plan-mark" aria-hidden="true">
                <Heart size={18} strokeWidth={1.7} />
              </span>
            </div>
            <p className="pricing-price">
              $0<span>/mo</span>
            </p>
            <p className="pricing-description">
              A calm daily ritual, with no account required.
            </p>
            <ul>
              {freeFeatures.map((feature) => (
                <li key={feature}>
                  <Check size={15} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <Link className="pricing-free-button" href="/check-in">
              Start for free
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </article>

          <article className="pricing-card pricing-card-plus">
            <span className="pricing-coming-soon">PLUS PREVIEW</span>
            <div className="pricing-card-heading">
              <div>
                <p className="pricing-plan-label">A little more space</p>
                <h3>Stillwater Plus</h3>
              </div>
              <span className="pricing-plan-mark" aria-hidden="true">
                <Sparkles size={18} strokeWidth={1.7} />
              </span>
            </div>
            <p className="pricing-price">
              $7<span>/mo</span>
            </p>
            <p className="pricing-description">
              More ways to reflect, breathe, and look back.
            </p>
            <ul>
              {plusFeatures.map((feature) => (
                <li key={feature}>
                  <Check size={15} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <button className="pricing-plus-button" disabled type="button">
              Plus is coming soon
            </button>
          </article>
        </div>
        <p className="pricing-footnote">
          Plan details are a preview. Plus billing is not available yet.
        </p>
      </section>

      <section className="landing-final-cta" aria-labelledby="final-cta-heading">
        <span className="final-cta-icon" aria-hidden="true">
          <MoonStar size={20} strokeWidth={1.7} />
        </span>
        <h2 id="final-cta-heading">You can set the day down for a moment.</h2>
        <p>Begin with one gentle check-in. There&apos;s no right way to do it.</p>
        <Link className="landing-primary-button" href="/check-in">
          Open your sanctuary
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
