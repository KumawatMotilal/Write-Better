import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/nvidia.js";
import admin from "../api/admin.js";
Object.assign(process.env, {
  SUPABASE_URL: "https://project.example",
  SUPABASE_PUBLISHABLE_KEY: "public-test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  NVIDIA_API_KEY: "nvapi-test",
  ADMIN_USER_ID: "owner",
  VERCEL: "1",
});
const req = (body, extra = {}) =>
  new Request("https://site.example/api/test", {
    method: "POST",
    headers: {
      origin: "https://site.example",
      "x-write-better": "1",
      "content-type": "application/json",
      "x-vercel-forwarded-for": "192.0.2.23",
      ...extra,
    },
    body: JSON.stringify(body),
  });
const writing = { task: "write", style: "Fix only", input: "tyr" };
test("no NVIDIA call after exhausting guest quota", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(String(url).endsWith("/rpc/quest_budget"));
    const p = JSON.parse(opts.body);
    assert.match(p.who, /^guest:[0-9a-f]{64}$/);
    calls++;
    return Response.json({
      remaining: 0,
      limit: 6000,
      resetAt: "2026-12-15T18:30:00Z",
    });
  });
  const response = await handler.fetch(req(writing));
  assert.equal(response.status, 429);
  assert.equal((await response.json()).quota.remaining, 0);
  assert.ok(calls);
});
test("reserve before inference, settle reported usage, keep both keys private", async (t) => {
  let held = 0,
    settled = false,
    called = false;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const body = JSON.parse(opts.body);
    if (String(url).endsWith("/rpc/quest_budget")) {
      assert.equal(opts.headers.apikey, "sb_secret_test");
      if (body.reserve_tokens) {
        held = body.reserve_tokens;
        return Response.json({ ticket: "hold" });
      }
      if (body.hold_id) {
        assert.equal(body.actual, 222);
        settled = true;
        return Response.json({ remaining: 5778 });
      }
      return Response.json({ remaining: 6000 });
    }
    assert.equal(opts.headers.authorization, "Bearer nvapi-test");
    assert.ok(held > body.max_tokens);
    called = true;
    return Response.json({
      choices: [{ message: { content: "{}" } }],
      usage: { total_tokens: 222 },
    });
  });
  const response = await handler.fetch(req(writing));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.ok(settled && called);
  assert.equal(data.quota.remaining, 5778);
  assert.doesNotMatch(JSON.stringify(data), /nvapi-|sb_secret_/);
});
test("failed reservation and arbitrary prompts cannot use shared key", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.ok(String(url).includes("/rpc/quest_budget"));
    return Response.json({ remaining: 4000, ticket: null });
  });
  assert.equal((await handler.fetch(req(writing))).status, 429);
  assert.equal((await handler.fetch(req({ prompt: "hello" }))).status, 400);
});
test("admin report requires a verified owner, never an email or ID in request body", async (t) => {
  let id = "other",
    confirmed = null,
    reads = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).endsWith("/user"))
      return Response.json({ id, email_confirmed_at: confirmed });
    reads++;
    return Response.json({ accounts: 12 });
  });
  const call = () =>
    admin.fetch(req({ id: "owner" }, { cookie: "eq_access=test" }));
  assert.equal((await admin.fetch(req({}))).status, 403);
  assert.equal((await call()).status, 403);
  id = "owner";
  assert.equal((await call()).status, 403);
  confirmed = "2026-12-15";
  assert.equal((await (await call()).json()).accounts, 12);
  assert.equal(reads, 1);
});
