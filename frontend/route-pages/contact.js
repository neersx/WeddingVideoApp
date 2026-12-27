// Static copy of ContactPage in src/App.js; keep the wording in step with it.
// The form needs JavaScript, so the static copy shows the email address only.
// The help section comes from src/content/contact.json, shared with React.
const { simplePage, esc, h1, h2, eyebrow, lede } = require("./simple-page");
const { intro, include, faq } = require("../src/content/contact.json");

module.exports = simplePage({
  path: "/contact",
  slug: "contact",
  name: "Contact",
  type: "ContactPage",
  title: "Contact Invita Videos | Wedding Video Support",
  description: "Contact Invita Videos for help creating, customising or sharing your wedding invitation video.",
  main: `
<main>
  <section class="mx-auto max-w-7xl px-6 pb-10 pt-16 lg:px-10 lg:pt-24">
    <p class="${eyebrow}">Contact us</p>
    <h1 class="mt-3 ${h1}">Let’s make your invitation feel just right.</h1>
    <p class="${lede}">Need help creating a video, choosing a design or solving a rendering issue? Tell us what you need and we’ll get back to you as soon as we can.</p>
    <p class="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-[#7A6478]">Email</p>
    <p class="mt-2 text-xl font-semibold"><a class="text-[#32113A] underline" href="mailto:info@invitavideos.com">info@invitavideos.com</a></p>
  </section>
  <section class="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
    <h2 class="${h2}">${esc(include.title)}</h2>
    <p class="mt-3 max-w-2xl text-neutral-600">${esc(intro)}</p>
    <ul class="mt-4 list-disc space-y-3 pl-5 text-neutral-600">${include.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <h2 class="mt-12 ${h2}">${esc(faq.title)}</h2>
    ${faq.items.map(([q, a]) => `<details class="border-b border-[#ECD5E2] py-4"><summary class="font-semibold text-[#32113A]">${esc(q)}</summary><p class="mt-2 text-neutral-600">${esc(a)}</p></details>`).join("")}
    <p class="mt-4"><a href="/pricing">See pricing</a> · <a href="/privacy">Privacy policy</a></p>
  </section>
</main>`,
});
