/**
 * [INPUT]: Uses a disposable organizer, synthetic fixture, and separate browser sessions.
 * [OUTPUT]: Checks account entry, the landing sample, invite and role isolation, closed-event drafting, publication, play and counts.
 * [POS]: Captures the Q03 and Q08 acceptance path through the actual routes and rendered screens.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

function account(name: string) {
  return { name, email: `${randomUUID()}@example.test`, password: randomUUID() };
}

test("Q03 and Q08: a builder publishes a previewed demo and a signed-out viewer completes it", async ({ browser, baseURL }) => {
  const credentialPath = process.env.DEMOARC_TEST_ORGANIZER_FILE;
  if (!credentialPath || !baseURL) throw new Error("Set DEMOARC_TEST_ORGANIZER_FILE to the disposable organizer file.");
  const credentials: { email: string; password: string } = JSON.parse(await readFile(credentialPath, "utf8"));
  const organizer = await browser.newContext({ baseURL });
  const builder = await browser.newContext({ baseURL });
  const visitor = await browser.newContext({ baseURL, viewport: { width: 360, height: 760 } });
  const unrelated = await browser.newContext({ baseURL });
  const headers = { Origin: baseURL };
  try {
    const admin = await organizer.newPage();
    await admin.goto("/");
    const nav = admin.getByRole("navigation", { name: "Primary" });
    await nav.getByRole("link", { name: "Sign in", exact: true }).click();
    await admin.getByLabel("Email").fill(credentials.email);
    await admin.getByLabel("Password").fill(credentials.password);
    await admin.getByRole("button", { name: "Sign in", exact: true }).click();
    await admin.getByRole("link", { name: "View landing page" }).click();
    await nav.getByRole("link", { name: "Open workspace" }).click();
    const eventTitle = `Synthetic event ${randomUUID().slice(0, 8)}`;
    await admin.getByLabel("Event title").fill(eventTitle);
    await admin.getByRole("button", { name: "Create event", exact: true }).click();
    await expect(admin.getByRole("heading", { name: eventTitle })).toBeVisible();
    const eventId = new URL(admin.url()).searchParams.get("event");
    expect(eventId).toBeTruthy();
    await expect(admin.getByTestId("starts")).toHaveText("0");

    const samplePage = await visitor.newPage();
    await samplePage.goto("/");
    const paths = [
      ["Text-only warning", "Context missing"],
      ["Warning with sample sender and timestamp", "Ready for review"],
    ];
    await expect(samplePage.getByRole("list", { name: "Sample evidence options" }).getByRole("listitem"))
      .toHaveText(paths.map(([option]) => option));
    await samplePage.getByRole("region", { name: /judges can play/i }).getByRole("link", { name: "Try the sample" }).click();
    await expect(samplePage).toHaveURL(/#sample$/);
    await samplePage.getByRole("button", { name: "Start simulation" }).press("Enter");
    for (const [option, outcome] of paths) {
      await expect(samplePage.getByRole("heading", { name: "A suspicious message" })).toBeFocused();
      await samplePage.keyboard.press("Tab");
      await expect(samplePage.getByRole("button", { name: "Continue", exact: true })).toBeFocused();
      await samplePage.keyboard.press("Enter");
      await samplePage.getByRole("button", { name: option }).press("Enter");
      await expect(samplePage.getByRole("heading", { name: outcome, exact: true })).toBeFocused();
      await expect(samplePage.locator("#sample dd")).toHaveText(option);
      await samplePage.getByRole("button", { name: "Start again" }).press("Enter");
      await expect(samplePage.locator("#sample dd")).toHaveCount(0);
    }
    expect(await samplePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await visitor.cookies()).toEqual([]);
    await samplePage.close();

    await admin.getByRole("button", { name: "Create invitation link" }).click();
    const inviteLink = admin.getByRole("link").filter({ hasText: "/invite#token=" });
    const invite = await inviteLink.getAttribute("href");
    expect(invite).toBeTruthy();
    const claimedToken = new URLSearchParams(new URL(invite!).hash.slice(1)).get("token");
    const studio = await builder.newPage();
    await studio.goto(invite!);
    await studio.getByRole("button", { name: "Create an account", exact: true }).click();
    const creator = account("Synthetic builder");
    await studio.getByLabel("Name").fill(creator.name);
    await studio.getByLabel("Email").fill(creator.email);
    await studio.getByLabel("Password", { exact: true }).fill(creator.password);
    await studio.getByRole("button", { name: "Create account", exact: true }).click();
    await studio.getByRole("button", { name: "Accept invitation" }).click();
    await expect(studio.getByRole("heading", { name: eventTitle })).toBeVisible();

    await admin.getByRole("button", { name: "Close event" }).click();
    await expect(admin.getByRole("button", { name: "Reopen event" })).toBeVisible();
    await expect(admin.getByRole("button", { name: "Create invitation link" })).toBeDisabled();
    await studio.reload();
    await expect(studio.getByText("Publishing closed", { exact: true })).toBeVisible();
    await expect(studio.getByRole("button", { name: "Reopen event" })).toHaveCount(0);

    const title = "Synthetic scam report";
    await studio.getByLabel("Demo title").fill(title);
    await studio.getByRole("button", { name: "Create sample draft" }).click();
    await expect(studio.getByRole("heading", { name: "Demo studio" })).toBeVisible();
    const demoId = new URL(studio.url()).pathname.split("/").at(-1);
    const draftApi = `/api/demos/${demoId}/draft`;
    const { payload } = await (await builder.request.get(draftApi)).json();

    const signer = await unrelated.newPage();
    const outsider = account("Unrelated builder");
    await signer.goto("/sign-up");
    await signer.getByLabel("Name", { exact: true }).fill(outsider.name);
    await signer.getByLabel("Email").fill(outsider.email);
    await signer.getByLabel("Password", { exact: true }).fill(outsider.password);
    await signer.getByRole("button", { name: "Create account" }).click();
    await expect(signer.getByRole("heading", { name: "Demo workspace" })).toBeVisible();
    await signer.goto("/sign-in");
    await expect(signer).toHaveURL(baseURL + "/");
    const claims = await unrelated.request.post("/api/invites/redeem", { headers, data: { token: claimedToken } });
    expect(claims.status()).toBe(409);
    expect((await unrelated.request.get(draftApi)).status()).toBe(404);
    expect((await organizer.request.get(draftApi)).status()).toBe(404);
    expect((await visitor.request.get(draftApi)).status()).toBe(401);
    expect((await builder.request.get(`/api/events/${eventId}/metrics`)).status()).toBe(404);

    await studio.getByLabel("Step text").first().fill("<b>Invalid markup</b>");
    await studio.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(studio.getByText("Use plain text without HTML.", { exact: true }).first()).toBeVisible();
    await expect(studio.getByRole("button", { name: "Review publication" })).toBeDisabled();
    await studio.getByLabel("Step text").first().fill(payload.steps[0].body);
    await studio.getByLabel("Public title").fill(title + " workflow");
    await studio.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(studio.getByRole("status").filter({ hasText: "Draft saved." })).toBeVisible();
    await studio.goto(`/?event=${eventId}`);
    await studio.getByRole("link", { name: "Resume draft" }).click();
    await expect(studio.getByLabel("Public title")).toHaveValue(title + " workflow");
    await admin.getByRole("button", { name: "Reopen event" }).click();
    await expect(admin.getByText("Open for publishing", { exact: true })).toBeVisible();

    await studio.getByRole("button", { name: "Start preview" }).click();
    await studio.getByRole("button", { name: "Continue", exact: true }).click();
    await studio.getByRole("button", { name: "Text-only warning" }).click();
    await expect(studio.getByRole("heading", { name: "Context missing" })).toBeVisible();
    await admin.getByRole("button", { name: "Update counts" }).click();
    await expect(admin.getByTestId("starts")).toHaveText("0");
    await expect(admin.getByTestId("completions")).toHaveText("0");

    await studio.getByRole("button", { name: "Review publication" }).click();
    await studio.getByRole("checkbox").check();
    await studio.getByRole("button", { name: "Publish simulation" }).click();
    const url = await studio.getByRole("link", { name: "Open published demo" }).getAttribute("href");
    expect(url).toBeTruthy();
    const publicPage = await visitor.newPage();
    await publicPage.goto(url!);
    await expect(publicPage.getByText("Interactive simulation · sample data only")).toBeVisible();
    expect((await visitor.cookies()).every((cookie) => !cookie.name.includes("better-auth"))).toBe(true);
    await admin.getByRole("button", { name: "Update counts" }).click();
    await expect(admin.getByTestId("starts")).toHaveText("0");
    await publicPage.getByRole("button", { name: "Start simulation" }).focus();
    await publicPage.keyboard.press("Enter");
    await expect(publicPage.getByRole("heading", { name: "A suspicious message" })).toBeFocused();
    await publicPage.keyboard.press("Tab");
    await expect(publicPage.getByRole("button", { name: "Continue", exact: true })).toBeFocused();
    await publicPage.keyboard.press("Enter");
    await publicPage.getByRole("button", { name: "Warning with sample sender and timestamp" }).click();
    await expect(publicPage.getByRole("heading", { name: "Ready for review" })).toBeVisible();
    expect(await publicPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await publicPage.reload();
    await expect(publicPage.getByRole("heading", { name: "Ready for review" })).toBeFocused();
    await admin.getByRole("button", { name: "Update counts" }).click();
    await expect(admin.getByTestId("starts")).toHaveText("1");
    await expect(admin.getByTestId("completions")).toHaveText("1");

    const [interrupted, release] = (() => {
      let continueRequest!: () => void;
      const ready = new Promise<void>((resolve) => { continueRequest = resolve; });
      return [ready, continueRequest] as const;
    })();
    await publicPage.route("**/run", async (route) => { await interrupted; await route.abort(); }, { times: 1 });
    const replay = publicPage.getByRole("button", { name: "Start again" });
    await replay.press("Enter");
    await expect(replay).toBeDisabled();
    release();
    await expect(publicPage.getByText("Connection interrupted. Try again.", { exact: true })).toBeVisible();
    await expect(replay).toBeFocused();
    await publicPage.keyboard.press("Enter");
    await expect(publicPage.getByRole("heading", { name: "A suspicious message" })).toBeFocused();
  } finally {
    await Promise.all([organizer.close(), builder.close(), visitor.close(), unrelated.close()]);
  }
});
