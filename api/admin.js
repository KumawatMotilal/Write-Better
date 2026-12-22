import { measurement, validId } from "../lib/analytics.js";
import { guard, identify, json } from "../lib/session.js";
import { isAdmin, rpc, siteCap } from "../lib/usage.js";
export default {
  async fetch(req) {
    const blocked = guard(req, ["POST"]);
    if (blocked) return blocked;
    try {
      const auth = await identify(req);
      if (!isAdmin(auth?.user))
        return json(
          { error: "Administrator access required." },
          403,
          auth?.cookies,
        );
      const { page, search, action, id } = await req.json();
      if (action === "analytics") {
        if (id !== "" && !validId(id))
          return json(
            { error: "Enter a GA4 measurement ID starting with G-." },
            400,
            auth.cookies,
          );
        try {
          return json({ id: await measurement(id) }, 200, auth.cookies);
        } catch {
          return json(
            {
              error:
                "Run supabase/analytics.sql and check SUPABASE_SECRET_KEY.",
            },
            503,
            auth.cookies,
          );
        }
      }
      const report = await rpc("quest_dashboard", {
        page_number: Number.isSafeInteger(page)
          ? Math.max(0, Math.min(100000, page))
          : 0,
        search_term:
          typeof search === "string" ? search.trim().slice(0, 100) : "",
      });
      return json({ ...report, siteCap: siteCap() }, 200, auth.cookies);
    } catch {
      return json(
        {
          error:
            "Analytics unavailable. Check usage.sql and the server secret.",
        },
        503,
      );
    }
  },
};
