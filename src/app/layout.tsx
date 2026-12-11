import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SiteNavigation from "./site-navigation";
import AccountStatus from "./account-status";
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
                <Image
                  alt=""
                  aria-hidden="true"
                  className="brand-logo"
                  height={36}
                  src="/stillwater-logo.jpeg"
                  width={36}
                />
                <span>Stillwater</span>
                <PlusBrandBadge />
              </Link>

              <div className="header-actions">
                <SiteNavigation />
                <AccountStatus />
                <Link className="header-cta" href="/check-in">
                  Open Sanctuary
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </header>

          {children}

          <footer className="site-footer">
            <Link className="footer-brand" href="/" aria-label="Stillwater home">
              <Image
                alt=""
                aria-hidden="true"
                className="brand-logo"
                height={36}
                src="/stillwater-logo.jpeg"
                width={36}
              />
              <span>Stillwater</span>
            </Link>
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
