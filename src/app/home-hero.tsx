"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock3,
  LockKeyhole,
  MoonStar,
  Sparkles,
  Waves,
} from "lucide-react";

const HERO_SCENE_IDS = ["lake", "forest", "lavender"] as const;
type HeroSceneId = (typeof HERO_SCENE_IDS)[number];

const HERO_SCENES: Record<
  HeroSceneId,
  { label: string; shortLabel: string; caption: string }
> = {
  lake: {
    label: "Stillwater Lake",
    shortLabel: "Lake",
    caption: "A still lake at dusk",
  },
  forest: {
    label: "Forest Dusk",
    shortLabel: "Forest",
    caption: "A quiet forest at dusk",
  },
  lavender: {
    label: "Lavender Sky",
    shortLabel: "Sky",
    caption: "A softer evening sky",
  },
};

export default function HomeHero() {
  const [activeScene, setActiveScene] = useState<HeroSceneId>("lake");
  const scene = HERO_SCENES[activeScene];

  return (
    <section
      aria-labelledby="home-hero-heading"
      className={`landing-hero landing-hero-scene-${activeScene}`}
    >
      <div className="landing-hero-copy">
        <p className="eyebrow">
          <MoonStar size={15} strokeWidth={1.8} aria-hidden="true" />
          A GENTLER END TO THE DAY
        </p>
        <h1 id="home-hero-heading">Quiet the noise before sleep.</h1>
        <p className="landing-hero-description">
          Stillwater brings together a three-minute evening anxiety check-in, a
          gentle CBT thought reframer, and a guided breathing sanctuary to help
          you settle into your own pace.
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

      <div className="landing-hero-art">
        <div className="hero-landscape-art" aria-hidden="true" />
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
            <small>{scene.caption}</small>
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
        <div className="hero-scene-picker">
          <span aria-live="polite" className="hero-scene-status">
            {scene.label}
          </span>
          <div
            aria-label="Choose a calming scene"
            className="hero-scene-options"
            role="group"
          >
            {HERO_SCENE_IDS.map((sceneId) => (
              <button
                aria-pressed={activeScene === sceneId}
                className={`hero-scene-option${activeScene === sceneId ? " hero-scene-option-active" : ""}`}
                key={sceneId}
                onClick={() => setActiveScene(sceneId)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`hero-scene-swatch hero-scene-swatch-${sceneId}`}
                />
                {HERO_SCENES[sceneId].shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
