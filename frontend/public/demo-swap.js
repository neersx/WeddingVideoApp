// Landing pages ship with static preview videos (good for crawlers and first
// paint). When an admin has assigned a demo to a template (Admin → Templates →
// Demo video), swap it in. The template id comes from the file name:
// /previews/<template-id>.<hash>.webm|webp. Fails silently — the static
// preview simply stays.
(function () {
  var RE = /^\/previews\/([a-z0-9-]+)\.[0-9a-f]{8}\.(webm|webp)$/;
  var origin = (window.__API_ORIGIN__ || "");
  var abs = function (u) { return u && u.charAt(0) === "/" ? origin + u : u; };
  fetch(origin + "/api/template-demos", { credentials: "omit" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (demos) {
      if (!demos || !Object.keys(demos).length) return;
      document.querySelectorAll('video[src^="/previews/"], img[src^="/previews/"]').forEach(function (el) {
        var m = RE.exec(el.getAttribute("src"));
        var demo = m && demos[m[1]];
        if (!demo) return;
        if (el.tagName === "VIDEO") {
          el.setAttribute("src", abs(demo.video));
          if (demo.poster) el.setAttribute("poster", abs(demo.poster)); else {
            // No poster: load enough of the video to show its first frame.
            el.removeAttribute("poster");
            el.preload = "metadata";
          }
          el.load();
        } else if (demo.poster) {
          el.setAttribute("src", abs(demo.poster));
        }
      });
    })
    .catch(function () {});
})();
