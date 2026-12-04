/**
 * [INPUT]: Uses a local DemoArc app connected to disposable PostgreSQL.
 * [OUTPUT]: Runs the browser acceptance flow in isolated Chromium contexts.
 * [POS]: Uses a loopback origin and excludes credentials from test artifacts.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { defineConfig } from "@playwright/test";

const origin = new URL(process.env.DEMOARC_TEST_ORIGIN ?? "http://127.0.0.1:3312");
if (origin.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)) {
  throw new Error("Use a loopback app origin for the disposable test suite.");
}

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: origin.origin, browserName: "chromium", actionTimeout: 10_000 },
});
