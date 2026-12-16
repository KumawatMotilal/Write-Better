import { json, guard, cookies, identify, supabase } from "../lib/session.js";

const limited = () =>
  json({ error: "Too many requests. Please wait and try again." }, 429);
const invalid = (error) => json({ error }, 400);

export default {
  async fetch(req) {
    const blocked = guard(req, ["POST"]);
    if (blocked) return blocked;
    try {
      const { action, name, email, password, recoveryToken } = await req.json();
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
      if (!["login", "signup", "recover", "reset"].includes(action))
        return invalid("Unsupported sign-in method. Reload this page.");
      if (
        action !== "reset" &&
        (typeof email !== "string" ||
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      )
        return invalid("Enter a valid email address.");
      if (action === "recover") {
        const sent = await supabase("/auth/v1/recover", null, "POST", {
          email,
        });
        if (sent.status === 429) return limited();
        if (sent.status >= 500)
          return json(
            {
              error:
                "Password email delivery is unavailable. Please try again later.",
            },
            502,
          );
        return json({ ok: true });
      }
      if (
        typeof password !== "string" ||
        !password.length ||
        password.length > 256
      )
        return invalid("Enter your password.");
      if (action !== "login" && password.length < 8)
        return invalid("Use at least 8 characters.");
      if (action === "reset") {
        if (
          typeof recoveryToken !== "string" ||
          !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(recoveryToken) ||
          recoveryToken.length > 8192
        )
          return invalid("Request a new password link.");
        // Supabase authorizes the update using the recovery session, never an email or user ID.
        const updated = await supabase("/auth/v1/user", recoveryToken, "PUT", {
          password,
        });
        if (updated.status === 429) return limited();
        if (!updated.ok)
          return invalid(
            updated.status === 422
              ? "Choose a different, stronger password."
              : "Link expired or invalid. Request another password link.",
          );
        return json({ ok: true }, 200, cookies(req, null));
      }
      const signup = action === "signup";
      if (
        signup &&
        (typeof name !== "string" ||
          !name.trim() ||
          name.length > 22 ||
          /[\x00-\x1f]/.test(name))
      )
        return invalid("Enter your name (up to 22 characters).");
      const result = await supabase(
        signup ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
        null,
        "POST",
        signup
          ? { email, password, data: { display_name: name.trim() } }
          : { email, password },
      );
      if (result.status === 429) return limited();
      if (!result.ok) {
        const detail = await result.json().catch(() => ({}));
        if (detail.code === "email_not_confirmed")
          return invalid("Confirm your email before signing in.");
        if (detail.code === "weak_password")
          return invalid(
            "Choose a stronger password with uppercase, lowercase, numbers and symbols.",
          );
        return invalid(
          signup
            ? "Could not create the account. If you already have one, sign in."
            : "Incorrect email or password.",
        );
      }
      const session = await result.json();
      if (signup && !session.access_token)
        return json({ confirmationRequired: true });
      if (!session.access_token || !session.refresh_token) throw Error();
      return json({ ok: true }, 200, cookies(req, session));
    } catch {
      return json(
        { error: "Sign-in service unavailable. Please try again." },
        502,
      );
    }
  },
};
