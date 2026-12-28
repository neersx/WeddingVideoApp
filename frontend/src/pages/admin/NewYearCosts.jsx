// What the New Year AI videos cost: they run on Runway with their own monthly
// budget, so they are not part of the Claude spend shown above them.
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { API, useAuth } from "@/App";

const PAGE = 25;
const usd = (value) => (value == null ? "—" : `$${Number(value).toFixed(2)}`);
const thisMonth = () => new Date().toISOString().slice(0, 7);
const TIER = { standard: "Standard", premium: "Premium" };
const STATUS = {
  pictures: ["Making pictures", "bg-sky-50 text-sky-700"],
  ready: ["Not approved yet", "bg-amber-50 text-amber-700"],
  animating: ["Animating", "bg-sky-50 text-sky-700"],
  finishing: ["Finishing", "bg-sky-50 text-sky-700"],
  done: ["Finished", "bg-emerald-50 text-emerald-700"],
  failed: ["Failed", "bg-red-50 text-red-700"],
  interrupted: ["Interrupted", "bg-red-50 text-red-700"],
};

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-[#F1E3EC] bg-[#FFFBFD] p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500">{label}</div>
      <div className="mt-1 font-heading text-2xl font-extrabold text-[#32113A]">{value}</div>
      <div className="mt-0.5 text-xs text-neutral-500">{sub}</div>
    </div>
  );
}

export default function NewYearCosts() {
  const { credential } = useAuth();
  const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);
  const [month, setMonth] = useState(thisMonth);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    axios.get(`${API}/new-year-videos/admin/costs?month=${month}&limit=${PAGE}&offset=${page * PAGE}`, auth)
      .then((r) => { if (!cancelled) setData(r.data); })
      .catch(() => { if (!cancelled) { setData(null); setFailed(true); } });
    return () => { cancelled = true; };
  }, [auth, month, page]);

  const usedPct = data?.budgetUsd ? Math.round((100 * data.spendUsd) / data.budgetUsd) : 0;
  return (
    <section className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6" data-testid="new-year-costs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">New Year videos</h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">What Runway charges for the pictures and animation. This has its own monthly budget and is not part of the AI spend above.</p>
        </div>
        <input type="month" aria-label="Month" className="rounded-xl border border-[#E2D4DB] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" value={month} onChange={(e) => { setPage(0); setMonth(e.target.value || thisMonth()); }} />
      </div>
      {failed && <p className="mt-4 text-sm text-red-600" role="alert">Could not load the New Year costs.</p>}
      {!data && !failed && <p className="mt-4 text-sm text-neutral-500">Loading…</p>}
      {data && (
        <>
          {!data.enabled && <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">New Year videos are off: no Runway key is set on this server.</p>}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={`AI cost · ${data.month}`} value={usd(data.spendUsd)} sub={`of ${usd(data.budgetUsd)} monthly budget (${usedPct}%)`} />
            <Stat label="Videos finished" value={data.finished} sub={`of ${data.started} started · ${usd(data.unfinishedUsd)} spent on the rest`} />
            <Stat label="Credits charged" value={data.credits} sub="Finished videos only" />
            <Stat label="Runway balance now" value={usd(data.runwayBalanceUsd)} sub="Buy more at Runway before it runs out" />
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F3E8F0]"><div className={`h-full rounded-full ${usedPct >= 100 ? "bg-red-500" : usedPct >= 80 ? "bg-amber-500" : "bg-[#C80A76]"}`} style={{ width: `${Math.min(100, usedPct)}%` }} /></div>
          <p className="mt-4 text-sm text-[#32113A]">
            Average per finished video: {data.tiers.map((t) => `${TIER[t.id] || t.id} ${t.avgCostUsd == null ? "—" : usd(t.avgCostUsd)}`).join(" · ")}
          </p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="text-xs uppercase tracking-[0.1em] text-neutral-500">{["Started", "Who", "Version", "Status", "Picture sets", "AI cost", "Credits"].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
              <tbody>
                {data.items.map((v) => {
                  const [label, tone] = STATUS[v.status] || [v.status, "bg-neutral-100 text-neutral-600"];
                  return (
                    <tr key={v.id} className="border-t border-[#F1E3EC] align-top">
                      <td className="py-2 pr-3 text-xs text-neutral-500">{new Date(v.created_at).toLocaleString()}</td>
                      <td className="py-2 pr-3">{v.user}</td>
                      <td className="py-2 pr-3">{TIER[v.tier] || v.tier}</td>
                      <td className="py-2 pr-3"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>{v.error ? <div className="mt-1 max-w-[260px] text-xs text-neutral-500">{v.error}</div> : null}</td>
                      <td className="py-2 pr-3">{v.pictureTries}</td>
                      <td className="py-2 pr-3 font-semibold">{usd(v.costUsd)}</td>
                      <td className="py-2 pr-3">{v.credits}</td>
                    </tr>
                  );
                })}
                {data.items.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-neutral-500">No New Year videos in this month.</td></tr>}
              </tbody>
            </table>
          </div>
          {data.total > PAGE && (
            <div className="mt-4 flex items-center justify-end gap-3 text-sm">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-xl border border-[#E2D4DB] px-3 py-1.5 disabled:opacity-40">Previous</button>
              <span className="text-neutral-500">{page * PAGE + 1}–{Math.min(data.total, (page + 1) * PAGE)} of {data.total}</span>
              <button type="button" disabled={(page + 1) * PAGE >= data.total} onClick={() => setPage(page + 1)} className="rounded-xl border border-[#E2D4DB] px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          )}
          <p className="mt-3 text-xs text-neutral-500">Costs are counted from Runway's list prices, in the month each video was started. Failed animations aren't counted, so Runway's own bill can differ slightly.</p>
        </>
      )}
    </section>
  );
}
