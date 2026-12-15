import test from "node:test";
import assert from "node:assert/strict";
import session from "../api/session.js";
import profile from "../api/profile.js";
import nvidia from "../api/nvidia.js";

process.env.SUPABASE_URL = "https://project.example";
process.env.SUPABASE_PUBLISHABLE_KEY = "public-test";
const origin = "https://quest.example";
const player = { game: { name: "Explorer" }, checks: [], passed: {} };
function request(body, headers = {}) {
  return new Request(origin + "/api/test", {
    method: body ? "POST" : "GET",
    headers: {
      origin,
      "x-write-better": "1",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
const cookie = "eq_access=user-token";
const user = { id: "player-1", email: "player@example.com" };
const mock = (t, fn) => t.mock.method(globalThis, "fetch", fn);

test("anonymous reads and cross-origin writes are denied", async () => {
  assert.equal((await profile.fetch(request())).status, 401);
  assert.equal(
    (await profile.fetch(request({}, { origin: "https://other.example" })))
      .status,
    403,
  );
});
test("OTP is delivered to Supabase and verified tokens remain in secure cookies", async (t) => {
  mock(t, async (url, opts) => {
    const payload = JSON.parse(opts.body);
    assert.equal(payload.email, user.email);
    if (url.endsWith("/otp")) return Response.json({});
    assert.ok(url.endsWith("/verify"));
    assert.equal(payload.type, "email");
    return Response.json({ access_token: "access", refresh_token: "refresh" });
  });
  assert.equal(
    (await session.fetch(request({ action: "send", email: user.email })))
      .status,
    200,
  );
  const r = await session.fetch(
    request({ action: "verify", email: user.email, code: "123456" }),
  );
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(r.headers.getSetCookie().length, 2);
  for (const c of r.headers.getSetCookie()) assert.match(c, /HttpOnly.*Secure/);
});
test("refresh restores the signed-in user and fetches only their row", async (t) => {
  mock(t, async (url, opts) => {
    if (url.includes("grant_type=refresh_token"))
      return Response.json({
        user,
        access_token: "new",
        refresh_token: "next",
      });
    assert.match(url, /user_id=eq.player-1/);
    assert.equal(opts.headers.Authorization, "Bearer new");
    return Response.json([{ player, revision: 7 }]);
  });
  const r = await profile.fetch(
    request(undefined, { cookie: "eq_refresh=refresh" }),
  );
  assert.equal((await r.json()).revision, 7);
  assert.equal(r.headers.getSetCookie().length, 2);
});
test("saving enforces account identity, secret exclusion and optimistic locking", async (t) => {
  mock(t, async (url, opts) => {
    if (url.endsWith("/user")) return Response.json(user);
    if (opts.method === "POST") {
      assert.equal(JSON.parse(opts.body).user_id, user.id);
      return Response.json([{ revision: 1 }]);
    }
    assert.match(url, /user_id=eq.player-1&revision=eq.1/);
    assert.equal(opts.method, "PATCH");
    return Response.json([]);
  });
  const save = (id, revision, p = player) =>
    profile.fetch(request({ id, revision, player: p }, { cookie }));
  assert.equal((await save("other", 0)).status, 409);
  assert.equal(
    (await save(user.id, 0, { ...player, coach: "nvapi-" + "x".repeat(30) }))
      .status,
    400,
  );
  assert.equal((await save(user.id, 0)).status, 200);
  assert.equal((await save(user.id, 1)).status, 409);
});
test("NVIDIA fallback uses a separate credential from the account session", async (t) => {
  let count = 0;
  mock(t, async (url, opts) => {
    if (url.endsWith("/user")) {
      assert.equal(opts.headers.Authorization, "Bearer user-token");
      return Response.json(user);
    }
    assert.equal(opts.headers.authorization, "Bearer nvapi-test");
    assert.equal(url, "https://integrate.api.nvidia.com/v1/chat/completions");
    if (count++ === 0) return new Response(null, { status: 404 });
    return Response.json({ choices: [{ message: { content: "OK" } }] });
  });
  const r = await nvidia.fetch(
    request({ prompt: "demo" }, { cookie, authorization: "Bearer nvapi-test" }),
  );
  assert.equal((await r.json()).answer, "OK");
  assert.equal(count, 2);
});
test("sign out expires both cookies", async () => {
  const r = await session.fetch(request({ action: "logout" }));
  assert.equal(r.headers.getSetCookie().length, 2);
  for (const c of r.headers.getSetCookie()) assert.match(c, /Max-Age=0/);
});
