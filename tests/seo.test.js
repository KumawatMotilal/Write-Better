import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (name) =>
  readFileSync(new URL("../public/" + name, import.meta.url), "utf8");
const domain = "https://writebetter-nu.vercel.app/";
const sitemap = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => m[1],
);

test("sitemap, robots and canonical URLs agree", () => {
  assert.ok(read("robots.txt").includes("Sitemap: " + domain + "sitemap.xml"));
  assert.equal(new Set(sitemap).size, 5);
  const titles = new Set(),
    descriptions = new Set();
  for (const url of sitemap) {
    assert.ok(url.startsWith(domain) && !url.includes("/api/"));
    const slug = url.slice(domain.length);
    const html = read((slug || "index") + ".html");
    assert.equal(html.match(/rel="canonical"\s+href="([^"]+)"/)[1], url);
    assert.equal(html.match(/property="og:url"\s+content="([^"]+)"/)[1], url);
    titles.add(html.match(/<title>(.+)<\/title>/)[1]);
    descriptions.add(html.match(/name="description"\s+content="([^"]+)"/)[1]);
    const schema = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    );
    assert.ok(schema["@graph"].some((entity) => entity.url === url));
    assert.ok(html.includes("<main>"));
    if (slug) {
      assert.ok(read("index.html").includes('href="/' + slug + '"'));
      if (slug === "guide") {
        for (const name of [
          "play",
          "story",
          "write",
          "speak",
          "practice",
          "progress",
        ]) {
          assert.ok(html.includes('src="/screens/' + name + '.png"'));
          assert.ok(read("screens/" + name + ".png").length > 1000);
        }
        continue;
      }
      assert.equal(html.match(/<details>/g).length, 6);
      assert.match(html, /href="\/#(grammar|spelling|sentences)"/);
    }
  }
  assert.equal(titles.size, sitemap.length);
  assert.equal(descriptions.size, sitemap.length);
});
test("homepage exposes the game and lessons before JavaScript starts", () => {
  const html = read("index.html");
  assert.ok(html.includes('<section id="game">'));
  assert.match(html, /<h1 id="welcome">Free English games for beginners<\/h1>/);
  assert.match(html, /English writing practice/);
  assert.ok(read("icon.svg").includes("<svg"));
});
