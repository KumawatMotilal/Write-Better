// No admin credential. PostgREST receives the signed-in user's access token.
export function json(body, status = 200, cookies = []) {
  const headers = new Headers({
    "cache-control": "private, no-store",
    vary: "Cookie",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return Response.json(body, { status, headers });
}

export function guard(req, methods) {
  const url = new URL(req.url);
  if (!methods.includes(req.method))
    return json({ error: "Method not allowed" }, 405);
  if (
    req.headers.get("x-write-better") !== "1" ||
    (req.method === "POST" &&
      (req.headers.get("origin") !== url.origin ||
        !req.headers.get("content-type")?.startsWith("application/json")))
  ) {
    return json({ error: "Invalid request origin" }, 403);
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY)
    return json(
      {
        error:
          "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Vercel, then redeploy.",
      },
      503,
    );
}

export async function supabase(path, token, method = "GET", body) {
  const headers = {
    apikey: process.env.SUPABASE_PUBLISHABLE_KEY,
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = "Bearer " + token;
  if (path.startsWith("/rest/")) headers.Prefer = "return=representation";
  return fetch(process.env.SUPABASE_URL.replace(/\/$/, "") + path, {
    method,
    headers,
    body: JSON.stringify(body),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
}

export function cookies(req, session) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const cookie = (name, value, age) =>
    name +
    "=" +
    encodeURIComponent(value || "") +
    "; HttpOnly; SameSite=Lax; Path=/api; Max-Age=" +
    (value ? age : 0) +
    secure;
  return [
    cookie("eq_access", session?.access_token, session?.expires_in || 3600),
    cookie("eq_refresh", session?.refresh_token, 2592000),
  ];
}

export function tokens(req) {
  const values = Object.fromEntries(
    (req.headers.get("cookie") || "")
      .split(/; */)
      .map((pair) => pair.split("=")),
  );
  return {
    access: decodeURIComponent(values.eq_access || ""),
    refresh: decodeURIComponent(values.eq_refresh || ""),
  };
}

export async function identify(req) {
  const { access, refresh } = tokens(req);
  if (access) {
    const verified = await supabase("/auth/v1/user", access);
    if (verified.ok)
      return { user: await verified.json(), token: access, cookies: [] };
    if (verified.status >= 500) throw Error("Authentication unavailable");
  }
  if (!refresh) return null;
  const response = await supabase(
    "/auth/v1/token?grant_type=refresh_token",
    null,
    "POST",
    { refresh_token: refresh },
  );
  if (!response.ok) return null;
  const session = await response.json();
  return {
    user: session.user,
    token: session.access_token,
    cookies: cookies(req, session),
  };
}
