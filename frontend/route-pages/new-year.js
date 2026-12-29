// Gives /create/new-year its own link preview (title, text and picture) on
// WhatsApp, Facebook and X. It stays out of search like the other create
// screens. The page itself is src/pages/NewYearFlow.jsx.
const { h1, lede } = require("./simple-page");

const page = {
  noindex: true,
  title: "Star in Your Own New Year 2027 Video",
  description: "Add one photo and AI puts you in front of a blazing 2027, with your own greeting and music. Ready for WhatsApp, Reels and Stories.",
  // 1200x630 JPEG under 300 KB: WhatsApp skips larger pictures. Change ?v= when the picture changes.
  image: {
    url: "https://invitavideos.com/samples/new-year/share.jpg?v=2",
    type: "image/jpeg",
    alt: "Goodbye 2026. Hello 2027. A woman holds a sparkler by a giant 2026, the 7 drops in, and 2027 burns behind her",
  },
  main: `
<main>
  <section class="mx-auto max-w-xl px-6 py-16">
    <h1 class="${h1}">Your New Year 2027 video</h1>
    <p class="${lede}">Throw the spark, blow up 2026 and walk away as 2027 lands. A vertical video for WhatsApp, Reels and Stories.</p>
  </section>
</main>`,
};

module.exports = [
  { ...page, path: "/create/new-year", slug: "create/new-year" },
  // The short link to share. nginx serves it as a plain folder and React sends
  // visitors on to /create/new-year (App.js). The slash matters: without it
  // nginx redirects, and Facebook would follow og:url round in a circle.
  { ...page, path: "/new-year/", slug: "new-year" },
];
