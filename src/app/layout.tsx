import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Waves } from "lucide-react";
import SiteNavigation from "./site-navigation";
import PlusBrandBadge from "./plus-brand-badge";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stillwater | A quieter end to the day",
  description:
    "An evening anxiety check-in, gentle thought reframing, and guided breathing—all in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <div className="site-shell">
          <header className="site-header">
            <div className="header-inner">
              <Link className="brand" href="/" aria-label="Stillwater home">
                <span className="brand-mark" aria-hidden="true">
                  <Waves size={21} strokeWidth={1.8} />
                </span>
                <span>Stillwater</span>
                <PlusBrandBadge />
              </Link>

              <div className="header-actions">
                <SiteNavigation />
                <Link className="header-cta" href="/check-in">
                  Open Sanctuary
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </header>

          {children}

          <footer className="site-footer">
            <p>
              Stillwater is a self-reflection tool and is not a replacement for
              professional medical care.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
