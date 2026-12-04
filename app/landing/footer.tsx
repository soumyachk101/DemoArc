/**
 * [INPUT]: Receives the session flag from Landing and uses the landing stylesheet.
 * [OUTPUT]: Exports LandingFooter with section anchors and account destinations.
 * [POS]: Gives guests account entry and returns members to the workspace from the landing page.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import Link from "next/link";
import styles from "./landing.module.css";

export function LandingFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerIntro}>
          <Link href={signedIn ? "/?view=landing" : "/"} className={styles.wordmark}>DemoArc<span>.</span></Link>
          <p>Hackathon demos judges can play without an account.</p>
        </div>
        <nav aria-label="Footer" className={styles.footerLinks}>
          <div>
            <h2>Explore</h2>
            <a href="#sample">Try the sample</a>
            <a href="#topics">Compare the paths</a>
            <a href="#how-it-works">How it works</a>
          </div>
          <div>
            <h2>For teams</h2>
            {signedIn ? (
              <Link href="/">Open workspace</Link>
            ) : (
              <>
                <Link href="/sign-in">Sign in</Link>
                <Link href="/sign-up">Sign up</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </footer>
  );
}
