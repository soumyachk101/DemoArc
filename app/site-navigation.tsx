/**
 * [INPUT]: Receives the server-resolved sign-in state and derives the landing URL for native fragment links.
 * [OUTPUT]: Exports SiteNavigation with product links, account links, and a mobile disclosure.
 * [POS]: Sits inside the shared masthead. Signed-in section links select the public view of the home route.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, useRef, useState } from "react";
import styles from "./site-navigation.module.css";

const sections = [
  { id: "topics", label: "Topics" },
  { id: "how-it-works", label: "How it works" },
  { id: "sample", label: "Try the sample" },
];

export function SiteNavigation({ signedIn }: { signedIn: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const landing = signedIn ? "/?view=landing" : "/";
  const pathname = usePathname();
  const query = useSearchParams();
  const onLanding = pathname === "/" && (!signedIn || query.get("view") === "landing");

  function dismiss() {
    if (!expanded) return;
    setExpanded(false);
    toggle.current?.focus({ preventScroll: true });
  }

  return (
    <nav aria-label="Primary" className={styles.header}>
      <div
        className={styles.nav}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && expanded) {
            event.preventDefault();
            dismiss();
          }
        }}
      >
        <Link href={landing} className={styles.brand} onNavigate={() => setExpanded(false)}>
          <svg className={styles.mark} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
            <path d="M8 26h3c8 0 5-16 14-16h3M14 25c5-3 7-5 14-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="8" cy="26" r="2.4" fill="currentColor" />
            <circle cx="28" cy="10" r="2.4" fill="currentColor" />
            <circle cx="28" cy="20" r="2.4" fill="currentColor" />
          </svg>
          <span>DemoArc<span className={styles.period}>.</span></span>
        </Link>
        <button
          type="button"
          ref={toggle}
          className={styles.toggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((open) => !open)}
        >
          Menu<span className={styles.menuIcon} aria-hidden="true" />
        </button>
        <div id={panelId} className={styles.panel} data-expanded={expanded}>
          <div className={styles.productLinks}>
            {sections.map(({ id, label }) => (
              <a key={id} href={`${onLanding ? "" : landing}#${id}`} onClick={() => setExpanded(false)}>{label}</a>
            ))}
          </div>
          <div className={styles.accountLinks}>
            {signedIn ? (
              <Link href="/" className={styles.action} onNavigate={dismiss}>Open workspace</Link>
            ) : (
              <>
                <Link href="/sign-in" onNavigate={dismiss}>Sign in</Link>
                <Link href="/sign-up" className={styles.action} onNavigate={dismiss}>Sign up</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
