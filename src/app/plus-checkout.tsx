"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, LockKeyhole, X } from "lucide-react";
import { setPlusUnlocked, usePlusStatus } from "./plus-status";

const stripePlusLink =
  process.env.NEXT_PUBLIC_STRIPE_PLUS_LINK || "#demo-checkout";
const isDemoCheckout = stripePlusLink === "#demo-checkout";

const plusFeatures = [
  "Unlimited CBT Reframing",
  "4-7-8 Audio Chimes",
  "Full Trends & Export",
];

export default function PlusCheckout() {
  const [isOpen, setIsOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { error } = usePlusStatus();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  function openCheckout() {
    if (isDemoCheckout) {
      setIsOpen(true);
      return;
    }
    window.open(stripePlusLink, "_blank", "noopener,noreferrer");
  }

  function simulateUnlock() {
    if (setPlusUnlocked(true)) {
      setIsOpen(false);
    }
  }

  return (
    <>
      <button
        className="pricing-plus-button"
        onClick={openCheckout}
        type="button"
      >
        {isDemoCheckout ? "Preview Stillwater Plus" : "Continue to checkout"}
        <ArrowRight size={15} aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          className="plus-checkout-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <section
            aria-labelledby="plus-checkout-title"
            aria-modal="true"
            className="plus-checkout-modal"
            role="dialog"
          >
            <button
              aria-label="Close checkout preview"
              className="plus-checkout-close"
              onClick={() => setIsOpen(false)}
              ref={closeButtonRef}
              type="button"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <span className="plus-checkout-icon" aria-hidden="true">
              <LockKeyhole size={21} strokeWidth={1.7} />
            </span>
            <p className="card-kicker">A CALMER WAY TO CONTINUE</p>
            <h2 id="plus-checkout-title">Stillwater Plus Checkout</h2>
            <p className="plus-checkout-intro">
              A little more space for your reflection practice.
            </p>
            <div className="plus-checkout-price">
              <strong>$7</strong>
              <span>per month</span>
            </div>
            <ul className="plus-checkout-features">
              {plusFeatures.map((feature) => (
                <li key={feature}>
                  <Check size={15} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <p className="plus-checkout-demo-note">
              Demo preview — no payment will be taken.
            </p>
            <button
              className="plus-checkout-unlock"
              onClick={simulateUnlock}
              type="button"
            >
              Simulate Plus Unlock (Demo)
            </button>
            {error && (
              <p className="plus-checkout-error" role="alert">
                {error}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
