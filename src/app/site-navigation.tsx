"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { setPlusUnlocked, usePlusStatus } from "./plus-status";

const navigationItems = [
  { label: "Home", href: "/" },
  { label: "Check-In", href: "/check-in" },
  { label: "Breathe", href: "/breathe" },
  { label: "Insights", href: "/insights" },
];

export default function SiteNavigation() {
  const pathname = usePathname();
  const { unlocked, error } = usePlusStatus();

  return (
    <nav className="main-nav" aria-label="Main navigation">
      {navigationItems.map(({ label, href }) => {
        const isActive =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={`nav-link${isActive ? " nav-link-active" : ""}`}
            href={href}
            key={href}
          >
            {label}
          </Link>
        );
      })}
      <button
        aria-label="Preview Plus"
        aria-pressed={unlocked}
        className={`plus-preview-toggle${unlocked ? " plus-preview-toggle-active" : ""}`}
        onClick={() => setPlusUnlocked(!unlocked)}
        title={unlocked ? "Turn off Plus preview" : "Preview Plus"}
        type="button"
      >
        <span className="plus-preview-toggle-full">
          {unlocked ? "Plus preview on" : "Preview Plus"}
        </span>
        <span className="plus-preview-toggle-short">
          {unlocked ? "Plus on" : "Plus"}
        </span>
      </button>
      {error && (
        <span className="plus-storage-error" role="alert">
          {error}
        </span>
      )}
    </nav>
  );
}
