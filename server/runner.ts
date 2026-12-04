/**
 * [INPUT]: uses the v1 JSON Schema, stored step IDs, and caller-selected action IDs
 * [OUTPUT]: validates demo documents and projects playable steps without exposing graph edges
 * [POS]: pure graph logic shared by draft validation, preview, and published runs
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */

import Ajv2020 from "ajv/dist/2020.js";
import schema from "../contracts/demo-v1.schema.json" with { type: "json" };

export const simulationDisclosure = "Interactive simulation · sample data only";
const maxDocumentBytes = 32 * 1024;
const htmlPattern = /<(?:[!?]|\/?[a-z][^>]*>)/iu;

const validateShape = new Ajv2020({ discriminator: true }).compile<DemoV1>({
  ...schema,
  properties: {
    ...schema.properties,
    steps: {
      ...schema.properties.steps,
      items: { ...schema.properties.steps.items, type: "object", discriminator: { propertyName: "kind" } },
    },
  },
});

type DemoOption = Readonly<{ id: string; label: string; next: string }>;
type StepText = Readonly<{ id: string; title: string; body: string }>;

export type DemoStep = StepText & (
  | Readonly<{ kind: "explain"; next: string }>
  | Readonly<{ kind: "choice" | "sample"; options: readonly DemoOption[] }>
  | Readonly<{ kind: "outcome" }>
);

export type DemoV1 = Readonly<{
  version: 1;
  title: string;
  disclosure: typeof simulationDisclosure;
  start: string;
  steps: readonly DemoStep[];
}>;

type ErrorResult<Code extends string, Details = unknown> = {
  ok: false;
  error: { code: Code; message: string } & Details;
};

export type DemoValidationResult =
  | { ok: true; demo: DemoV1 }
  | ErrorResult<"invalid_document" | "unsupported_version" | "document_too_large" | "invalid_graph", { path: string }>;

export type PublicStep = StepText & (
  | Readonly<{ kind: "explain" | "choice" | "sample"; options: readonly Pick<DemoOption, "id" | "label">[] }>
  | Readonly<{ kind: "outcome" }>
);

export type DemoTransitionResult =
  | { ok: true; step: PublicStep; state: "active" | "completed" }
  | ErrorResult<"unknown_step" | "invalid_action" | "terminal_step">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pointerSegment(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

function htmlField(demo: DemoV1): string | undefined {
  if (htmlPattern.test(demo.title)) return "/title";
  for (const [index, step] of demo.steps.entries()) {
    if (htmlPattern.test(step.title)) return `/steps/${index}/title`;
    if (htmlPattern.test(step.body)) return `/steps/${index}/body`;
    if (step.kind === "choice" || step.kind === "sample") {
      const invalid = step.options.findIndex((option) => htmlPattern.test(option.label));
      if (invalid !== -1) return `/steps/${index}/options/${invalid}/label`;
    }
  }
}

type GraphIssue = { path: string; message: string };
type Edge = { target: string; path: string };

function graphError(demo: DemoV1): GraphIssue | undefined {
  const nodes = new Map<string, { path: string; edges: Edge[] }>();
  for (const [index, step] of demo.steps.entries()) {
    const path = `/steps/${index}`;
    if (nodes.has(step.id)) return { path: `${path}/id`, message: `Duplicate step ID "${step.id}".` };
    const edges: Edge[] = [];
    if (step.kind === "explain") edges.push({ target: step.next, path: `${path}/next` });
    if (step.kind === "choice" || step.kind === "sample") {
      const optionIds = new Set<string>();
      for (const [optionIndex, option] of step.options.entries()) {
        const optionPath = `${path}/options/${optionIndex}`;
        if (optionIds.has(option.id)) {
          return { path: `${optionPath}/id`, message: `Duplicate option ID in step "${step.id}".` };
        }
        optionIds.add(option.id);
        edges.push({ target: option.next, path: `${optionPath}/next` });
      }
    }
    nodes.set(step.id, { path, edges });
  }

  if (!nodes.has(demo.start)) return { path: "/start", message: `Start step "${demo.start}" does not exist.` };
  for (const [id, node] of nodes) {
    for (const { target, path } of node.edges) {
      if (!nodes.has(target)) return { path, message: `Step "${id}" points to missing step "${target}".` };
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  function findCycle(id: string): GraphIssue | undefined {
    if (visited.has(id)) return;

    visiting.add(id);
    for (const { target, path } of nodes.get(id)?.edges ?? []) {
      if (visiting.has(target)) return { path, message: `Cycle detected at step "${target}".` };
      const cycle = findCycle(target);
      if (cycle !== undefined) return cycle;
    }
    visiting.delete(id);
    visited.add(id);
  }

  const cycle = findCycle(demo.start);
  if (cycle !== undefined) return cycle;
  for (const [id, { path }] of nodes) {
    if (!visited.has(id)) return { path, message: `Step "${id}" is unreachable from the start.` };
  }
}

export function validateDemo(input: unknown): DemoValidationResult {
  if (isRecord(input) && Object.hasOwn(input, "version") && input.version !== 1) {
    return { ok: false, error: { code: "unsupported_version", path: "/version", message: "Only demo version 1 is supported." } };
  }

  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return { ok: false, error: { code: "invalid_document", path: "", message: "The demo must be a JSON document." } };
  }
  if (serialized !== undefined && new TextEncoder().encode(serialized).length > maxDocumentBytes) {
    return { ok: false, error: { code: "document_too_large", path: "", message: "The demo document exceeds 32 KiB." } };
  }

  if (!validateShape(input)) {
    const issue = validateShape.errors?.[0];
    const property = issue?.params.missingProperty ?? issue?.params.additionalProperty ?? issue?.params.tag;
    const field = `${issue?.instancePath ?? ""}${property ? `/${pointerSegment(property)}` : ""}`;
    return { ok: false, error: {
      code: "invalid_document", path: field, message: issue?.message ?? "The demo must match the v1 contract.",
    } };
  }

  const path = htmlField(input);
  if (path !== undefined) {
    return { ok: false, error: { code: "invalid_document", path, message: "Use plain text without HTML." } };
  }
  const issue = graphError(input);
  if (issue) return { ok: false, error: { code: "invalid_graph", ...issue } };
  return { ok: true, demo: input };
}

export function getPublicStep(demo: DemoV1, stepId: string): PublicStep | undefined {
  const step = demo.steps.find((candidate) => candidate.id === stepId);
  if (step === undefined) return;
  const { id, title, body, kind } = step;
  if (kind === "outcome") return { id, title, body, kind };
  const options = kind === "explain"
    ? [{ id: "continue", label: "Continue" }]
    : step.options.map(({ id, label }) => ({ id, label }));
  return { id, title, body, kind, options };
}

function resolveStep(demo: DemoV1, id: string): DemoTransitionResult {
  const step = getPublicStep(demo, id);
  if (step === undefined) {
    return { ok: false, error: { code: "unknown_step", message: "The requested step does not exist." } };
  }
  return { ok: true, step, state: step.kind === "outcome" ? "completed" : "active" };
}

export function startDemo(demo: DemoV1): DemoTransitionResult {
  return resolveStep(demo, demo.start);
}

export function advanceDemo(demo: DemoV1, currentStepId: string, actionId: string): DemoTransitionResult {
  const step = demo.steps.find((candidate) => candidate.id === currentStepId);
  if (!step) return { ok: false, error: { code: "unknown_step", message: "The requested step does not exist." } };

  if (step.kind === "outcome") {
    return { ok: false, error: { code: "terminal_step", message: "A completed demo accepts no actions." } };
  }

  const next = step.kind === "explain"
    ? (actionId === "continue" ? step.next : undefined)
    : step.options.find((option) => option.id === actionId)?.next;
  if (next === undefined) {
    return { ok: false, error: { code: "invalid_action", message: "The action is unavailable for the current step." } };
  }

  return resolveStep(demo, next);
}
