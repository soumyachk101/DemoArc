/**
 * [INPUT]: uses the synthetic scam-report fixture and the v1 runner
 * [OUTPUT]: checks graph validation, public step projection, and deterministic outcomes
 * [POS]: exercises Q01 and Q02 without PostgreSQL or an HTTP server
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import assert from "node:assert/strict";
import test from "node:test";
import sample from "../fixtures/sample-scam-demo.json" with { type: "json" };
import { advanceDemo, getPublicStep, startDemo, validateDemo } from "./runner.ts";

test("Q01: the synthetic sample has distinct outcomes and exposes only public step data", () => {
  const validated = validateDemo(sample);
  assert.ok(validated.ok);
  const { demo } = validated;

  const start = startDemo(demo);
  assert.ok(start.ok);
  assert.equal(start.state, "active");
  assert.deepEqual(start.step, {
    id: "intro", kind: "explain", title: "A suspicious message", body: sample.steps[0].body,
    options: [{ id: "continue", label: "Continue" }],
  });

  const selection = advanceDemo(demo, start.step.id, "continue");
  assert.ok(selection.ok);
  assert.notEqual(selection.step.kind, "outcome");
  assert.equal(selection.step.id, "evidence");
  assert.deepEqual(selection.step, getPublicStep(demo, "evidence"));
  assert.equal(Object.hasOwn(selection.step, "next"), false);
  if (selection.step.kind !== "outcome") {
    assert.ok(selection.step.options.every((option) => !Object.hasOwn(option, "next")));
  }

  for (const [action, outcome] of [["no-context", "needs-review"], ["with-context", "ready-to-review"]]) {
    const result = advanceDemo(demo, selection.step.id, action);
    assert.ok(result.ok);
    assert.equal(result.state, "completed");
    assert.equal(result.step.id, outcome);
    assert.deepEqual(advanceDemo(demo, selection.step.id, action), result);
  }
});

test("Q01: the runner rejects unknown steps, unknown actions, and terminal mutations", () => {
  const validated = validateDemo(sample);
  assert.ok(validated.ok);
  for (const [step, action, code] of [
    ["missing", "continue", "unknown_step"],
    ["intro", "with-context", "invalid_action"],
    ["evidence", "missing", "invalid_action"],
    ["ready-to-review", "continue", "terminal_step"],
  ]) {
    const result = advanceDemo(validated.demo, step, action);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, code);
  }
});

type Fixture = typeof sample;

function assertInvalid(input: unknown, code: string, path: string) {
  const result = validateDemo(input);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, code);
  assert.equal(result.error.path, path);
}

const invalidGraphs: [string, (demo: Fixture) => void, string][] = [
  ["a cycle", (demo) => { demo.steps[0].next = "intro"; }, "/steps/0/next"],
  ["a missing edge", (demo) => { demo.steps[0].next = "missing"; }, "/steps/0/next"],
  ["a missing start", (demo) => { demo.start = "missing"; }, "/start"],
  ["an unreachable step", (demo) => { demo.steps[1].options![0].next = "ready-to-review"; }, "/steps/2"],
  ["a duplicate step ID", (demo) => { demo.steps[3].id = demo.steps[2].id; }, "/steps/3/id"],
  ["a duplicate option ID", (demo) => { demo.steps[1].options![0].id = demo.steps[1].options![1].id; }, "/steps/1/options/1/id"],
];

for (const [name, edit, path] of invalidGraphs) {
  test(`Q02: rejects ${name}`, () => {
    const demo = structuredClone(sample);
    edit(demo);
    assertInvalid(demo, "invalid_graph", path);
  });
}

test("Q02: rejects unsupported versions, structural errors, and HTML at the field path", () => {
  assertInvalid({ ...sample, version: 2 }, "unsupported_version", "/version");
  assertInvalid({ ...sample, disclosure: "Live" }, "invalid_document", "/disclosure");

  const demo = structuredClone(sample);
  demo.steps[1].options![0].label = "<b>Sample</b>";
  assertInvalid(demo, "invalid_document", "/steps/1/options/0/label");
  demo.steps[1].options![0].label = "5 < 10";
  assert.ok(validateDemo(demo).ok);
  demo.steps[1].options![0].label = "";
  assertInvalid(demo, "invalid_document", "/steps/1/options/0/label");
});

test("Q02: measures the payload limit in UTF-8 bytes", () => {
  const text = "📨".repeat(500);
  const demo = {
    ...sample,
    steps: Array.from({ length: 12 }, (_, index) => ({
      id: index === 0 ? sample.start : `step-${index}`,
      kind: index === 11 ? "outcome" : "explain",
      title: text,
      body: text,
      ...(index < 11 ? { next: `step-${index + 1}` } : {}),
    })),
  };
  assert.ok(JSON.stringify(demo).length < 32 * 1024);
  assertInvalid(demo, "document_too_large", "");
});

test("Q02: accepts distinct choices that converge at a reachable outcome", () => {
  const demo = structuredClone(sample);
  demo.steps[1].options![0].next = "ready-to-review";
  demo.steps.splice(2, 1);
  assert.ok(validateDemo(demo).ok);
});
