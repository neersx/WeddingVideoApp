// Public pricing pieces shared by the home page section and the /pricing page.
// Numbers load from GET /api/pricing/overview (the same settings checkout and
// the create flows charge with); DEFAULT_PRICING is shown until they arrive
// and if the request fails, so the section never renders empty.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowRight, Droplet, Gift, Loader2 } from "lucide-react";
import { API, useAuth } from "@/App";
import { checkoutPack, packItem, preferredCurrency, saveCurrency } from "@/components/CreditTopUpModal";

const track = (name, params) => window.gtag?.("event", name, params);

/** Sends view_item_list once, when `ref` first scrolls into view. */
export function useTrackListView(ref, listName, packs, currency) {
  const sent = useRef(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || sent.current || !packs.length) return undefined;
    const send = () => {
      if (sent.current) return;
      sent.current = true;
      track("view_item_list", { item_list_id: listName, item_list_name: listName, items: packs.map((p) => packItem(p, currency)) });
    };
    if (!("IntersectionObserver" in window)) { send(); return undefined; }
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && (send(), observer.disconnect()), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, listName, packs, currency]);
}

export const DEFAULT_PRICING = {
  welcomeCredits: 100,
  freeVideosPerDay: 1,
  templateVideos: [{ seconds: 10, credits: 20 }, { seconds: 20, credits: 40 }, { seconds: 30, credits: 60 }],
  aiVideos: { enabled: true, quick: 60, full: 100 },
  currencies: ["INR", "USD"],
  packs: [
    { id: "starter", name: "Starter", credits: 10, bonusCredits: 0, prices: { INR: 10000, USD: 200 } },
    { id: "value", name: "Value", credits: 50, bonusCredits: 5, prices: { INR: 50000, USD: 1000 } },
    { id: "pro", name: "Pro", credits: 100, bonusCredits: 20, prices: { INR: 100000, USD: 2000 } },
  ],
  downloadDays: 10,
};

export function usePricingOverview() {
  const [data, setData] = useState(DEFAULT_PRICING);
  useEffect(() => {
    let live = true;
    axios.get(`${API}/pricing/overview`).then((r) => live && r.data?.packs && setData(r.data)).catch(() => {});
    return () => { live = false; };
  }, []);
  return data;
}

/** The visitor's currency, limited to the ones checkout accepts right now. */
export function useCurrency(pricing) {
  const [wanted, setWanted] = useState(preferredCurrency);
  const available = ["INR", "USD"].filter((c) => pricing.currencies.includes(c) && pricing.packs.some((p) => p.prices?.[c] != null));
  const currency = available.includes(wanted) ? wanted : available[0] || "INR";
  const choose = (c) => { setWanted(c); saveCurrency(c); track("pricing_currency_change", { currency: c }); };
  return [currency, choose, available];
}

export function formatMoney(minor, currency, { exact = false } = {}) {
  const value = (Number(minor) || 0) / 100;
  const digits = exact && value % 1 ? 2 : 0;
  return currency === "USD"
    ? `$${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
    : `₹${value.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

const otherCurrency = (c) => (c === "INR" ? "USD" : "INR");
export const packTotal = (pack) => pack.credits + (pack.bonusCredits || 0);
const perCredit = (pack, currency) => pack.prices[currency] / packTotal(pack);

/** The pack that gives the most credits for the money (only when it beats the others). */
export function bestValueId(packs, currency) {
  const priced = packs.filter((p) => p.prices?.[currency]);
  if (priced.length < 2) return null;
  const best = priced.reduce((a, b) => (perCredit(b, currency) < perCredit(a, currency) ? b : a));
  return priced.some((p) => p !== best && perCredit(p, currency) > perCredit(best, currency)) ? best.id : null;
}

/** Price of one credit at the smallest pack's rate, for "about ₹200" figures. */
export function baseRate(packs, currency) {
  const priced = packs.filter((p) => p.prices?.[currency]);
  if (!priced.length) return null;
  const smallest = priced.reduce((a, b) => (packTotal(b) < packTotal(a) ? b : a));
  return perCredit(smallest, currency);
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "6 videos of 10 s, or 3 of 20 s" for a number of credits. */
export function whatCreditsMake(credits, pricing, { withAI = false } = {}) {
  const [ten, twenty] = pricing.templateVideos;
  const parts = [];
  if (ten && credits >= ten.credits) parts.push(plural(Math.floor(credits / ten.credits), `video of ${ten.seconds} s`, `videos of ${ten.seconds} s`));
  if (twenty && credits >= twenty.credits) parts.push(`${Math.floor(credits / twenty.credits)} of ${twenty.seconds} s`);
  if (withAI && pricing.aiVideos.enabled && credits >= pricing.aiVideos.full) parts.push(`${Math.floor(credits / pricing.aiVideos.full)} full AI video`);
  if (!parts.length) return "Tops up a shortfall";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, or ${parts[parts.length - 1]}`;
}

export function CurrencyToggle({ currency, onChange, available, className = "" }) {
  if (available.length < 2) return null;
  return (
    <div className={`inline-flex rounded-full border border-[#ECD5E2] bg-white p-1 ${className}`} role="group" aria-label="Currency">
      {available.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} aria-pressed={currency === c} data-testid={`currency-${c}`}
          className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${currency === c ? "bg-[#32113A] text-white" : "text-neutral-600 hover:text-[#32113A]"}`}>
          {c === "INR" ? "₹ India" : "$ Other countries"}
        </button>
      ))}
    </div>
  );
}

/** Buying a pack: checkout straight away when signed in; otherwise sign in
 * first and come back to /pricing, which then opens checkout for that pack. */
export function useBuyPack(currency, listName) {
  const { user, credential } = useAuth();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const buy = useCallback((pack) => {
    track("select_item", { item_list_id: listName, item_list_name: listName, items: [packItem(pack, currency)] });
    if (!user || !credential) {
      track("pricing_sign_in_to_buy", { item_id: pack.id, item_list_name: listName });
      navigate("/login", { state: { from: `/pricing?buy=${encodeURIComponent(pack.id)}&currency=${currency}` } });
      return;
    }
    setBusyId(pack.id);
    checkoutPack({ pack, currency, credential, userEmail: user.email, source: listName, onDone: () => setBusyId(null) });
  }, [user, credential, currency, navigate, listName]);
  return [buy, busyId];
}

export function PackCard({ pack, currency, pricing, best, onBuy, busy, showRate = true }) {
  const price = pack.prices[currency];
  const other = pack.prices[otherCurrency(currency)];
  const showOther = other != null && pricing.currencies.includes(otherCurrency(currency));
  return (
    <div data-testid={`pack-${pack.id}`}
      className={`relative flex flex-col rounded-[1.6rem] p-6 ${best
        ? "border-2 border-transparent [background:linear-gradient(#fff,#fff)_padding-box,linear-gradient(90deg,#6012A8,#C80A76_55%,#E66B24)_border-box] shadow-[0_24px_60px_rgba(200,10,118,0.14)]"
        : "border border-[#ECD5E2] bg-white"}`}>
      {best && <span className="absolute -top-3 right-5 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-3 py-1 text-[11px] font-bold tracking-wide text-white">Best value</span>}
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A6478]">{pack.name}</div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
        <span className="font-heading text-[2.6rem] font-extrabold leading-none tracking-tight text-[#32113A]">{formatMoney(price, currency)}</span>
        {showOther && <span className="text-sm text-[#7A6478]">or {formatMoney(other, otherCurrency(currency))}</span>}
      </div>
      {showRate && <div className="mt-1 text-xs text-[#7A6478]">{formatMoney(perCredit(pack, currency), currency, { exact: true })} a credit</div>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-[#3E2B3C]">
        <strong className="text-[#32113A]">{packTotal(pack)} credits</strong>
        {pack.bonusCredits > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">+{pack.bonusCredits} bonus</span>}
      </div>
      <div className="mt-4 border-t border-dashed border-[#ECD5E2] pt-4 text-sm leading-6 text-neutral-600">{whatCreditsMake(packTotal(pack), pricing)}</div>
      <div className="mt-auto pt-5">
        <button type="button" onClick={() => onBuy(pack)} disabled={busy} data-testid={`buy-${pack.id}`}
          className={`flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold transition disabled:opacity-60 ${best
            ? "bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] text-white shadow-[0_10px_24px_rgba(200,10,118,0.28)] hover:brightness-105"
            : "border border-[#E9C9DC] bg-white text-[#32113A] hover:bg-[#FFF6FB]"}`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Buy credits
        </button>
      </div>
    </div>
  );
}

export function WelcomeCard({ pricing, listName }) {
  return (
    <div className="flex flex-col rounded-[1.6rem] bg-gradient-to-br from-[#32113A] to-[#5A1650] p-6 text-white" data-testid="pack-welcome">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F2B94B]"><Gift className="h-3.5 w-3.5" aria-hidden="true" />Welcome</div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
        <span className="font-heading text-[2.6rem] font-extrabold leading-none tracking-tight">Free</span>
        <span className="text-sm text-white/60">when you sign up</span>
      </div>
      <div className="mt-3 text-[15px]"><strong>{pricing.welcomeCredits} credits</strong></div>
      <div className="mt-4 border-t border-dashed border-white/20 pt-4 text-sm leading-6 text-white/75">{whatCreditsMake(pricing.welcomeCredits, pricing, { withAI: true })}. No card needed.</div>
      <div className="mt-auto pt-5">
        <Link to="/create-video" onClick={() => track("pricing_start_free_click", { item_list_name: listName })} className="flex w-full items-center justify-center rounded-full bg-[#F2B94B] py-3 text-sm font-bold text-[#32113A] transition hover:brightness-105">Start free</Link>
      </div>
    </div>
  );
}

/** Home page section (design option A): welcome credits, the packs, and what a video costs. */
export function HomePricingSection() {
  const pricing = usePricingOverview();
  const [currency, setCurrency, available] = useCurrency(pricing);
  const [buy, busyId] = useBuyPack(currency, "home_pricing");
  const packs = pricing.packs.filter((p) => p.prices?.[currency] != null);
  const best = bestValueId(packs, currency);
  const sectionRef = useRef(null);
  useTrackListView(sectionRef, "home_pricing", packs, currency);
  const smallest = packs.length ? Math.min(...packs.map((p) => p.prices[currency])) : null;
  const costs = [
    ...pricing.templateVideos.map((v) => [`${v.seconds} s`, v.credits]),
    ...(pricing.aiVideos.enabled ? [["AI video", pricing.aiVideos.quick === pricing.aiVideos.full ? pricing.aiVideos.full : `${Math.min(pricing.aiVideos.quick, pricing.aiVideos.full)}–${Math.max(pricing.aiVideos.quick, pricing.aiVideos.full)}`]] : []),
  ];
  return (
    <section ref={sectionRef} id="pricing" className="scroll-mt-24 bg-gradient-to-b from-[#FFFDF9] to-[#FFF7FB] px-6 py-16 lg:px-10 lg:py-24" data-testid="home-pricing">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#B41374]">Pricing</p>
            <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">Start with {pricing.welcomeCredits} free credits</h2>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-neutral-600">
              Every new account gets {pricing.welcomeCredits} credits, enough for {pricing.templateVideos[0] ? `${Math.floor(pricing.welcomeCredits / pricing.templateVideos[0].credits)} videos of ${pricing.templateVideos[0].seconds} seconds` : "your first videos"}. Buy more only when you need them{smallest ? `, from ${formatMoney(smallest, currency)}` : ""}.
            </p>
          </div>
          <CurrencyToggle currency={currency} onChange={setCurrency} available={available} className="self-start lg:self-auto" />
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <WelcomeCard pricing={pricing} listName="home_pricing" />
          {packs.map((pack) => <PackCard key={pack.id} pack={pack} currency={currency} pricing={pricing} best={pack.id === best} onBuy={buy} busy={busyId === pack.id} />)}
        </div>
        <div className="mt-5 flex flex-col gap-3 rounded-[1.4rem] border border-[#ECD5E2] bg-white px-5 py-4 lg:flex-row lg:items-center">
          <span className="text-sm font-semibold text-[#32113A]">What a video costs</span>
          <div className="flex flex-wrap gap-2">
            {costs.map(([label, credits]) => (
              <span key={label} className="rounded-full border border-[#F4DCEA] bg-[#FFF6FB] px-3 py-1.5 text-[13px] text-[#4d3a4c]">{label} <strong className="text-[#32113A]">{credits} credits</strong></span>
            ))}
          </div>
          <Link to="/pricing" onClick={() => track("pricing_page_link_click", { link_location: "home_pricing" })} className="inline-flex items-center gap-1.5 font-semibold text-[#85155F] hover:underline lg:ml-auto" data-testid="see-full-pricing">
            See full pricing <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-neutral-600">
          <Droplet className="h-4 w-4 text-[#B41374]" aria-hidden="true" />
          Out of credits? Make {pricing.freeVideosPerDay === 1 ? "one free video" : `${pricing.freeVideosPerDay} free videos`} a day, with a watermark.
        </p>
      </div>
    </section>
  );
}
