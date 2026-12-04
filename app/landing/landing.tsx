/**
 * [INPUT]: Projects the scam-report fixture through the server runner and receives the session flag.
 * [OUTPUT]: Exports Landing with the playable sample, its evidence comparison and the publishing workflow.
 * [POS]: SampleStage owns playback. Landing reads the same projected paths for the comparison and selects account destinations.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import fixture from "@/fixtures/sample-scam-demo.json";
import Link from "next/link";
import { advanceDemo, simulationDisclosure, startDemo, validateDemo, type DemoV1, type PublicStep } from "@/server/runner";
import { LandingFooter } from "./footer";
import styles from "./landing.module.css";
import { SampleStage, type SampleStep } from "./sample-stage";

function projectStep(demo: DemoV1, step: PublicStep): SampleStep | undefined {
  const actions: SampleStep["actions"] = [];
  if (step.kind !== "outcome") {
    for (const { id, label } of step.options) {
      const transition = advanceDemo(demo, step.id, id);
      if (!transition.ok) return;
      const next = projectStep(demo, transition.step);
      if (!next) return;
      actions.push({ id, label, next });
    }
  }
  return { id: step.id, title: step.title, body: step.body, actions };
}

function prepareSample() {
  const result = validateDemo(fixture);
  if (!result.ok) return;
  const { demo } = result;
  const initial = startDemo(demo);
  if (!initial.ok) return;
  const start = projectStep(demo, initial.step);
  if (start) return { title: demo.title, disclosure: demo.disclosure, start };
}

function BranchPrint() {
  return (
    <svg className={styles.branchPrint} viewBox="0 0 320 172" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2.8">
        {Array.from({ length: 12 }, (_, index) => {
          const offset = index * 5;
          return (
            <g key={index}>
              <path d={`M-12 ${34 + offset} H52 C143 ${34 + offset} 148 ${-100 + offset} 243 ${-100 + offset} H333`} />
              <path d={`M-12 ${94 + offset} H52 C143 ${94 + offset} 160 ${18 + offset} 242 ${18 + offset} H333`} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

const workflow = [
  { role: "Organizer", title: "Invite the team", body: "Send an event invitation so builders can join the private workspace." },
  { role: "Builder", title: "Draft the paths", body: "Choose a task, write the choices and give each path an outcome." },
  { role: "Builder", title: "Publish a link", body: "Preview the draft and publish a version the judges can open." },
  { role: "Judge", title: "Replay the demo", body: "Follow one path to its outcome. Start again to try a different choice." },
];

export function Landing({ signedIn }: { signedIn: boolean }) {
  const sample = prepareSample();
  const paths = sample?.start.actions[0]?.next.actions;

  return (
    <div className={styles.landing}>
      <section className={styles.hero} aria-labelledby="landing-title">
        <div className={styles.heroCopy}>
          <h1 id="landing-title">A demo<br />judges can <em>play.</em></h1>
          <p>Turn one decision from your hackathon project into a playable demo. Judges open a link, choose a path and see what happens.</p>
          <a className={styles.sampleLink} href="#sample">Try the sample <span aria-hidden="true">↘</span></a>
        </div>

        <section id="sample" className={styles.stage} aria-labelledby="sample-title" tabIndex={-1}>
          <div className={styles.stageHead}>
            <BranchPrint />
            <h2 id="sample-title">{sample?.title ?? "Sample simulation"}</h2>
            <p className={styles.disclosure}>{sample?.disclosure ?? simulationDisclosure}</p>
          </div>
          {sample ? <SampleStage start={sample.start} /> : (
            <p className={styles.unavailable}>This demo isn’t available.</p>
          )}
        </section>
      </section>

      <section id="topics" className={styles.topics} aria-labelledby="topic-title" tabIndex={-1}>
        <header className={styles.sectionHead}>
          <h2 id="topic-title">What changes when you <em>include the sender?</em></h2>
          <p>Both paths start with the same suspicious message. The evidence you include determines what a reviewer sees.</p>
        </header>
        {paths?.length ? (
          <div className={styles.comparison}>
            {paths.map(({ id, label, next }) => (
              <article key={id} className={styles.path}>
                <p className={styles.caption}>Evidence</p>
                <h3>{label}</h3>
                <dl className={styles.outcome}>
                  <dt>Outcome</dt>
                  <dd>
                    <strong>{next.title}</strong>
                    <p>{next.body}</p>
                  </dd>
                </dl>
              </article>
            ))}
          </div>
        ) : <p className={styles.comparisonUnavailable}>The sample paths are unavailable.</p>}
      </section>

      <section id="how-it-works" className={styles.how} aria-labelledby="workflow-title" tabIndex={-1}>
        <div className={styles.workflowInner}>
          <h2 id="workflow-title">From invitation to <em>replay.</em></h2>
          <ol className={styles.pipeline} role="list">
            {workflow.map(({ role, title, body }) => (
              <li key={title}>
                <span className={styles.role}>{role}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={styles.publish} aria-labelledby="publish-title">
        <div>
          <h2 id="publish-title">{signedIn ? "Open your event workspace" : "Build your event demo"}</h2>
          <p>{signedIn ? "Pick up a draft or publish a version for the judges." : "Create an account, then use your event invitation to start a draft."}</p>
        </div>
        <Link className={styles.accountLink} href={signedIn ? "/" : "/sign-up"}>
          {signedIn ? "Open workspace" : "Create an account"}
        </Link>
      </section>
      <LandingFooter signedIn={signedIn} />
    </div>
  );
}
