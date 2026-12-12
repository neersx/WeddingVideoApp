// /pricing: everything about credits in one place. Loaded lazily from App.js.
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clapperboard, Gift, Minus, Plus, ShieldCheck, Sparkles, Tag } from "lucide-react";
import { MarketingLayout, useAuth } from "@/App";
import {
  CurrencyToggle,
  PackCard,
  baseRate,
  bestValueId,
  formatMoney,
  packTotal,
  useBuyPack,
  useCurrency,
  useTrackListView,
  usePricingOverview,
} from "@/components/Pricing";

function Eyebrow({ children }) {
  return <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#B41374]">{children}</p>;
}

function faqItems(pricing, currencies) {
  const both = currencies.includes("USD");
  return [
    ["Do credits expire?", "No. Credits you get or buy stay in your account until you use them."],
    ["What happens if a video fails?", "The credits are returned to your account automatically."],
    ["Can I see the price before I create a video?", "Yes. The price is shown on the create button, and nothing is charged until you confirm."],
    ["Which currency will I pay in?", both ? "Rupees (₹) in India and US dollars ($) in other countries. Credits work the same in both." : "Credit packs are sold in Indian rupees (₹)."],
    ["How do I pay?", "Through Razorpay’s secure checkout. UPI, cards and net banking are available in India."],
    ["How long can I download my video?", `The file is kept for ${pricing.downloadDays} days after it’s made. Save it to your phone or computer to keep it.`],
    ["Is there a subscription?", "No. You only pay for the credit packs you choose to buy."],
  ];
}

/** FAQ structured data for search results; removed when leaving the page.
 * Skipped when the page was served prebuilt (build/pricing/index.html), which
 * already carries it, so search engines never see the FAQ twice. */
function useFaqSchema(items) {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  });
  useEffect(() => {
    if (document.querySelector('script[data-static-route="/pricing"]')) return undefined;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "pricing-faq-schema";
    script.textContent = text;
    document.head.appendChild(script);
    return () => script.remove();
  }, [text]);
}

function Faq({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="border-t border-[#ECD5E2]" data-testid="pricing-faq">
      {items.map(([q, a], i) => (
        <div key={q} className="border-b border-[#ECD5E2]">
          <button type="button" onClick={() => { if (open !== i) window.gtag?.("event", "pricing_faq_open", { question: q }); setOpen(open === i ? -1 : i); }} aria-expanded={open === i}
            className="flex w-full items-center justify-between gap-4 py-4 text-left text-base font-semibold text-[#32113A]">
            {q}
            {open === i ? <Minus className="h-4 w-4 shrink-0 text-[#B41374]" aria-hidden="true" /> : <Plus className="h-4 w-4 shrink-0 text-[#B41374]" aria-hidden="true" />}
          </button>
          {open === i && <p className="-mt-1 pb-4 pr-8 text-[15px] leading-7 text-neutral-600">{a}</p>}
        </div>
      ))}
    </div>
  );
}

export default function PricingPage() {
  const pricing = usePricingOverview();
  const [currency, setCurrency, available] = useCurrency(pricing);
  const [buy, busyId] = useBuyPack(currency, "pricing_page");
  const packsRef = useRef(null);
  const { user, credential } = useAuth();
  const [params, setParams] = useSearchParams();
  const resumed = useRef(false);

  const packs = pricing.packs.filter((p) => p.prices?.[currency] != null);
  const best = bestValueId(packs, currency);
  const rate = baseRate(packs, currency);
  useTrackListView(packsRef, "pricing_page", packs, currency);
  const faq = faqItems(pricing, available);
  useFaqSchema(faq);

  // Back from sign-in after choosing a pack: open checkout for it once.
  useEffect(() => {
    const wanted = params.get("buy");
    const cur = params.get("currency");
    if (cur && cur !== currency && available.includes(cur)) { setCurrency(cur); return; }
    if (!wanted || resumed.current || !user || !credential) return;
    const pack = packs.find((p) => p.id === wanted);
    if (!pack) return;
    resumed.current = true;
    setParams({}, { replace: true });
    document.getElementById("packs")?.scrollIntoView({ block: "center" });
    buy(pack);
  }, [params, user, credential, packs, buy, setParams, currency, available, setCurrency]);

  const videos = [
    ...pricing.templateVideos.map((v) => ({ label: `${v.seconds}-second video`, sub: "Template video", credits: v.credits, Icon: Clapperboard, ai: false })),
    ...(pricing.aiVideos.enabled ? [
      { label: "AI video, quick", sub: "Written and designed by AI", credits: pricing.aiVideos.quick, Icon: Sparkles, ai: true },
      { label: "AI video, full", sub: "Your story, scenes and music", credits: pricing.aiVideos.full, Icon: Sparkles, ai: true },
    ] : []),
  ];
  const [ten, twenty, thirty] = pricing.templateVideos;
  const w = pricing.welcomeCredits;
  const welcomeMakes = [
    ten && `${Math.floor(w / ten.credits)} videos of ${ten.seconds} seconds`,
    twenty && `${Math.floor(w / twenty.credits)} videos of ${twenty.seconds} seconds${w % twenty.credits ? ` (${w % twenty.credits} credits left)` : ""}`,
    thirty && ten && w >= thirty.credits && `1 of ${thirty.seconds} seconds and ${Math.floor((w - thirty.credits) / ten.credits)} of ${ten.seconds} seconds`,
    pricing.aiVideos.enabled && w >= pricing.aiVideos.full && "1 full AI video",
  ].filter(Boolean);

  return (
    <MarketingLayout>
      <main data-testid="pricing-page">
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FFF6FB] to-[#FFFDF9] px-6 pb-12 pt-10 lg:px-10 lg:pb-16 lg:pt-16" data-testid="pricing-hero">
          <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#F6B6D4]/30 blur-3xl" aria-hidden="true" />
          <div className="absolute -right-16 -top-10 h-96 w-96 rounded-full bg-[#F7CE7A]/25 blur-3xl" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div className="text-center lg:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E9C9DC] bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#85155F]"><Tag className="h-4 w-4" aria-hidden="true" />Pricing</span>
              <h1 className="mt-5 font-heading text-[2.6rem] font-extrabold leading-[1] tracking-[-0.035em] text-[#32113A] sm:text-6xl lg:mt-6 lg:text-[4.25rem]">
                Simple pricing, <span className="whitespace-nowrap bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] bg-clip-text text-transparent">no subscription</span>
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-neutral-600 sm:text-lg sm:leading-8 lg:mx-0 lg:mt-5">Sign up and get {w} free credits. Pay only for the videos you make, and top up when you need more.</p>
              <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <Link to="/create-video" onClick={() => window.gtag?.("event", "pricing_hero_start", { signed_in: Boolean(user) })}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-7 py-4 text-base font-bold text-white shadow-[0_14px_30px_rgba(200,10,118,0.3)] transition hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#B41374] focus-visible:ring-offset-2 sm:w-auto">
                  {user ? "Create a video" : `Start free with ${w} credits`} <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <a href="#video-costs" className="hidden items-center justify-center rounded-full border border-[#E9C9DC] bg-white px-6 py-4 font-semibold text-[#32113A] shadow-sm transition hover:bg-[#FFF0F7] sm:inline-flex">See what a video costs</a>
              </div>
              <div className="mt-6 flex flex-col items-center gap-x-6 gap-y-2 text-sm text-neutral-600 sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
                {["Credits never expire", "No subscription", `${pricing.freeVideosPerDay} free video a day, even with no credits`].map((t) => (
                  <span key={t} className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#B41374]" aria-hidden="true" />{t}</span>
                ))}
              </div>
            </div>

            <div className="rounded-[1.9rem] bg-gradient-to-br from-[#32113A] to-[#5A1650] p-5 text-white shadow-[0_30px_70px_rgba(50,17,58,0.25)] sm:p-7" data-testid="hero-packs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-heading text-2xl font-extrabold">Credit packs</h2>
                <CurrencyToggle currency={currency} onChange={setCurrency} available={available} />
              </div>
              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#F2B94B]/35 bg-[#F2B94B]/15 px-4 py-3">
                <Gift className="h-5 w-5 shrink-0 text-[#F2B94B]" aria-hidden="true" />
                <div className="flex-1 text-sm"><b>{w} credits free</b><span className="block text-xs text-white/70">when you sign up{ten ? ` · makes ${Math.floor(w / ten.credits)} videos of ${ten.seconds} s` : ""}</span></div>
                <span className="font-heading text-xl font-extrabold text-[#F2B94B]">{formatMoney(0, currency)}</span>
              </div>
              <div className="mt-2">
                {packs.map((pack) => (
                  <button key={pack.id} type="button" onClick={() => buy(pack)} disabled={busyId === pack.id} data-testid={`hero-pack-${pack.id}`}
                    className="flex w-full items-center gap-3 border-t border-white/10 py-3.5 text-left transition hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-60">
                    <span className="flex-1">
                      <span className="flex items-center gap-2 font-semibold">{pack.name}{pack.id === best && <span className="rounded-full bg-[#F2B94B] px-2 py-0.5 text-[11px] font-bold text-[#32113A]">Best value</span>}</span>
                      <span className="block text-[13px] text-white/65">{packTotal(pack)} credits{pack.bonusCredits > 0 ? ` · ${pack.bonusCredits} bonus` : ""}</span>
                    </span>
                    <span className="font-heading text-2xl font-extrabold">{formatMoney(pack.prices[currency], currency)}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-white/50" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <p className="mt-3 text-center text-xs text-white/60">Out of credits? One free video a day, with a watermark.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-10 lg:px-10">
          <Eyebrow>How credits work</Eyebrow>
          <ol className="mt-5 grid gap-5 md:grid-cols-3">
            {[
              [`Sign up, get ${w} credits`, "They’re added to your account straight away. No card needed."],
              ["Make your video", "Each video costs credits based on its length. You see the price before you create it."],
              ["Top up when you need to", `Buy a pack${available.length > 1 ? " in ₹ or $" : ""}. Bigger packs come with bonus credits.`],
            ].map(([title, copy], i) => (
              <li key={title} className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] text-sm font-bold text-white">{i + 1}</span>
                <h2 className="mt-4 font-heading text-xl font-extrabold text-[#32113A]">{title}</h2>
                <p className="mt-2 text-[15px] leading-6 text-neutral-600">{copy}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="video-costs" className="mx-auto grid max-w-7xl scroll-mt-24 gap-6 px-6 py-10 lg:grid-cols-[1.55fr_1fr] lg:px-10" data-testid="video-costs">
          <div>
            <Eyebrow>What a video costs</Eyebrow>
            <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A]">Priced by length</h2>
            <div className="mt-6 overflow-hidden rounded-3xl border border-[#ECD5E2] bg-white">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6478]">
                    <th className="px-5 pb-3 pt-5 font-semibold">Video</th><th className="px-5 pb-3 pt-5 font-semibold">Credits</th><th className="px-5 pb-3 pt-5 font-semibold">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {videos.map(({ label, sub, credits, Icon, ai }) => (
                    <tr key={label} className="border-t border-[#F3E6EE]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ai ? "bg-[#F3E8FB] text-[#6012A8]" : "bg-[#FFF0F7] text-[#C80A76]"}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                          <span><span className="block font-semibold text-[#32113A]">{label}</span><span className="text-sm text-[#7A6478]">{sub}</span></span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-heading text-xl font-extrabold text-[#32113A]">{credits}</td>
                      <td className="px-5 py-4 text-[15px] text-[#7A6478]">{rate ? `about ${formatMoney(credits * rate, currency)}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#7A6478]">
              Prices use the smallest pack’s rate ({rate ? formatMoney(rate, currency, { exact: true }) : "—"} a credit). With bonus credits in bigger packs, each video costs less. A few special templates have their own price, always shown before you create.
            </p>
          </div>
          <div className="space-y-4 lg:pt-[4.5rem]">
            <div className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
              <h3 className="font-heading text-xl font-extrabold text-[#32113A]">Every video includes</h3>
              <ul className="mt-4 space-y-3 text-[15px] text-[#4d3a4c]">
                {["Your names, dates and venue", "Your photos (on templates that use them)", "Music", "A link to share", `MP4 download for ${pricing.downloadDays} days`].map((t) => (
                  <li key={t} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#B41374]" aria-hidden="true" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-[#F4DCEA] bg-[#FFF6FB] p-6" data-testid="welcome-makes">
              <h3 className="font-heading text-xl font-extrabold text-[#32113A]">Your {w} welcome credits make</h3>
              <ul className="mt-3 space-y-1.5 text-[15px] text-[#4d3a4c]">{welcomeMakes.map((t) => <li key={t}>· {t}</li>)}</ul>
            </div>
          </div>
        </section>

        <section ref={packsRef} id="packs" className="mx-auto max-w-7xl scroll-mt-24 px-6 py-10 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow>Credit packs</Eyebrow>
              <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A]">Buy only what you need</h2>
            </div>
            <CurrencyToggle currency={currency} onChange={setCurrency} available={available} />
          </div>
          {/* Best value first on phones, where only one card shows at a time. */}
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {packs.map((pack) => (
              <div key={pack.id} className={`flex ${pack.id === best ? "order-first md:order-none" : ""}`}>
                <div className="flex-1"><PackCard pack={pack} currency={currency} pricing={pricing} best={pack.id === best} onBuy={buy} busy={busyId === pack.id} /></div>
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-center text-sm text-neutral-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#B41374]" aria-hidden="true" />Secure checkout with Razorpay. Credits are added as soon as payment is confirmed.
          </p>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-10 lg:px-10">
          <div className="grid items-center gap-8 rounded-[2rem] border border-[#ECD5E2] bg-white p-6 sm:p-8 md:grid-cols-[240px_1fr]">
            <div className="relative grid h-40 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#F8C55B] to-[#E2562A] font-serif text-3xl font-semibold text-white" aria-hidden="true">
              A &amp; R
              <span className="absolute inset-0 grid -rotate-[24deg] place-items-center whitespace-nowrap text-xs font-bold tracking-[0.1em] text-white/45">Invita Videos · Invita Videos · Invita Videos</span>
            </div>
            <div>
              <Eyebrow>Out of credits?</Eyebrow>
              <h2 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">{pricing.freeVideosPerDay === 1 ? "One free video a day" : `${pricing.freeVideosPerDay} free videos a day`}</h2>
              <p className="mt-3 max-w-2xl text-base leading-7 text-neutral-600">You can still make a video for free each day. It has a watermark. If you like it, remove the watermark later by paying that video’s usual credits, with nothing to fill in again.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[0.8fr_1.6fr] lg:px-10">
          <div>
            <Eyebrow>Questions</Eyebrow>
            <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A]">Good to know</h2>
            <p className="mt-3 text-[15px] leading-7 text-neutral-600">Something else? Write to <a href="mailto:info@invitavideos.com" className="font-semibold text-[#85155F] underline-offset-4 hover:underline">info@invitavideos.com</a>.</p>
          </div>
          <Faq items={faq} />
        </section>

        <section className="mx-auto max-w-7xl px-6 pb-20 pt-10 lg:px-10">
          <div className="flex flex-col gap-6 rounded-[2rem] bg-gradient-to-r from-[#32113A] via-[#6A1458] to-[#8A1D4F] p-8 text-white sm:p-11 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Make your first invitation free</h2>
              <p className="mt-2 text-white/70">{w} credits are waiting when you sign up.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/create-video" onClick={() => window.gtag?.("event", "pricing_start_free_click", { item_list_name: "pricing_page_cta" })} className="rounded-full bg-[#F2B94B] px-6 py-3.5 font-bold text-[#32113A] transition hover:brightness-105">Create a video</Link>
              {pricing.aiVideos.enabled && <Link to="/create/ai" className="inline-flex items-center gap-2 rounded-full border border-white/35 px-6 py-3.5 font-semibold transition hover:bg-white/10"><Sparkles className="h-4 w-4" aria-hidden="true" />Create with AI</Link>}
            </div>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}
