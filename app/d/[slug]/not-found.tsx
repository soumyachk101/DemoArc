/**
 * [INPUT]: Receives a missing or unavailable public demo route.
 * [OUTPUT]: Presents a uniform unavailable message.
 * [POS]: Keeps private draft and takedown details off the public page.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export default function DemoUnavailable() {
  return (
    <section className="public-page public-form-page">
      <h1>This demo isn’t available.</h1>
      <p className="surface subtle">Ask the person who shared the demo for a current link.</p>
    </section>
  );
}
