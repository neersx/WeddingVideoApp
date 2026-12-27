// Static copy of PrivacyPage in src/App.js. The sections come from the same
// file (src/content/privacy.json), so edit the policy there only.
const { simplePage, esc, h1, h2, eyebrow, lede } = require("./simple-page");
const { lastUpdated, sections } = require("../src/content/privacy.json");

module.exports = simplePage({
  path: "/privacy",
  slug: "privacy",
  name: "Privacy policy",
  title: "Privacy Policy | Invita Videos",
  description: "How Invita Videos collects, uses and protects your information across our website and mobile apps.",
  main: `
<main>
  <section class="mx-auto max-w-4xl px-6 pb-10 pt-16 lg:px-10 lg:pt-24">
    <p class="${eyebrow}">Privacy policy</p>
    <h1 class="mt-3 ${h1}">Your story stays yours.</h1>
    <p class="${lede}">This policy explains what information Invita Videos collects, how we use it, and the choices you have. It applies to our website at invitavideos.com and our iOS and Android apps.</p>
    <p class="mt-4 text-sm font-semibold text-neutral-400">Last updated: ${esc(lastUpdated)}</p>
  </section>
  <section class="mx-auto max-w-4xl px-6 pb-20 lg:px-10">
    ${sections.map((s) => `<h2 class="mt-10 ${h2}">${esc(s.title)}</h2><ul class="mt-4 list-disc space-y-3 pl-5 text-neutral-600">${s.body.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`).join("\n    ")}
  </section>
</main>`,
});
