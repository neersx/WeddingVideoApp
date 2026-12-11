// Every price a user can see, on one page: credit packs, template credit prices
// and AI video prices.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { API, useAuth } from "@/App";
import AdminShell from "./AdminShell";
import { creditCost, moneyFor, ratePack, totalCredits, withSettingDefaults } from "./pricingUtils";

const input = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#C80A76]";
const card = "rounded-2xl border border-[#ECD5E2] bg-white p-4 sm:p-5";
const heading = "font-heading text-lg font-extrabold text-[#32113A]";
const primary = "rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

const AI_FIELDS = [
  ["freeQuickPerUser", "Free quick videos per user"],
  ["quickRegenerateCredits", "Quick video after free ones (credits)"],
  ["quickUnlockCredits", "Unlock a quick video (credits)"],
  ["fullCredits", "Full AI video (credits)"],
];

const packDraft = (p) => ({
  name: p.name,
  credits: p.credits,
  bonusCredits: p.bonusCredits,
  priceINR: p.prices?.INR != null ? p.prices.INR / 100 : "",
  priceUSD: p.prices?.USD != null ? p.prices.USD / 100 : "",
  isActive: p.isActive,
  sortOrder: p.sortOrder,
});

function PackCard({ id, saved, draft, onChange, onSave, onRemove, saving }) {
  const dirty = !saved || JSON.stringify(draft) !== JSON.stringify(packDraft(saved));
  const total = totalCredits(draft);
  const field = (key, label, props = {}) => (
    <label className="text-[11px] font-semibold text-neutral-500">{label}<input className={`${input} mt-1`} value={draft[key] ?? ""} onChange={(e) => onChange({ [key]: e.target.value })} {...props} /></label>
  );
  return (
    <div className={`rounded-2xl border bg-white p-4 ${dirty ? "border-[#E66B24]" : "border-[#ECD5E2]"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-neutral-400">{id}</span>
        <span className="flex items-center gap-2 text-[11px] font-semibold text-neutral-500">{draft.isActive ? "On sale" : "Hidden"}<Switch className="data-[state=checked]:bg-[#C80A76]" aria-label={`${id} on sale`} checked={Boolean(draft.isActive)} onCheckedChange={(v) => onChange({ isActive: v })} /></span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="col-span-2">{field("name", "Name")}</div>
        {field("credits", "Credits", { type: "number", min: 1 })}
        {field("bonusCredits", "Bonus", { type: "number", min: 0 })}
        {field("priceINR", "Price ₹", { type: "number", min: 0, step: "0.01" })}
        {field("priceUSD", "Price $", { type: "number", min: 0, step: "0.01" })}
        {field("sortOrder", "Sort order", { type: "number" })}
      </div>
      <div className="mt-2 text-xs text-neutral-500">{total > 0 && draft.priceINR ? `₹${(draft.priceINR / total).toFixed(2)} per credit` : " "}</div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={onSave} disabled={!dirty || saving} className={primary}>{saving ? "Saving…" : "Save pack"}</button>
        <button type="button" aria-label={`Delete ${id}`} onClick={onRemove} className="rounded-lg p-2 text-neutral-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function PricingHub() {
  const { credential } = useAuth();
  const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const [packs, setPacks] = useState(null);
  const [packDrafts, setPackDrafts] = useState({});
  const [publicPacks, setPublicPacks] = useState(null);
  const [newId, setNewId] = useState("");
  const [savingPack, setSavingPack] = useState("");

  const [templates, setTemplates] = useState(null);
  const [edits, setEdits] = useState({}); // templateId -> { seconds: value }
  const [selected, setSelected] = useState([]);
  const [category, setCategory] = useState("");
  const [bulk, setBulk] = useState({ seconds: "", credits: "" });
  const [savingPrices, setSavingPrices] = useState(false);

  const [ai, setAi] = useState(null);
  const [aiEdits, setAiEdits] = useState({});
  const [savingAi, setSavingAi] = useState(false);

  const [preview, setPreview] = useState({ id: "", seconds: "" });

  const showError = (error, fallback) => toast.error(error?.response?.data?.detail || fallback);

  const loadPacks = useCallback((keepDraftsExcept) => {
    axios.get(`${API}/admin/credit-packs`, auth).then((r) => {
      setPacks(r.data);
      // Reload the saved pack from the server; keep unsaved edits on the others.
      setPackDrafts((old) => {
        const next = Object.fromEntries(r.data.map((p) => [p.id, packDraft(p)]));
        if (keepDraftsExcept) Object.keys(old).forEach((id) => { if (id !== keepDraftsExcept) next[id] = old[id]; });
        return next;
      });
    }).catch((e) => { setPacks([]); showError(e, "Failed to load credit packs"); });
    axios.get(`${API}/credit-packs`).then((r) => setPublicPacks(r.data)).catch(() => {});
  }, [auth]);
  const loadTemplates = useCallback(() => axios.get(`${API}/admin/templates`, auth).then((r) => setTemplates(r.data)).catch((e) => { setTemplates([]); showError(e, "Failed to load templates"); }), [auth]);
  useEffect(() => {
    loadPacks();
    loadTemplates();
    axios.get(`${API}/admin/ai/settings`, auth).then((r) => setAi(r.data.settings)).catch((e) => showError(e, "Failed to load AI prices"));
  }, [auth, loadPacks, loadTemplates]);

  // ── Credit packs ──
  const changePack = (id, patch) => setPackDrafts((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const savePack = async (id) => {
    const d = packDrafts[id];
    if (!String(d.name || "").trim()) return toast.error("Name is required");
    if (!(Number(d.credits) >= 1)) return toast.error("Credits must be at least 1");
    const prices = {};
    if (Number(d.priceINR) > 0) prices.INR = Math.round(Number(d.priceINR) * 100);
    if (Number(d.priceUSD) > 0) prices.USD = Math.round(Number(d.priceUSD) * 100);
    if (!Object.keys(prices).length) return toast.error("Set at least one price (INR or USD)");
    setSavingPack(id);
    try {
      await axios.post(`${API}/admin/credit-packs/${id}`, { name: d.name.trim(), credits: Number(d.credits), bonusCredits: Number(d.bonusCredits) || 0, prices, isActive: Boolean(d.isActive), sortOrder: Number(d.sortOrder) || 100 }, auth);
      toast.success(`Saved ${d.name}`);
      loadPacks(id);
    } catch (error) { showError(error, "Failed to save pack"); }
    finally { setSavingPack(""); }
  };
  const addPack = () => {
    const id = newId.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    if (!id) return toast.error("Enter a pack id, e.g. mega");
    if (packDrafts[id]) return toast.error("A pack with this id already exists");
    changePack(id, { name: "", credits: 10, bonusCredits: 0, priceINR: "", priceUSD: "", isActive: true, sortOrder: 100 });
    setNewId("");
  };
  const removePack = async (id) => {
    const drop = () => setPackDrafts((all) => { const next = { ...all }; delete next[id]; return next; });
    if (!packs.some((p) => p.id === id)) return drop();
    if (!window.confirm("Delete this credit pack? Existing purchases are unaffected.")) return;
    try {
      await axios.delete(`${API}/admin/credit-packs/${id}`, auth);
      toast.success("Pack deleted");
      drop();
      loadPacks(id);
    } catch (error) { showError(error, "Failed to delete pack"); }
  };

  // ── Template prices ──
  const list = templates || [];
  const categories = [...new Set(list.map((t) => t.category))].sort();
  const rows = list.filter((t) => !category || t.category === category);
  const lengths = [...new Set(list.flatMap((t) => withSettingDefaults(t.settings).durations.map(Number)))].sort((a, b) => a - b);
  const offers = (t, sec) => withSettingDefaults(t.settings).durations.map(Number).includes(sec);
  const cellValue = (t, sec) => edits[t.id]?.[sec] ?? String(creditCost(t.settings, sec));
  const setCell = (t, sec, value) => setEdits((all) => {
    const row = { ...all[t.id], [sec]: value };
    if (value === String(creditCost(t.settings, sec))) delete row[sec];
    const next = { ...all, [t.id]: row };
    if (!Object.keys(row).length) delete next[t.id];
    return next;
  });
  const changeCount = Object.values(edits).reduce((n, row) => n + Object.keys(row).length, 0);
  // Bulk edit only touches rows that are both ticked and on screen.
  const targets = rows.filter((t) => selected.includes(t.id));

  const applyBulk = () => {
    const sec = Number(bulk.seconds);
    const credits = Number(bulk.credits);
    if (!sec) return toast.error("Choose a video length");
    if (bulk.credits === "" || !Number.isInteger(credits) || credits < 0) return toast.error("Enter a whole number of credits");
    const eligible = targets.filter((t) => offers(t, sec));
    eligible.forEach((t) => setCell(t, sec, String(credits)));
    const skipped = targets.length - eligible.length;
    toast.info(`Set ${sec}s on ${eligible.length} template(s)${skipped ? `, skipped ${skipped} without that length` : ""}. Press Save prices to keep it.`);
  };

  const savePrices = async () => {
    const invalid = Object.values(edits).some((row) => Object.values(row).some((v) => v === "" || !Number.isInteger(Number(v)) || Number(v) < 0));
    if (invalid) return toast.error("Prices must be whole numbers, 0 or more");
    setSavingPrices(true);
    const failed = [];
    const saved = [];
    // One request per template; a failure leaves that template's edits in place.
    for (const [id, row] of Object.entries(edits)) {
      const t = list.find((x) => x.id === id);
      const settings = withSettingDefaults(t.settings);
      const allowed = settings.durations.map((x) => String(Number(x)));
      const byDuration = Object.fromEntries(Object.entries({ ...(settings.pricing?.byDuration || {}), ...row })
        .filter(([k]) => allowed.includes(k))
        .map(([k, v]) => [k, Number(v)]));
      try {
        await axios.patch(`${API}/admin/templates/${id}/settings`, { settings: { ...settings, pricing: { default: Number(settings.pricing?.default || 0), byDuration } } }, auth);
        saved.push(id);
      } catch (error) { failed.push(`${t.name}: ${error?.response?.data?.detail || "failed"}`); }
    }
    await loadTemplates();
    setEdits((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !saved.includes(id))));
    setSavingPrices(false);
    if (failed.length) toast.error(failed.join("; "));
    else { setSelected([]); toast.success(`Prices saved for ${saved.length} template(s)`); }
  };

  // ── AI prices ──
  const aiDirty = Object.entries(aiEdits).some(([k, v]) => String(ai?.[k]) !== String(v));
  const saveAi = async () => {
    if (Object.values(aiEdits).some((v) => v === "" || Number(v) < 0)) return toast.error("AI prices must be 0 or more");
    setSavingAi(true);
    try {
      // Re-read first so settings changed on the AI videos page aren't overwritten.
      const current = (await axios.get(`${API}/admin/ai/settings`, auth)).data.settings;
      const patch = Object.fromEntries(Object.entries(aiEdits).map(([k, v]) => [k, Number(v)]));
      const { data } = await axios.put(`${API}/admin/ai/settings`, { ...current, ...patch }, auth);
      setAi(data.settings);
      setAiEdits({});
      toast.success("AI prices saved");
    } catch (error) { showError(error, "Could not save AI prices"); }
    finally { setSavingAi(false); }
  };

  // ── Derived ──
  const rate = ratePack(packs);
  const hasUsdPrice = (packs || []).some((p) => p.isActive && p.prices?.USD);
  // The public listing hides currencies the server has switched off.
  const usdOn = publicPacks && hasUsdPrice ? publicPacks.some((p) => p.prices?.USD) : null;
  const packDirty = Object.entries(packDrafts).some(([id, d]) => { const p = (packs || []).find((x) => x.id === id); return !p || JSON.stringify(d) !== JSON.stringify(packDraft(p)); });

  const previewTemplate = list.find((t) => t.id === preview.id) || list[0];
  const previewLengths = previewTemplate ? withSettingDefaults(previewTemplate.settings).durations.map(Number) : [];
  const previewSeconds = previewLengths.includes(Number(preview.seconds)) ? Number(preview.seconds) : previewLengths[previewLengths.length - 1];
  const previewCost = previewTemplate ? Number(cellValue(previewTemplate, previewSeconds)) || 0 : 0;
  const onSale = (packs || []).filter((p) => p.isActive).sort((a, b) => totalCredits(a) - totalCredits(b));
  const suggested = onSale.find((p) => totalCredits(p) >= previewCost) || onSale[onSale.length - 1];

  return (
    <AdminShell crumb="Pricing & credits" dirty={changeCount > 0 || aiDirty || packDirty}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-[#32113A]">Pricing & credits</h1>
          <p className="mt-1 text-sm text-neutral-500">Every price a user can see: packs, template video lengths and AI videos.</p>
        </div>
        {usdOn !== null && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${usdOn ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{usdOn ? "USD checkout on" : "USD checkout off (BILLING_USD_ENABLED)"}</span>}
      </div>

      <section className={`mt-4 ${card}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className={heading}>Credit packs</h2><p className="text-xs text-neutral-500">What users buy with real money through Razorpay.</p></div>
          <div className="flex gap-2">
            <input aria-label="New pack id" className={`${input} !w-36`} placeholder="New pack id" value={newId} onChange={(e) => setNewId(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addPack(); }} />
            <button type="button" onClick={addPack} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#C80A76]"><Plus className="h-4 w-4" />Add pack</button>
          </div>
        </div>
        {packs === null ? <p className="mt-3 text-sm text-neutral-500">Loading credit packs…</p> : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Object.entries(packDrafts).map(([id, d]) => <PackCard key={id} id={id} saved={packs.find((p) => p.id === id)} draft={d} onChange={(patch) => changePack(id, patch)} onSave={() => savePack(id)} onRemove={() => removePack(id)} saving={savingPack === id} />)}
            {!Object.keys(packDrafts).length && <p className="text-sm text-neutral-500">No credit packs yet. Add one above.</p>}
          </div>
        )}
      </section>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className={`min-w-0 ${card}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className={heading}>Template prices</h2><p className="text-xs text-neutral-500">Credits per video length. A length left at 0 uses the default of 2 credits a second (10s = 20, 20s = 40, 30s = 60). A dash means the template doesn't offer that length.</p></div>
            <div className="flex flex-wrap gap-1.5">{["", ...categories].map((c) => <button type="button" key={c || "all"} onClick={() => setCategory(c)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${category === c ? "border-[#32113A] bg-[#32113A] text-white" : "border-[#ECD5E2] text-[#5B4559]"}`}>{c || "All"}</button>)}</div>
          </div>
          {templates === null ? <p className="mt-3 text-sm text-neutral-500">Loading templates…</p> : (
            <div className="mt-3 max-h-[28rem] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-white text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                  <tr className="border-b border-[#F3E6EE]">
                    <th className="w-8 py-2"><input type="checkbox" aria-label="Select all" className="accent-[#C80A76]" checked={rows.length > 0 && targets.length === rows.length} onChange={(e) => setSelected(e.target.checked ? rows.map((t) => t.id) : [])} /></th>
                    <th className="py-2 pr-3">Template</th>
                    {lengths.map((sec) => <th key={sec} className="px-1.5 py-2">{sec}s</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className={`border-b border-[#F7EEF3] ${selected.includes(t.id) ? "bg-[#FFF6FB]" : ""}`}>
                      <td className="py-1.5"><input type="checkbox" aria-label={`Select ${t.name}`} className="accent-[#C80A76]" checked={selected.includes(t.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, t.id] : s.filter((x) => x !== t.id)))} /></td>
                      <td className="py-1.5 pr-3"><Link to={`/admin/templates?t=${t.id}`} onClick={(e) => { if (changeCount && !window.confirm("You have unsaved changes. Leave without saving?")) e.preventDefault(); }} className="whitespace-nowrap font-semibold text-[#32113A] hover:text-[#C80A76]">{t.name}</Link><span className="block text-[11px] text-neutral-500">{t.category}</span></td>
                      {lengths.map((sec) => {
                        if (!offers(t, sec)) return <td key={sec} className="px-1.5 text-neutral-300">—</td>;
                        const value = cellValue(t, sec);
                        const edited = edits[t.id]?.[sec] !== undefined;
                        return <td key={sec} className="px-1.5 py-1.5"><input type="number" min={0} step={1} aria-label={`${t.name} ${sec}s credits`} title={moneyFor(rate, Number(value)) || "Free"} className={`w-16 rounded-lg border px-2 py-1 text-center text-sm font-semibold outline-none focus:border-[#C80A76] ${edited ? "border-[#E66B24] bg-orange-50" : "border-[#ECD5E2]"}`} value={value} onChange={(e) => setCell(t, sec, e.target.value)} /></td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {targets.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#1E0B24] px-3 py-2 text-sm text-white">
              <b>{targets.length} selected</b><span className="text-[#BFA9C3]">set</span>
              <select aria-label="Bulk length" className="rounded-lg px-2 py-1 text-[#32113A]" value={bulk.seconds} onChange={(e) => setBulk({ ...bulk, seconds: e.target.value })}><option value="">length</option>{lengths.map((s) => <option key={s} value={s}>{s}s</option>)}</select>
              <span className="text-[#BFA9C3]">to</span>
              <input aria-label="Bulk credits" type="number" min={0} className="w-24 rounded-lg px-2 py-1 text-[#32113A]" placeholder="credits" value={bulk.credits} onChange={(e) => setBulk({ ...bulk, credits: e.target.value })} />
              <span className="text-xs text-[#BFA9C3]">{moneyFor(rate, Number(bulk.credits))}</span>
              <button type="button" onClick={applyBulk} className="ml-auto rounded-lg bg-[#C80A76] px-3 py-1.5 font-semibold">Apply</button>
            </div>
          )}
          <div className="mt-3 flex items-center justify-end gap-3">
            {changeCount > 0 && <><span className="text-sm font-semibold text-[#E66B24]">{changeCount} unsaved price {changeCount === 1 ? "change" : "changes"}</span><button type="button" onClick={() => setEdits({})} disabled={savingPrices} className="text-sm font-semibold text-neutral-500">Discard</button></>}
            <button type="button" onClick={savePrices} disabled={!changeCount || savingPrices} className={primary}>{savingPrices ? "Saving…" : "Save prices"}</button>
          </div>
        </section>

        <div className="space-y-4">
          <section className={card}>
            <h2 className={heading}>AI video prices</h2>
            <p className="text-xs text-neutral-500">Changes apply to the next video.</p>
            {!ai ? <p className="mt-3 text-sm text-neutral-500">Loading…</p> : (
              <>
                {AI_FIELDS.map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-3 border-b border-[#F7EEF3] py-2 text-sm text-[#32113A]">{label}
                    <input type="number" min={0} step={1} className="w-20 shrink-0 rounded-lg border border-[#ECD5E2] px-2 py-1 text-center font-semibold" value={aiEdits[key] ?? ai[key]} onChange={(e) => setAiEdits({ ...aiEdits, [key]: e.target.value })} />
                  </label>
                ))}
                <div className="mt-3 flex items-center justify-between">
                  <button type="button" onClick={saveAi} disabled={!aiDirty || savingAi} className={primary}>{savingAi ? "Saving…" : "Save AI prices"}</button>
                  <Link to="/admin/ai" className="text-sm font-semibold text-[#C80A76]">Budget & model →</Link>
                </div>
              </>
            )}
          </section>

          {previewTemplate && (
            <section className="rounded-2xl bg-gradient-to-br from-[#2A0F33] to-[#4B1650] p-4 text-white">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D7B9DA]">What users see at checkout</div>
              <div className="mt-2 flex gap-2">
                <select aria-label="Preview template" className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-sm text-[#32113A]" value={previewTemplate.id} onChange={(e) => setPreview({ ...preview, id: e.target.value })}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <select aria-label="Preview length" className="rounded-lg px-2 py-1.5 text-sm text-[#32113A]" value={previewSeconds} onChange={(e) => setPreview({ ...preview, seconds: e.target.value })}>{previewLengths.map((s) => <option key={s} value={s}>{s}s</option>)}</select>
              </div>
              <div className="mt-2 rounded-xl bg-white p-3 text-[#32113A]">
                <div className="text-sm font-bold">{previewTemplate.name} · {previewSeconds} seconds</div>
                <div className="text-xs text-neutral-500">{previewCost ? `${previewCost} credits${moneyFor(rate, previewCost) ? ` (about ${moneyFor(rate, previewCost)})` : ""}` : "Free"}</div>
                {previewCost > 0 && suggested && (
                  <div className="mt-2 flex justify-between gap-2 rounded-lg bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-3 py-2 text-xs font-semibold text-white">
                    <span>Buy {suggested.name} · {totalCredits(suggested)} credits</span>
                    <span>{suggested.prices?.INR ? `₹${(suggested.prices.INR / 100).toLocaleString("en-IN")}` : `$${(suggested.prices?.USD / 100).toFixed(2)}`}</span>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
