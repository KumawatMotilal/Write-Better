import analytics from "./api/analytics.js";
import admin from "./api/admin.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import session from "./api/session.js";
import profile from "./api/profile.js";
import nvidia from "./api/nvidia.js";

const endpoints = new Map([
  ["/api/admin", admin],
  ["/api/analytics", analytics],
  ["/api/session", session],
  ["/api/profile", profile],
  ["/api/nvidia", nvidia],
]);
const assets = new Map([
  ["/", "text/html"],
  ["/speak.js", "text/javascript"],
  ["/app.js", "text/javascript"],
  ["/analytics.js", "text/javascript"],
  ["/quests.js", "text/javascript"],
  ["/style.css", "text/css"],
  ["/kumawat-motilal.png", "image/png"],
]);
for (const slug of [
  "english-grammar-practice",
  "english-spelling-practice",
  "english-sentence-structure",
])
  assets.set("/" + slug, "text/html");
assets.set("/robots.txt", "text/plain");
assets.set("/sitemap.xml", "application/xml");
assets.set("/icon.svg", "image/svg+xml");
assets.set("/googledb0b62db65979787.html", "text/plain");
assets.set("/guide", "text/html");
for (const name of [
  "play",
  "story",
  "write",
  "speak",
  "practice",
  "progress",
  "signup",
  "settings",
])
  assets.set("/screens/" + name + ".png", "image/png");
const port = Number(process.env.PORT || 3000);
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://" + req.headers.host);
      const endpoint = endpoints.get(url.pathname);
      if (endpoint) {
        const opts = { method: req.method, headers: req.headers };
        if (req.method === "POST")
          Object.assign(opts, { body: req, duplex: "half" });
        const result = await endpoint.fetch(new Request(url, opts));
        const headers = Object.fromEntries(result.headers);
        headers["set-cookie"] = result.headers.getSetCookie();
        res.writeHead(result.status, headers);
        return res.end(Buffer.from(await result.arrayBuffer()));
      }
      if (!assets.has(url.pathname)) {
        res.writeHead(404);
        return res.end();
      }
      const file =
        url.pathname === "/"
          ? "/index.html"
          : url.pathname +
            (assets.get(url.pathname) === "text/html" ? ".html" : "");
      const data = await readFile(new URL("./public" + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": assets.get(url.pathname) + "; charset=utf-8",
      });
      res.end(data);
    } catch {
      res.writeHead(500);
      res.end();
    }
  })
  .listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
