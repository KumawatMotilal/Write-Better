import test from "node:test";
import assert from "node:assert/strict";
import { sharedPrompt } from "../lib/usage.js";
import { readFileSync } from "node:fs";
test("shared speech checks request Hindi feedback and preserve conversation context", () => {
  const input = JSON.stringify({
    topic: "Work",
    conversation: [{ coach: "Where did you go?" }],
    learner: "I go to work yesterday.",
  });
  const prompt = sharedPrompt({ task: "speak", input });
  assert.ok(prompt.includes(JSON.stringify(input)));
  assert.match(prompt, /Hindi/);
  for (const key of ["corrected", "wrong", "fix", "hindi", "reply"])
    assert.ok(prompt.includes('"' + key + '"'));
  assert.equal(sharedPrompt({ task: "speak", input: "x".repeat(6001) }), null);
});
test("speaking controls load before the app and have a text fallback", () => {
  const html = readFileSync(
    new URL("../public/index.html", import.meta.url),
    "utf8",
  );
  assert.match(html, /speak\.js[\s\S]+app\.js/);
  for (const id of [
    "mic",
    "transcript",
    "sendTalk",
    "hush",
    "roast",
    "talkLog",
  ])
    assert.ok(html.includes('id="' + id + '"'));
});
