// Static version of /pricing, built into build/pricing/index.html (see
// craco.config.js) so search engines and link previews get the page's own
// title, structured data and prices without running JavaScript. React replaces
// <main> as soon as it loads, with live prices from /api/pricing/overview.
//
// Keep these numbers in step with backend/billing/catalog.py, billing/pricing.py
// and ai/config.py when prices change.
const SITE = "https://invitavideos.com";

const packs = [
  { id: "starter", name: "Starter", credits: 10, bonus: 0, inr: 100, makes: "Tops up a shortfall" },
  { id: "value", name: "Value", credits: 50, bonus: 5, inr: 500, makes: "2 videos of 10 seconds, or 1 of 20 seconds" },
  { id: "pro", name: "Pro", credits: 100, bonus: 20, inr: 1000, makes: "6 videos of 10 seconds, or 3 of 20 seconds", best: true },
];
const videos = [
  ["10-second template video", 20, 200],
  ["20-second template video", 40, 400],
  ["30-second template video", 60, 600],
  ["AI video, quick", 60, 600],
  ["AI video, full", 100, 1000],
];
const faq = [
  ["Do credits expire?", "No. Credits you get or buy stay in your account until you use them."],
  ["What happens if a video fails?", "The credits are returned to your account automatically."],
  ["Can I see the price before I create a video?", "Yes. The price is shown on the create button, and nothing is charged until you confirm."],
  ["How do I pay?", "Through Razorpay’s secure checkout. UPI, cards and net banking are available in India."],
  ["How long can I download my video?", "The file is kept for 10 days after it’s made. Save it to your phone or computer to keep it."],
  ["Is there a subscription?", "No. You only pay for the credit packs you choose to buy."],
];

const inr = (n) => `₹${n.toLocaleString("en-IN")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const title = "Pricing: Video Invitation Credits from ₹100 | Invita Videos";
const description = "Start with 100 free credits. A 10-second invitation video costs 20 credits; credit packs start at ₹100 or $5. No subscription, and credits never expire.";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE}/pricing#page`,
      url: `${SITE}/pricing`,
      name: title,
      description,
      isPartOf: { "@type": "WebSite", name: "Invita Videos", url: `${SITE}/` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Pricing", item: `${SITE}/pricing` },
      ],
    },
    {
      "@type": "Product",
      name: "Invita Videos credits",
      description: "Credits for making invitation videos. New accounts get 100 free credits; a 10-second video costs 20 credits.",
      brand: { "@type": "Brand", name: "Invita Videos" },
      image: `${SITE}/brand/og-image.png`,
      offers: packs.map((p) => ({
        "@type": "Offer",
        name: `${p.name}: ${p.credits + p.bonus} credits`,
        price: String(p.inr),
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: `${SITE}/pricing`,
      })),
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ],
};

const h2 = "font-heading text-3xl font-extrabold tracking-tight text-[#32113A]";
const eyebrow = "text-sm font-semibold uppercase tracking-[0.2em] text-[#B41374]";

const main = `
<main>
  <section class="bg-gradient-to-b from-[#FFF6FB] to-[#FFFDF9] px-6 pb-12 pt-10 lg:px-10 lg:pb-16 lg:pt-16">
    <div class="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
      <div class="text-center lg:text-left">
        <h1 class="font-heading text-[2.6rem] font-extrabold leading-[1] tracking-[-0.035em] text-[#32113A] sm:text-6xl lg:text-[4.25rem]">Simple pricing, <span class="whitespace-nowrap bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] bg-clip-text text-transparent">no subscription</span></h1>
        <p class="mx-auto mt-4 max-w-xl text-base leading-7 text-neutral-600 sm:text-lg sm:leading-8 lg:mx-0 lg:mt-5">Sign up and get 100 free credits. Pay only for the videos you make, and top up when you need more.</p>
        <p class="mt-7"><a href="/create-video" class="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-7 py-4 text-base font-bold text-white sm:w-auto">Start free with 100 credits</a></p>
        <ul class="mt-6 flex flex-col items-center gap-x-6 gap-y-2 text-sm text-neutral-600 sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
          <li>Credits never expire</li><li>No subscription</li><li>1 free video a day, even with no credits</li>
        </ul>
      </div>
      <div class="rounded-[1.9rem] bg-gradient-to-br from-[#32113A] to-[#5A1650] p-5 text-white sm:p-7">
        <h2 class="font-heading text-2xl font-extrabold">Credit packs</h2>
        <p class="mt-5 flex items-center justify-between rounded-2xl border border-[#F2B94B]/35 bg-[#F2B94B]/15 px-4 py-3 text-sm"><span><b>100 credits free</b><span class="block text-xs text-white/70">when you sign up · makes 5 videos of 10 s</span></span><b class="font-heading text-xl text-[#F2B94B]">₹0</b></p>
        <ul class="mt-2">${packs.map((p) => `<li class="flex items-center justify-between gap-3 border-t border-white/10 py-3.5"><span><b>${p.name}${p.best ? " · Best value" : ""}</b><span class="block text-[13px] text-white/65">${p.credits + p.bonus} credits${p.bonus ? ` · ${p.bonus} bonus` : ""}</span></span><b class="font-heading text-2xl">${inr(p.inr)}</b></li>`).join("")}</ul>
        <p class="mt-3 text-center text-xs text-white/60">Out of credits? One free video a day, with a watermark.</p>
      </div>
    </div>
  </section>
  <section class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <p class="${eyebrow}">What a video costs</p>
    <h2 class="mt-3 ${h2}">Priced by length</h2>
    <table class="mt-6 w-full text-left">
      <thead><tr class="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6478]"><th class="py-3">Video</th><th class="py-3">Credits</th><th class="py-3">Price</th></tr></thead>
      <tbody>${videos.map(([name, credits, price]) => `<tr class="border-t border-[#F3E6EE]"><td class="py-4 font-semibold text-[#32113A]">${name}</td><td class="py-4">${credits}</td><td class="py-4 text-[#7A6478]">about ${inr(price)}</td></tr>`).join("")}</tbody>
    </table>
    <p class="mt-3 text-sm leading-6 text-[#7A6478]">Every video includes your names, dates and venue, your photos on templates that use them, music, a link to share, and an MP4 download for 10 days.</p>
  </section>
  <section id="packs" class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <p class="${eyebrow}">Credit packs</p>
    <h2 class="mt-3 ${h2}">Buy only what you need</h2>
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      ${packs.map((p) => `<div class="rounded-[1.6rem] border border-[#ECD5E2] bg-white p-6"><h3 class="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A6478]">${p.name}${p.best ? " · Best value" : ""}</h3><p class="mt-2.5 font-heading text-[2.6rem] font-extrabold leading-none text-[#32113A]">${inr(p.inr)}</p><p class="mt-3 text-[15px] text-[#3E2B3C]"><strong>${p.credits + p.bonus} credits</strong>${p.bonus ? ` (includes ${p.bonus} bonus)` : ""}</p><p class="mt-4 text-sm leading-6 text-neutral-600">${p.makes}</p></div>`).join("")}
    </div>
    <p class="mt-5 text-center text-sm text-neutral-600">Secure checkout with Razorpay. Credits are added as soon as payment is confirmed.</p>
  </section>
  <section class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <h2 class="${h2}">One free video a day</h2>
    <p class="mt-3 max-w-2xl text-base leading-7 text-neutral-600">Out of credits? You can still make a video for free each day. It has a watermark. If you like it, remove the watermark later by paying that video’s usual credits.</p>
  </section>
  <section class="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <h2 class="${h2}">Good to know</h2>
    ${faq.map(([q, a]) => `<details class="border-b border-[#ECD5E2] py-4"><summary class="font-semibold text-[#32113A]">${esc(q)}</summary><p class="mt-2 text-[15px] leading-7 text-neutral-600">${esc(a)}</p></details>`).join("")}
  </section>
  <section class="mx-auto max-w-7xl px-6 pb-20 pt-10 lg:px-10">
    <h2 class="${h2}">Make your first invitation free</h2>
    <p class="mt-2 text-neutral-600">100 credits are waiting when you sign up.</p>
    <p class="mt-5 flex flex-wrap gap-3"><a href="/create-video" class="rounded-full bg-[#32113A] px-6 py-3.5 font-semibold text-white">Create a video</a><a href="/create/ai" class="rounded-full border border-[#E9C9DC] px-6 py-3.5 font-semibold text-[#32113A]">Create with AI</a></p>
  </section>
</main>`;

module.exports = { path: "/pricing", slug: "pricing", title, description, jsonLd, main };
