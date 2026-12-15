import { json, guard, cookies, identify, supabase } from "../lib/session.js";

export default {
  async fetch(req) {
    const blocked = guard(req, ["POST"]);
    if (blocked) return blocked;
    try {
      const { action, email, code } = await req.json();
      if (action === "logout") {
        try {
          const session = await identify(req);
          if (session)
            await supabase(
              "/auth/v1/logout?scope=local",
              session.token,
              "POST",
            );
        } finally {
          return json({ ok: true }, 200, cookies(req, null));
        }
      }
      if (
        typeof email !== "string" ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      )
        return json({ error: "Enter a valid email address." }, 400);
      const verify = action === "verify";
      if (
        action !== "send" &&
        !(verify && typeof code === "string" && /^\d{6,10}$/.test(code))
      )
        return json({ error: "Enter the numbers in your email." }, 400);
      const result = await supabase(
        verify ? "/auth/v1/verify" : "/auth/v1/otp",
        null,
        "POST",
        verify
          ? { email, token: code, type: "email" }
          : { email, create_user: true },
      );
      if (result.status === 429)
        return json(
          { error: "Too many requests. Wait before trying again." },
          429,
        );
      if (!result.ok)
        return json(
          {
            error: verify
              ? "Invalid or expired code. Try again."
              : "Email delivery failed. Check the address or ask the site owner to check Supabase SMTP.",
          },
          400,
        );
      if (!verify) return json({ ok: true });
      const session = await result.json();
      if (!session.access_token || !session.refresh_token) throw Error();
      return json({ ok: true }, 200, cookies(req, session));
    } catch {
      return json(
        { error: "Sign-in service unavailable. Check your Supabase settings." },
        502,
      );
    }
  },
};
