import test from "node:test";
import assert from "node:assert/strict";
import { createAdmin } from "../scripts/create-admin.js";
import session from "../api/session.js";
import admin from "../api/admin.js";
import analytics from "../api/analytics.js";
import { isAdmin } from "../lib/usage.js";
Object.assign(process.env, {
  SUPABASE_URL: "https://test.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_dummy",
  SUPABASE_PUBLISHABLE_KEY: "dummy",
});
function request(body) {
  return new Request("https://site.example/api/test", {
    method: "POST",
    headers: {
      origin: "https://site.example",
      "x-write-better": "1",
      "content-type": "application/json",
      cookie: "eq_access=session",
    },
    body: JSON.stringify(body),
  });
}
test("script creates a fresh pending admin and first login changes the password before access", async (t) => {
  let user, password;
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const b = JSON.parse(o.body);
    if (url.endsWith("/admin/users")) {
      assert.equal(o.headers.apikey, "sb_secret_dummy");
      assert.ok(b.email_confirm);
      user = {
        id: "new",
        email: b.email,
        app_metadata: b.app_metadata,
        email_confirmed_at: "yes",
      };
      password = b.password;
      return Response.json(user);
    }
    if (url.endsWith("/admin/users/new")) {
      user.app_metadata = b.app_metadata;
      password = b.password;
      return Response.json(user);
    }
    assert.equal(b.password, password);
    return Response.json({
      user,
      access_token: "access",
      refresh_token: "refresh",
    });
  });
  const login = { ...(await createAdmin()), action: "login" };
  assert.equal(isAdmin(user), false);
  assert.equal(
    isAdmin({ ...user, user_metadata: { write_better_admin: "active" } }),
    false,
  );
  const r = await session.fetch(request(login));
  assert.deepEqual(await r.json(), { changeRequired: true });
  assert.equal(r.headers.getSetCookie().length, 0);
  assert.equal(
    (await session.fetch(request({ ...login, newPassword: "abc" }))).status,
    400,
  );
  assert.equal(isAdmin(user), false);
  const changed = await session.fetch(
    request({ ...login, newPassword: "a-different-password!" }),
  );
  assert.equal(changed.headers.getSetCookie().length, 2);
  assert.equal(isAdmin(user), true);
  assert.notEqual(password, login.password);
});
test("only administrators can set a valid public GA4 ID or disable it", async (t) => {
  let role = "pending",
    row;
  t.mock.method(globalThis, "fetch", async (url, o) => {
    if (url.endsWith("/user"))
      return Response.json({
        id: "demo",
        email_confirmed_at: "yes",
        app_metadata: { write_better_admin: role },
      });
    assert.ok(url.includes("quest_analytics"));
    if (o.body) row = JSON.parse(o.body);
    return Response.json(row ? [row] : []);
  });
  const set = (id) => admin.fetch(request({ action: "analytics", id }));
  assert.equal((await set("G-ABCDEFG123")).status, 403);
  role = "active";
  assert.equal((await set("<script>")).status, 400);
  assert.equal((await set("G-ABCDEFG123")).status, 200);
  const load = async () =>
    (
      await analytics.fetch(new Request("https://site.example/api/analytics"))
    ).json();
  assert.deepEqual(await load(), { id: "G-ABCDEFG123" });
  await set("");
  assert.deepEqual(await load(), { id: "" });
});
