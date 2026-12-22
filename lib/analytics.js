export const validId = (id) =>
  typeof id === "string" && /^G-[A-Z0-9]{6,16}$/.test(id);
export async function measurement(id) {
  const write = id !== undefined;
  const fallback = validId(process.env.GA4_MEASUREMENT_ID)
    ? process.env.GA4_MEASUREMENT_ID
    : "";
  try {
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret?.startsWith("sb_secret_")) throw Error();
    const result = await fetch(
      process.env.SUPABASE_URL.replace(/\/$/, "") +
        "/rest/v1/quest_analytics" +
        (write ? "" : "?select=measurement_id&id=eq.1"),
      {
        method: write ? "POST" : "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
        headers: {
          apikey: secret,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: write ? JSON.stringify({ id: 1, measurement_id: id }) : undefined,
      },
    );
    if (!result.ok) throw Error();
    if (write) return id;
    const [row] = await result.json();
    return row
      ? validId(row.measurement_id)
        ? row.measurement_id
        : ""
      : fallback;
  } catch {
    if (write) throw Error("Analytics settings unavailable");
    return fallback;
  }
}
