// Only count opted-in visits. Skip admin and auth callbacks entirely.
(async () => {
  if (
    location.hash === "#admin" ||
    location.hash.includes("=") ||
    location.search
  )
    return;
  const id = await fetch("/api/analytics")
    .then((r) => r.json())
    .then((v) => v.id)
    .catch(() => "");
  if (!/^G-[A-Z0-9]{6,16}$/.test(id)) return;
  const storage = "wb-stats-choice";
  let choice;
  try {
    choice = localStorage.getItem(storage);
  } catch {
    return;
  }
  function start() {
    window.dataLayer = window.dataLayer || [];
    function tag() {
      window.dataLayer.push(arguments);
    }
    tag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    tag("js", new Date());
    tag("config", id, {
      page_location: location.origin + location.pathname,
      page_referrer: "",
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      send_page_view: true,
    });
    document.addEventListener("wb-section", (e) => {
      if (["write", "practice", "progress", "play", "speak"].includes(e.detail))
        tag("event", "section_open", { section_name: e.detail });
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(script);
  }
  const bar = document.createElement("aside");
  bar.className = "usageChoice";
  const info = document.createElement("span");
  info.textContent =
    "Allow Google Analytics cookies to count visits and see which activities people use?";
  function button(title, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = title;
    b.onclick = fn;
    return b;
  }
  function save(value) {
    try {
      localStorage.setItem(storage, value);
    } catch {
      return;
    }
    if (value === "no") window["ga-disable-" + id] = true;
    if (value === "yes" && choice !== "yes") {
      window["ga-disable-" + id] = false;
      if (!window.dataLayer) start();
    }
    choice = value;
    compact();
  }
  function compact() {
    bar.replaceChildren(button("Analytics preferences", expand));
  }
  function expand() {
    bar.replaceChildren(
      info,
      button("Allow", () => save("yes")),
      button("Decline", () => save("no")),
    );
  }
  if (choice === "yes") start();
  if (choice) compact();
  else expand();
  document.body.append(bar);
})();
