import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  hkdfSync,
} from "node:crypto";
import { supabase } from "./session.js";
const secret = () =>
  process.env.KEY_ENCRYPTION_SECRET || process.env.SUPABASE_SECRET_KEY || "";
export const vaultReady = () => secret().length >= 32;
function material(user) {
  if (!vaultReady()) throw Error("Key storage unavailable");
  return hkdfSync(
    "sha256",
    secret(),
    user.id,
    "write-better/account-key/v1",
    32,
  );
}
function valid(provider, key) {
  return (
    typeof key === "string" &&
    key.length <= 512 &&
    (provider === "NVIDIA"
      ? /^nvapi-[\w-]+$/
      : provider === "OpenAI"
        ? /^sk-[\w-]+$/
        : /^(?!)$/
    ).test(key)
  );
}
export function savedKey(user) {
  const item = user.user_metadata?.quest_key;
  if (!item) return null;
  const { provider, blob } = item;
  const bytes = Buffer.from(blob, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    material(user),
    bytes.subarray(0, 12),
  );
  cipher.setAAD(Buffer.from(provider));
  cipher.setAuthTag(bytes.subarray(12, 28));
  const key = Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]).toString();
  if (!valid(provider, key)) throw Error("Invalid key");
  return { provider, key };
}
export function keyInfo(user) {
  try {
    return {
      storage: vaultReady(),
      savedProvider: savedKey(user)?.provider || null,
    };
  } catch {
    return { storage: vaultReady(), keyError: true };
  }
}
export async function writeKey(auth, body, reply) {
  let item = null;
  if (body.action === "storeKey") {
    const { provider, key } = body;
    if (!valid(provider, key))
      return reply({ error: "Check the provider and key." }, 400);
    if (!vaultReady())
      return reply(
        { error: "Account storage is unavailable. Use this tab instead." },
        503,
      );
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", material(auth.user), iv);
    cipher.setAAD(Buffer.from(provider));
    const encrypted = Buffer.concat([cipher.update(key), cipher.final()]);
    item = {
      provider,
      blob: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
        "base64",
      ),
    };
  }
  const result = await supabase("/auth/v1/user", auth.token, "PUT", {
    data: { quest_key: item },
  });
  return result.ok
    ? reply({ ok: true })
    : reply({ error: "Could not update your saved key. Please retry." }, 502);
}
