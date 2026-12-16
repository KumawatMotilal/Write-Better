import { writeKey, keyInfo } from "../lib/vault.js";
import { isAdmin } from "../lib/usage.js";
import { guard, json, identify, supabase } from "../lib/session.js";

export default {
  async fetch(req) {
    const blocked = guard(req, ["GET", "POST"]);
    if (blocked) return blocked;
    try {
      const auth = await identify(req);
      if (!auth) return json({ error: "Sign in again to continue." }, 401);
      const { user, token, cookies } = auth;
      const reply = (body, status) => json(body, status, cookies);
      const table = "/rest/v1/quest_players";
      const own = table + "?user_id=eq." + encodeURIComponent(user.id);
      if (req.method === "GET") {
        const identity = {
          id: user.id,
          email: user.email,
          name:
            typeof user.user_metadata?.display_name === "string"
              ? user.user_metadata.display_name.trim().slice(0, 22)
              : "",
          ...keyInfo(user),
          admin: isAdmin(user),
        };
        // A verified session is independent of PostgREST availability. Never
        // present a failed lookup as a new, empty cloud save.
        const offline = (reason) => reply({ ...identity, syncIssue: reason });
        try {
          const rows = await supabase(own + "&select=player,revision", token);
          if (!rows.ok) {
            const error = await rows.json().catch(() => null);
            const code = error?.code;
            if (["PGRST205", "42P01", "PGRST204", "42703"].includes(code))
              return offline("schema");
            if (code === "42501" || rows.status === 403)
              return offline("permissions");
            return offline("unavailable");
          }
          const result = await rows.json();
          if (!Array.isArray(result) || result.length > 1)
            return offline("unavailable");
          if (!result.length)
            return reply({ ...identity, revision: 0, player: null });
          const row = result[0];
          if (
            !Number.isSafeInteger(row?.revision) ||
            row.revision < 1 ||
            typeof row.player?.game?.name !== "string" ||
            !Array.isArray(row.player.checks) ||
            !row.player.passed
          )
            return offline("invalid");
          return reply({
            ...identity,
            revision: row.revision,
            player: row.player,
          });
        } catch {
          return offline("unavailable");
        }
      }
      const body = await req.json();
      const { id, revision, player } = body;
      if (id !== user.id)
        return reply({ error: "Account changed. Reload this tab." }, 409);
      if (["storeKey", "deleteKey"].includes(body.action))
        return await writeKey(auth, body, reply);
      if (
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        !Array.isArray(player?.checks) ||
        !player.passed ||
        typeof player.game?.name !== "string" ||
        player.game.name.length > 22 ||
        /\b(?:nvapi-|sk-)[\w-]{20,}/.test(JSON.stringify(player))
      )
        return reply({ error: "Invalid save or private key in writing." }, 400);
      if (Buffer.byteLength(JSON.stringify(player)) > 2500000)
        return reply({ error: "History too large." }, 413);
      // Filter and update in one statement so stale tabs cannot overwrite a newer save.
      const result =
        revision === 0
          ? await supabase(table + "?select=revision", token, "POST", {
              user_id: user.id,
              revision: 1,
              player,
            })
          : await supabase(
              own + "&revision=eq." + revision + "&select=revision",
              token,
              "PATCH",
              { revision: revision + 1, player },
            );
      if (result.status === 409)
        return reply({ error: "Newer save exists." }, 409);
      if (!result.ok) return reply({ error: "Unable to save." }, 502);
      const [row] = await result.json();
      return row
        ? reply({ revision: row.revision })
        : reply({ error: "Newer save exists." }, 409);
    } catch {
      return json({ error: "Could not reach the player database." }, 502);
    }
  },
};
