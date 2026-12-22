import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
export async function createAdmin(env = process.env) {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = env;
  if (
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ||
    !secret?.startsWith("sb_secret_")
  )
    throw Error("Supply SUPABASE_URL and SUPABASE_SECRET_KEY.");
  const email = "wb-admin-" + randomBytes(6).toString("hex") + "@example.com";
  const password = "Aa9!" + randomBytes(21).toString("base64url");
  const result = await fetch(url.replace(/\/$/, "") + "/auth/v1/admin/users", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { apikey: secret, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: "Motilal" },
      app_metadata: { write_better_admin: "pending" },
    }),
  });
  if (!result.ok)
    throw Error(
      "Creation failed (HTTP " +
        result.status +
        "). Check the project and secret key.",
    );
  const user = await result.json();
  if (
    !user.id ||
    user.email !== email ||
    user.app_metadata?.write_better_admin !== "pending"
  )
    throw Error(
      "Could not verify the new administrator. Check Supabase Users.",
    );
  return { email, password };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const { email, password } = await createAdmin();
    console.log(
      "https://writebetter-nu.vercel.app/#admin\nLogin email: " +
        email +
        "\nTemporary password: " +
        password +
        "\nSave these privately. Choose a new password on first sign-in.",
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
