// AI Story tests: the quality gate before AI Story goes live. Runs the sample
// weddings (backend/ai/story_test_set.py) through design, review, fix and
// render, then shows every video with what the AI did and lets an admin rate it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { API, useAuth } from "@/App";
import AdminShell from "./AdminShell";

const card = "rounded-2xl border border-[#ECD5E2] bg-white p-4";
const chip = "rounded-full px-2.5 py-0.5 text-xs font-semibold";
const ORIGIN = API.replace(/\/api$/, "");
const usd = (value, digits = 3) => `$${Number(value || 0).toFixed(digits)}`;
const seconds = (ms) => (ms ? `${Math.round(ms / 1000)} s` : "—");

const STATUS = {
  queued: ["Queued", "bg-neutral-100 text-neutral-600"],
  designing: ["Designing", "bg-sky-50 text-sky-700"],
  rendering: ["Rendering", "bg-sky-50 text-sky-700"],
  done: ["Done", "bg-emerald-50 text-emerald-700"],
  failed: ["Failed", "bg-red-50 text-red-700"],
};

function ReviewBlock({ review }) {
  if (!review) return <p className="text-xs text-neutral-500">No review (sample design or review off).</p>;
  const label = review.verdict === "approve" ? "Approved by the review"
    : review.verdict === "revise" ? (review.fixed ? "Review asked for changes · fixed once" : "Review asked for changes · fix failed")
    : `Review skipped${review.skippedReason ? ` (${review.skippedReason})` : ""}`;
  return (
    <div className="text-xs">
      <div className={`font-semibold ${review.verdict === "approve" ? "text-emerald-700" : review.verdict === "revise" ? "text-amber-700" : "text-neutral-500"}`}>{label}</div>
      {review.summary ? <p className="mt-1 text-neutral-600">{review.summary}</p> : null}
      {review.error ? <p className="mt-1 text-red-600">{review.error}</p> : null}
      {(review.problems || []).length > 0 && (
        <ul className="mt-1 list-disc space-y-1 pl-4 text-neutral-600">
          {review.problems.map((p, i) => <li key={i}><b>Scene {p.scene}</b> · {p.category}{p.severity === "high" ? " (high)" : ""}: {p.detail}</li>)}
        </ul>
      )}
    </div>
  );
}

function ResultCard({ result, onRate }) {
  const [note, setNote] = useState(result.note || "");
  useEffect(() => setNote(result.note || ""), [result.note]);
  const [label, style] = STATUS[result.status] || [result.status, "bg-neutral-100 text-neutral-600"];
  const rate = (rating) => onRate(result, rating === result.rating ? "" : rating, note);
  return (
    <article className={`${card} flex flex-col gap-3`} data-testid={`story-test-${result.caseId}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-semibold text-[#32113A]">{result.label}</div>
        <span className={`${chip} ${style} shrink-0`}>{label}{result.status === "rendering" && result.renderProgress ? ` ${Math.round(result.renderProgress * 100)}%` : ""}</span>
      </div>
      <div className="mx-auto aspect-[9/16] w-full max-w-[260px] overflow-hidden rounded-xl bg-[#F7EFF4]">
        {result.videoUrl
          ? <video src={`${ORIGIN}${result.videoUrl}`} controls preload="metadata" playsInline className="h-full w-full object-contain" />
          : <div className="flex h-full items-center justify-center p-4 text-center text-xs text-neutral-500">{result.status === "failed" ? (result.error || "Failed") : "The video appears here when it is ready."}</div>}
      </div>
      {result.concept?.title ? (
        <div>
          <div className="font-heading text-base font-extrabold text-[#32113A]">{result.concept.title}</div>
          {result.concept.rationale ? <p className="text-xs text-neutral-600">{result.concept.rationale}</p> : null}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {result.plannedBy ? <span className={`${chip} ${result.plannedBy === "ai" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{result.plannedBy === "ai" ? "Designed by AI" : `Sample design (${result.plannedBy})`}</span> : null}
        {result.durationInSeconds ? <span className={`${chip} bg-neutral-100 text-neutral-600`}>{result.durationInSeconds}s · {(result.scenes || []).length} scenes</span> : null}
        {result.costUsd != null ? <span className={`${chip} bg-neutral-100 text-neutral-600`}>{usd(result.costUsd)} · {seconds(result.latencyMs)}</span> : null}
        {result.repairs ? <span className={`${chip} bg-amber-50 text-amber-700`}>{result.repairs} renderer repairs</span> : null}
      </div>
      {result.fallbackReason ? <p className="text-xs text-amber-700">{result.fallbackReason}</p> : null}
      {result.plannedBy ? <ReviewBlock review={result.review} /> : null}
      {(result.issues || []).length > 0 && (
        <details className="text-xs text-neutral-600"><summary className="cursor-pointer font-semibold">Renderer repairs</summary><ul className="mt-1 list-disc pl-4">{result.issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></details>
      )}
      <div className="mt-auto border-t border-[#F1E3EC] pt-3">
        <div className="flex gap-2">
          {[["good", "Good to send"], ["needs-work", "Needs work"]].map(([key, text]) => (
            <button key={key} type="button" onClick={() => rate(key)} disabled={result.status !== "done"}
              className={`flex-1 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-40 ${result.rating === key ? (key === "good" ? "border-emerald-600 bg-emerald-600 text-white" : "border-amber-600 bg-amber-600 text-white") : "border-[#E2D4DB] text-[#32113A]"}`}
              data-testid={`rate-${key}-${result.caseId}`}>{text}</button>
          ))}
        </div>
        <textarea className="mt-2 w-full rounded-xl border border-[#E2D4DB] px-3 py-2 text-xs outline-none focus:border-[#C80A76]" rows={2} maxLength={500}
          placeholder="What is wrong or right? (saved when you leave the box)" value={note} onChange={(e) => setNote(e.target.value)}
          onBlur={() => { if (note !== (result.note || "")) onRate(result, result.rating || "", note); }} disabled={result.status !== "done"} />
      </div>
    </article>
  );
}

export default function AiStoryTestsPage() {
  const { credential } = useAuth();
  const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);
  const [overview, setOverview] = useState(null);
  const [runId, setRunId] = useState("");
  const [run, setRun] = useState(null);
  const [selected, setSelected] = useState([]);
  const [starting, setStarting] = useState(false);
  const [filter, setFilter] = useState("all");

  const loadOverview = useCallback(() => {
    axios.get(`${API}/admin/ai/story-tests`, auth).then(({ data }) => {
      setOverview(data);
      setRunId((current) => current || data.runs[0]?.id || "");
    }).catch(() => toast.error("Could not load the AI Story tests"));
  }, [auth]);
  const loadRun = useCallback(() => {
    if (!runId) return;
    axios.get(`${API}/admin/ai/story-tests/runs/${runId}`, auth).then(({ data }) => setRun(data)).catch(() => setRun(null));
  }, [auth, runId]);
  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => { loadRun(); }, [loadRun]);
  useEffect(() => {
    if (run?.status !== "running") return undefined;
    const timer = setInterval(() => { loadRun(); }, 5000);
    return () => clearInterval(timer);
  }, [run?.status, loadRun]);
  useEffect(() => { if (run && run.status !== "running") loadOverview(); }, [run?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    const count = selected.length || overview.cases.length;
    if (!window.confirm(`Run ${count} test wedding${count === 1 ? "" : "s"}? Each uses real AI (about $0.09–0.19) and a full render. Results appear here as they finish.`)) return;
    setStarting(true);
    try {
      const { data } = await axios.post(`${API}/admin/ai/story-tests/runs`, { caseIds: selected }, auth);
      setRun(data);
      setRunId(data.id);
      setSelected([]);
      loadOverview();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not start the run");
    } finally {
      setStarting(false);
    }
  };
  const rate = async (result, rating, note) => {
    try {
      const { data } = await axios.put(`${API}/admin/ai/story-tests/results/${encodeURIComponent(result.id)}/rating`, { rating, note }, auth);
      setRun((current) => ({ ...current, results: current.results.map((r) => (r.id === result.id ? { ...r, rating: data.rating, note: data.note } : r)) }));
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save the rating");
    }
  };

  const running = overview?.runs.some((r) => r.status === "running");
  const results = (run?.results || []).filter((r) =>
    filter === "all" ? true : filter === "unrated" ? r.status === "done" && !r.rating : filter === "needs-work" ? r.rating === "needs-work" : r.status === "failed");
  const toggle = (id) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  return (
    <AdminShell crumb="AI Story tests">
      <div className="mx-auto max-w-7xl">
        <Link to="/admin/ai" className="text-sm font-semibold text-[#C80A76]">← AI videos</Link>
        <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">AI Story tests</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-neutral-500">
          The quality gate before AI-designed videos go live: sample weddings across traditions, countries and event counts go through the real pipeline (design, review, one fix, render). Watch each video and mark it good to send or needs work. Photos are the bundled UK/US sample photos. Each case costs real AI (about $0.09, or $0.19 with a fix) and is logged under AI videos as an admin test.
        </p>

        {overview && (
          <section className={`mt-6 ${card}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-neutral-600">{selected.length ? `${selected.length} selected` : `All ${overview.cases.length} weddings`} · {overview.concurrency} at a time</div>
              <div className="flex gap-2">
                {selected.length ? <button type="button" onClick={() => setSelected([])} className="rounded-xl border border-[#E2D4DB] px-4 py-2 text-sm font-semibold text-[#32113A]">Clear</button> : null}
                <button type="button" onClick={start} disabled={starting || running} className="rounded-xl bg-[#32113A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50" data-testid="start-story-tests">
                  {running ? "A run is in progress" : starting ? "Starting…" : selected.length ? `Run ${selected.length} selected` : `Run all ${overview.cases.length}`}
                </button>
              </div>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-semibold text-[#32113A]">Choose weddings</summary>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {overview.cases.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm text-neutral-700">
                    <input type="checkbox" className="h-4 w-4 accent-[#C80A76]" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} /> {c.label}
                  </label>
                ))}
              </div>
            </details>
          </section>
        )}

        {overview && overview.runs.length > 0 && (
          <section className="mt-6 flex flex-wrap items-center gap-3">
            <select className="rounded-xl border border-[#E2D4DB] bg-white px-3 py-2 text-sm" value={runId} onChange={(e) => setRunId(e.target.value)} data-testid="story-test-run">
              {overview.runs.map((r) => <option key={r.id} value={r.id}>{new Date(r.created_at).toLocaleString()} · {r.cases} weddings · {r.status} · {usd(r.costUsd, 2)}</option>)}
            </select>
            {run && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className={`${chip} ${run.status === "running" ? "bg-sky-50 text-sky-700" : run.status === "interrupted" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{run.status}</span>
                <span className={`${chip} bg-neutral-100 text-neutral-600`}>{run.counts.done} done · {run.counts.failed} failed · {run.counts.queued + run.counts.designing + run.counts.rendering} to go</span>
                <span className={`${chip} bg-neutral-100 text-neutral-600`}>review: {run.reviews.approve} approved · {run.reviews.revise} changed ({run.fixed} fixed)</span>
                <span className={`${chip} bg-neutral-100 text-neutral-600`}>rated: {run.ratings.good} good · {run.ratings["needs-work"]} needs work</span>
                <span className={`${chip} bg-neutral-100 text-neutral-600`}>AI cost {usd(run.costUsd, 2)}</span>
              </div>
            )}
          </section>
        )}
        {overview && overview.runs.length === 0 && <p className="mt-6 text-sm text-neutral-500">No test runs yet.</p>}

        {run && (
          <>
            <div className="mt-4 flex gap-2 text-sm">
              {[["all", "All"], ["unrated", "Not rated"], ["needs-work", "Needs work"], ["failed", "Failed"]].map(([key, text]) => (
                <button key={key} type="button" onClick={() => setFilter(key)} className={`rounded-full px-3 py-1 font-semibold ${filter === key ? "bg-[#32113A] text-white" : "border border-[#E2D4DB] text-[#32113A]"}`}>{text}</button>
              ))}
            </div>
            <section className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {results.map((result) => <ResultCard key={result.id} result={result} onRate={rate} />)}
            </section>
            {results.length === 0 && <p className="mt-4 text-sm text-neutral-500">Nothing here for this filter.</p>}
          </>
        )}
      </div>
    </AdminShell>
  );
}
