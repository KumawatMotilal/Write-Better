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
test("password login and signup keep tokens in secure cookies", async (t) => {
  const password = " test password ";
  mock(t, async (url, opts) => {
    assert.ok(
      url.endsWith("/token?grant_type=password") || url.endsWith("/signup"),
    );
    assert.deepEqual(JSON.parse(opts.body), {
      email: user.email,
      password,
      ...(url.endsWith("/signup") ? { data: { display_name: "Riya" } } : {}),
    });
    return Response.json({ access_token: "access", refresh_token: "refresh" });
  });
  for (const action of ["login", "signup"]) {
    const r = await session.fetch(
      request({ action, name: " Riya ", email: user.email, password }),
    );
    assert.deepEqual(await r.json(), { ok: true });
    assert.equal(r.headers.getSetCookie().length, 2);
    for (const c of r.headers.getSetCookie())
      assert.match(c, /HttpOnly.*Secure/);
  }
});
test("invalid passwords, short signup passwords and old code actions never create a session", async (t) => {
  const spy = mock(t, async () =>
    Response.json({ error: "invalid_credentials" }, { status: 400 }),
  );
  for (const action of ["signup", "send", "verify", "login"]) {
    const r = await session.fetch(
      request({ action, email: user.email, password: "short" }),
    );
    assert.equal(r.status, 400);
    assert.equal(r.headers.getSetCookie().length, 0);
  }
  assert.equal(spy.mock.calls.length, 1);
});
test("signup respects confirmation settings without issuing a premature cookie", async (t) => {
  mock(t, async () => Response.json(user));
  const r = await session.fetch(
    request({
      action: "signup",
      name: "Riya",
      email: user.email,
      password: "example-password",
    }),
  );
  assert.deepEqual(await r.json(), { confirmationRequired: true });
  assert.equal(r.headers.getSetCookie().length, 0);
});
test("password recovery updates only the owner of the recovery session", async (t) => {
  mock(t, async (url, opts) => {
    if (url.endsWith("/recover")) {
      assert.deepEqual(JSON.parse(opts.body), { email: user.email });
      return Response.json({});
    }
    assert.ok(url.endsWith("/user"));
    assert.equal(opts.method, "PUT");
    assert.equal(opts.headers.Authorization, "Bearer a.b.c");
    assert.deepEqual(JSON.parse(opts.body), { password: "new-password" });
    return Response.json(user);
  });
  const send = async (body) => session.fetch(request(body));
  assert.equal(
    (await send({ action: "recover", email: user.email })).status,
    200,
  );
  assert.equal(
    (await send({ action: "reset", password: "new-password" })).status,
    400,
  );
  assert.equal(
    (
      await send({
        action: "reset",
        password: "new-password",
        recoveryToken: "a.b.c",
      })
    ).status,
    200,
  );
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

test("registration requires a real display field", async (t) => {
  const spy = mock(t, async () => Response.json({}));
  for (const name of ["   ", null, "x".repeat(23)]) {
    const r = await session.fetch(
      request({
        action: "signup",
        name,
        password: "test-password",
        email: user.email,
      }),
    );
    assert.equal(r.status, 400);
  }
  assert.equal(spy.mock.calls.length, 0);
});
for (const provider of ["NVIDIA", "OpenAI"])
  test(
    provider + " saved credentials are encrypted, account-bound and removable",
    async (t) => {
      process.env.KEY_ENCRYPTION_SECRET = "test-secret".repeat(5);
      t.after(() => delete process.env.KEY_ENCRYPTION_SECRET);
      const key =
        provider === "NVIDIA" ? "nvapi-example-only" : "sk-example-only";
      const metadata = { display_name: "Riya" };
      let owner = user.id,
        used = false;
      mock(t, async (url, opts) => {
        if (url.endsWith("/user")) {
          if (opts.method === "PUT") {
            assert.equal(opts.headers.Authorization, "Bearer user-token");
            assert.ok(!opts.body.includes(key));
            Object.assign(metadata, JSON.parse(opts.body).data);
          }
          return Response.json({ ...user, id: owner, user_metadata: metadata });
        }
        if (url.includes("quest_players")) return Response.json([]);
        assert.equal(opts.headers.authorization, "Bearer " + key);
        used = true;
        if (provider === "OpenAI") {
          assert.equal(url, "https://api.openai.com/v1/responses");
          return Response.json({ status: "completed", output: [] });
        }
        assert.match(url, /^https:\/\/integrate\.api\.nvidia\.com\//);
        return Response.json({ choices: [{ message: { content: "ok" } }] });
      });
      const store = { action: "storeKey", id: user.id, provider, key };
      assert.equal(
        (await profile.fetch(request({ ...store, id: "someone" }, { cookie })))
          .status,
        409,
      );
      assert.equal(
        (await profile.fetch(request(store, { cookie }))).status,
        200,
      );
      const load = async () =>
        (await profile.fetch(request(undefined, { cookie }))).json();
      const p = await load();
      assert.equal(p.name, "Riya");
      assert.equal(p.savedProvider, provider);
      assert.ok(!JSON.stringify(p).includes(key));
      assert.ok(!JSON.stringify(p).includes(metadata.quest_key.blob));
      const ask = () =>
        nvidia.fetch(
          request(
            {
              prompt: "hi",
              input: "hi",
              instructions: "hello",
              text: { format: { type: "json_schema" } },
            },
            { cookie, "x-account-key": user.id, "x-provider": provider },
          ),
        );
      owner = "another-user";
      assert.equal((await load()).keyError, true);
      assert.equal((await ask()).status, 409);
      assert.equal(used, false);
      owner = user.id;
      assert.equal((await ask()).status, 200);
      assert.equal(used, true);
      assert.equal(
        (
          await profile.fetch(
            request({ id: user.id, action: "deleteKey" }, { cookie }),
          )
        ).status,
        200,
      );
      assert.equal((await load()).savedProvider, null);
      assert.equal((await ask()).status, 409);
    },
  );

test("progress outages never erase the verified identity or mark cloud progress empty", async (t) => {
  let result;
  mock(t, async (url) => {
    if (url.includes("grant_type=refresh_token"))
      return Response.json({
        user,
        access_token: "updated",
        refresh_token: "next",
      });
    return result();
  });
  for (const [issue, fn] of [
    [
      "schema",
      () =>
        Response.json(
          { code: "PGRST205", message: "private details" },
          { status: 404 },
        ),
    ],
    ["permissions", () => Response.json({ code: "42501" }, { status: 403 })],
    [
      "unavailable",
      () => {
        throw Error("timeout");
      },
    ],
    ["unavailable", () => new Response("bad gateway", { status: 502 })],
    ["invalid", () => Response.json([{ revision: 1, player: null }])],
  ]) {
    result = fn;
    const r = await profile.fetch(
      request(undefined, { cookie: "eq_refresh=old" }),
    );
    assert.equal(r.status, 200);
    assert.equal(r.headers.getSetCookie().length, 2);
    const body = await r.json();
    assert.equal(body.id, user.id);
    assert.equal(body.syncIssue, issue);
    assert.ok(!("revision" in body));
    assert.ok(!("player" in body));
    assert.ok(!JSON.stringify(body).includes("private details"));
  }
});
test("an empty verified profile is different from a failed lookup", async (t) => {
  mock(t, async (url) => Response.json(url.endsWith("/user") ? user : []));
  const r = await profile.fetch(request(undefined, { cookie }));
  const body = await r.json();
  assert.equal(body.revision, 0);
  assert.equal(body.player, null);
  assert.equal(body.syncIssue, undefined);
});
