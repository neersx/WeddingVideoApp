// Static copy of AboutPage in src/App.js; keep the wording in step with it.
// The "what you can make" section comes from src/content/about.json, shared with React.
const { simplePage, esc, h1, h2, eyebrow, lede } = require("./simple-page");
const { makes, how, cost } = require("../src/content/about.json");

const values = [
  ["Easy for everyone", "A clear, approachable experience—no professional editing knowledge required."],
  ["Beautiful with purpose", "Every visual choice should make the story clearer, warmer and more memorable."],
  ["Made for motion", "Invitations designed from the beginning for the way people watch and share today."],
];

module.exports = simplePage({
  path: "/about",
  slug: "about",
  name: "About",
  type: "AboutPage",
  title: "About Invita Videos | Wedding Stories in Motion",
  description: "Learn how Invita Videos makes it simple for couples to turn wedding details and memories into beautiful invitation videos.",
  main: `
<main>
  <section class="mx-auto max-w-7xl px-6 pb-10 pt-16 lg:px-10 lg:pt-24">
    <p class="${eyebrow}">About us</p>
    <h1 class="mt-3 ${h1}">Wedding invitations deserve more than a template and a date.</h1>
    <p class="${lede}">Invita Videos helps couples turn the details of their celebration into a personal video story—one that feels warm, thoughtful and easy to share.</p>
    <p class="mt-4 max-w-2xl text-lg leading-8 text-neutral-600">We bring together design, motion, music and your own memories in a simple creation experience, so you can focus on the celebration instead of learning complicated editing software.</p>
    <h2 class="mt-10 ${h2}">Our purpose</h2>
    <p class="mt-3 max-w-2xl text-neutral-600">Make every couple feel that their invitation reflects them—not just their event details.</p>
    <h2 class="mt-8 ${h2}">Our approach</h2>
    <p class="mt-3 max-w-2xl text-neutral-600">Thoughtful design, useful choices and a clear path from idea to share-ready video.</p>
  </section>
  <section class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <p class="${eyebrow}">What matters to us</p>
    <h2 class="mt-3 ${h2}">Built around the people celebrating.</h2>
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      ${values.map(([t, c]) => `<article class="rounded-[1.6rem] border border-[#ECD5E2] bg-white p-6"><h3 class="font-heading text-xl font-extrabold text-[#32113A]">${t}</h3><p class="mt-3 text-neutral-600">${c}</p></article>`).join("")}
    </div>
  </section>
  <section class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <p class="${eyebrow}">${esc(makes.label)}</p>
    <h2 class="mt-3 ${h2}">${esc(makes.title)}</h2>
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      ${makes.items.map(([t, c, href]) => `<article class="rounded-[1.6rem] border border-[#ECD5E2] bg-white p-6"><h3 class="font-heading text-xl font-extrabold text-[#32113A]"><a href="${href}">${esc(t)}</a></h3><p class="mt-3 text-neutral-600">${esc(c)}</p></article>`).join("")}
    </div>
    <h2 class="mt-12 ${h2}">${esc(how.title)}</h2>
    <ol class="mt-4 list-decimal space-y-3 pl-5 text-neutral-600">${how.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    <h2 class="mt-12 ${h2}">${esc(cost.title)}</h2>
    <p class="mt-4 max-w-2xl text-neutral-600">${esc(cost.copy)} <a href="/pricing">See pricing</a></p>
  </section>
  <section class="mx-auto max-w-7xl px-6 pb-20 pt-10 lg:px-10">
    <h2 class="${h2}">Ready to tell your story?</h2>
    <p class="mt-5"><a href="/create-video" class="rounded-full bg-[#32113A] px-6 py-3.5 font-semibold text-white">Create your invitation</a></p>
  </section>
</main>`,
});
