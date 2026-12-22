import { measurement } from "../lib/analytics.js";
export default {
  async fetch(req) {
    if (req.method !== "GET") return new Response(null, { status: 405 });
    return Response.json(
      { id: await measurement() },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
    );
  },
};
