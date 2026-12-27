// Static copy of ContactPage in src/App.js; keep the wording in step with it.
// The form needs JavaScript, so the static copy shows the email address only.
const { simplePage, h1, eyebrow, lede } = require("./simple-page");

module.exports = simplePage({
  path: "/contact",
  slug: "contact",
  name: "Contact",
  type: "ContactPage",
  title: "Contact Invita Videos | Wedding Video Support",
  description: "Contact Invita Videos for help creating, customising or sharing your wedding invitation video.",
  main: `
<main>
  <section class="mx-auto max-w-7xl px-6 pb-20 pt-16 lg:px-10 lg:pt-24">
    <p class="${eyebrow}">Contact us</p>
    <h1 class="mt-3 ${h1}">Let’s make your invitation feel just right.</h1>
    <p class="${lede}">Need help creating a video, choosing a design or solving a rendering issue? Tell us what you need and we’ll get back to you as soon as we can.</p>
    <p class="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-[#7A6478]">Email</p>
    <p class="mt-2 text-xl font-semibold"><a class="text-[#32113A] underline" href="mailto:info@invitavideos.com">info@invitavideos.com</a></p>
  </section>
</main>`,
});
