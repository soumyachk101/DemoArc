/**
 * [INPUT]: Uses the local app, organizer test identity, and disposable test database.
 * [OUTPUT]: Exercises version races, replay, pinned runs, takedown, expiry, and retention.
 * [POS]: Checks Q04 through Q07 through HTTP and verifies stored retention effects.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { request as apiRequest } from "@playwright/test";
import { Pool } from "pg";

test("Q04–Q07: writes are versioned and revocation, replay, expiry, and retention agree", async ({ browser, baseURL }) => {
  const credentialPath = process.env.DEMOARC_TEST_ORGANIZER_FILE;
  const connectionString = process.env.DEMOARC_TEST_DATABASE_URL;
  if (!credentialPath || !baseURL || !connectionString) throw new Error("Configure the disposable browser-test database and organizer.");
  const db = new Pool({ connectionString, connectionTimeoutMillis: 3_000 });
  const credentials = JSON.parse(await readFile(credentialPath, "utf8"));
  const organizer = await browser.newContext({ baseURL });
  const viewer = await browser.newContext({ baseURL });
  const other = await browser.newContext({ baseURL });
  const headers = { Origin: baseURL };
  try {
    expect((await organizer.request.post("/api/auth/sign-in/email", { headers, data: credentials })).status()).toBe(200);
    const event = await organizer.request.post("/api/events", { headers, data: { title: "Synthetic reliability event" } });
    expect(event.status()).toBe(201);
    const { id: eventId, slug: eventSlug } = await event.json();
    const created = await organizer.request.post(`/api/events/${eventId}/demos`, { headers, data: { title: "Revision test" } });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    const apiPath = `/api/demos/${id}`;
    const { payload, draftVersion } = await (await organizer.request.get(`${apiPath}/draft`)).json();
    const publish = (expectedVersion: number) => organizer.request.post(`${apiPath}/publish`, { headers, data: { expectedVersion } });
    const releases = await Promise.all([publish(draftVersion), publish(draftVersion)]);
    expect(releases.map((reply) => reply.status())).toEqual([200, 200]);
    const first = await releases[0].json();
    expect(first.revisionNumber).toBe(1);
    expect(await releases[1].json()).toEqual(first);
    const path = first.publicUrl;
    expect((await viewer.request.get(`${path}/session`)).status()).toBe(200);
    const startData = { requestId: randomUUID() };
    const starts = await Promise.all(Array.from({ length: 6 }, () =>
      viewer.request.post(`${path}/run`, { headers, data: startData })));
    const firstRun = await starts[0].json();
    for (const reply of starts) {
      expect(reply.status()).toBe(201);
      expect(await reply.json()).toEqual(firstRun);
    }
    const cookie = (await viewer.cookies()).find((entry) => entry.name === "demoarc-run");
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path });
    expect(firstRun).toMatchObject({ revisionNumber: 1, step: { id: "intro" } });

    const revised = structuredClone(payload);
    revised.steps[1].title = "Selection in revision two";
    const competing = structuredClone(revised);
    competing.steps[1].body = "A competing update";
    const writes = await Promise.all([revised, competing].map((value) => organizer.request.put(`${apiPath}/draft`, {
      headers, data: { expectedVersion: draftVersion, payload: value },
    })));
    expect(writes.map((reply) => reply.status()).sort()).toEqual([200, 409]);
    const second = await (await publish(draftVersion + 1)).json();
    expect(second).toEqual({ publicUrl: path, revisionNumber: 2 });

    const action = { requestId: randomUUID(), expectedStepId: "intro", actionId: "continue" };
    const send = (data: typeof action) => viewer.request.post(`${path}/action`, { headers, data });
    const replies = await Promise.all([send(action), send(action)]);
    expect(replies.map((reply) => reply.status())).toEqual([200, 200]);
    const receipt = await replies[0].json();
    expect(receipt.step.title).toBe("Choose sample evidence");
    expect(await replies[1].json()).toEqual(receipt);
    expect((await send({ ...action, actionId: "other" })).status()).toBe(409);
    const stale = await send({ ...action, requestId: randomUUID() });
    expect(await stale.json()).toMatchObject({ error: { code: "stale_step" } });

    const later = await other.request.post(`${path}/run`, { headers, data: { requestId: randomUUID() } });
    expect(await later.json()).toMatchObject({ revisionNumber: 2 });
    const taken = await organizer.request.post(`${apiPath}/unpublish`, { headers, data: {} });
    expect(taken.status()).toBe(200);
    const unavailable = await other.request.get(path);
    expect(unavailable.status()).toBe(404);
    expect(await unavailable.text()).not.toContain("Revision test");
    expect((await send(action)).status()).toBe(404);
    expect((await other.request.post(`${path}/run`, { headers, data: { requestId: randomUUID() } })).status()).toBe(404);

    expect((await publish(draftVersion + 1)).status()).toBe(200);
    expect((await send(action)).status()).toBe(404);
    await viewer.request.post(`${path}/run`, { headers, data: { requestId: randomUUID() } });
    const nextCookie = (await viewer.cookies()).find((entry) => entry.name === "demoarc-run");
    const digest = createHash("sha256").update(nextCookie!.value).digest();
    const { rows: [young] } = await db.query<{ id: string }>(
      "UPDATE runs SET expires_at = now() - interval '1 second' WHERE token_hash = $1 RETURNING id", [digest],
    );
    const expiredAction = await send({ ...action, requestId: randomUUID() });
    expect(expiredAction.status()).toBe(410);
    expect(await expiredAction.json()).toMatchObject({ error: { code: "run_expired" } });

    const originalDigest = createHash("sha256").update(cookie!.value).digest();
    const { rows: [old] } = await db.query<{ id: string; day: string }>(`
      UPDATE runs SET created_at = now() - interval '31 days', expires_at = now() - interval '30 days'
      WHERE token_hash = $1 RETURNING id, ((created_at AT TIME ZONE 'UTC')::date)::text AS day`, [originalDigest]);
    const retain = () => promisify(execFile)(process.execPath, ["db/retain.ts"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)), env: { ...process.env, DATABASE_URL: connectionString },
    });
    expect((await retain()).stdout).toMatch(/Purged [1-9]\d* runs/);
    expect((await retain()).stdout).toContain("Purged 0 runs");
    expect((await db.query("SELECT 1 FROM run_actions WHERE run_id = $1", [old.id])).rowCount).toBe(0);
    expect((await db.query("SELECT state FROM runs WHERE id = $1", [young.id])).rows[0].state).toBe("expired");
    const metrics = await organizer.request.get(`/api/events/${eventId}/metrics?from=${old.day}&to=${old.day}`);
    expect(await metrics.json()).toMatchObject({ starts: 1, completed: 0 });

    const directory = await viewer.request.get(`/e/${eventSlug}`);
    expect(directory.status()).toBe(200);
    expect(directory.headers()["x-robots-tag"]).toContain("noindex");
    expect(directory.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(await directory.text()).toContain(path);
    const outstanding = await organizer.request.post(`/api/events/${eventId}/invites`, { headers, data: {} });
    expect(outstanding.status()).toBe(201);
    const { inviteUrl } = await outstanding.json();
    const inviteToken = new URLSearchParams(new URL(inviteUrl).hash.slice(1)).get("token");
    const change = (state: string) => organizer.request.post(`/api/events/${eventId}/state`, { headers, data: { state } });
    expect(await (await change("closed")).json()).toEqual({ state: "closed" });
    expect((await organizer.request.post(`/api/events/${eventId}/invites`, { headers, data: {} })).status()).toBe(409);
    expect((await viewer.request.get(path)).status()).toBe(200);
    expect(await (await change("open")).json()).toEqual({ state: "open" });
    expect((await organizer.request.post("/api/invites/redeem", { headers, data: { token: inviteToken } })).status()).toBe(404);

    const report = await organizer.request.post("/api/reports", {
      headers, data: { demo: path.split("/").at(-1), reason: "misleading" },
    });
    expect(report.status()).toBe(201);
    const reportPath = `/api/events/${eventId}/reports`;
    expect((await viewer.request.get(reportPath)).status()).toBe(401);
    const { reports } = await (await organizer.request.get(reportPath)).json();
    expect(reports).toEqual([{ id: expect.any(String), demoId: id, title: "Revision test", reason: "misleading" }]);
    expect((await organizer.request.post(reportPath, { headers, data: { reportId: reports[0].id } })).status()).toBe(200);
    expect(await (await organizer.request.get(reportPath)).json()).toEqual({ reports: [] });

    const limits = await Promise.all(Array.from({ length: 35 }, () => other.request.get(`${path}/session`)));
    const limited = limits.find((reply) => reply.status() === 429);
    expect(limited).toBeDefined();
    expect(Number(limited!.headers()["retry-after"])).toBeGreaterThan(0);
    expect(await limited!.json()).toEqual({
      error: { code: "rate_limited", message: "Too many requests. Try again shortly.", requestId: expect.any(String) },
    });

    const startedAt = performance.now();
    const viewers = await Promise.all(Array.from({ length: 20 }, async (_, index) => {
      const visitor = await apiRequest.newContext({ baseURL, extraHTTPHeaders: headers });
      try {
        expect((await visitor.post(`${path}/run`, { data: { requestId: randomUUID() } })).status()).toBe(201);
        const play = (expectedStepId: string, actionId: string) => visitor.post(`${path}/action`, {
          data: { requestId: randomUUID(), expectedStepId, actionId },
        });
        expect((await play("intro", "continue")).status()).toBe(200);
        const branch = index % 2 ? "with-context" : "no-context";
        const result = await play("evidence", branch);
        expect(result.status()).toBe(200);
        return (await result.json()).step.id;
      } finally {
        await visitor.dispose();
      }
    }));
    expect(viewers.filter((value) => value === "ready-to-review")).toHaveLength(10);
    expect(viewers.filter((value) => value === "needs-review")).toHaveLength(10);
    expect((await viewer.request.get("/health/ready")).status()).toBe(200);
    console.info(`20 synthetic viewers completed both branches in ${Math.round(performance.now() - startedAt)} ms.`);

    expect((await organizer.request.post("/api/reports", {
      headers, data: { demo: path.split("/").at(-1), reason: "private_data" },
    })).status()).toBe(201);
    const workspace = await organizer.newPage();
    await workspace.goto(`/?event=${eventId}`);
    await workspace.getByRole("button", { name: "Check reports" }).click();
    await workspace.getByRole("button", { name: "Unpublish reported demo" }).click();
    await expect(workspace.getByText("Reported demo unpublished.")).toBeVisible();
    expect((await viewer.request.get(path)).status()).toBe(404);
    expect((await organizer.request.post(`${apiPath}/archive`, { headers, data: {} })).status()).toBe(200);
    expect((await publish(draftVersion + 1)).status()).toBe(404);
    expect(await (await viewer.request.get(`/e/${eventSlug}`)).text()).not.toContain(path);
  } finally {
    await Promise.all([organizer.close(), viewer.close(), other.close(), db.end()]);
  }
});
