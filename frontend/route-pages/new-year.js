// Static HTML for the New Year AI video, so search engines and link previews get
// its own title, text and picture. The page itself is src/pages/NewYearFlow.jsx;
// both take their words from src/content/newYear.json.
// Keep its prices in step with backend/billing/catalog.py and ai/new_year.py.
const { esc, h1, h2, lede } = require("./simple-page");
const copy = require("../src/content/newYear.json");

const URL = "https://invitavideos.com/new-year/";
const { title, description } = copy;
// 1200x630 JPEG under 300 KB: WhatsApp skips larger pictures. Change ?v= when the picture changes.
const image = {
  url: "https://invitavideos.com/samples/new-year/share.jpg?v=2",
  type: "image/jpeg",
  alt: "Goodbye 2026. Hello 2027. A woman holds a sparkler by a giant 2026, the 7 drops in, and 2027 burns behind her",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": `${URL}#page`, url: URL, name: title, description, primaryImageOfPage: image.url, isPartOf: { "@type": "WebSite", name: "Invita Videos", url: "https://invitavideos.com/" } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://invitavideos.com/" },
      { "@type": "ListItem", position: 2, name: copy.h1, item: URL },
    ] },
    {
      "@type": "Product",
      name: "New Year 2027 AI video",
      description,
      image: image.url,
      brand: { "@type": "Brand", name: "Invita Videos" },
      offers: copy.tiers.flatMap((t) => [["INR", t.inr], ["USD", t.usd]].map(([priceCurrency, price]) => ({
        "@type": "Offer", name: t.name, price: String(price), priceCurrency, availability: "https://schema.org/InStock", url: URL,
      }))),
    },
    { "@type": "FAQPage", mainEntity: copy.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

const main = `
<main>
  <section class="mx-auto max-w-xl px-6 py-16">
    <h1 class="${h1}">${esc(copy.h1)}</h1>
    <p class="${lede}">${esc(copy.lede)}</p>
    <p class="mt-4 text-neutral-600"><b>${esc(copy.price)}</b> ${esc(copy.priceNote)}</p>
    <h2 class="mt-12 ${h2}">${esc(copy.invites.title)}</h2>
    <p>${esc(copy.invites.text)}</p>
    <ul>${copy.invites.items.map((i) => `<li class="mt-4"><a href="${i.href}"><b>${esc(i.title)}</b></a><br>${esc(i.text)}</li>`).join("")}</ul>
    <h2 class="mt-12 ${h2}">${esc(copy.stepsTitle)}</h2>
    <ol>${copy.steps.map(([name, text]) => `<li class="mt-4"><b>${esc(name)}</b><br>${esc(text)}</li>`).join("")}</ol>
    <h2 class="mt-12 ${h2}">${esc(copy.pricesTitle)}</h2>
    <ul>${copy.tiers.map((t) => `<li class="mt-4"><b>${t.name}: ₹${t.inr} / $${Number.isInteger(t.usd) ? t.usd : t.usd.toFixed(2)}</b> (${t.credits} credits)<br>${esc(t.text)}</li>`).join("")}</ul>
    <h2 class="mt-12 ${h2}">${esc(copy.faqTitle)}</h2>
    ${copy.faq.map(([q, a]) => `<h3 class="mt-4 font-semibold">${esc(q)}</h3><p>${esc(a)}</p>`).join("")}
  </section>
</main>`;

const page = { title, description, image, jsonLd, main };

module.exports = [
  // The public page. The slash matters: nginx serves it as a folder and
  // redirects the address without it.
  { ...page, path: "/new-year/", slug: "new-year" },
  // The older address still works, but stays out of search like the other create screens.
  { ...page, path: "/create/new-year", slug: "create/new-year", noindex: true },
];
