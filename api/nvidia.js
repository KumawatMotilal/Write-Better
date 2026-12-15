import { guard, json, identify } from "../lib/session.js";

const models = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "qwen/qwen4-35b-a3b",
  "google/gemma-3-12b-it",
];

export default {
  async fetch(req) {
    const blocked = guard(req, ["POST"]);
    if (blocked) return blocked;
    try {
      const auth = await identify(req);
      if (!auth) return json({ error: "Sign in again." }, 401);
      const reply = (body, status) => json(body, status, auth.cookies);
      const authorization = req.headers.get("authorization") || "";
      if (!/^Bearer nvapi-[\w-]+$/.test(authorization)) return reply({}, 401);
      const { prompt } = await req.json();
      if (
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.length > 100000
      )
        return reply({}, 400);
      const signal = AbortSignal.any([req.signal, AbortSignal.timeout(80000)]);
      for (const model of models) {
        const response = await fetch(
          "https://integrate.api.nvidia.com/v1/chat/completions",
          {
            method: "POST",
            redirect: "error",
            signal,
            headers: {
              authorization,
              "content-type": "application/json",
              accept: "application/json",
            },
            body: JSON.stringify({
              model,
              temperature: 0.1,
              max_tokens: 4096,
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
          return reply({}, response.status < 400 ? 503 : response.status);
        const choice = (await response.json()).choices?.[0];
        const answer = choice?.message?.content;
        if (
          typeof answer !== "string" ||
          !answer.trim() ||
          choice.finish_reason === "length"
        )
          return reply({}, 422);
        return reply({
          answer: answer.replace(/^[\s\S]*?<\/think>/i, "").trim(),
          model,
        });
      }
      return reply({ error: "Models unavailable." }, 404);
    } catch {
      return json({ error: "NVIDIA unavailable." }, 502);
    }
  },
};
