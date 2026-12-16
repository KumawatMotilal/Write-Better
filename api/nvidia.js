import { savedKey } from "../lib/vault.js";
import { guard, identify, json } from "../lib/session.js";
import { budget, sharedEnabled, sharedPrompt } from "../lib/usage.js";
const models = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "qwen/qwen4-35b-a3b",
  "google/gemma-3-12b-it",
];

export default {
  async fetch(req) {
    const blocked = guard(req, ["GET", "POST"]);
    if (blocked) return blocked;
    let auth, ledger, ticket;
    const reply = (body, status) => json(body, status, auth?.cookies);
    async function finish(body, status, actual) {
      if (ticket) {
        const hold_id = ticket;
        ticket = null;
        const { remaining, limit, resetAt } = await ledger({ hold_id, actual });
        body.quota = { remaining, limit, resetAt };
      }
      return reply(body, status);
    }
    try {
      auth = await identify(req);
      const owner = req.headers.get("x-account-key");
      let saved;
      if (owner) {
        if (!auth || auth.user.id !== owner)
          return reply({ error: "Account changed. Reload this tab." }, 409);
        saved = savedKey(auth.user);
        if (!saved || saved.provider !== req.headers.get("x-provider"))
          return reply(
            { error: "Saved key changed. Reload AI settings." },
            409,
          );
        if (saved.provider === "OpenAI") {
          const { instructions, input, text } = await req.json();
          if (
            typeof input !== "string" ||
            typeof instructions !== "string" ||
            text?.format?.type !== "json_schema" ||
            JSON.stringify({ instructions, input, text }).length > 100000
          )
            return reply({}, 400);
          const upstream = await fetch("https://api.openai.com/v1/responses", {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.any([req.signal, AbortSignal.timeout(70000)]),
            headers: {
              authorization: "Bearer " + saved.key,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "gpt-5.4-mini",
              store: false,
              instructions,
              input,
              text: { format: text.format },
            }),
          });
          const result = await upstream.json();
          return upstream.ok
            ? reply({ output: result.output, status: result.status })
            : reply(
                {
                  error: {
                    code:
                      result.error?.code === "insufficient_quota"
                        ? "insufficient_quota"
                        : "failed",
                  },
                },
                upstream.status,
              );
        }
      }
      const personal = !!saved || req.headers.has("authorization");
      if (req.method === "GET") {
        if (!sharedEnabled()) return reply({ enabled: false });
        const { remaining, limit, resetAt } = await budget(req, auth?.user)();
        return reply({ enabled: true, quota: { remaining, limit, resetAt } });
      }
      if (!personal && !sharedEnabled())
        return reply(
          {
            error:
              "Shared AI is not configured. Add your own key in AI settings.",
          },
          503,
        );
      const authorization = personal
        ? saved
          ? "Bearer " + saved.key
          : req.headers.get("authorization")
        : "Bearer " + process.env.NVIDIA_API_KEY;
      if (!/^Bearer nvapi-[\w-]+$/.test(authorization)) return reply({}, 401);
      const body = await req.json();
      const prompt = personal ? body.prompt : sharedPrompt(body);
      if (
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.length > 100000
      )
        return reply(
          { error: "Use a shorter text and a supported writing style." },
          400,
        );
      let max_tokens = 4096;
      if (!personal) {
        ledger = budget(req, auth?.user);
        // Reserve a conservative input allowance and the entire possible completion before inference.
        const overhead = Buffer.byteLength(prompt) + 128;
        const current = await ledger();
        max_tokens = Math.min(2048, current.remaining - overhead);
        if (max_tokens >= 320) {
          const hold = await ledger({ reserve_tokens: overhead + max_tokens });
          ticket = hold.ticket;
        }
        if (!ticket) {
          const { remaining, limit, resetAt } = await ledger();
          return reply(
            {
              quota: { remaining, limit, resetAt },
              error:
                remaining >= 1200
                  ? "Not enough free tokens for this text. Shorten it, use your own key or wait for the daily reset."
                  : "Free AI allowance used. Wait for the daily reset or add your own key. Games are still available.",
            },
            429,
          );
        }
      }
      const signal = AbortSignal.any([req.signal, AbortSignal.timeout(70000)]);
      for (const model of models) {
        const response = await fetch(
          "https://integrate.api.nvidia.com/v1/chat/completions",
          {
            method: "POST",
            redirect: "error",
            signal,
            headers: {
              authorization,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              model,
              temperature: 0.1,
              max_tokens,
              stream: false,
              messages: [{ role: "user", content: prompt }],
              ...(model.startsWith("nvidia/")
                ? { chat_template_kwargs: { enable_thinking: false } }
                : {}),
            }),
          },
        );
        if ([404, 410].includes(response.status)) {
          await response.body?.cancel();
          continue;
        }
        if (response.status !== 200)
          return await finish(
            {},
            response.status < 400 ? 503 : response.status,
            response.status >= 400 ? 0 : null,
          );
        const result = await response.json();
        const usage = result.usage?.total_tokens;
        const actual = Number.isSafeInteger(usage) && usage > 0 ? usage : null;
        const choice = result.choices?.[0],
          answer = choice?.message?.content;
        if (
          typeof answer !== "string" ||
          !answer.trim() ||
          choice.finish_reason === "length"
        )
          return await finish({}, 422, actual);
        return await finish(
          { answer: answer.replace(/^[\s\S]*?<\/think>/i, "").trim(), model },
          200,
          actual,
        );
      }
      return await finish({ error: "Models unavailable." }, 404, 0);
    } catch {
      // An uncertain upstream result keeps the hold until reset. Never allow unmetered retries.
      return reply(
        {
          error:
            "AI unavailable. Check the shared service settings or try again later.",
        },
        502,
      );
    }
  },
};
