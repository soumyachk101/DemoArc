/**
 * [INPUT]: Uses the current page session, SiteNavigation, and the shared canvas stylesheet.
 * [OUTPUT]: Provides the document language, navigation skip target, and product masthead.
 * [POS]: Wraps private workspace and public simulation routes.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { Metadata } from "next";
import { getPageSession } from "@/server/auth";
import type { ReactNode } from "react";
import { SiteNavigation } from "./site-navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DemoArc", template: "%s | DemoArc" },
  description: "Create and share interactive project simulations using sample data.",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getPageSession();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">Skip to content</a>
        <header className="masthead">
          <SiteNavigation signedIn={Boolean(session)} />
        </header>
        <main id="content" tabIndex={-1}>{children}</main>
      </body>
    </html>
  );
}
