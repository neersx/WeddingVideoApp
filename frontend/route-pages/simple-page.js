// Shared builder for small static route pages (about, contact, privacy). Each is
// built into build/<slug>/index.html by craco.config.js, so crawlers that don't
// run JavaScript get the page's own title, canonical and copy instead of the
// homepage's. React replaces <main> as soon as it loads.
const SITE = "https://invitavideos.com";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function simplePage({ path, slug, name, title, description, type = "WebPage", main }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": type, "@id": `${SITE}${path}#page`, url: `${SITE}${path}`, name: title, description, isPartOf: { "@type": "WebSite", name: "Invita Videos", url: `${SITE}/` } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name, item: `${SITE}${path}` },
      ] },
    ],
  };
  return { path, slug, title, description, jsonLd, main };
}

const h1 = "font-heading text-5xl font-extrabold leading-[1.03] tracking-tight text-[#32113A] sm:text-6xl";
const h2 = "font-heading text-3xl font-extrabold tracking-tight text-[#32113A]";
const eyebrow = "text-sm font-semibold uppercase tracking-[0.2em] text-[#B41374]";
const lede = "mt-6 max-w-2xl text-lg leading-8 text-neutral-600";

module.exports = { simplePage, esc, h1, h2, eyebrow, lede };
