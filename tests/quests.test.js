import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const quest = vm.runInNewContext(
  readFileSync(new URL("../public/quests.js", import.meta.url), "utf8") +
    ";Quest",
);
test("five stories have distinct replies, explanations and hints", () => {
  assert.equal(quest.stories.length, 5);
  for (const story of quest.stories) {
    assert.equal(story[4].length, 5);
    for (const [q, a, b, c, why, hint] of story[4]) {
      assert.ok(q && why && hint);
      assert.equal(new Set([a, b, c]).size, 3);
    }
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(quest.stars), [0, 1, 1, 2, 2, 3]);
});
test("word pair cards have unique words and meanings", () => {
  for (const col of [0, 1])
    assert.equal(new Set(quest.words.map((w) => w[col])).size, 25);
});
test("daily mix prioritises missed items and covers all three skills", () => {
  const ids = [0, 1, 2].flatMap((k) =>
    Array.from({ length: 16 }, (_, i) => k + "-" + i),
  );
  for (let day = 1; day <= 31; day++) {
    const draw = () => quest.daily("2026-12-" + day, ["1-3", "1-6"], ids);
    const picks = draw();
    assert.deepEqual(picks, draw());
    assert.equal(new Set(picks).size, 5);
    assert.equal(new Set(picks.map((p) => p[0])).size, 3);
    assert.equal(picks[0], "1-3");
    assert.equal(picks[1], "1-6");
  }
});
