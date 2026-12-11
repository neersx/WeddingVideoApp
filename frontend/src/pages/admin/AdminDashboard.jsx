// Admin dashboard ("Daily Pulse"): today's numbers on top, then the trend,
// purchases in ₹ and $, users by country, errors and the credit model.
// Everything follows the range and country picked in the filter bar.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, Download, Globe, RefreshCw, ShoppingBag, UserPlus, Video } from "lucide-react";
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { API, useAuth } from "@/App";
import { countryFlag, countryName } from "@/lib/country";
import AdminShell from "./AdminShell";

const PLUM = "#32113A";
const COLORS = { paid: "#C80A76", free: "#F2A7CF", ai: "#5B1A9E", users: "#E66B24", errors: "#D63B3B" };
const RANGES = [["1", "Today"], ["7", "7 days"], ["30", "30 days"], ["custom", "Custom"]];
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"; } catch { return "Asia/Kolkata"; } })();
const CATEGORY_LABEL = { rendering: "Rendering", login: "Login", payment: "Payment", download: "Download", unhandled: "Other" };

export function formatINR(value, short = false) {
  const n = Number(value) || 0;
  if (short && n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (short && n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (short && n >= 1e4) return `₹${(n / 1e3).toFixed(1)}k`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export function formatUSD(value, short = false) {
  const n = Number(value) || 0;
  if (short && n >= 1e4) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

const compact = (n) => (n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : Number(n || 0).toLocaleString("en-IN"));

function change(now, before) {
  if (!before) return now ? null : 0;
  return Math.round(((now - before) / before) * 100);
}

function Delta({ now, before, goodWhenDown = false, suffix = "" }) {
  const pct = change(now, before);
  const up = now > before;
  const good = goodWhenDown ? !up : up;
  if (now === before) return <span className="text-xs font-semibold text-neutral-400">Same as before{suffix}</span>;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${good ? "text-emerald-600" : "text-rose-600"}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {pct === null ? `from ${before}` : `${Math.abs(pct)}%`}{suffix}
    </span>
  );
}

function Spark({ values, color, id }) {
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="hidden h-10 w-28 shrink-0 sm:block" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#spark-${id})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Card({ children, className = "", ...rest }) {
  return <section className={`rounded-3xl border border-[#ECD5E2] bg-white p-5 ${className}`} {...rest}>{children}</section>;
}

function CardHead({ title, sub, link }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div>
        <h2 className="font-heading text-lg font-extrabold text-[#32113A]">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>}
      </div>
      {link}
    </div>
  );
}

function Kpi({ icon: Icon, tint, label, value, foot, spark, color, testId }) {
  return (
    <Card className="flex flex-col gap-2 !p-4 sm:!p-5" data-testid={testId}>
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-500 sm:text-[11px] sm:tracking-[0.14em]">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-white" style={{ background: tint }}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
        {label}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="font-heading text-2xl font-extrabold text-[#32113A] sm:text-3xl" data-testid={`${testId}-value`}>{value}</div>
          <div className="mt-1">{foot}</div>
        </div>
        <Spark values={spark} color={color} id={testId} />
      </div>
    </Card>
  );
}

function Meter({ value, max, color = "linear-gradient(90deg,#6012A8,#C80A76,#E66B24)" }) {
  const pct = max ? Math.max(value ? 3 : 0, Math.min(100, (value / max) * 100)) : 0;
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4E6EE]"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></div>;
}

function shortLabel(label, bucket) {
  if (bucket === "hour") return label;
  const d = new Date(`${label}T00:00:00`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function exportCsv(data) {
  const head = ["period", "paid_videos", "free_videos", "ai_videos", "new_users", "purchased_inr", "purchased_usd", "errors"];
  const rows = data.series.map((r) => [r.label, r.paid, r.free, r.ai, r.users, r.inr, r.usd, r.errors].join(","));
  const blob = new Blob([[head.join(","), ...rows].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `dashboard-${data.range.start}-to-${data.range.end}${data.range.country ? `-${data.range.country}` : ""}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function FilterBar({ range, setRange, custom, setCustom, country, setCountry, countryOptions, onExport, onRefresh, loading }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <div className="flex rounded-full border border-[#ECD5E2] bg-white p-1" role="group" aria-label="Date range">
        {RANGES.map(([key, label]) => (
          <button key={key} type="button" onClick={() => setRange(key)} aria-pressed={range === key} data-testid={`range-${key}`}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${range === key ? "bg-[#32113A] text-white" : "text-neutral-600 hover:text-[#32113A]"}`}>{label}</button>
        ))}
      </div>
      {range === "custom" && (
        <div className="flex items-center gap-1.5 text-xs text-neutral-600">
          <input type="date" value={custom.start} max={custom.end} onChange={(e) => setCustom((c) => ({ ...c, start: e.target.value }))} className="rounded-full border border-[#ECD5E2] bg-white px-3 py-1.5" aria-label="Start date" data-testid="range-start" />
          to
          <input type="date" value={custom.end} min={custom.start} onChange={(e) => setCustom((c) => ({ ...c, end: e.target.value }))} className="rounded-full border border-[#ECD5E2] bg-white px-3 py-1.5" aria-label="End date" data-testid="range-end" />
        </div>
      )}
      <label className="flex items-center gap-1.5 rounded-full border border-[#ECD5E2] bg-white px-3 py-1.5 text-xs text-neutral-600">
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">Country</span>
        <select value={country} onChange={(e) => setCountry(e.target.value)} className="bg-transparent font-semibold text-[#32113A] outline-none" data-testid="country-filter">
          <option value="">All countries</option>
          {countryOptions.map((code) => <option key={code} value={code}>{countryFlag(code)} {countryName(code)}</option>)}
        </select>
      </label>
      <div className="ml-auto flex gap-2">
        <button type="button" onClick={onRefresh} className="grid h-9 w-9 place-items-center rounded-full border border-[#ECD5E2] bg-white text-neutral-600 hover:text-[#32113A]" aria-label="Refresh">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
        <button type="button" onClick={onExport} className="inline-flex items-center gap-1.5 rounded-full border border-[#ECD5E2] bg-white px-4 py-2 text-xs font-semibold text-[#32113A] hover:bg-[#FFF8FB]" data-testid="export-csv">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />Export CSV
        </button>
      </div>
    </div>
  );
}

function VideosChart({ data }) {
  const bucket = data.range.bucket;
  const rows = data.series.map((r) => ({ ...r, name: shortLabel(r.label, bucket), total: r.paid + r.free + r.ai }));
  const peak = rows.reduce((best, r) => (r.total > (best?.total ?? -1) ? r : best), null);
  const unit = bucket === "hour" ? "hour" : "day";
  return (
    <Card className="min-w-0" data-testid="videos-chart">
      <CardHead title={`Videos created per ${unit}`} sub={`${data.videosInRange.toLocaleString("en-IN")} videos · ${data.newUsersInRange.toLocaleString("en-IN")} new users${peak?.total ? ` · peak ${peak.total} on ${peak.name}` : ""}`}
        link={<ul className="flex flex-wrap justify-end gap-x-3 gap-y-1 text-[11px] text-neutral-600">{[["Paid", COLORS.paid], ["Free (watermark)", COLORS.free], ["AI", COLORS.ai]].map(([label, color]) => <li key={label} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: color }} />{label}</li>)}<li className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: COLORS.users }} />New users</li></ul>} />
      <div className="mt-3 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke="#F2E4EC" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#8A7790" }} tickLine={false} axisLine={false} minTickGap={18} />
            <YAxis yAxisId="v" allowDecimals={false} tick={{ fontSize: 11, fill: "#8A7790" }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#FBF1F6" }} contentStyle={{ borderRadius: 12, borderColor: "#ECD5E2", fontSize: 12 }} />
            <Bar yAxisId="v" dataKey="paid" name="Paid" stackId="v" fill={COLORS.paid} isAnimationActive={false} />
            <Bar yAxisId="v" dataKey="free" name="Free (watermark)" stackId="v" fill={COLORS.free} isAnimationActive={false} />
            <Bar yAxisId="v" dataKey="ai" name="AI" stackId="v" fill={COLORS.ai} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Line yAxisId="v" dataKey="users" name="New users" type="monotone" stroke={COLORS.users} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function PurchasesCard({ data }) {
  const p = data.purchases;
  const packMax = Math.max(1, ...p.byPack.map((r) => r.INR + r.USD * 85));
  return (
    <Card data-testid="purchases-card">
      <CardHead title="Amount purchased" sub={`${data.range.start === data.range.end ? "Today" : `${data.range.days} days`} · ${p.orders.toLocaleString("en-IN")} orders`} />
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">India · INR</div>
          <div className="font-heading text-3xl font-extrabold text-[#32113A]" data-testid="purchases-inr">{formatINR(p.INR, true)}</div>
          <Delta now={p.INR} before={p.previous.INR} />
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">Abroad · USD</div>
          <div className="font-heading text-3xl font-extrabold text-[#32113A]" data-testid="purchases-usd">{formatUSD(p.USD, true)}</div>
          <Delta now={p.USD} before={p.previous.USD} />
        </div>
      </div>
      <div className="mt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">By pack</div>
      <div className="mt-2 space-y-2.5">
        {p.byPack.length ? p.byPack.map((row) => (
          <div key={row.packId} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate text-neutral-700">{row.name}</span>
            <Meter value={row.INR + row.USD * 85} max={packMax} />
            <span className="text-right text-xs font-semibold text-[#32113A]">{[row.INR ? formatINR(row.INR, true) : null, row.USD ? formatUSD(row.USD, true) : null].filter(Boolean).join(" + ")}</span>
          </div>
        )) : <p className="text-sm text-neutral-400">No purchases in this range.</p>}
      </div>
      <div className="mt-4 rounded-xl bg-[#FFF8FB] px-3 py-2 text-[11px] text-neutral-500">
        Avg order {formatINR(p.avgOrderINR)}
        {p.newUsersBuyingWithin7dPct !== null && <> · {p.newUsersBuyingWithin7dPct}% of new users buy within 7 days</>}
      </div>
    </Card>
  );
}

function CountriesCard({ data, onPick }) {
  const [all, setAll] = useState(false);
  const rows = all ? data.countries : data.countries.slice(0, 6);
  const max = Math.max(1, ...data.countries.map((c) => c.users));
  return (
    <Card className="min-w-0" data-testid="countries-card">
      <CardHead title="Users by country" sub={`${data.totalUsers.toLocaleString("en-IN")} users · ${data.countryCount} ${data.countryCount === 1 ? "country" : "countries"}`}
        link={data.countries.length > 6 && <button type="button" onClick={() => setAll((v) => !v)} className="text-xs font-semibold text-[#C80A76]">{all ? "Top 6" : "All"} →</button>} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
              <th className="pb-2 font-bold">Country</th><th className="hidden pb-2 sm:table-cell" /><th className="pb-2 text-right font-bold">Users</th><th className="pb-2 pl-3 text-right font-bold">Videos</th><th className="pb-2 pl-3 text-right font-bold">Paid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4E6EE]">
            {rows.map((c) => (
              <tr key={c.code} data-testid={`country-${c.code}`}>
                <td className="py-2.5 pr-2">
                  <button type="button" onClick={() => onPick(c.code)} className="flex items-center gap-2 text-left text-neutral-700 hover:text-[#C80A76]" title={`Show only ${countryName(c.code)}`}>
                    <span aria-hidden="true">{countryFlag(c.code)}</span>{countryName(c.code)}
                  </button>
                </td>
                <td className="hidden w-24 px-2 sm:table-cell"><Meter value={c.users} max={max} /></td>
                <td className="py-2.5 text-right font-semibold text-[#32113A]">{c.users.toLocaleString("en-IN")}</td>
                <td className="py-2.5 pl-3 text-right text-neutral-500">{c.videos.toLocaleString("en-IN")}</td>
                <td className="py-2.5 pl-3 text-right font-semibold text-[#32113A]">{[c.INR ? formatINR(c.INR, true) : null, c.USD ? formatUSD(c.USD, true) : null].filter(Boolean).join(" + ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="py-4 text-sm text-neutral-400">No users yet.</p>}
      </div>
    </Card>
  );
}

function ErrorsCard({ data }) {
  const e = data.errors;
  const top = e.topCause;
  return (
    <Card data-testid="errors-card">
      <CardHead title="Errors · 24h" sub={e.renderSuccessPct === null ? "No finished renders in the last 24 hours" : `${e.renderSuccessPct}% of renders succeeded`}
        link={<Link to="/admin/error-logs" className="text-xs font-semibold text-[#C80A76]">Error logs →</Link>} />
      <div className="mt-3 divide-y divide-[#F4E6EE]">
        {e.byCategory.map((c) => (
          <div key={c.category} className="flex items-center gap-3 py-2 text-sm" data-testid={`error-${c.category}`}>
            <span className="h-2 w-2 rounded-full" style={{ background: c.last24h ? COLORS.errors : "#C9B8CC" }} aria-hidden="true" />
            <span className="flex-1 text-neutral-700">{CATEGORY_LABEL[c.category] || c.category}</span>
            <div className="h-6 w-20" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={c.trend.map((v, i) => ({ i, v }))}><Line dataKey="v" stroke={c.last24h ? COLORS.errors : "#B9A6BD"} strokeWidth={1.5} dot={false} isAnimationActive={false} /></LineChart>
              </ResponsiveContainer>
            </div>
            <span className="w-6 text-right font-semibold text-[#32113A]">{c.last24h}</span>
          </div>
        ))}
      </div>
      {top && (
        <div className="mt-3 flex gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800" data-testid="top-error">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span><strong>{top.count} of {top.ofCategory} {CATEGORY_LABEL[top.category]?.toLowerCase() || top.category} errors</strong>{top.template ? ` on ${top.template}` : ""}{top.message ? ` · ${top.message}` : ""}</span>
        </div>
      )}
    </Card>
  );
}

function CreditsCard({ data }) {
  const c = data.credits;
  const tiles = [
    [compact(c.welcomeGiven), `welcome credits given${c.welcomeUsers ? ` to ${c.welcomeUsers} users` : ""}`],
    [compact(c.bought), "credits bought"],
    [compact(c.spent), "credits spent on videos"],
    [compact(c.freeVideos), "free watermarked videos"],
  ];
  return (
    <Card data-testid="credits-card">
      <CardHead title="Credits & free videos" sub="How the credit model is working" />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {tiles.map(([value, label]) => (
          <div key={label} className="rounded-2xl bg-[#FBF3F7] px-3 py-2.5">
            <div className="font-heading text-xl font-extrabold text-[#32113A]">{value}</div>
            <div className="text-[11px] leading-4 text-neutral-500">{label}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2.5 text-sm">
        {[["Free → unlocked", c.freeUnlockedPct], ["New user → bought", c.newUsersWhoBoughtPct]].map(([label, pct]) => (
          <div key={label} className="grid grid-cols-[8.5rem_1fr_2.75rem] items-center gap-3">
            <span className="text-neutral-700">{label}</span>
            <Meter value={pct || 0} max={100} />
            <span className="text-right text-xs font-semibold text-[#32113A]">{pct === null ? "—" : `${pct}%`}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function AdminDashboard() {
  const { credential } = useAuth();
  const [range, setRange] = useState("30");
  const [custom, setCustom] = useState(() => {
    const end = new Date();
    const start = new Date(end.getTime() - 6 * 864e5);
    const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    return { start: iso(start), end: iso(end) };
  });
  const [country, setCountry] = useState("");
  const [countryOptions, setCountryOptions] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const params = useMemo(() => {
    const p = { tz: TZ };
    if (range === "custom") Object.assign(p, custom);
    else p.days = Number(range);
    if (country) p.country = country;
    return p;
  }, [range, custom, country]);

  const load = useCallback(() => {
    if (range === "custom" && (!custom.start || !custom.end)) return;
    setLoading(true);
    axios.get(`${API}/admin/analytics`, { params, headers: { Authorization: `Bearer ${credential}` } })
      .then((r) => {
        setData(r.data);
        setError("");
        if (!params.country) setCountryOptions(r.data.countries.map((c) => c.code));
      })
      .catch((e) => setError(e?.response?.data?.detail || "Could not load the dashboard."))
      .finally(() => setLoading(false));
  }, [params, credential, range, custom]);
  useEffect(() => { load(); }, [load]);

  const k = data?.kpis;
  return (
    <AdminShell crumb="Dashboard">
      <div className="mx-auto max-w-7xl" data-testid="admin-dashboard">
        <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">Dashboard</h1>
        <FilterBar range={range} setRange={setRange} custom={custom} setCustom={setCustom} country={country} setCountry={setCountry}
          countryOptions={countryOptions.includes(country) || !country ? countryOptions : [...countryOptions, country]}
          onExport={() => data && exportCsv(data)} onRefresh={load} loading={loading} />
        {error && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{typeof error === "string" ? error : "Could not load the dashboard."}</div>}
        {!data ? (
          !error && <div className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading analytics…</div>
        ) : (
          <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <Kpi testId="kpi-videos" icon={Video} tint={COLORS.paid} color={COLORS.paid} label="Videos created · today" value={k.videos.today.toLocaleString("en-IN")} spark={k.videos.spark}
                foot={<Delta now={k.videos.today} before={k.videos.yesterday} suffix=" vs yesterday" />} />
              <Kpi testId="kpi-users" icon={UserPlus} tint={COLORS.ai} color={COLORS.ai} label="Users onboarded · today" value={k.users.today.toLocaleString("en-IN")} spark={k.users.spark}
                foot={<Delta now={k.users.today} before={k.users.yesterday} suffix=" vs yesterday" />} />
              <Kpi testId="kpi-purchased" icon={ShoppingBag} tint={COLORS.users} color={COLORS.users} label="Purchased · today" value={formatINR(k.purchased.today.INR, true)} spark={k.purchased.spark}
                foot={<span className="text-xs font-semibold text-neutral-500">+ {formatUSD(k.purchased.today.USD)} · {k.purchased.today.orders} {k.purchased.today.orders === 1 ? "order" : "orders"}</span>} />
              <Kpi testId="kpi-errors" icon={AlertTriangle} tint={COLORS.errors} color={COLORS.errors} label="Errors · 24h" value={k.errors.last24h} spark={k.errors.spark}
                foot={<Delta now={k.errors.last24h} before={k.errors.previous24h} goodWhenDown suffix=" vs day before" />} />
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-[1.65fr_1fr]">
              <VideosChart data={data} />
              <PurchasesCard data={data} />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr]">
              <CountriesCard data={data} onPick={setCountry} />
              <ErrorsCard data={data} />
              <CreditsCard data={data} />
            </div>
            <p className="mt-4 flex items-center gap-1 text-[11px] text-neutral-400">
              Days are counted in {TZ}. Error counts are site-wide{data.range.country ? " (not filtered by country)" : ""}.
              <Link to="/admin/renders" className="ml-auto inline-flex items-center gap-1 font-semibold text-[#C80A76]">All renders <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
            </p>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
