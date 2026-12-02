// Admin console pages. Loaded lazily from App.js (React.lazy) so the ~1,900
// lines of admin UI ship in their own chunk instead of every visitor's bundle.
// Shared helpers come from App.js; that circular import is safe because this
// chunk only loads after App.js has fully evaluated.
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { CheckCircle2, Copy, KeyRound, Music, Users } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ADMIN_EMAILS,
  API,
  BACKEND_URL,
  GoogleSignInButton,
  MarketingLayout,
  NotFoundPage,
  isAdminUser,
  musicCategoryList,
  useAuth,
} from "@/App";

const ADMIN_TABS = [
  ["/admin", "Dashboard"],
  ["/admin/templates", "Templates"],
  ["/admin/music", "Music"],
  ["/admin/template-assets", "Template assets"],
  ["/admin/template-settings", "Template settings"],
  ["/admin/audiences", "Audiences & defaults"],
  ["/admin/ai", "AI videos"],
  ["/admin/credit-packs", "Credit packs"],
  ["/admin/categories", "Category forms"],
  ["/admin/users", "Users"],
  ["/admin/api-clients", "API Clients"],
  ["/admin/renders", "Video renders"],
  ["/admin/error-logs", "Error Logs"],
  ["/admin/settings", "Settings"],
];

function AdminTabs() {
  return <nav className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-[#ECD5E2] bg-white p-2 shadow-[0_10px_30px_rgba(81,25,62,0.05)]" aria-label="Admin portal">
    {ADMIN_TABS.map(([path, label]) => <NavLink key={path} to={path} end={path === "/admin"} className={({ isActive }) => `rounded-xl px-4 py-2.5 text-sm font-semibold transition ${isActive ? "bg-[#32113A] text-white shadow-sm" : "text-[#8D1B63] hover:bg-[#FFF0F7]"}`}>{label}</NavLink>)}
  </nav>;
}

function AdminPageFrame({ eyebrow, title, description, children }) {
  return <MarketingLayout><main className="px-6 py-12 lg:px-10 lg:py-16"><section className="mx-auto max-w-7xl"><AdminTabs /><div className="rounded-[2rem] border border-[#ECD5E2] bg-[#FFF7FB] p-7 sm:p-9"><div className="section-label text-left text-[#9B256D]">Admin · {eyebrow}</div><h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">{title}</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-600">{description}</p></div>{children}</section></main></MarketingLayout>;
}

const FIELD_TYPES = ["text", "textarea", "date", "select", "repeater"];

function AdminTemplateSettingsPage() {
  const { credential } = useAuth();
  const [templates, setTemplates] = useState(null);
  const [drafts, setDrafts] = useState({}); // id -> editable settings draft
  const [savingId, setSavingId] = useState(null);
  const [jsonId, setJsonId] = useState(null);
  const [jsonText, setJsonText] = useState("");
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    axios.get(`${API}/admin/templates`, authHeader).then((r) => {
      setTemplates(r.data);
      const next = {};
      r.data.forEach((t) => {
        const s = t.settings || {};
        next[t.id] = { maxImages: s.maxImages ?? 6, maxSlides: s.maxSlides ?? 6, durations: (s.durations || [10, 20, 30]).join(", "), captionPerImage: Boolean(s.captionPerImage), imagesPerDuration: { ...(s.imagesPerDuration || {}) }, pricingByDuration: { ...((s.pricing || {}).byDuration || {}) }, customMusicFallbackUrl: s.customMusicFallbackUrl || "", raw: s };
      });
      setDrafts(next);
    }).catch(() => setTemplates([]));
  }, [authHeader]);
  useEffect(() => { load(); }, [load]);

  const updateDraft = (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const save = async (t) => {
    const d = drafts[t.id];
    const durations = String(d.durations).split(",").map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0);
    if (!durations.length) return toast.error("Enter at least one duration (e.g. 10, 20, 30)");
    // Merge structured edits over the raw object so advanced keys (message
    // capabilities) survive untouched.
    // Keep only per-duration caps for durations that still exist and have a value.
    const imagesPerDuration = {};
    durations.forEach((sec) => {
      const v = Number((d.imagesPerDuration || {})[String(sec)]);
      if (Number.isFinite(v) && v > 0) imagesPerDuration[String(sec)] = v;
    });
    const pricingByDuration = {};
    durations.forEach((sec) => {
      const v = Number((d.pricingByDuration || {})[String(sec)]);
      if (Number.isFinite(v) && v >= 0) pricingByDuration[String(sec)] = v;
    });
    const customMusicFallbackUrl = String(d.customMusicFallbackUrl || "").trim();
    if (customMusicFallbackUrl && !customMusicFallbackUrl.startsWith("https://")) {
      return toast.error("Fallback music URL must start with https://");
    }
    const settings = { ...d.raw, maxImages: Number(d.maxImages) || 1, maxSlides: Number(d.maxSlides) || 1, durations, captionPerImage: Boolean(d.captionPerImage), imagesPerDuration, pricing: { default: 0, byDuration: pricingByDuration }, customMusicFallbackUrl };
    setSavingId(t.id);
    try {
      await axios.patch(`${API}/admin/templates/${t.id}/settings`, { settings }, authHeader);
      toast.success(`Settings saved for ${t.name}`);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save settings");
    } finally { setSavingId(null); }
  };

  const openJson = (t) => { setJsonId(t.id); setJsonText(JSON.stringify(drafts[t.id]?.raw || {}, null, 2)); };
  const applyJson = (t) => {
    try {
      const parsed = JSON.parse(jsonText);
      updateDraft(t.id, { raw: parsed, maxImages: parsed.maxImages ?? drafts[t.id].maxImages, maxSlides: parsed.maxSlides ?? drafts[t.id].maxSlides, durations: (parsed.durations || []).join(", ") || drafts[t.id].durations, captionPerImage: Boolean(parsed.captionPerImage), pricingByDuration: (parsed.pricing || {}).byDuration ?? drafts[t.id].pricingByDuration, customMusicFallbackUrl: parsed.customMusicFallbackUrl ?? drafts[t.id].customMusicFallbackUrl });
      setJsonId(null);
      toast.info("JSON applied — press Save to persist");
    } catch { toast.error("Invalid JSON"); }
  };

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";

  return <AdminPageFrame eyebrow="Template settings" title="Template settings" description="Per-template video limits: how many images users can add, how many slides the video plays, allowed durations, whether each image carries its own caption, and the credit cost to render at each duration.">
    <div className="mt-6 space-y-4">
      {templates === null ? <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading templates…</div>
        : templates.map((t) => {
          const d = drafts[t.id] || {};
          return (
            <div key={t.id} className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-heading text-xl font-extrabold text-[#32113A]">{t.name} <span className="ml-2 rounded-full bg-[#FFF3F8] px-2.5 py-0.5 text-xs font-semibold text-[#8D1B63]">{t.category}</span></div>
                  <div className="mt-1 text-xs text-neutral-500">{t.id} · {t.renderCount || 0} renders</div>
                </div>
                <button onClick={() => (jsonId === t.id ? setJsonId(null) : openJson(t))} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">{jsonId === t.id ? "Close JSON" : "Advanced (JSON)"}</button>
              </div>
              {jsonId === t.id ? (
                <div className="mt-4">
                  <textarea className={`${inputClass} font-mono`} rows={12} value={jsonText} onChange={(e) => setJsonText(e.target.value)} spellCheck={false} />
                  <button onClick={() => applyJson(t)} className="mt-2 rounded-lg bg-[#32113A] px-4 py-2 text-xs font-semibold text-white">Apply JSON</button>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-5">
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Max images</span><input type="number" min={1} max={12} className={inputClass} value={d.maxImages ?? ""} onChange={(e) => updateDraft(t.id, { maxImages: e.target.value })} /></label>
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Max slides</span><input type="number" min={1} max={24} className={inputClass} value={d.maxSlides ?? ""} onChange={(e) => updateDraft(t.id, { maxSlides: e.target.value })} /></label>
                  <label className="text-xs sm:col-span-2"><span className="mb-1 block font-semibold text-neutral-500">Durations (seconds, comma-separated)</span><input className={inputClass} value={d.durations ?? ""} onChange={(e) => updateDraft(t.id, { durations: e.target.value })} placeholder="10, 20, 30" /></label>
                  <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-[#32113A]"><input type="checkbox" checked={Boolean(d.captionPerImage)} onChange={(e) => updateDraft(t.id, { captionPerImage: e.target.checked })} /> Caption per image</label>
                  <div className="sm:col-span-5">
                    <span className="mb-1 block text-xs font-semibold text-neutral-500">Max images per duration <span className="font-normal text-neutral-400">(blank = use Max images)</span></span>
                    <div className="flex flex-wrap gap-3">
                      {String(d.durations || "").split(",").map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0).map((sec) => (
                        <label key={sec} className="text-xs">
                          <span className="mb-1 block text-neutral-500">{sec}s</span>
                          <input
                            type="number" min={1} max={Number(d.maxImages) || 12}
                            className={`${inputClass} w-24`}
                            value={(d.imagesPerDuration || {})[String(sec)] ?? ""}
                            onChange={(e) => updateDraft(t.id, { imagesPerDuration: { ...(d.imagesPerDuration || {}), [String(sec)]: e.target.value } })}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-5">
                    <span className="mb-1 block text-xs font-semibold text-neutral-500">Credit cost per duration <span className="font-normal text-neutral-400">(0 = free)</span></span>
                    <div className="flex flex-wrap gap-3">
                      {String(d.durations || "").split(",").map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0).map((sec) => (
                        <label key={sec} className="text-xs">
                          <span className="mb-1 block text-neutral-500">{sec}s</span>
                          <input
                            type="number" min={0}
                            className={`${inputClass} w-24`}
                            value={(d.pricingByDuration || {})[String(sec)] ?? ""}
                            onChange={(e) => updateDraft(t.id, { pricingByDuration: { ...(d.pricingByDuration || {}), [String(sec)]: e.target.value } })}
                            placeholder="0"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-5">
                    <span className="mb-1 block text-xs font-semibold text-neutral-500">Fallback music URL <span className="font-normal text-neutral-400">(used when a user picks "My Music" but their link is missing or unreachable)</span></span>
                    <input
                      className={inputClass}
                      value={d.customMusicFallbackUrl ?? ""}
                      onChange={(e) => updateDraft(t.id, { customMusicFallbackUrl: e.target.value })}
                      placeholder="https://example.com/song.mp3"
                    />
                  </div>
                </div>
              )}
              <div className="mt-4 border-t border-[#F0DDE7] pt-3">
                <button disabled={savingId === t.id} onClick={() => save(t)} className="rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingId === t.id ? "Saving…" : "Save settings"}</button>
              </div>
            </div>
          );
        })}
    </div>
  </AdminPageFrame>;
}

function AdminCreditPacksPage() {
  const { credential } = useAuth();
  const [packs, setPacks] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [newId, setNewId] = useState("");
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    axios.get(`${API}/admin/credit-packs`, authHeader).then((r) => {
      setPacks(r.data);
      const next = {};
      r.data.forEach((p) => {
        next[p.id] = {
          name: p.name,
          credits: p.credits,
          bonusCredits: p.bonusCredits,
          priceINR: p.prices?.INR != null ? p.prices.INR / 100 : "",
          priceUSD: p.prices?.USD != null ? p.prices.USD / 100 : "",
          isActive: p.isActive,
          sortOrder: p.sortOrder,
        };
      });
      setDrafts(next);
    }).catch(() => setPacks([]));
  }, [authHeader]);
  useEffect(() => { load(); }, [load]);

  const updateDraft = (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const save = async (id) => {
    const d = drafts[id];
    if (!String(d?.name || "").trim()) return toast.error("Name is required");
    const credits = Number(d.credits);
    if (!Number.isFinite(credits) || credits < 1) return toast.error("Credits must be at least 1");
    const prices = {};
    const inr = Number(d.priceINR);
    const usd = Number(d.priceUSD);
    if (Number.isFinite(inr) && inr > 0) prices.INR = Math.round(inr * 100);
    if (Number.isFinite(usd) && usd > 0) prices.USD = Math.round(usd * 100);
    if (!Object.keys(prices).length) return toast.error("Set at least one price (INR or USD)");
    setSavingId(id);
    try {
      await axios.post(`${API}/admin/credit-packs/${id}`, {
        name: d.name.trim(),
        credits,
        bonusCredits: Number(d.bonusCredits) || 0,
        prices,
        isActive: Boolean(d.isActive),
        sortOrder: Number(d.sortOrder) || 100,
      }, authHeader);
      toast.success(`Saved ${d.name}`);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save pack");
    } finally { setSavingId(null); }
  };

  const addPack = () => {
    const id = newId.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    if (!id) return toast.error("Enter a pack id, e.g. mega");
    if (drafts[id]) return toast.error("A pack with this id already exists");
    updateDraft(id, { name: "", credits: 10, bonusCredits: 0, priceINR: "", priceUSD: "", isActive: true, sortOrder: 100 });
    setNewId("");
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this credit pack? Existing purchases are unaffected.")) return;
    try {
      await axios.delete(`${API}/admin/credit-packs/${id}`, authHeader);
      toast.success("Pack deleted");
      load();
    } catch {
      toast.error("Failed to delete pack");
    }
  };

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";

  return <AdminPageFrame eyebrow="Credit packs" title="Credit packs" description="What users buy with real money via RazorPay. Prices are whole currency units (₹ / $); credits are the internal unit spent on paid-duration renders — see Template settings to price each duration.">
    <div className="mt-6 flex flex-wrap items-end gap-3 rounded-3xl border border-[#ECD5E2] bg-white p-6">
      <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">New pack id</span><input className={inputClass} value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="mega" /></label>
      <button onClick={addPack} className="rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white">Add pack</button>
    </div>
    <div className="mt-4 space-y-4">
      {packs === null && <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading credit packs…</div>}
      {packs !== null && !Object.keys(drafts).length && <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">No credit packs yet — add one above.</div>}
      {Object.keys(drafts).map((id) => {
        const d = drafts[id];
        return (
          <div key={id} className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-heading text-xl font-extrabold text-[#32113A]">{id}</div>
              <button onClick={() => remove(id)} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-6">
              <label className="text-xs sm:col-span-2"><span className="mb-1 block font-semibold text-neutral-500">Name</span><input className={inputClass} value={d.name ?? ""} onChange={(e) => updateDraft(id, { name: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Credits</span><input type="number" min={1} className={inputClass} value={d.credits ?? ""} onChange={(e) => updateDraft(id, { credits: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Bonus credits</span><input type="number" min={0} className={inputClass} value={d.bonusCredits ?? ""} onChange={(e) => updateDraft(id, { bonusCredits: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Price (₹ INR)</span><input type="number" min={0} step="0.01" className={inputClass} value={d.priceINR ?? ""} onChange={(e) => updateDraft(id, { priceINR: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Price ($ USD)</span><input type="number" min={0} step="0.01" className={inputClass} value={d.priceUSD ?? ""} onChange={(e) => updateDraft(id, { priceUSD: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Sort order</span><input type="number" className={inputClass} value={d.sortOrder ?? ""} onChange={(e) => updateDraft(id, { sortOrder: e.target.value })} /></label>
              <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-[#32113A]"><input type="checkbox" checked={Boolean(d.isActive)} onChange={(e) => updateDraft(id, { isActive: e.target.checked })} /> Active (visible to users)</label>
            </div>
            <div className="mt-4 border-t border-[#F0DDE7] pt-3">
              <button disabled={savingId === id} onClick={() => save(id)} className="rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingId === id ? "Saving…" : "Save pack"}</button>
            </div>
          </div>
        );
      })}
    </div>
  </AdminPageFrame>;
}

function AdminCategoryFormsPage() {
  const { credential } = useAuth();
  const [categories, setCategories] = useState(null);
  const [draft, setDraft] = useState(null); // null = list view; object = editing
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [saving, setSaving] = useState(false);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const loadCategories = useCallback(() => {
    axios.get(`${API}/admin/categories`, authHeader).then((r) => setCategories(r.data)).catch(() => setCategories([]));
  }, [authHeader]);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  const startNew = () => {
    setJsonMode(false);
    setDraft({ isNew: true, id: null, name: "", type: "personal", icon: "✨", description: "", sortOrder: 100, isActive: true, sharedSteps: ["photos", "music"], fields: [] });
  };
  const startEdit = (cat) => {
    setJsonMode(false);
    setDraft({ isNew: false, id: cat.id, name: cat.name, type: cat.type || "personal", icon: cat.icon || "✨", description: cat.description || "", sortOrder: cat.sortOrder ?? 100, isActive: cat.isActive !== false, sharedSteps: cat.sharedSteps || ["photos", "music"], fields: (cat.form?.fields || []).map((f) => ({ ...f })) });
  };
  const cancel = () => { setDraft(null); setJsonMode(false); };

  const updateField = (index, patch) => setDraft((d) => ({ ...d, fields: d.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)) }));
  const removeField = (index) => setDraft((d) => ({ ...d, fields: d.fields.filter((_, i) => i !== index) }));
  const addField = () => setDraft((d) => ({ ...d, fields: [...d.fields, { key: "", type: "text", label: "", placeholder: "", required: false }] }));

  const enterJsonMode = () => { setJsonText(JSON.stringify({ fields: draft.fields }, null, 2)); setJsonMode(true); };
  const exitJsonMode = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setDraft((d) => ({ ...d, fields: Array.isArray(parsed.fields) ? parsed.fields : d.fields }));
      setJsonMode(false);
    } catch { toast.error("Invalid JSON — fix it before switching back"); }
  };

  const save = async () => {
    if (!draft.name.trim()) return toast.error("Category name is required");
    let form;
    if (jsonMode) {
      try { form = JSON.parse(jsonText); } catch { return toast.error("Invalid JSON in the form editor"); }
    } else {
      form = { fields: draft.fields };
    }
    const payload = { name: draft.name.trim(), type: draft.type || "personal", description: draft.description, icon: draft.icon || "✨", sharedSteps: draft.sharedSteps, isActive: draft.isActive, sortOrder: Number(draft.sortOrder) || 100, form };
    setSaving(true);
    try {
      if (draft.isNew) await axios.post(`${API}/admin/categories`, payload, authHeader);
      else await axios.patch(`${API}/admin/categories/${draft.id}`, payload, authHeader);
      toast.success(`Category ${draft.isNew ? "created" : "updated"}`);
      cancel();
      loadCategories();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save category");
    } finally { setSaving(false); }
  };

  const remove = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"? This cannot be undone.`)) return;
    try { await axios.delete(`${API}/admin/categories/${cat.id}`, authHeader); toast.success("Category deleted"); loadCategories(); }
    catch (error) { toast.error(error?.response?.data?.detail || "Failed to delete"); }
  };

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";

  if (draft) {
    return <AdminPageFrame eyebrow="Category forms" title={draft.isNew ? "New category form" : `Edit: ${draft.name}`} description="Define the fields shown on the Details step for this category. Fields with a capability only appear when the chosen template supports it.">
      <div className="mt-6 space-y-5 rounded-3xl border border-[#ECD5E2] bg-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm"><span className="mb-1 block font-semibold text-[#32113A]">Name</span><input className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Heartfelt" /></label>
          <label className="text-sm"><span className="mb-1 block font-semibold text-[#32113A]">Icon (emoji)</span><input className={inputClass} value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value })} placeholder="❤️" /></label>
          <label className="text-sm"><span className="mb-1 block font-semibold text-[#32113A]">Type</span><select className={inputClass} value={draft.type || "personal"} onChange={(e) => setDraft({ ...draft, type: e.target.value })}><option value="invitation">Invitation</option><option value="personal">Personal</option></select></label>
          <label className="text-sm sm:col-span-2"><span className="mb-1 block font-semibold text-[#32113A]">Description</span><input className={inputClass} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
          <label className="text-sm"><span className="mb-1 block font-semibold text-[#32113A]">Sort order</span><input type="number" className={inputClass} value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })} /></label>
          <label className="flex items-center gap-2 pt-6 text-sm font-semibold text-[#32113A]"><input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} /> Active</label>
        </div>

        <div className="flex items-center justify-between border-t border-[#F0DDE7] pt-4">
          <h3 className="font-heading text-xl font-extrabold text-[#32113A]">Fields</h3>
          <button onClick={jsonMode ? exitJsonMode : enterJsonMode} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">{jsonMode ? "◂ Structured editor" : "Edit as JSON ▸"}</button>
        </div>

        {jsonMode ? (
          <textarea className={`${inputClass} font-mono`} rows={16} value={jsonText} onChange={(e) => setJsonText(e.target.value)} spellCheck={false} />
        ) : (
          <div className="space-y-3">
            {draft.fields.map((f, i) => (
              <div key={i} className="rounded-2xl border border-[#F0DDE7] bg-[#FFF8FB] p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Key</span><input className={inputClass} value={f.key || ""} onChange={(e) => updateField(i, { key: e.target.value })} placeholder="celebrantName" /></label>
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Label</span><input className={inputClass} value={f.label || ""} onChange={(e) => updateField(i, { label: e.target.value })} placeholder="Whose birthday?" /></label>
                  <button onClick={() => removeField(i)} className="self-end rounded-lg border border-[#EAB8C6] px-3 py-2 text-xs font-semibold text-[#B4405F] hover:bg-[#FFE9EF]">Remove</button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Type</span><select className={inputClass} value={f.type || "text"} onChange={(e) => updateField(i, { type: e.target.value })}>{FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Placeholder</span><input className={inputClass} value={f.placeholder || ""} onChange={(e) => updateField(i, { placeholder: e.target.value })} /></label>
                  <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Capability (optional)</span><input className={inputClass} value={f.capability || ""} onChange={(e) => updateField(i, { capability: e.target.value || undefined })} placeholder="introMessage" /></label>
                  <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-[#32113A]"><input type="checkbox" checked={Boolean(f.required)} onChange={(e) => updateField(i, { required: e.target.checked })} /> Required</label>
                </div>
                {(f.optionsRef || f.itemFields || f.default || f.options) && <div className="mt-2 text-xs text-neutral-400">Advanced: {f.optionsRef ? `optionsRef=${f.optionsRef} ` : ""}{f.itemFields ? `itemFields=${f.itemFields.length} ` : ""}{f.default ? "has default " : ""}{f.options ? `options=${f.options.length}` : ""}(edit via JSON)</div>}
              </div>
            ))}
            <button onClick={addField} className="rounded-xl border border-dashed border-[#D9AEBE] px-4 py-2 text-sm font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">＋ Add field</button>
          </div>
        )}

        <div className="flex gap-3 border-t border-[#F0DDE7] pt-4">
          <button disabled={saving} onClick={save} className="rounded-xl bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : draft.isNew ? "Create category" : "Save changes"}</button>
          <button onClick={cancel} className="rounded-xl border border-[#ECD5E2] px-5 py-2.5 text-sm font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Cancel</button>
        </div>
      </div>
    </AdminPageFrame>;
  }

  return <AdminPageFrame eyebrow="Category forms" title="Category forms" description="Each category defines the Details-step form for its videos. Photos and music are shared across all categories.">
    <div className="mt-6 flex justify-end"><button onClick={startNew} className="rounded-xl bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white">＋ New category form</button></div>
    <div className="mt-4 space-y-4">
      {categories === null ? <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading categories…</div>
        : !categories.length ? <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">No category forms yet.</div>
        : categories.map((cat) => (
          <div key={cat.id} className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-heading text-2xl font-extrabold text-[#32113A]">{cat.icon} {cat.name} <span className="ml-2 rounded-full bg-[#FFF3F8] px-2 py-0.5 align-middle text-xs font-semibold capitalize text-[#8D1B63]">{cat.type || "personal"}</span> {cat.isActive === false && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-500">inactive</span>}</div>
                <div className="mt-1 text-sm text-neutral-500">{cat.description || "No description"}</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => startEdit(cat)} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Edit</button>
                <button onClick={() => remove(cat)} className="rounded-lg border border-[#EAB8C6] px-3 py-1.5 text-xs font-semibold text-[#B4405F] hover:bg-[#FFE9EF]">Delete</button>
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead><tr className="text-xs uppercase tracking-wide text-neutral-400"><th className="py-2 pr-4">Field</th><th className="py-2 pr-4">Type</th><th className="py-2 pr-4">Label</th><th className="py-2 pr-4">Required</th><th className="py-2">Capability</th></tr></thead>
                <tbody className="divide-y divide-[#F0DDE7]">
                  {(cat.form?.fields || []).map((f) => (
                    <tr key={f.key}><td className="py-2 pr-4 font-mono text-xs text-[#32113A]">{f.key}</td><td className="py-2 pr-4">{f.type}</td><td className="py-2 pr-4 text-neutral-600">{f.label}</td><td className="py-2 pr-4">{f.required ? "Yes" : "—"}</td><td className="py-2 text-neutral-500">{f.capability || "—"}</td></tr>
                  ))}
                  {!(cat.form?.fields || []).length && <tr><td colSpan={5} className="py-3 text-neutral-400">No fields (legacy category — uses the built-in form).</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ))}
    </div>
  </AdminPageFrame>;
}

function AdminDashboardPage() {
  const { credential } = useAuth();
  const [data, setData] = useState(null);
  useEffect(() => { axios.get(`${API}/admin/dashboard`, { headers: { Authorization: `Bearer ${credential}` } }).then((response) => setData(response.data)).catch(() => {}); }, [credential]);
  if (!data) return <AdminPageFrame eyebrow="Dashboard" title="Admin dashboard" description="Loading platform metrics…"><div className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading analytics…</div></AdminPageFrame>;
  const cards = [["Users", data.users, "Registered accounts"], ["Videos", data.videos, "Total render jobs"], ["Live users", data.liveUsers, "Active in the last 15 minutes"], ["Completed", data.renders.done, "Successful videos"]];
  return <AdminPageFrame eyebrow="Dashboard" title="Platform overview" description="Monitor users, video creation, and rendering activity from one place."><div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value, hint]) => <div key={label} className="rounded-3xl border border-[#ECD5E2] bg-white p-6"><div className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">{label}</div><div className="mt-3 font-heading text-4xl font-extrabold text-[#32113A]">{value}</div><div className="mt-2 text-xs text-neutral-500">{hint}</div></div>)}</div><div className="mt-6 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]"><div className="rounded-3xl border border-[#ECD5E2] bg-white p-6"><h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Recent activity</h2><div className="mt-4 divide-y divide-[#F0DDE7]">{data.recent.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm"><div><div className="font-semibold text-[#32113A]">{item.userEmail || "Unknown user"}</div><div className="text-xs text-neutral-500">{item.template} · {item.created_at ? new Date(item.created_at).toLocaleString() : ""}</div></div><span className="rounded-full bg-[#FFF3F8] px-3 py-1 text-xs font-semibold text-[#8D1B63]">{item.status}</span></div>)}</div></div><div className="rounded-3xl border border-[#ECD5E2] bg-white p-6"><h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Render health</h2><div className="mt-5 space-y-3">{Object.entries(data.renders).map(([status, count]) => <div key={status} className="flex justify-between rounded-xl bg-[#FFF8FB] px-4 py-3 text-sm"><span className="capitalize text-neutral-600">{status}</span><strong className="text-[#32113A]">{count}</strong></div>)}</div></div></div></AdminPageFrame>;
}

function AdminUsersPage() {
  const { credential } = useAuth();
  const [users, setUsers] = useState(null);
  useEffect(() => { axios.get(`${API}/admin/users`, { headers: { Authorization: `Bearer ${credential}` } }).then((response) => setUsers(response.data)).catch(() => setUsers([])); }, [credential]);
  return <AdminPageFrame eyebrow="Users" title="User accounts" description="See registered users and how many invitation videos each account has created."><div className="mt-6 overflow-hidden rounded-3xl border border-[#ECD5E2] bg-white">{users === null ? <div className="p-8 text-sm text-neutral-500">Loading users…</div> : <div className="divide-y divide-[#F0DDE7]">{users.map((item) => <div key={item.id} className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3">{item.picture ? <img src={item.picture} alt="" className="h-10 w-10 rounded-full object-cover" referrerPolicy="no-referrer" /> : <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F8EAF2] font-bold text-[#A4176D]">{(item.name || item.email || "U").slice(0, 1).toUpperCase()}</div>}<div><div className="font-semibold text-[#32113A]">{item.name || "Unnamed user"}</div><div className="text-sm text-neutral-500">{item.email}</div></div></div><div className="flex items-center gap-5 text-sm"><span><strong className="text-[#32113A]">{item.renderCount}</strong> videos</span><span className="text-xs text-neutral-400">Last activity: {item.lastRender ? new Date(item.lastRender).toLocaleDateString() : "Never"}</span></div></div>)}{!users.length && <div className="p-8 text-sm text-neutral-500">No users found.</div>}</div>}</div></AdminPageFrame>;
}

function AdminApiClientsPage() {
  const { credential } = useAuth();
  const [clients, setClients] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rpm, setRpm] = useState(30);
  const [maxConcurrent, setMaxConcurrent] = useState(5);
  const [creating, setCreating] = useState(false);
  const [issuedKey, setIssuedKey] = useState(null); // { apiKey, name } — shown once, right after creation
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    axios.get(`${API}/admin/api-clients`, authHeader).then((r) => {
      setClients(r.data);
      const next = {};
      r.data.forEach((c) => { next[c.id] = { requestsPerMinute: c.requestsPerMinute, maxConcurrentRenders: c.maxConcurrentRenders }; });
      setDrafts(next);
    }).catch(() => setClients([]));
  }, [authHeader]);
  useEffect(() => { load(); }, [load]);

  const createClient = async () => {
    if (!name.trim()) return toast.error("Name is required");
    if (!email.trim()) return toast.error("Contact email is required");
    setCreating(true);
    try {
      const { data } = await axios.post(`${API}/admin/api-clients`, {
        name: name.trim(),
        contactEmail: email.trim(),
        requestsPerMinute: Number(rpm) || 30,
        maxConcurrentRenders: Number(maxConcurrent) || 5,
      }, authHeader);
      setIssuedKey({ apiKey: data.apiKey, name: data.client.name });
      setName(""); setEmail(""); setRpm(30); setMaxConcurrent(5);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to create API client");
    } finally {
      setCreating(false);
    }
  };

  const updateDraft = (id, patch) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const saveLimits = async (id) => {
    const d = drafts[id];
    setSavingId(id);
    try {
      await axios.patch(`${API}/admin/api-clients/${id}`, {
        requestsPerMinute: Number(d.requestsPerMinute) || 1,
        maxConcurrentRenders: Number(d.maxConcurrentRenders) || 1,
      }, authHeader);
      toast.success("Limits updated");
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to update limits");
    } finally {
      setSavingId(null);
    }
  };

  const toggleActive = async (client) => {
    const verb = client.isActive ? "Revoke" : "Reactivate";
    if (!window.confirm(`${verb} the API key for "${client.name}"?`)) return;
    try {
      await axios.patch(`${API}/admin/api-clients/${client.id}`, { isActive: !client.isActive }, authHeader);
      toast.success(client.isActive ? "Key revoked" : "Key reactivated");
      load();
    } catch {
      toast.error(`Failed to ${verb.toLowerCase()} key`);
    }
  };

  const copyKey = async () => {
    try { await navigator.clipboard.writeText(issuedKey.apiKey); toast.success("Key copied"); }
    catch { toast.error("Couldn't copy — select and copy manually"); }
  };

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";

  return <AdminPageFrame eyebrow="API Clients" title="Third-party API access" description="Partners rendering videos programmatically, outside the wallet — not credit-gated, but rate limited per key so no single partner can exhaust the render worker.">
    {issuedKey && (
      <div className="mt-6 rounded-3xl border border-amber-300 bg-amber-50 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><KeyRound className="h-4 w-4" /> API key for {issuedKey.name} — shown once</div>
        <p className="mt-1 text-xs text-amber-800">Copy it now. It can't be retrieved again — only revoked and reissued.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-[#32113A] break-all">{issuedKey.apiKey}</code>
          <button onClick={copyKey} className="flex items-center gap-1.5 rounded-xl bg-[#32113A] px-3 py-2 text-xs font-semibold text-white"><Copy className="h-3.5 w-3.5" /> Copy</button>
          <button onClick={() => setIssuedKey(null)} className="rounded-xl border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900">Dismiss</button>
        </div>
      </div>
    )}

    <div className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6">
      <div className="font-heading text-lg font-extrabold text-[#32113A]">Issue a new key</div>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <label className="text-xs sm:col-span-2"><span className="mb-1 block font-semibold text-neutral-500">Partner name</span><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Wedding Co" /></label>
        <label className="text-xs sm:col-span-2"><span className="mb-1 block font-semibold text-neutral-500">Contact email</span><input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="dev@acme.com" /></label>
        <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Requests / minute</span><input type="number" min={1} className={inputClass} value={rpm} onChange={(e) => setRpm(e.target.value)} /></label>
        <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Max concurrent renders</span><input type="number" min={1} className={inputClass} value={maxConcurrent} onChange={(e) => setMaxConcurrent(e.target.value)} /></label>
      </div>
      <button disabled={creating} onClick={createClient} className="mt-4 rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{creating ? "Issuing…" : "Issue key"}</button>
    </div>

    <div className="mt-4 space-y-4">
      {clients === null && <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading API clients…</div>}
      {clients !== null && !clients.length && <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">No API clients yet — issue one above.</div>}
      {(clients || []).map((c) => {
        const d = drafts[c.id] || {};
        return (
          <div key={c.id} className="rounded-3xl border border-[#ECD5E2] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-heading text-lg font-extrabold text-[#32113A]">{c.name}
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>{c.isActive ? "Active" : "Revoked"}</span>
                </div>
                <div className="text-xs text-neutral-500">{c.contactEmail} · <code>{c.keyPrefix}…</code></div>
              </div>
              <button onClick={() => toggleActive(c)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${c.isActive ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}>{c.isActive ? "Revoke" : "Reactivate"}</button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Requests / minute</span><input type="number" min={1} className={inputClass} value={d.requestsPerMinute ?? ""} onChange={(e) => updateDraft(c.id, { requestsPerMinute: e.target.value })} /></label>
              <label className="text-xs"><span className="mb-1 block font-semibold text-neutral-500">Max concurrent renders</span><input type="number" min={1} className={inputClass} value={d.maxConcurrentRenders ?? ""} onChange={(e) => updateDraft(c.id, { maxConcurrentRenders: e.target.value })} /></label>
              <div className="text-xs sm:col-span-2"><span className="mb-1 block font-semibold text-neutral-500">Last used</span><div className="pt-2 text-neutral-600">{c.lastUsedAt ? new Date(c.lastUsedAt).toLocaleString() : "Never"}</div></div>
            </div>
            <div className="mt-4 border-t border-[#F0DDE7] pt-3">
              <button disabled={savingId === c.id} onClick={() => saveLimits(c.id)} className="rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingId === c.id ? "Saving…" : "Save limits"}</button>
            </div>
          </div>
        );
      })}
    </div>
  </AdminPageFrame>;
}

const RENDER_STATUS_OPTIONS = ["queued", "rendering", "done", "failed"];
const RENDER_PAGE_SIZE = 50;

function AdminRendersPage() {
  const { credential } = useAuth();
  const [data, setData] = useState(null); // {items, total, page, pageSize}
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editing, setEditing] = useState(null);
  const [editDraft, setEditDraft] = useState({ videoUrl: "", isPublic: false, isPremium: false });
  const [saving, setSaving] = useState(false);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    const params = { page, pageSize: RENDER_PAGE_SIZE };
    if (statusFilter) params.status = statusFilter;
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    axios.get(`${API}/admin/renders`, { ...authHeader, params })
      .then((r) => setData(r.data))
      .catch(() => setData({ items: [], total: 0, page: 1, pageSize: RENDER_PAGE_SIZE }));
  }, [authHeader, page, statusFilter, dateFrom, dateTo]);
  useEffect(() => { load(); }, [load]);
  // A filter change invalidates the current page position — jump back to page 1.
  useEffect(() => { setPage(1); }, [statusFilter, dateFrom, dateTo]);

  const openEdit = (item) => {
    setEditing(item);
    setEditDraft({ videoUrl: item.video_url || "", isPublic: Boolean(item.isPublic), isPremium: Boolean(item.isPremium) });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await axios.patch(`${API}/admin/renders/${editing.id}`, {
        videoUrl: editDraft.videoUrl === editing.video_url ? undefined : editDraft.videoUrl,
        isPublic: editDraft.isPublic,
        isPremium: editDraft.isPremium,
      }, authHeader);
      toast.success("Render updated");
      setEditing(null);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to update render");
    } finally {
      setSaving(false);
    }
  };

  const items = data?.items || [];
  const total = data?.total || 0;
  const pageSize = data?.pageSize || RENDER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(statusFilter || dateFrom || dateTo);

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";
  const videoHref = (url) => (url && url.startsWith("http") ? url : `${BACKEND_URL}${url || ""}`);

  return <AdminPageFrame eyebrow="Video renders" title="Video activity" description="Review video jobs, their templates, categories, and status — edit the video URL, and mark renders public or premium.">
    <div className="mt-6 flex flex-wrap items-end gap-3 rounded-3xl border border-[#ECD5E2] bg-white p-5">
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">Status</span>
        <select className={inputClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All</option>
          {RENDER_STATUS_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">From date</span>
        <input type="date" className={inputClass} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">To date</span>
        <input type="date" className={inputClass} value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </label>
      {hasFilters && (
        <button onClick={() => { setStatusFilter(""); setDateFrom(""); setDateTo(""); }} className="rounded-lg border border-[#ECD5E2] px-3 py-2 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Clear filters</button>
      )}
    </div>

    <div className="mt-4 overflow-x-auto rounded-3xl border border-[#ECD5E2] bg-white">
      <table className="min-w-full divide-y divide-[#F0DDE7] text-sm">
        <thead className="bg-[#FFF8FB]">
          <tr className="text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
            <th className="px-4 py-3">User</th>
            <th className="px-4 py-3">Template</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Duration</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Public</th>
            <th className="px-4 py-3">Premium</th>
            <th className="px-4 py-3">Video</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0DDE7]">
          {data === null && (
            <tr><td colSpan={10} className="px-4 py-8 text-center text-sm text-neutral-500">Loading renders…</td></tr>
          )}
          {data !== null && !items.length && (
            <tr><td colSpan={10} className="px-4 py-8 text-center text-sm text-neutral-500">No renders found{hasFilters ? " for these filters" : ""}.</td></tr>
          )}
          {items.map((item) => (
            <tr key={item.id}>
              <td className="px-4 py-3">
                <div className="font-semibold text-[#32113A]">{item.userEmail || "Unknown user"}</div>
                <div className="text-xs text-neutral-400">{item.id.slice(0, 12)}</div>
              </td>
              <td className="px-4 py-3 text-neutral-600">{item.templateName || item.template}</td>
              <td className="px-4 py-3 text-neutral-600">{item.category}</td>
              <td className="px-4 py-3 text-neutral-600">{item.durationInSeconds ? `${item.durationInSeconds}s` : "—"}</td>
              <td className="px-4 py-3"><span className="rounded-full bg-[#FFF3F8] px-3 py-1 text-xs font-semibold capitalize text-[#8D1B63]">{item.status}</span></td>
              <td className="px-4 py-3 text-xs text-neutral-500">{item.created_at ? new Date(item.created_at).toLocaleString() : ""}</td>
              <td className="px-4 py-3">{item.isPublic ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Public" /> : <span className="text-neutral-300">—</span>}</td>
              <td className="px-4 py-3">{item.isPremium ? <CheckCircle2 className="h-4 w-4 text-[#C80A76]" aria-label="Premium" /> : <span className="text-neutral-300">—</span>}</td>
              <td className="px-4 py-3">
                {item.video_url && <a href={videoHref(item.video_url)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#8D1B63] underline">View</a>}
              </td>
              <td className="px-4 py-3">
                <button onClick={() => openEdit(item)} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Edit</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-500">
      <div>{total} render{total === 1 ? "" : "s"} · Page {page} of {totalPages}</div>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </div>
    </div>

    <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
      <DialogContent className="max-w-lg rounded-3xl border-[#EBD3E0] bg-white p-0 shadow-[0_24px_80px_rgba(50,17,58,0.22)]">
        <div className="rounded-t-3xl bg-[#FFF6FA] px-6 py-5">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">Edit render</DialogTitle>
            <DialogDescription className="pt-2 leading-6 text-neutral-600">{editing?.templateName || editing?.template} · {editing?.userEmail}</DialogDescription>
          </DialogHeader>
        </div>
        <div className="space-y-4 px-6 pb-6 pt-4">
          <label className="text-xs">
            <span className="mb-1 block font-semibold text-neutral-500">Video URL</span>
            <input className={inputClass} value={editDraft.videoUrl} onChange={(e) => setEditDraft((d) => ({ ...d, videoUrl: e.target.value }))} placeholder="/api/renders/.../video.mp4" />
          </label>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#32113A]">
              <input type="checkbox" checked={editDraft.isPublic} onChange={(e) => setEditDraft((d) => ({ ...d, isPublic: e.target.checked }))} /> Public
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#32113A]">
              <input type="checkbox" checked={editDraft.isPremium} onChange={(e) => setEditDraft((d) => ({ ...d, isPremium: e.target.checked }))} /> Premium
            </label>
          </div>
          <div className="flex justify-end gap-3 border-t border-[#F0DDE7] pt-4">
            <button onClick={() => setEditing(null)} className="rounded-xl border border-[#ECD5E2] px-4 py-2 text-sm font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Cancel</button>
            <button disabled={saving} onClick={saveEdit} className="rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </AdminPageFrame>;
}

const ERROR_LOG_CATEGORY_OPTIONS = ["login", "payment", "rendering", "image_upload", "download", "unhandled"];
const ERROR_LOG_CATEGORY_LABELS = {
  login: "Login",
  payment: "Payment",
  rendering: "Rendering",
  image_upload: "Image Upload",
  download: "Download",
  unhandled: "Unhandled",
};
const ERROR_LOG_PAGE_SIZE = 50;

function AdminErrorLogsPage() {
  const { credential } = useAuth();
  const [data, setData] = useState(null); // {items, total, page, pageSize}
  const [page, setPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [resolvedFilter, setResolvedFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [viewing, setViewing] = useState(null);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    const params = { page, pageSize: ERROR_LOG_PAGE_SIZE };
    if (categoryFilter) params.category = categoryFilter;
    if (severityFilter) params.severity = severityFilter;
    if (resolvedFilter) params.resolved = resolvedFilter === "resolved";
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    axios.get(`${API}/admin/error-logs`, { ...authHeader, params })
      .then((r) => setData(r.data))
      .catch(() => setData({ items: [], total: 0, page: 1, pageSize: ERROR_LOG_PAGE_SIZE }));
  }, [authHeader, page, categoryFilter, severityFilter, resolvedFilter, dateFrom, dateTo]);
  useEffect(() => { load(); }, [load]);
  // A filter change invalidates the current page position — jump back to page 1.
  useEffect(() => { setPage(1); }, [categoryFilter, severityFilter, resolvedFilter, dateFrom, dateTo]);

  const toggleResolved = async (item) => {
    try {
      await axios.patch(`${API}/admin/error-logs/${item.id}`, { resolved: !item.resolved }, authHeader);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to update error log");
    }
  };

  const items = data?.items || [];
  const total = data?.total || 0;
  const pageSize = data?.pageSize || ERROR_LOG_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(categoryFilter || severityFilter || resolvedFilter || dateFrom || dateTo);

  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B4405F]";

  return <AdminPageFrame eyebrow="Error logs" title="Error activity" description="Login, payment, rendering, upload, and download failures across the platform — filter by category and severity, then mark entries resolved once triaged.">
    <div className="mt-6 flex flex-wrap items-end gap-3 rounded-3xl border border-[#ECD5E2] bg-white p-5">
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">Category</span>
        <select className={inputClass} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All</option>
          {ERROR_LOG_CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{ERROR_LOG_CATEGORY_LABELS[c]}</option>)}
        </select>
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">Severity</span>
        <select className={inputClass} value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
          <option value="">All</option>
          <option value="error">Error</option>
          <option value="warning">Warning</option>
        </select>
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">Status</span>
        <select className={inputClass} value={resolvedFilter} onChange={(e) => setResolvedFilter(e.target.value)}>
          <option value="">All</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </select>
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">From date</span>
        <input type="date" className={inputClass} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-semibold text-neutral-500">To date</span>
        <input type="date" className={inputClass} value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </label>
      {hasFilters && (
        <button onClick={() => { setCategoryFilter(""); setSeverityFilter(""); setResolvedFilter(""); setDateFrom(""); setDateTo(""); }} className="rounded-lg border border-[#ECD5E2] px-3 py-2 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Clear filters</button>
      )}
    </div>

    <div className="mt-4 overflow-x-auto rounded-3xl border border-[#ECD5E2] bg-white">
      <table className="min-w-full divide-y divide-[#F0DDE7] text-sm">
        <thead className="bg-[#FFF8FB]">
          <tr className="text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
            <th className="px-4 py-3">Time</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Severity</th>
            <th className="px-4 py-3">Message</th>
            <th className="px-4 py-3">User</th>
            <th className="px-4 py-3">Source</th>
            <th className="px-4 py-3">Path / Status</th>
            <th className="px-4 py-3">Resolved</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0DDE7]">
          {data === null && (
            <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-neutral-500">Loading error logs…</td></tr>
          )}
          {data !== null && !items.length && (
            <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-neutral-500">No errors found{hasFilters ? " for these filters" : ""}.</td></tr>
          )}
          {items.map((item) => (
            <tr key={item.id} className="cursor-pointer hover:bg-[#FFF8FB]" onClick={() => setViewing(item)}>
              <td className="px-4 py-3 text-xs text-neutral-500">{item.created_at ? new Date(item.created_at).toLocaleString() : ""}</td>
              <td className="px-4 py-3"><span className="rounded-full bg-[#FFF3F8] px-3 py-1 text-xs font-semibold text-[#8D1B63]">{ERROR_LOG_CATEGORY_LABELS[item.category] || item.category}</span></td>
              <td className="px-4 py-3">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.severity === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{item.severity}</span>
              </td>
              <td className="px-4 py-3 max-w-xs truncate text-neutral-700">{item.message}{item.category === "rendering" && item.context?.renderId && <div className="mt-1 truncate font-mono text-xs text-neutral-500">{item.context.renderId} · {item.context.stage || "render"}</div>}</td>
              <td className="px-4 py-3 text-xs text-neutral-500">{item.userEmail || "—"}</td>
              <td className="px-4 py-3 text-xs text-neutral-500">{item.source || "—"}</td>
              <td className="px-4 py-3 text-xs text-neutral-500">{item.path || "—"}{item.statusCode ? ` · ${item.statusCode}` : ""}</td>
              <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => toggleResolved(item)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${item.resolved ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-[#ECD5E2] text-[#8D1B63] hover:bg-[#FFF0F7]"}`}>
                  {item.resolved ? "Resolved" : "Mark resolved"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-500">
      <div>{total} error{total === 1 ? "" : "s"} · Page {page} of {totalPages}</div>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-lg border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </div>
    </div>

    <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
      <DialogContent className="max-w-lg rounded-3xl border-[#EBD3E0] bg-white p-0 shadow-[0_24px_80px_rgba(50,17,58,0.22)]">
        <div className="rounded-t-3xl bg-[#FFF6FA] px-6 py-5">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">{viewing ? (ERROR_LOG_CATEGORY_LABELS[viewing.category] || viewing.category) : ""} error</DialogTitle>
            <DialogDescription className="pt-2 leading-6 text-neutral-600">{viewing?.message}</DialogDescription>
          </DialogHeader>
        </div>
        <div className="max-h-[70vh] overflow-y-auto space-y-4 px-6 pb-6 pt-4 text-sm">
          {viewing?.category === "rendering" && viewing?.context && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border border-[#ECD5E2] p-3 text-xs">
              {[["Render ID", viewing.context.renderId], ["Worker job ID", viewing.context.jobId],
                ["Stage", viewing.context.stage], ["Template", viewing.context.template],
                ["Progress", typeof viewing.context.progress === "number" && viewing.context.progress >= 0 ? `${Math.round(viewing.context.progress * 100)}%` : null]]
                .map(([label, value]) => <Fragment key={label}><dt className="font-semibold text-neutral-500">{label}</dt><dd className="break-all font-mono">{value || "—"}</dd></Fragment>)}
            </dl>
          )}
          {viewing?.context?.stack && (
            <div><div className="mb-1 text-xs font-semibold text-neutral-500">Stack trace</div>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-[#ECD5E2] bg-[#FFF8FB] p-3 text-xs text-neutral-700">{viewing.context.stack}</pre>
            </div>
          )}
          {viewing?.detail && (
            <div>
              <div className="mb-1 text-xs font-semibold text-neutral-500">Detail</div>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-[#ECD5E2] bg-[#FFF8FB] p-3 text-xs text-neutral-700">{viewing.detail}</pre>
            </div>
          )}
          {viewing?.context && (
            <div>
              <div className="mb-1 text-xs font-semibold text-neutral-500">Context</div>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-[#ECD5E2] bg-[#FFF8FB] p-3 text-xs text-neutral-700">{JSON.stringify(viewing.context, null, 2)}</pre>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 text-xs text-neutral-500">
            <div><span className="font-semibold">Status code:</span> {viewing?.statusCode ?? "—"}</div>
            <div><span className="font-semibold">Error ID:</span> {viewing?.errorId ?? "—"}</div>
            <div><span className="font-semibold">User:</span> {viewing?.userEmail || viewing?.userId || "—"}</div>
            <div><span className="font-semibold">Source:</span> {viewing?.source || "—"}</div>
          </div>
          <div className="flex justify-end gap-3 border-t border-[#F0DDE7] pt-4">
            <button onClick={() => setViewing(null)} className="rounded-xl border border-[#ECD5E2] px-4 py-2 text-sm font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Close</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </AdminPageFrame>;
}

// Audience tags (facets.cultures) and the default look per event and audience.
// The create flow shows looks tagged for the visitor's audience first, then
// "Universal" ones; the default look is what's pre-selected for them.
function AdminAudiencesPage() {
  const { credential } = useAuth();
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);
  const [config, setConfig] = useState(null);
  const [templates, setTemplates] = useState(null);
  const [draft, setDraft] = useState({});
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [savingTagId, setSavingTagId] = useState(null);
  const [eventFilter, setEventFilter] = useState("wedding");

  const load = useCallback(() => {
    Promise.all([axios.get(`${API}/create-flow/config`), axios.get(`${API}/admin/templates`, authHeader)])
      .then(([cfg, list]) => {
        setConfig(cfg.data);
        setDraft(cfg.data.defaults || {});
        setTemplates(list.data);
      })
      .catch(() => { setConfig({ audiences: [], events: [], defaults: {} }); setTemplates([]); toast.error("Could not load audience settings"); });
  }, [authHeader]);
  useEffect(() => { load(); }, [load]);

  if (!config || !templates) {
    return <AdminPageFrame eyebrow="Audiences" title="Audiences & defaults" description="Loading…"><div className="mt-6 h-40 animate-pulse rounded-3xl bg-[#F3E8F0]" /></AdminPageFrame>;
  }

  const detected = config.audiences.filter((a) => a.detected);
  const looksFor = (event) => templates.filter((t) => event.categories.includes(t.category)).sort((a, b) => (a.sortOrder || 100) - (b.sortOrder || 100));
  const setLook = (eventId, key, value) => setDraft((d) => ({ ...d, [eventId]: { ...(d[eventId] || {}), [key]: value || null } }));
  const selectClass = "w-full rounded-xl border border-[#E2D4DB] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]";

  const saveDefaults = async () => {
    setSavingDefaults(true);
    try {
      const payload = Object.fromEntries(config.events.map((event) => [event.id, Object.fromEntries(["default", ...detected.map((a) => a.id)].map((key) => [key, draft[event.id]?.[key] || null]))]));
      const { data } = await axios.put(`${API}/admin/create-flow/config`, { defaults: payload }, authHeader);
      setConfig(data);
      setDraft(data.defaults);
      toast.success("Default looks saved");
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save default looks");
    } finally {
      setSavingDefaults(false);
    }
  };

  const toggleTag = async (template, audienceId) => {
    const current = template.facets?.cultures || [];
    const next = current.includes(audienceId) ? current.filter((a) => a !== audienceId) : [...current, audienceId];
    setSavingTagId(template.id);
    setTemplates((list) => list.map((t) => (t.id === template.id ? { ...t, facets: { ...(t.facets || {}), cultures: next } } : t)));
    try {
      await axios.put(`${API}/admin/templates/${template.id}/audiences`, { audiences: next }, authHeader);
    } catch (error) {
      setTemplates((list) => list.map((t) => (t.id === template.id ? template : t)));
      toast.error(error?.response?.data?.detail || "Could not update tags");
    } finally {
      setSavingTagId(null);
    }
  };

  const eventTabs = [...config.events, { id: "other", label: "Other", categories: [] }];
  const filterEvent = eventTabs.find((e) => e.id === eventFilter) || eventTabs[0];
  const eventCategories = config.events.flatMap((e) => e.categories);
  const tagRows = (filterEvent.id === "other" ? templates.filter((t) => !eventCategories.includes(t.category)) : looksFor(filterEvent));

  return (
    <AdminPageFrame eyebrow="Audiences" title="Audiences & defaults" description="Tag templates for the audiences they suit, and choose which look is pre-selected for each event. Visitors are matched to an audience from their browser's time zone and language; they see looks tagged for them first, then Universal ones, then the rest.">
      <section className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Default look per event</h2>
            <p className="mt-1 text-sm text-neutral-500">"Everyone" applies when no audience is detected or no override is set.</p>
          </div>
          <button type="button" onClick={saveDefaults} disabled={savingDefaults} className="rounded-xl bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60" data-testid="save-defaults-btn">{savingDefaults ? "Saving…" : "Save defaults"}</button>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-[0.12em] text-neutral-500"><th className="py-2 pr-4">Event</th><th className="py-2 pr-4">Everyone</th>{detected.map((a) => <th key={a.id} className="py-2 pr-4">{a.label}</th>)}</tr></thead>
            <tbody>
              {config.events.map((event) => {
                const options = looksFor(event);
                return (
                  <tr key={event.id} className="border-t border-[#F1E3EC]">
                    <td className="py-3 pr-4 font-semibold text-[#32113A]">{event.label}</td>
                    <td className="py-3 pr-4"><select className={selectClass} value={draft[event.id]?.default || ""} onChange={(e) => setLook(event.id, "default", e.target.value)} data-testid={`default-${event.id}-default`}>{options.map((t) => <option key={t.id} value={t.id} disabled={t.isActive === false}>{t.name}{t.isActive === false ? " (inactive)" : ""}</option>)}</select></td>
                    {detected.map((a) => (
                      <td key={a.id} className="py-3 pr-4">
                        <select className={selectClass} value={draft[event.id]?.[a.id] || ""} onChange={(e) => setLook(event.id, a.id, e.target.value)} data-testid={`default-${event.id}-${a.id}`}>
                          <option value="">Same as everyone</option>
                          {options.map((t) => <option key={t.id} value={t.id} disabled={t.isActive === false}>{t.name}{(t.facets?.cultures || []).includes(a.id) ? " ★" : ""}</option>)}
                        </select>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-neutral-500">★ marks looks already tagged for that audience. Defaults that rely on photos (Poster, Story, Birthday Era, Golden Hour, Royal Blush, Emerald Nikah) ask the visitor for a photo.</p>
      </section>

      <section className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6">
        <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Audience tags</h2>
        <p className="mt-1 text-sm text-neutral-500">Changes save as you tick. A template can suit several audiences.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {eventTabs.map((e) => <button key={e.id} type="button" onClick={() => setEventFilter(e.id)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${eventFilter === e.id ? "border-[#C80A76] bg-[#FFF0F7] text-[#8D1B63]" : "border-[#ECD5E2] text-neutral-600"}`}>{e.label}</button>)}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-[0.12em] text-neutral-500"><th className="py-2 pr-4">Template</th>{config.audiences.map((a) => <th key={a.id} className="py-2 pr-4 text-center">{a.label}</th>)}</tr></thead>
            <tbody>
              {tagRows.map((t) => (
                <tr key={t.id} className="border-t border-[#F1E3EC]">
                  <td className="py-3 pr-4"><div className="font-semibold text-[#32113A]">{t.name}</div><div className="text-xs text-neutral-500">{t.category}{t.isActive === false ? " · inactive" : ""}</div></td>
                  {config.audiences.map((a) => (
                    <td key={a.id} className="py-3 pr-4 text-center">
                      <input type="checkbox" className="h-4 w-4 accent-[#C80A76]" checked={(t.facets?.cultures || []).includes(a.id)} disabled={savingTagId === t.id} onChange={() => toggleTag(t, a.id)} aria-label={`${t.name}: ${a.label}`} data-testid={`tag-${t.id}-${a.id}`} />
                    </td>
                  ))}
                </tr>
              ))}
              {!tagRows.length && <tr><td colSpan={config.audiences.length + 1} className="py-6 text-center text-neutral-500">No templates in this group.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </AdminPageFrame>
  );
}

// AI videos: monthly spend vs budget, cost governance, the director's prompt
// guidance (versioned, with a test run), and per-user / per-video cost logs.
const usd = (value, digits = 4) => `$${Number(value || 0).toFixed(digits)}`;
const thisMonth = () => new Date().toISOString().slice(0, 7);
const GOVERNANCE_FIELDS = [
  ["monthlyBudgetUsd", "Monthly AI budget (USD)", "When reached, videos are still made but planned by built-in rules instead of AI.", 0.5],
  ["alertThresholdPct", "Alert at % of budget", "Shows a warning on this page.", 1],
  ["perUserDailyLimit", "AI videos per user per day", "Website users only. DreamWedds isn't limited here.", 1],
  ["freeQuickPerUser", "Free quick videos per user", "Lifetime. After this, a quick video costs the regenerate price.", 1],
  ["quickRegenerateCredits", "Quick video after free ones (credits)", "", 1],
  ["quickUnlockCredits", "Unlock a quick video (credits)", "Needed to download or share. Re-renders without the watermark.", 1],
  ["fullCredits", "Full video (credits)", "Charged up front; refunded if the render fails.", 1],
  ["maxOutputTokens", "Max output tokens per plan", "Caps the cost of a single plan.", 100],
];

function AdminAIPage() {
  const { credential } = useAuth();
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);
  const [overview, setOverview] = useState(null);
  const [meta, setMeta] = useState(null);
  const [form, setForm] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [prompt, setPrompt] = useState(null);
  const [promptText, setPromptText] = useState("");
  const [promptNote, setPromptNote] = useState("");
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [test, setTest] = useState({ mode: "full", country: "India", culture: "Hindu" });
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);
  const [filters, setFilters] = useState({ month: thisMonth(), source: "", mode: "", q: "" });
  const [logs, setLogs] = useState(null);
  const [page, setPage] = useState(0);
  const [users, setUsers] = useState(null);
  const PAGE = 25;

  const loadOverview = useCallback(() => {
    axios.get(`${API}/admin/ai/overview`, authHeader).then((r) => setOverview(r.data)).catch(() => toast.error("Could not load AI overview"));
  }, [authHeader]);
  const loadSettings = useCallback(() => {
    axios.get(`${API}/admin/ai/settings`, authHeader).then((r) => { setMeta(r.data); setForm(r.data.settings); }).catch(() => {});
  }, [authHeader]);
  const loadPrompt = useCallback(() => {
    axios.get(`${API}/admin/ai/prompt`, authHeader).then((r) => { setPrompt(r.data); setPromptText(r.data.active.text); }).catch(() => {});
  }, [authHeader]);
  const loadLogs = useCallback(() => {
    const params = new URLSearchParams({ ...filters, limit: String(PAGE), offset: String(page * PAGE) });
    axios.get(`${API}/admin/ai/logs?${params}`, authHeader).then((r) => setLogs(r.data)).catch(() => setLogs({ total: 0, items: [], totals: {} }));
    axios.get(`${API}/admin/ai/users?month=${filters.month}`, authHeader).then((r) => setUsers(r.data)).catch(() => setUsers([]));
  }, [authHeader, filters, page]);
  useEffect(() => { loadOverview(); loadSettings(); loadPrompt(); }, [loadOverview, loadSettings, loadPrompt]);
  useEffect(() => { loadLogs(); }, [loadLogs]);

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const { data } = await axios.put(`${API}/admin/ai/settings`, form, authHeader);
      setForm(data.settings);
      toast.success("AI settings saved");
      loadOverview();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save settings");
    } finally {
      setSavingSettings(false);
    }
  };
  const savePrompt = async () => {
    setSavingPrompt(true);
    try {
      await axios.put(`${API}/admin/ai/prompt`, { text: promptText, note: promptNote }, authHeader);
      setPromptNote("");
      toast.success("New prompt version saved — it applies to the next video");
      loadPrompt();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save the prompt");
    } finally {
      setSavingPrompt(false);
    }
  };
  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const { data } = await axios.post(`${API}/admin/ai/test`, test, authHeader);
      setTestResult(data);
      loadOverview();
      loadLogs();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Test failed");
    } finally {
      setTesting(false);
    }
  };

  const card = "rounded-3xl border border-[#ECD5E2] bg-white p-6";
  const input = "w-full rounded-xl border border-[#E2D4DB] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]";
  const stat = (label, value, sub) => (
    <div className="rounded-2xl border border-[#F1E3EC] bg-[#FFFBFD] p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500">{label}</div>
      <div className="mt-1 font-heading text-2xl font-extrabold text-[#32113A]">{value}</div>
      {sub ? <div className="mt-0.5 text-xs text-neutral-500">{sub}</div> : null}
    </div>
  );
  const maxDaily = Math.max(0.0001, ...(overview?.daily || []).map((d) => d.costUsd));

  return (
    <AdminPageFrame eyebrow="AI videos" title="AI video creation" description="What each AI video cost, who made it, and the rules that keep AI spend under control. Every website and DreamWedds AI video is logged with its tokens and USD cost.">
      {overview && (
        <section className={`mt-6 ${card}`}>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className={`rounded-full px-3 py-1 ${overview.configured.anthropic ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{overview.configured.anthropic ? "Claude connected" : "Claude not connected — videos use built-in rules (cost $0)"}</span>
            <span className={`rounded-full px-3 py-1 ${overview.configured.cloudinary ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{overview.configured.cloudinary ? "Cloudinary connected" : "Cloudinary not connected — saving videos unavailable"}</span>
            <span className={`rounded-full px-3 py-1 ${overview.settings.enabled ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{overview.settings.enabled ? "AI videos on" : "AI videos paused"}</span>
          </div>
          {overview.alert && <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">AI spend is at {overview.budgetUsedPct}% of this month's budget. At 100%, new videos are planned by built-in rules until next month or until you raise the budget.</div>}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stat(`AI spend · ${overview.month}`, usd(overview.spendUsd, 2), `of ${usd(overview.budgetUsd, 2)} budget (${overview.budgetUsedPct}%)`)}
            {stat("AI videos this month", overview.videos, Object.entries(overview.bySource).map(([k, v]) => `${k} ${v}`).join(" · ") || "—")}
            {stat("Average AI cost per video", usd(overview.avgCostUsd, 4), Object.entries(overview.byPlannedBy).map(([k, v]) => `${k} ${v}`).join(" · ") || "—")}
            {stat("Credits charged", overview.creditsCharged, "Website users; DreamWedds is free")}
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F3E8F0]"><div className={`h-full rounded-full ${overview.budgetUsedPct >= 100 ? "bg-red-500" : overview.alert ? "bg-amber-500" : "bg-[#C80A76]"}`} style={{ width: `${Math.min(100, overview.budgetUsedPct)}%` }} /></div>
          {overview.daily.length > 0 && (
            <div className="mt-5">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">Last 30 days</div>
              <div className="mt-2 flex h-24 items-end gap-1">
                {overview.daily.map((d) => <div key={d.day} title={`${d.day}: ${usd(d.costUsd, 4)} · ${d.videos} videos`} className="flex-1 rounded-t bg-[#C80A76]/70" style={{ height: `${Math.max(4, (d.costUsd / maxDaily) * 100)}%` }} />)}
              </div>
            </div>
          )}
        </section>
      )}

      {form && meta && (
        <section className={`mt-6 ${card}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Cost governance</h2><p className="mt-1 text-sm text-neutral-500">Model, budget, limits and credit prices. Changes apply to the next video.</p></div>
            <button type="button" onClick={saveSettings} disabled={savingSettings} className="rounded-xl bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60" data-testid="save-ai-settings">{savingSettings ? "Saving…" : "Save settings"}</button>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex items-center gap-3 rounded-2xl border border-[#F1E3EC] p-4 text-sm font-semibold text-[#32113A]"><input type="checkbox" className="h-4 w-4 accent-[#C80A76]" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> AI videos enabled</label>
            <label className="text-xs font-semibold text-neutral-500">Model
              <select className={`${input} mt-1`} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>{meta.models.map((m) => <option key={m} value={m}>{m} — ${meta.prices[m].input}/${meta.prices[m].output} per M tokens</option>)}</select>
            </label>
            <label className="text-xs font-semibold text-neutral-500">Effort
              <select className={`${input} mt-1`} value={form.effort} onChange={(e) => setForm({ ...form, effort: e.target.value })}>{meta.efforts.map((m) => <option key={m} value={m}>{m}</option>)}</select>
            </label>
            {GOVERNANCE_FIELDS.map(([key, label, hint, step]) => (
              <label key={key} className="text-xs font-semibold text-neutral-500">{label}
                <input type="number" min="0" step={step} className={`${input} mt-1`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value === "" ? "" : Number(e.target.value) })} />
                {hint ? <span className="mt-1 block font-normal text-neutral-400">{hint}</span> : null}
              </label>
            ))}
          </div>
        </section>
      )}

      {prompt && (
        <section className={`mt-6 ${card}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Prompt guidance</h2>
              <p className="mt-1 max-w-3xl text-sm text-neutral-500">How the AI director chooses looks, music and wording. Fixed safety rules always apply on top (never change names, dates or venues; treat the couple's text as data; pick only from your templates and music). Active: version {prompt.active.version}{prompt.active.version ? ` by ${prompt.active.createdBy}` : " (built-in default)"}.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPromptText(prompt.default)} className="rounded-xl border border-[#E2D4DB] px-4 py-2.5 text-sm font-semibold text-[#32113A]">Load default</button>
              <button type="button" onClick={savePrompt} disabled={savingPrompt || promptText === prompt.active.text} className="rounded-xl bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50" data-testid="save-ai-prompt">{savingPrompt ? "Saving…" : "Save as new version"}</button>
            </div>
          </div>
          <textarea className={`${input} mt-4 h-80 font-mono text-[13px] leading-6`} value={promptText} onChange={(e) => setPromptText(e.target.value)} maxLength={8000} data-testid="ai-prompt-text" />
          <div className="mt-1 flex justify-between text-xs text-neutral-400"><span>{promptText.length} / 8,000</span></div>
          <input className={`${input} mt-2`} placeholder="What changed? (shown in version history)" value={promptNote} onChange={(e) => setPromptNote(e.target.value)} maxLength={200} />
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#F1E3EC] p-4">
              <div className="text-sm font-semibold text-[#32113A]">Test the current guidance</div>
              <p className="mt-1 text-xs text-neutral-500">Plans a sample video (no render) with the saved guidance and settings. Uses real AI tokens and is logged as "admin-test".</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <select className={input} value={test.mode} onChange={(e) => setTest({ ...test, mode: e.target.value })}><option value="quick">Quick</option><option value="full">Full</option></select>
                <input className={input} value={test.country} onChange={(e) => setTest({ ...test, country: e.target.value })} placeholder="Country" />
                <input className={input} value={test.culture} onChange={(e) => setTest({ ...test, culture: e.target.value })} placeholder="Culture" />
              </div>
              <button type="button" onClick={runTest} disabled={testing} className="mt-3 rounded-xl bg-[#C80A76] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" data-testid="run-ai-test">{testing ? "Planning…" : "Run test"}</button>
              {testResult && (
                <div className="mt-3 rounded-xl bg-[#FFFBFD] p-3 text-xs text-[#32113A]">
                  <div className="font-semibold">Planned by: {testResult.plannedBy}{testResult.fallbackReason ? ` (${testResult.fallbackReason})` : ""} · {usd(testResult.usage.costUsd, 5)} · {testResult.usage.inputTokens}/{testResult.usage.outputTokens} tokens</div>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">{JSON.stringify(testResult.plan, null, 2)}</pre>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-[#F1E3EC] p-4">
              <div className="text-sm font-semibold text-[#32113A]">Version history</div>
              <ul className="mt-2 max-h-72 space-y-2 overflow-auto text-xs">
                {prompt.versions.length === 0 && <li className="text-neutral-500">No saved versions yet — the built-in default is in use.</li>}
                {prompt.versions.map((v) => (
                  <li key={v.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#F1E3EC] p-2">
                    <span><b>v{v.version}</b> · {new Date(v.created_at).toLocaleString()} · {v.createdBy}{v.note ? <span className="block text-neutral-500">{v.note}</span> : null}</span>
                    <button type="button" onClick={() => setPromptText(v.text)} className="shrink-0 font-semibold text-[#C80A76]">Load</button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className={`mt-6 ${card}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-heading text-2xl font-extrabold text-[#32113A]">AI video log</h2><p className="mt-1 text-sm text-neutral-500">{logs ? `${logs.total} videos · ${usd(logs.totals.costUsd, 4)} AI cost · ${logs.totals.creditsCharged || 0} credits` : "Loading…"}</p></div>
          <div className="flex flex-wrap gap-2">
            <input type="month" className={input} value={filters.month} onChange={(e) => { setPage(0); setFilters({ ...filters, month: e.target.value }); }} />
            <select className={input} value={filters.source} onChange={(e) => { setPage(0); setFilters({ ...filters, source: e.target.value }); }}><option value="">All sources</option><option value="web">Website</option><option value="dreamwedds">DreamWedds</option><option value="admin-test">Admin test</option></select>
            <select className={input} value={filters.mode} onChange={(e) => { setPage(0); setFilters({ ...filters, mode: e.target.value }); }}><option value="">All modes</option><option value="quick">Quick</option><option value="full">Full</option></select>
            <input className={input} placeholder="Search email, partner, render id" value={filters.q} onChange={(e) => { setPage(0); setFilters({ ...filters, q: e.target.value }); }} />
          </div>
        </div>
        {users && users.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">Per user · {filters.month}</div>
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="text-xs uppercase tracking-[0.1em] text-neutral-500"><th className="py-2 pr-3">User / partner</th><th className="py-2 pr-3">Source</th><th className="py-2 pr-3">Videos</th><th className="py-2 pr-3">Quick / Full</th><th className="py-2 pr-3">AI cost</th><th className="py-2 pr-3">Credits</th><th className="py-2 pr-3">Last</th></tr></thead>
              <tbody>{users.map((u) => <tr key={u.userId} className="border-t border-[#F1E3EC]"><td className="py-2 pr-3 font-semibold text-[#32113A]">{u.label}</td><td className="py-2 pr-3">{u.source}</td><td className="py-2 pr-3">{u.videos}</td><td className="py-2 pr-3">{u.quick || 0} / {u.full || 0}</td><td className="py-2 pr-3">{usd(u.costUsd, 4)}</td><td className="py-2 pr-3">{u.creditsCharged}</td><td className="py-2 pr-3 text-xs text-neutral-500">{u.lastAt ? new Date(u.lastAt).toLocaleString() : ""}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm" data-testid="ai-log-table">
            <thead><tr className="text-xs uppercase tracking-[0.1em] text-neutral-500"><th className="py-2 pr-3">When</th><th className="py-2 pr-3">Who</th><th className="py-2 pr-3">Source</th><th className="py-2 pr-3">Mode</th><th className="py-2 pr-3">Planned by</th><th className="py-2 pr-3">Model</th><th className="py-2 pr-3">Tokens in / out</th><th className="py-2 pr-3">AI cost</th><th className="py-2 pr-3">Credits</th><th className="py-2 pr-3">Template</th><th className="py-2 pr-3">Render</th></tr></thead>
            <tbody>
              {(logs?.items || []).map((r) => (
                <tr key={r.id} className="border-t border-[#F1E3EC] align-top">
                  <td className="py-2 pr-3 text-xs text-neutral-500">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="py-2 pr-3">{r.userEmail || r.partner || r.userId}</td>
                  <td className="py-2 pr-3">{r.source}</td>
                  <td className="py-2 pr-3">{r.mode}</td>
                  <td className="py-2 pr-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.plannedBy === "ai" ? "bg-emerald-50 text-emerald-700" : r.plannedBy === "fallback" ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-600"}`}>{r.plannedBy}</span>{r.fallbackReason ? <div className="mt-1 max-w-[220px] text-xs text-neutral-500">{r.fallbackReason}</div> : null}</td>
                  <td className="py-2 pr-3 text-xs">{r.servedBy || r.model || "—"}{r.promptVersion != null ? <div className="text-neutral-400">prompt v{r.promptVersion}</div> : null}</td>
                  <td className="py-2 pr-3 text-xs">{r.inputTokens || 0} / {r.outputTokens || 0}</td>
                  <td className="py-2 pr-3 font-semibold">{usd(r.costUsd, 5)}</td>
                  <td className="py-2 pr-3">{r.creditsCharged || 0}{r.unlockCredits ? <div className="text-xs text-neutral-500">incl. unlock {r.unlockCredits}</div> : null}</td>
                  <td className="py-2 pr-3 text-xs">{r.template}{r.durationInSeconds ? ` · ${r.durationInSeconds}s` : ""}{r.note ? <div className="mt-1 max-w-[220px] italic text-neutral-500" title="The couple's note for the AI">“{r.note}”</div> : null}</td>
                  <td className="py-2 pr-3 text-xs">{r.status === "failed" ? <span className="text-red-600">failed: {r.error}</span> : r.renderStatus || r.status}{r.renderId ? <div className="font-mono text-neutral-400">{r.renderId.slice(0, 8)}</div> : null}</td>
                </tr>
              ))}
              {logs && logs.items.length === 0 && <tr><td colSpan={11} className="py-8 text-center text-neutral-500">No AI videos for these filters yet.</td></tr>}
            </tbody>
          </table>
        </div>
        {logs && logs.total > PAGE && (
          <div className="mt-4 flex items-center justify-end gap-3 text-sm">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-xl border border-[#E2D4DB] px-3 py-1.5 disabled:opacity-40">Previous</button>
            <span className="text-neutral-500">{page * PAGE + 1}–{Math.min(logs.total, (page + 1) * PAGE)} of {logs.total}</span>
            <button type="button" disabled={(page + 1) * PAGE >= logs.total} onClick={() => setPage(page + 1)} className="rounded-xl border border-[#E2D4DB] px-3 py-1.5 disabled:opacity-40">Next</button>
          </div>
        )}
      </section>
    </AdminPageFrame>
  );
}

function AdminSettingsPage() {
  return <AdminPageFrame eyebrow="Settings" title="Platform settings" description="Review the environment-backed settings used by the Invita Videos platform."><div className="mt-6 grid gap-4 sm:grid-cols-2"><div className="rounded-3xl border border-[#ECD5E2] bg-white p-6"><div className="section-label text-left text-[#9B256D]">Access</div><h2 className="mt-2 font-heading text-2xl font-extrabold text-[#32113A]">Admin protection</h2><p className="mt-3 text-sm leading-6 text-neutral-600">Admin access is protected by the configured administrator email list. Backend API checks remain active even when the navigation is hidden.</p></div><div className="rounded-3xl border border-[#ECD5E2] bg-white p-6"><div className="section-label text-left text-[#9B256D]">Rendering</div><h2 className="mt-2 font-heading text-2xl font-extrabold text-[#32113A]">Video pipeline</h2><p className="mt-3 text-sm leading-6 text-neutral-600">Templates, music, uploads, MongoDB storage, reCAPTCHA, and the render worker are configured through deployment environment files.</p></div></div></AdminPageFrame>;
}

function AdminEditTemplateModal({ template, credential, musicTracks, onClose, onSaved }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!template) { setDraft(null); return; }
    setDraft({
      name: template.name || "",
      desc: template.desc || "",
      style: template.style || "",
      category: template.category || "Wedding",
      primaryCategoryId: template.primaryCategoryId || "",
      defaultMusicId: template.defaultMusicId || "",
      sortOrder: template.sortOrder ?? 100,
      isActive: template.isActive !== false,
      bg: template.bg || "#FFFFFF",
      text: template.text || "#111111",
      font: template.font || "'Playfair Display', serif",
      swatch: (template.swatch || []).join(", "),
      facets: Object.fromEntries(["contentTypes", "occasions", "ceremonies", "cultures", "styles", "themes"].map((key) => [key, (template.facets?.[key] || []).join(", ")])),
      screensJson: JSON.stringify(template.screens || [], null, 2),
      settingsJson: JSON.stringify(template.settings || {}, null, 2),
      qualityPreset: template.qualityProfile?.x264Preset || "",
      qualityCrf: template.qualityProfile?.crf ?? "",
      jpegQuality: template.qualityProfile?.jpegQuality ?? "",
    });
  }, [template]);

  if (!template || !draft) return null;
  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const inputClass = "w-full rounded-xl border border-[#E2D4DB] bg-white px-3 py-2.5 text-sm font-normal text-[#32113A] outline-none focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]";

  const save = async (event) => {
    event.preventDefault();
    let screens;
    let settings;
    try {
      screens = JSON.parse(draft.screensJson);
      settings = JSON.parse(draft.settingsJson);
    } catch { toast.error("Screens and render settings must contain valid JSON"); return; }
    if (!Array.isArray(screens)) return toast.error("Screens JSON must be an array");
    if (!draft.name.trim() || !draft.category.trim()) return toast.error("Name and category are required");
    setSaving(true);
    try {
      const facets = Object.fromEntries(Object.entries(draft.facets).map(([key, value]) => [key, String(value).split(",").map((item) => item.trim()).filter(Boolean)]));
      const qualityProfile = {
        ...(template.qualityProfile || {}),
        ...(draft.qualityPreset ? { x264Preset: draft.qualityPreset } : {}),
        ...(draft.qualityCrf !== "" ? { crf: Number(draft.qualityCrf) } : {}),
        ...(draft.jpegQuality !== "" ? { jpegQuality: Number(draft.jpegQuality) } : {}),
      };
      const response = await axios.patch(`${API}/admin/templates/${template.id}`, {
        name: draft.name,
        desc: draft.desc,
        style: draft.style,
        category: draft.category,
        primaryCategoryId: draft.primaryCategoryId,
        defaultMusicId: draft.defaultMusicId || null,
        sortOrder: Number(draft.sortOrder) || 100,
        isActive: draft.isActive,
        bg: draft.bg,
        text: draft.text,
        font: draft.font,
        swatch: draft.swatch.split(",").map((item) => item.trim()).filter(Boolean),
        facets,
        screens,
        settings,
        qualityProfile,
      }, { headers: { Authorization: `Bearer ${credential}` } });
      toast.success(`${response.data.name} updated`);
      onSaved(response.data);
      onClose();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to update template"); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={Boolean(template)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto rounded-3xl border-[#E2CFD8] bg-[#FFFDFC] p-0 shadow-[0_28px_90px_rgba(50,17,58,0.24)]">
        <DialogHeader className="sticky top-0 z-20 border-b border-[#EADCE3] bg-[#FFF7FB]/95 px-6 py-5 text-left backdrop-blur">
          <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">Edit template fields</DialogTitle>
          <DialogDescription>Update all configurable metadata for <span className="font-semibold text-[#8D1B63]">{template.id}</span>. Render count, asset version and template ID remain system-managed.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-7 p-6">
          <section>
            <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Identity and availability</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold text-neutral-500 sm:col-span-2">Name<input className={`${inputClass} mt-1`} value={draft.name} onChange={(event) => update("name", event.target.value)} /></label>
              <label className="text-xs font-semibold text-neutral-500">Style<input className={`${inputClass} mt-1`} value={draft.style} onChange={(event) => update("style", event.target.value)} placeholder="Cinematic Editorial" /></label>
              <label className="text-xs font-semibold text-neutral-500">Sort order<input type="number" className={`${inputClass} mt-1`} value={draft.sortOrder} onChange={(event) => update("sortOrder", event.target.value)} /></label>
              <label className="text-xs font-semibold text-neutral-500">Category<input className={`${inputClass} mt-1`} value={draft.category} onChange={(event) => update("category", event.target.value)} list="template-category-options" /></label>
              <label className="text-xs font-semibold text-neutral-500">Primary category ID<input className={`${inputClass} mt-1`} value={draft.primaryCategoryId} onChange={(event) => update("primaryCategoryId", event.target.value)} /></label>
              <label className="text-xs font-semibold text-neutral-500 lg:col-span-2">Default music<select className={`${inputClass} mt-1`} value={draft.defaultMusicId} onChange={(event) => update("defaultMusicId", event.target.value)}><option value="">No default music</option>{musicTracks.filter((track) => !track.isCustomUrl).map((track) => <option key={track.id} value={track.id}>{track.title}</option>)}</select></label>
              <label className="text-xs font-semibold text-neutral-500 sm:col-span-2 lg:col-span-4">Description<textarea rows={3} className={`${inputClass} mt-1 resize-y`} value={draft.desc} onChange={(event) => update("desc", event.target.value)} /></label>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#32113A]"><input type="checkbox" checked={draft.isActive} onChange={(event) => update("isActive", event.target.checked)} className="h-4 w-4 accent-[#B31571]" />Active in creator</label>
            </div>
          </section>

          <section className="border-t border-[#EADCE3] pt-6">
            <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Classification tags</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[["contentTypes", "Content types"], ["occasions", "Occasions"], ["ceremonies", "Ceremonies"], ["cultures", "Cultures"], ["styles", "Styles"], ["themes", "Themes"]].map(([key, label]) => <label key={key} className="text-xs font-semibold text-neutral-500">{label}<input className={`${inputClass} mt-1`} value={draft.facets[key] || ""} onChange={(event) => setDraft((current) => ({ ...current, facets: { ...current.facets, [key]: event.target.value } }))} placeholder={key === "cultures" ? "us, indian, muslim, universal" : "Comma separated"} /></label>)}</div>
          </section>

          <section className="border-t border-[#EADCE3] pt-6">
            <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Visual identity</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold text-neutral-500">Background color<div className="mt-1 flex gap-2"><input type="color" value={draft.bg} onChange={(event) => update("bg", event.target.value)} className="h-10 w-12 rounded-lg border border-[#E2D4DB] bg-white p-1" /><input className={inputClass} value={draft.bg} onChange={(event) => update("bg", event.target.value)} /></div></label>
              <label className="text-xs font-semibold text-neutral-500">Text color<div className="mt-1 flex gap-2"><input type="color" value={draft.text} onChange={(event) => update("text", event.target.value)} className="h-10 w-12 rounded-lg border border-[#E2D4DB] bg-white p-1" /><input className={inputClass} value={draft.text} onChange={(event) => update("text", event.target.value)} /></div></label>
              <label className="text-xs font-semibold text-neutral-500 lg:col-span-2">Font family<input className={`${inputClass} mt-1`} value={draft.font} onChange={(event) => update("font", event.target.value)} /></label>
              <label className="text-xs font-semibold text-neutral-500 sm:col-span-2 lg:col-span-4">Color swatches<input className={`${inputClass} mt-1`} value={draft.swatch} onChange={(event) => update("swatch", event.target.value)} placeholder="#741E35, #D6B56D, #FFF4D6" /></label>
            </div>
          </section>

          <section className="border-t border-[#EADCE3] pt-6">
            <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Encoding quality</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="text-xs font-semibold text-neutral-500">x264 preset<select className={`${inputClass} mt-1`} value={draft.qualityPreset} onChange={(event) => update("qualityPreset", event.target.value)}><option value="">Server default</option>{["veryfast", "faster", "fast", "medium", "slow", "slower"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
              <label className="text-xs font-semibold text-neutral-500">Video CRF<input type="number" min="0" max="51" className={`${inputClass} mt-1`} value={draft.qualityCrf} onChange={(event) => update("qualityCrf", event.target.value)} placeholder="18" /></label>
              <label className="text-xs font-semibold text-neutral-500">Frame JPEG quality<input type="number" min="0" max="100" className={`${inputClass} mt-1`} value={draft.jpegQuality} onChange={(event) => update("jpegQuality", event.target.value)} placeholder="90" /></label>
            </div>
          </section>

          <section className="grid gap-5 border-t border-[#EADCE3] pt-6 lg:grid-cols-2">
            <label className="text-xs font-semibold text-neutral-500">Screen definitions <span className="font-normal">(advanced JSON)</span><textarea rows={14} spellCheck={false} className={`${inputClass} mt-1 resize-y font-mono text-xs`} value={draft.screensJson} onChange={(event) => update("screensJson", event.target.value)} /></label>
            <label className="text-xs font-semibold text-neutral-500">Render settings <span className="font-normal">(advanced JSON)</span><textarea rows={14} spellCheck={false} className={`${inputClass} mt-1 resize-y font-mono text-xs`} value={draft.settingsJson} onChange={(event) => update("settingsJson", event.target.value)} /></label>
          </section>

          <div className="sticky bottom-0 flex justify-end gap-3 border-t border-[#EADCE3] bg-[#FFFDFC]/95 py-4 backdrop-blur"><button type="button" onClick={onClose} className="rounded-full border border-[#DDBFCC] px-5 py-2.5 text-sm font-semibold text-[#8D1B63]">Cancel</button><button type="submit" disabled={saving} className="rounded-full bg-[#32113A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#52184D] disabled:opacity-60">{saving ? "Saving all fields…" : "Save template"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AdminTemplateAssetManager({ template, credential, onClose }) {
  const [data, setData] = useState(null);
  const [file, setFile] = useState(null);
  const [name, setName] = useState("");
  const [tags, setTags] = useState("");
  const [layer, setLayer] = useState("background");
  const [selectorMode, setSelectorMode] = useState("all");
  const [screenIds, setScreenIds] = useState([]);
  const [animationPreset, setAnimationPreset] = useState("none");
  const [opacity, setOpacity] = useState(1);
  const [zIndex, setZIndex] = useState(10);
  const [fit, setFit] = useState("cover");
  const [positionX, setPositionX] = useState(50);
  const [positionY, setPositionY] = useState(50);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [blendMode, setBlendMode] = useState("normal");
  const [uploading, setUploading] = useState(false);
  const [savingClassification, setSavingClassification] = useState(false);
  const [primaryCategoryId, setPrimaryCategoryId] = useState(template.primaryCategoryId || "");
  const [facetDraft, setFacetDraft] = useState(() => Object.fromEntries(["contentTypes", "occasions", "ceremonies", "cultures", "styles", "themes"].map((key) => [key, (template.facets?.[key] || []).join(", ")])));
  const [qualityPreset, setQualityPreset] = useState(template.qualityProfile?.x264Preset || "");
  const [qualityCrf, setQualityCrf] = useState(template.qualityProfile?.crf ?? "");
  const [jpegQuality, setJpegQuality] = useState(template.qualityProfile?.jpegQuality ?? "");
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    setData(null);
    axios.get(`${API}/admin/templates/${template.id}/assets`, authHeader)
      .then((response) => setData(response.data))
      .catch((error) => { setData({ template, assets: [], placements: [] }); toast.error(error?.response?.data?.detail || "Failed to load template assets"); });
  }, [authHeader, template]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setPrimaryCategoryId(template.primaryCategoryId || "");
    setFacetDraft(Object.fromEntries(["contentTypes", "occasions", "ceremonies", "cultures", "styles", "themes"].map((key) => [key, (template.facets?.[key] || []).join(", ")])));
    setQualityPreset(template.qualityProfile?.x264Preset || "");
    setQualityCrf(template.qualityProfile?.crf ?? "");
    setJpegQuality(template.qualityProfile?.jpegQuality ?? "");
  }, [template]);

  const toggleScreen = (screenId) => setScreenIds((current) => current.includes(screenId) ? current.filter((id) => id !== screenId) : [...current, screenId]);

  const uploadAndAssign = async (event) => {
    event.preventDefault();
    if (!file) return toast.error("Choose an image or video asset");
    if (["selected", "all-except"].includes(selectorMode) && !screenIds.length) return toast.error("Choose at least one screen");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("name", name.trim() || file.name);
      form.append("tags", tags);
      form.append("status", "published");
      const uploaded = await axios.post(`${API}/admin/template-assets`, form, { headers: { Authorization: `Bearer ${credential}` } });
      await axios.post(`${API}/admin/templates/${template.id}/asset-placements`, {
        assetId: uploaded.data.id,
        layer,
        screenSelector: { mode: selectorMode, screenIds: ["selected", "all-except"].includes(selectorMode) ? screenIds : [] },
        zIndex: Number(zIndex) || 10,
        opacity: Number(opacity),
        blendMode,
        layout: { fit, positionX: Number(positionX), positionY: Number(positionY), scale: Number(scale), rotation: Number(rotation) },
        animation: { preset: animationPreset },
        behavior: layer === "background" ? "replace" : "stack",
      }, authHeader);
      toast.success(`${uploaded.data.name} published and assigned`);
      setFile(null); setName(""); setTags(""); setScreenIds([]);
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to assign template asset");
    } finally { setUploading(false); }
  };

  const removePlacement = async (placement) => {
    if (!window.confirm("Remove this asset placement? The uploaded asset remains in the library.")) return;
    try {
      await axios.delete(`${API}/admin/template-asset-placements/${placement.id}`, authHeader);
      toast.success("Asset placement removed");
      load();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to remove placement"); }
  };

  const saveClassification = async () => {
    setSavingClassification(true);
    try {
      const facets = Object.fromEntries(Object.entries(facetDraft).map(([key, value]) => [key, String(value).split(",").map((item) => item.trim()).filter(Boolean)]));
      await axios.patch(`${API}/admin/templates/${template.id}`, {
        category: template.category,
        isActive: template.isActive !== false,
        sortOrder: Number(template.sortOrder) || 100,
        defaultMusicId: template.defaultMusicId || null,
        primaryCategoryId,
        facets,
        qualityProfile: {
          ...(template.qualityProfile || {}),
          ...(qualityPreset ? { x264Preset: qualityPreset } : {}),
          ...(qualityCrf !== "" ? { crf: Number(qualityCrf) } : {}),
          ...(jpegQuality !== "" ? { jpegQuality: Number(jpegQuality) } : {}),
        },
      }, authHeader);
      toast.success("Template classification and quality saved");
      load();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to save template classification"); }
    finally { setSavingClassification(false); }
  };

  const assetById = Object.fromEntries((data?.assets || []).map((asset) => [asset.id, asset]));
  const inputClass = "w-full rounded-xl border border-[#E2D4DB] bg-white px-3 py-2.5 text-sm text-[#32113A] outline-none focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]";
  const screens = data?.template?.screens || template.screens || [];

  return (
    <section className="mt-6 overflow-hidden rounded-3xl border border-[#DDBFCE] bg-white shadow-[0_18px_55px_rgba(81,25,62,0.09)]" data-testid="template-asset-manager">
      <div className="flex items-start justify-between gap-4 border-b border-[#F0DDE7] bg-[#FFF7FB] px-6 py-5">
        <div>
          <div className="section-label text-left text-[#9B256D]">Dynamic theme assets</div>
          <h2 className="mt-1 font-heading text-2xl font-extrabold text-[#32113A]">{template.name}</h2>
          <p className="mt-1 text-sm text-neutral-500">Assign backgrounds, foreground elements and overlays to all, grouped or selected screens.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full border border-[#E2CFD8] bg-white px-4 py-2 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Close</button>
      </div>

      <div className="border-b border-[#F0DDE7] p-6">
        <div className="mb-4 flex items-center justify-between"><div><h3 className="font-heading text-lg font-extrabold text-[#32113A]">Classification & render quality</h3><p className="mt-1 text-xs text-neutral-500">Comma-separated facets make one template discoverable across occasions, ceremonies, cultures, styles and themes.</p></div><button type="button" disabled={savingClassification} onClick={saveClassification} className="rounded-xl bg-[#32113A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">{savingClassification ? "Saving…" : "Save classification"}</button></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-neutral-500">Primary category ID<input value={primaryCategoryId} onChange={(event) => setPrimaryCategoryId(event.target.value)} className={`${inputClass} mt-1`} placeholder="wedding" /></label>
          {[["contentTypes", "Content types"], ["occasions", "Occasions"], ["ceremonies", "Ceremonies"], ["cultures", "Cultures"], ["styles", "Styles"], ["themes", "Themes"]].map(([key, label]) => <label key={key} className="text-xs font-semibold text-neutral-500">{label}<input value={facetDraft[key] || ""} onChange={(event) => setFacetDraft((current) => ({ ...current, [key]: event.target.value }))} className={`${inputClass} mt-1`} placeholder={key === "themes" ? "palace, floral" : key === "cultures" ? "hindu" : "invitation"} /></label>)}
          <label className="text-xs font-semibold text-neutral-500">Encoding preset<select value={qualityPreset} onChange={(event) => setQualityPreset(event.target.value)} className={`${inputClass} mt-1`}><option value="">Server default</option>{["veryfast", "faster", "fast", "medium", "slow", "slower"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="text-xs font-semibold text-neutral-500">Video CRF <span className="font-normal text-neutral-400">(lower = higher quality)</span><input type="number" min="0" max="51" value={qualityCrf} onChange={(event) => setQualityCrf(event.target.value)} className={`${inputClass} mt-1`} placeholder="18" /></label>
          <label className="text-xs font-semibold text-neutral-500">Frame JPEG quality<input type="number" min="0" max="100" value={jpegQuality} onChange={(event) => setJpegQuality(event.target.value)} className={`${inputClass} mt-1`} placeholder="90" /></label>
        </div>
      </div>

      <form onSubmit={uploadAndAssign} className="grid gap-4 border-b border-[#F0DDE7] p-6 lg:grid-cols-6">
        <label className="text-xs font-semibold text-neutral-500 lg:col-span-2">Asset file<input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml,video/webm,video/mp4" onChange={(event) => setFile(event.target.files?.[0] || null)} className={`${inputClass} mt-1 file:mr-3 file:rounded-full file:border-0 file:bg-[#F8EAF2] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#8D1B63]`} /></label>
        <label className="text-xs font-semibold text-neutral-500 lg:col-span-2">Asset name<input value={name} onChange={(event) => setName(event.target.value)} className={`${inputClass} mt-1`} placeholder="Gold petals" /></label>
        <label className="text-xs font-semibold text-neutral-500 lg:col-span-2">Search tags<input value={tags} onChange={(event) => setTags(event.target.value)} className={`${inputClass} mt-1`} placeholder="petals, gold, wedding" /></label>
        <label className="text-xs font-semibold text-neutral-500">Layer<select value={layer} onChange={(event) => setLayer(event.target.value)} className={`${inputClass} mt-1`}>{["base", "background", "midground", "foreground", "overlay", "watermark"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Apply to<select value={selectorMode} onChange={(event) => { setSelectorMode(event.target.value); setScreenIds([]); }} className={`${inputClass} mt-1`}>{[["all", "All screens"], ["first", "First screen"], ["center", "Center screens"], ["last", "Last screen"], ["selected", "Selected screens"], ["all-except", "All except"]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Animation<select value={animationPreset} onChange={(event) => setAnimationPreset(event.target.value)} className={`${inputClass} mt-1`}>{["none", "fade-in", "slow-zoom", "float-up", "slow-drift", "petal-fall", "rotate-slow"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Opacity<input type="number" min="0" max="1" step="0.05" value={opacity} onChange={(event) => setOpacity(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Z-index<input type="number" min="0" max="100" value={zIndex} onChange={(event) => setZIndex(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <div className="flex items-end"><button type="submit" disabled={uploading} className="w-full rounded-xl bg-[#32113A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#52184D] disabled:opacity-60">{uploading ? "Publishing…" : "Upload & assign"}</button></div>
        <label className="text-xs font-semibold text-neutral-500">Fit<select value={fit} onChange={(event) => setFit(event.target.value)} className={`${inputClass} mt-1`}><option value="cover">Cover</option><option value="contain">Contain</option><option value="fill">Fill</option><option value="none">Original size</option></select></label>
        <label className="text-xs font-semibold text-neutral-500">Position X (%)<input type="number" min="0" max="100" value={positionX} onChange={(event) => setPositionX(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Position Y (%)<input type="number" min="0" max="100" value={positionY} onChange={(event) => setPositionY(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Scale<input type="number" min="0.1" max="5" step="0.05" value={scale} onChange={(event) => setScale(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Rotation (°)<input type="number" min="-360" max="360" value={rotation} onChange={(event) => setRotation(event.target.value)} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Blend mode<select value={blendMode} onChange={(event) => setBlendMode(event.target.value)} className={`${inputClass} mt-1`}>{["normal", "multiply", "screen", "overlay", "soft-light", "lighten"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        {["selected", "all-except"].includes(selectorMode) && <fieldset className="rounded-2xl border border-[#EADCE3] bg-[#FFF9FC] p-4 lg:col-span-6"><legend className="px-2 text-xs font-semibold text-[#8D1B63]">Choose screens</legend><div className="flex flex-wrap gap-3">{screens.map((screen) => <label key={screen.id} className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#4E3541]"><input type="checkbox" checked={screenIds.includes(screen.id)} onChange={() => toggleScreen(screen.id)} className="accent-[#B31571]" />{screen.label} <span className="text-neutral-400">({screen.role})</span></label>)}</div></fieldset>}
      </form>

      <div className="p-6">
        <div className="mb-3 flex items-center justify-between"><h3 className="font-heading text-lg font-extrabold text-[#32113A]">Published placements</h3><span className="text-xs text-neutral-400">{data?.placements?.length || 0} assigned</span></div>
        {data === null ? <div className="rounded-2xl bg-[#FFF8FB] p-5 text-sm text-neutral-500">Loading asset placements…</div> : data.placements.length ? (
          <div className="overflow-x-auto rounded-2xl border border-[#F0DDE7]"><table className="w-full min-w-[850px] text-left text-xs"><thead className="bg-[#FFF8FB] uppercase tracking-[0.12em] text-neutral-400"><tr><th className="px-4 py-3">Asset</th><th className="px-4 py-3">Layer</th><th className="px-4 py-3">Screens</th><th className="px-4 py-3">Animation</th><th className="px-4 py-3">Opacity</th><th className="px-4 py-3">Order</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-[#F0DDE7]">{data.placements.map((placement) => { const asset = assetById[placement.assetId]; const selector = placement.screenSelector || {}; return <tr key={placement.id}><td className="px-4 py-3"><div className="font-semibold text-[#32113A]">{asset?.name || placement.assetId}</div><div className="text-[10px] text-neutral-400">{asset?.type} · {asset?.status}</div></td><td className="px-4 py-3 capitalize">{placement.layer}</td><td className="px-4 py-3"><span className="font-semibold capitalize text-[#8D1B63]">{selector.mode}</span>{selector.screenIds?.length ? <span className="ml-1 text-neutral-400">· {selector.screenIds.join(", ")}</span> : null}</td><td className="px-4 py-3">{placement.animation?.preset || "none"}</td><td className="px-4 py-3">{Math.round((placement.opacity ?? 1) * 100)}%</td><td className="px-4 py-3">z{placement.zIndex}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => removePlacement(placement)} className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50">Remove</button></td></tr>; })}</tbody></table></div>
        ) : <div className="rounded-2xl border border-dashed border-[#DFC8D3] bg-[#FFF9FC] p-6 text-center text-sm text-neutral-500">No dynamic assets yet. Existing hardcoded template visuals continue to render normally.</div>}
      </div>
    </section>
  );
}

function AdminTemplateAssetsPage() {
  const { credential } = useAuth();
  const [assets, setAssets] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [placements, setPlacements] = useState(null);
  const [upload, setUpload] = useState({ file: null, name: "", tags: "", status: "draft" });
  const [assignment, setAssignment] = useState({ assetId: "", layer: "background", mode: "all", screenIds: [], animation: "none", opacity: 1, zIndex: 10, fit: "cover" });
  const [busy, setBusy] = useState("");
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const applyAssets = (items) => {
    setAssets(items);
    setDrafts(Object.fromEntries(items.map((asset) => [asset.id, { name: asset.name, tags: (asset.tags || []).join(", "), status: asset.status }])));
  };

  const loadLibrary = useCallback(async () => {
    try {
      const [assetResponse, templateResponse] = await Promise.all([
        axios.get(`${API}/admin/template-assets`, authHeader),
        axios.get(`${API}/admin/templates`, authHeader),
      ]);
      applyAssets(assetResponse.data);
      setTemplates(templateResponse.data);
      setSelectedTemplateId((current) => current || templateResponse.data[0]?.id || "");
    } catch (error) { setAssets([]); toast.error(error?.response?.data?.detail || "Failed to load template assets"); }
  }, [authHeader]);
  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  const loadPlacements = useCallback(async () => {
    if (!selectedTemplateId) { setPlacements([]); return; }
    setPlacements(null);
    try {
      const response = await axios.get(`${API}/admin/templates/${selectedTemplateId}/assets`, authHeader);
      setPlacements(response.data.placements || []);
    } catch (error) { setPlacements([]); toast.error(error?.response?.data?.detail || "Failed to load assignments"); }
  }, [authHeader, selectedTemplateId]);
  useEffect(() => { loadPlacements(); setAssignment((current) => ({ ...current, screenIds: [] })); }, [loadPlacements]);

  const uploadAsset = async (event) => {
    event.preventDefault();
    if (!upload.file) return toast.error("Choose an asset file");
    setBusy("upload");
    try {
      const form = new FormData();
      form.append("file", upload.file); form.append("name", upload.name); form.append("tags", upload.tags); form.append("status", upload.status);
      const response = await axios.post(`${API}/admin/template-assets`, form, { headers: { Authorization: `Bearer ${credential}` } });
      toast.success(`${response.data.name} uploaded`);
      setUpload({ file: null, name: "", tags: "", status: "draft" });
      await loadLibrary();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to upload asset"); }
    finally { setBusy(""); }
  };

  const saveAsset = async (assetId) => {
    setBusy(`asset:${assetId}`);
    try {
      const draft = drafts[assetId];
      const response = await axios.patch(`${API}/admin/template-assets/${assetId}`, { name: draft.name, tags: draft.tags.split(",").map((item) => item.trim()).filter(Boolean), status: draft.status }, authHeader);
      applyAssets(assets.map((asset) => asset.id === assetId ? response.data : asset));
      toast.success("Asset updated");
      await loadPlacements();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to update asset"); }
    finally { setBusy(""); }
  };

  const deleteAsset = async (asset) => {
    if (!window.confirm(`Delete "${asset.name}" permanently? Assigned assets must be unassigned first.`)) return;
    setBusy(`asset:${asset.id}`);
    try {
      await axios.delete(`${API}/admin/template-assets/${asset.id}`, authHeader);
      applyAssets(assets.filter((item) => item.id !== asset.id));
      toast.success("Asset deleted");
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to delete asset"); }
    finally { setBusy(""); }
  };

  const toggleAssignmentScreen = (screenId) => setAssignment((current) => ({ ...current, screenIds: current.screenIds.includes(screenId) ? current.screenIds.filter((id) => id !== screenId) : [...current.screenIds, screenId] }));
  const assignAsset = async (event) => {
    event.preventDefault();
    if (!selectedTemplateId || !assignment.assetId) return toast.error("Choose a template and asset");
    if (["selected", "all-except"].includes(assignment.mode) && !assignment.screenIds.length) return toast.error("Choose at least one screen");
    setBusy("assignment");
    try {
      await axios.post(`${API}/admin/templates/${selectedTemplateId}/asset-placements`, {
        assetId: assignment.assetId,
        layer: assignment.layer,
        screenSelector: { mode: assignment.mode, screenIds: assignment.screenIds },
        animation: { preset: assignment.animation },
        opacity: Number(assignment.opacity),
        zIndex: Number(assignment.zIndex),
        layout: { fit: assignment.fit, positionX: 50, positionY: 50, scale: 1, rotation: 0 },
        behavior: assignment.layer === "background" ? "replace" : "stack",
      }, authHeader);
      toast.success("Asset assigned to template");
      await loadPlacements();
    } catch (error) { toast.error(error?.response?.data?.detail || "Failed to assign asset"); }
    finally { setBusy(""); }
  };

  const removeAssignment = async (placement) => {
    if (!window.confirm("Remove this assignment? The asset will stay in the library.")) return;
    try { await axios.delete(`${API}/admin/template-asset-placements/${placement.id}`, authHeader); toast.success("Assignment removed"); await loadPlacements(); }
    catch (error) { toast.error(error?.response?.data?.detail || "Failed to remove assignment"); }
  };

  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId);
  const screens = selectedTemplate?.screens || [];
  const assetById = Object.fromEntries((assets || []).map((asset) => [asset.id, asset]));
  const inputClass = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2.5 text-sm text-[#32113A] outline-none focus:border-[#B4405F] focus:ring-2 focus:ring-[#F1D7E5]";

  return <AdminPageFrame eyebrow="Template assets" title="Template asset library" description="Upload reusable images and video overlays, manage their publishing lifecycle, and assign them to template screens and visual layers.">
    <form onSubmit={uploadAsset} className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6 shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Upload asset</h2><p className="mt-1 text-sm text-neutral-500">JPEG, PNG, WebP, SVG, WebM or MP4 · maximum 75 MB.</p></div><span className="text-xs font-semibold text-[#8D1B63]">{assets?.length || 0} assets</span></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-neutral-500">File<input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml,video/webm,video/mp4" onChange={(event) => setUpload((current) => ({ ...current, file: event.target.files?.[0] || null }))} className={`${inputClass} mt-1 file:mr-2 file:rounded-full file:border-0 file:bg-[#F8EAF2] file:px-3 file:py-1 file:text-xs file:text-[#8D1B63]`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Name<input value={upload.name} onChange={(event) => setUpload((current) => ({ ...current, name: event.target.value }))} className={`${inputClass} mt-1`} placeholder="Gold petals" /></label>
        <label className="text-xs font-semibold text-neutral-500">Tags<input value={upload.tags} onChange={(event) => setUpload((current) => ({ ...current, tags: event.target.value }))} className={`${inputClass} mt-1`} placeholder="wedding, gold, overlay" /></label>
        <label className="text-xs font-semibold text-neutral-500">Status<select value={upload.status} onChange={(event) => setUpload((current) => ({ ...current, status: event.target.value }))} className={`${inputClass} mt-1`}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
      </div>
      <button type="submit" disabled={busy === "upload"} className="mt-4 rounded-full bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy === "upload" ? "Uploading…" : "Upload asset"}</button>
    </form>

    <section className="mt-6 overflow-hidden rounded-3xl border border-[#ECD5E2] bg-white shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
      <div className="border-b border-[#F0DDE7] bg-[#FFF8FB] px-6 py-4"><h2 className="font-heading text-xl font-extrabold text-[#32113A]">Reusable asset library</h2></div>
      {assets === null ? <div className="p-8 text-sm text-neutral-500">Loading assets…</div> : assets.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="text-[10px] uppercase tracking-[0.13em] text-neutral-400"><tr><th className="px-5 py-3">Preview</th><th className="px-5 py-3">Name</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Tags</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Size</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-[#F0DDE7]">{assets.map((asset) => <tr key={asset.id}><td className="px-5 py-4">{asset.type === "video" ? <video muted src={`${BACKEND_URL}${asset.url}`} className="h-14 w-14 rounded-xl bg-neutral-900 object-cover" /> : <img src={`${BACKEND_URL}${asset.url}`} alt="" className="h-14 w-14 rounded-xl border border-black/10 bg-[#FFF8FB] object-cover" />}</td><td className="px-5 py-4"><input value={drafts[asset.id]?.name || ""} onChange={(event) => setDrafts((current) => ({ ...current, [asset.id]: { ...current[asset.id], name: event.target.value } }))} className={inputClass} /><div className="mt-1 font-mono text-[9px] text-neutral-400">{asset.id}</div></td><td className="px-5 py-4 capitalize text-neutral-600">{asset.type}<div className="text-[10px] text-neutral-400">{asset.mimeType}</div></td><td className="px-5 py-4"><input value={drafts[asset.id]?.tags || ""} onChange={(event) => setDrafts((current) => ({ ...current, [asset.id]: { ...current[asset.id], tags: event.target.value } }))} className={inputClass} /></td><td className="px-5 py-4"><select value={drafts[asset.id]?.status || "draft"} onChange={(event) => setDrafts((current) => ({ ...current, [asset.id]: { ...current[asset.id], status: event.target.value } }))} className={inputClass}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></td><td className="px-5 py-4 text-xs text-neutral-500">{asset.fileSize ? `${(asset.fileSize / 1024 / 1024).toFixed(2)} MB` : "—"}</td><td className="px-5 py-4"><div className="flex justify-end gap-2"><button type="button" onClick={() => saveAsset(asset.id)} disabled={busy === `asset:${asset.id}`} className="rounded-full bg-[#32113A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">Save</button><button type="button" onClick={() => deleteAsset(asset)} disabled={busy === `asset:${asset.id}`} className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button></div></td></tr>)}</tbody></table></div> : <div className="p-8 text-sm text-neutral-500">No assets yet. Upload the first reusable theme asset above.</div>}
    </section>

    <section className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6 shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
      <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Assign asset to template</h2>
      <form onSubmit={assignAsset} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-neutral-500">Template<select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)} className={`${inputClass} mt-1`}>{templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Asset<select value={assignment.assetId} onChange={(event) => setAssignment((current) => ({ ...current, assetId: event.target.value }))} className={`${inputClass} mt-1`}><option value="">Choose asset</option>{(assets || []).map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · {asset.status}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Layer<select value={assignment.layer} onChange={(event) => setAssignment((current) => ({ ...current, layer: event.target.value }))} className={`${inputClass} mt-1`}>{["base", "background", "midground", "foreground", "overlay", "watermark"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Screens<select value={assignment.mode} onChange={(event) => setAssignment((current) => ({ ...current, mode: event.target.value, screenIds: [] }))} className={`${inputClass} mt-1`}>{[["all", "All screens"], ["first", "First screen"], ["center", "Center screens"], ["last", "Last screen"], ["selected", "Selected screens"], ["all-except", "All except"]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Animation<select value={assignment.animation} onChange={(event) => setAssignment((current) => ({ ...current, animation: event.target.value }))} className={`${inputClass} mt-1`}>{["none", "fade-in", "slow-zoom", "float-up", "slow-drift", "petal-fall", "rotate-slow"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="text-xs font-semibold text-neutral-500">Fit<select value={assignment.fit} onChange={(event) => setAssignment((current) => ({ ...current, fit: event.target.value }))} className={`${inputClass} mt-1`}><option value="cover">Cover</option><option value="contain">Contain</option><option value="fill">Fill</option><option value="none">Original</option></select></label>
        <label className="text-xs font-semibold text-neutral-500">Opacity<input type="number" min="0" max="1" step="0.05" value={assignment.opacity} onChange={(event) => setAssignment((current) => ({ ...current, opacity: event.target.value }))} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs font-semibold text-neutral-500">Z-index<input type="number" min="0" max="100" value={assignment.zIndex} onChange={(event) => setAssignment((current) => ({ ...current, zIndex: event.target.value }))} className={`${inputClass} mt-1`} /></label>
        {["selected", "all-except"].includes(assignment.mode) && <fieldset className="rounded-2xl border border-[#EADCE3] bg-[#FFF9FC] p-4 sm:col-span-2 lg:col-span-4"><legend className="px-2 text-xs font-semibold text-[#8D1B63]">Choose screens</legend><div className="flex flex-wrap gap-2">{screens.map((screen) => <label key={screen.id} className="rounded-full bg-white px-3 py-2 text-xs font-semibold"><input type="checkbox" checked={assignment.screenIds.includes(screen.id)} onChange={() => toggleAssignmentScreen(screen.id)} className="mr-2 accent-[#B31571]" />{screen.label}</label>)}</div></fieldset>}
        <div className="sm:col-span-2 lg:col-span-4"><button type="submit" disabled={busy === "assignment"} className="rounded-full bg-[#B31571] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy === "assignment" ? "Assigning…" : "Create assignment"}</button></div>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-[#F0DDE7]">{placements === null ? <div className="p-5 text-sm text-neutral-500">Loading assignments…</div> : <table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#FFF8FB] uppercase tracking-[0.12em] text-neutral-400"><tr><th className="px-4 py-3">Asset</th><th className="px-4 py-3">Layer</th><th className="px-4 py-3">Screen rule</th><th className="px-4 py-3">Animation</th><th className="px-4 py-3">Version</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-[#F0DDE7]">{placements.map((placement) => <tr key={placement.id}><td className="px-4 py-3 font-semibold text-[#32113A]">{assetById[placement.assetId]?.name || placement.assetId}</td><td className="px-4 py-3 capitalize">{placement.layer}</td><td className="px-4 py-3 capitalize">{placement.screenSelector?.mode}{placement.screenSelector?.screenIds?.length ? ` · ${placement.screenSelector.screenIds.join(", ")}` : ""}</td><td className="px-4 py-3">{placement.animation?.preset || "none"}</td><td className="px-4 py-3">v{placement.templateVersion}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => removeAssignment(placement)} className="rounded-full border border-red-200 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50">Remove</button></td></tr>)}{!placements.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-neutral-400">No assets assigned to this template.</td></tr>}</tbody></table>}</div>
    </section>
  </AdminPageFrame>;
}

function AdminMusicPage() {
  const { user, credential } = useAuth();
  const [templates, setTemplates] = useState([]);
  const [musicTracks, setMusicTracks] = useState([]);
  const [musicUpload, setMusicUpload] = useState({ file: null, title: "", mood: "", credit: "", duration: 30, categories: "", templateId: "" });
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [savingMusicId, setSavingMusicId] = useState("");
  const [loading, setLoading] = useState(false);

  const loadMusic = useCallback(async () => {
    if (!credential || !isAdminUser(user)) return;
    setLoading(true);
    try {
      const [templatesResponse, musicResponse] = await Promise.all([
        axios.get(`${API}/admin/templates`, { headers: { Authorization: `Bearer ${credential}` } }),
        axios.get(`${API}/music`),
      ]);
      setTemplates(templatesResponse.data);
      setMusicTracks(musicResponse.data);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to load music library");
    } finally {
      setLoading(false);
    }
  }, [credential, user]);

  useEffect(() => { loadMusic(); }, [loadMusic]);

  const uploadMusic = async (event) => {
    event.preventDefault();
    if (!musicUpload.file || !musicUpload.title.trim()) {
      toast.error("Choose an MP3 file and enter a title");
      return;
    }
    setUploadingMusic(true);
    try {
      const form = new FormData();
      form.append("file", musicUpload.file);
      form.append("title", musicUpload.title);
      form.append("mood", musicUpload.mood);
      form.append("credit", musicUpload.credit);
      form.append("duration", String(musicUpload.duration || 30));
      form.append("categories", musicUpload.categories);
      form.append("templateId", musicUpload.templateId);
      await axios.post(`${API}/admin/music`, form, {
        headers: { Authorization: `Bearer ${credential}` },
      });
      toast.success(musicUpload.templateId ? "Music uploaded and assigned to the template" : "Music uploaded");
      setMusicUpload({ file: null, title: "", mood: "", credit: "", duration: 30, categories: "", templateId: "" });
      await loadMusic();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to upload music");
    } finally {
      setUploadingMusic(false);
    }
  };

  const saveMusicCategories = async (track) => {
    const categories = String(track.categories || "").split(",").map((item) => item.trim()).filter(Boolean);
    if (!categories.length) {
      toast.error("Add at least one category");
      return;
    }
    setSavingMusicId(track.id);
    try {
      const response = await axios.patch(`${API}/admin/music/${track.id}`, { categories }, { headers: { Authorization: `Bearer ${credential}` } });
      setMusicTracks((current) => current.map((item) => item.id === track.id ? response.data : item));
      toast.success(`${track.title} categories saved`);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save music categories");
    } finally {
      setSavingMusicId("");
    }
  };

  if (!isAdminUser(user)) return <NotFoundPage />;

  return <AdminPageFrame eyebrow="Music" title="Music library" description="Upload tracks, assign template soundtracks, manage categories, and preview songs.">
    <div className="mt-6 flex justify-end"><button type="button" onClick={loadMusic} disabled={loading} className="rounded-full border border-[#D8B7CB] bg-white px-5 py-2.5 text-sm font-semibold text-[#32113A] disabled:opacity-60">{loading ? "Loading…" : "Refresh music"}</button></div>
    <form onSubmit={uploadMusic} className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6 shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
      <div className="section-label text-left text-[#9B256D]">Music library</div>
      <h2 className="mt-2 font-heading text-2xl font-extrabold text-[#32113A]">Upload MP3 and assign it</h2>
      <p className="mt-1 text-sm text-neutral-500">The uploaded track will be available in the creator and can become a template’s default soundtrack.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <input type="file" accept="audio/mpeg,.mp3" onChange={(event) => setMusicUpload((current) => ({ ...current, file: event.target.files?.[0] || null }))} className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] file:mr-3 file:rounded-full file:border-0 file:bg-[#F8EAF2] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#8D1B63]" />
        <input value={musicUpload.title} onChange={(event) => setMusicUpload((current) => ({ ...current, title: event.target.value }))} placeholder="Track title" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
        <input value={musicUpload.mood} onChange={(event) => setMusicUpload((current) => ({ ...current, mood: event.target.value }))} placeholder="Mood (e.g. Cinematic · Warm)" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
        <input value={musicUpload.credit} onChange={(event) => setMusicUpload((current) => ({ ...current, credit: event.target.value }))} placeholder="Credit / artist" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
        <input type="number" min="1" max="900" value={musicUpload.duration} onChange={(event) => setMusicUpload((current) => ({ ...current, duration: event.target.value }))} placeholder="Duration (seconds)" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
        <input value={musicUpload.categories} onChange={(event) => setMusicUpload((current) => ({ ...current, categories: event.target.value }))} placeholder="Categories: Wedding, Birthday" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
        <select value={musicUpload.templateId} onChange={(event) => setMusicUpload((current) => ({ ...current, templateId: event.target.value }))} className="rounded-xl border border-black/10 bg-[#FFFCFD] px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]">
          <option value="">Do not assign yet</option>
          {templates.map((template) => <option key={template.id} value={template.id}>Assign to {template.name}</option>)}
        </select>
      </div>
      <button type="submit" disabled={uploadingMusic} className="mt-4 rounded-full bg-[#32113A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#52184D] disabled:cursor-not-allowed disabled:opacity-60">{uploadingMusic ? "Uploading..." : "Upload MP3"}</button>
    </form>

    <div className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6 shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
      <div className="section-label text-left text-[#9B256D]">Existing songs</div>
      <div className="mt-4 space-y-3">
        {musicTracks.map((track) => (
          <div key={track.id} className="grid gap-3 rounded-2xl border border-[#F0DDE7] bg-[#FFFDFD] p-4 lg:grid-cols-[1.2fr_1fr_auto] lg:items-center">
            <div><div className="font-semibold text-[#32113A]">{track.title}</div><div className="text-xs text-neutral-500">{track.mood} · {track.credit}</div>{track.url && !track.isCustomUrl ? <audio controls preload="none" src={`${BACKEND_URL}${track.url}`} aria-label={`Preview ${track.title}`} className="mt-3 w-full max-w-sm" /> : <div className="mt-2 text-xs text-neutral-400">No audio file to preview</div>}</div>
            <input value={musicCategoryList(track.categories).join(", ")} onChange={(event) => setMusicTracks((current) => current.map((item) => item.id === track.id ? { ...item, categories: event.target.value } : item))} placeholder="Wedding, Engagement" className="rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#B22176]" />
            <button type="button" onClick={() => saveMusicCategories(track)} disabled={savingMusicId === track.id} className="rounded-full bg-[#F8EAF2] px-4 py-2 text-sm font-semibold text-[#8D1B63] transition hover:bg-[#F1D7E5] disabled:opacity-60">{savingMusicId === track.id ? "Saving..." : "Save categories"}</button>
          </div>
        ))}
        {!loading && musicTracks.length === 0 && <p className="text-sm text-neutral-500">No tracks found.</p>}
      </div>
    </div>

  </AdminPageFrame>;
}

function AdminTemplatesPage() {
  const { user, credential } = useAuth();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [musicTracks, setMusicTracks] = useState([]);
  const [assetTemplateId, setAssetTemplateId] = useState("");
  const [editingTemplate, setEditingTemplate] = useState(null);

  const loadTemplates = useCallback(async () => {
    if (!credential || !isAdminUser(user)) return;
    setLoading(true);
    try {
      const [templatesResponse, musicResponse] = await Promise.all([
        axios.get(`${API}/admin/templates`, { headers: { Authorization: `Bearer ${credential}` } }),
        axios.get(`${API}/music`),
      ]);
      setTemplates(templatesResponse.data);
      setMusicTracks(musicResponse.data);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to load template mappings");
    } finally {
      setLoading(false);
    }
  }, [credential, user]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  if (!isAdminUser(user)) {
    return <NotFoundPage />;
  }

  const updateLocalTemplate = (templateId, field, value) => {
    setTemplates((current) =>
      current.map((template) =>
        template.id === templateId ? { ...template, [field]: value } : template,
      ),
    );
  };

  const saveTemplate = async (template) => {
    setSavingId(template.id);
    try {
      const response = await axios.patch(
        `${API}/admin/templates/${template.id}`,
        {
          category: template.category,
          isActive: template.isActive,
          sortOrder: Number(template.sortOrder) || 100,
          defaultMusicId: template.defaultMusicId || null,
        },
        {
          headers: { Authorization: `Bearer ${credential}` },
        },
      );
      setTemplates((current) =>
        current.map((item) => (item.id === template.id ? response.data : item)),
      );
      toast.success(`${template.name} mapping saved`);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save template mapping");
    } finally {
      setSavingId("");
    }
  };

  const categories = [...new Set(templates.map((template) => template.category || "Wedding"))].sort();
  const activeTemplateCount = templates.filter((template) => template.isActive !== false).length;
  const totalTemplateRenders = templates.reduce((sum, template) => sum + Number(template.renderCount || 0), 0);
  const templatesWithMusic = templates.filter((template) => Boolean(template.defaultMusicId)).length;

  return (
    <MarketingLayout>
      <main className="px-6 py-12 lg:px-10 lg:py-16">
        <section className="mx-auto max-w-[1600px]">
          <AdminTabs />
          <div className="flex flex-col justify-between gap-5 rounded-[2rem] border border-[#ECD5E2] bg-[#FFF7FB] p-7 sm:p-9 lg:flex-row lg:items-end">
            <div>
              <div className="section-label text-left text-[#9B256D]">Admin · Templates</div>
              <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">
                Manage template library.
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-600">
                Review each template’s visual identity, usage, duration and image limits, then manage its category, default soundtrack, ordering and availability.
              </p>
            </div>
            <button
              type="button"
              onClick={loadTemplates}
              disabled={!credential || loading}
              className="inline-flex w-fit items-center justify-center rounded-full border border-[#D8B7CB] bg-white px-5 py-3 text-sm font-semibold text-[#32113A] transition hover:bg-[#FFF0F8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Loading..." : "Refresh mappings"}
            </button>
          </div>

          {!user || !credential ? (
            <div className="mt-6 rounded-3xl border border-[#ECD5E2] bg-white p-6 shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
              <div className="section-label text-left text-[#9B256D]">Login required</div>
              <h2 className="mt-2 font-heading text-2xl font-extrabold text-[#32113A]">Sign in to manage template mappings.</h2>
              <p className="mb-4 mt-2 text-sm leading-6 text-neutral-500">
                Admin actions use your Google login. Set `ADMIN_EMAILS` on the backend to restrict access to specific email addresses.
              </p>
              <GoogleSignInButton className="min-h-[40px]" text="continue_with" />
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <div className="rounded-2xl border border-[#ECD5E2] bg-white p-5">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">Templates</div>
                  <div className="mt-2 font-heading text-3xl font-extrabold text-[#32113A]">{templates.length}</div>
                </div>
                <div className="rounded-2xl border border-[#ECD5E2] bg-white p-5">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">Active</div>
                  <div className="mt-2 font-heading text-3xl font-extrabold text-[#32113A]">{activeTemplateCount}</div>
                </div>
                <div className="rounded-2xl border border-[#ECD5E2] bg-white p-5">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">Total renders</div>
                  <div className="mt-2 font-heading text-3xl font-extrabold text-[#32113A]">{totalTemplateRenders}</div>
                </div>
                <div className="rounded-2xl border border-[#ECD5E2] bg-white p-5">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">Music assigned</div>
                  <div className="mt-2 font-heading text-3xl font-extrabold text-[#32113A]">{templatesWithMusic}<span className="ml-1 text-base text-neutral-400">/{templates.length}</span></div>
                </div>
                <div className="rounded-2xl border border-[#ECD5E2] bg-white p-5 sm:col-span-2 xl:col-span-1">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-400">Categories</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(categories.length ? categories : ["Wedding"]).map((category) => (
                      <span key={category} className="rounded-full bg-[#FFF3F8] px-3 py-1 text-xs font-semibold text-[#8D1B63]">
                        {category}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 overflow-hidden rounded-3xl border border-[#ECD5E2] bg-white shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
                <div className="flex flex-col justify-between gap-2 border-b border-[#F0DDE7] bg-[#FFF8FB] px-5 py-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="section-label text-left text-[#9B256D]">Template inventory</div>
                    <p className="mt-1 text-xs text-neutral-500">Scroll horizontally to review all configuration and performance columns.</p>
                  </div>
                  <span className="text-xs font-semibold text-[#8D1B63]">{templates.length} records</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1580px] table-fixed text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-[#FFF8FB] text-[10px] font-bold uppercase tracking-[0.13em] text-neutral-500">
                      <tr className="border-b border-[#F0DDE7]">
                        <th className="w-[230px] px-4 py-3">Template</th>
                        <th className="w-[130px] px-4 py-3">Style</th>
                        <th className="w-[200px] px-4 py-3">Tags</th>
                        <th className="w-[150px] px-4 py-3">Category</th>
                        <th className="w-[210px] px-4 py-3">Default music</th>
                        <th className="w-[125px] px-4 py-3">Durations</th>
                        <th className="w-[105px] px-4 py-3">Image limit</th>
                        <th className="w-[95px] px-4 py-3">Captions</th>
                        <th className="w-[90px] px-4 py-3">Renders</th>
                        <th className="w-[85px] px-4 py-3">Sort</th>
                        <th className="w-[100px] px-4 py-3">Status</th>
                        <th className="w-[225px] px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0DDE7]">
                      {templates.map((templateItem) => {
                        const settings = templateItem.settings || {};
                        const durations = settings.durations || (templateItem.duration ? [templateItem.duration] : []);
                        const maxImages = settings.maxImages || templateItem.maxImages || "—";
                        const facetTags = [...new Set(Object.values(templateItem.facets || {}).flat().filter(Boolean))];
                        return (
                          <tr key={templateItem.id} className="align-middle transition-colors hover:bg-[#FFFBFD]">
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-black/10 text-lg italic shadow-sm" style={{ backgroundColor: templateItem.bg, color: templateItem.text, fontFamily: templateItem.font }}>{templateItem.name.slice(0, 1)}</span>
                                <div className="min-w-0">
                                  <div className="truncate font-heading text-base font-extrabold text-[#32113A]">{templateItem.name}</div>
                                  <div className="mt-0.5 truncate font-mono text-[10px] text-neutral-400">{templateItem.id}</div>
                                  <div className="mt-2 flex gap-1">{(templateItem.swatch || []).slice(0, 4).map((color) => <span key={color} className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: color }} />)}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4"><span className="text-xs font-medium text-[#5E4651]">{templateItem.style || "Standard"}</span></td>
                            <td className="px-4 py-4"><div className="flex max-h-[4.5rem] flex-wrap gap-1 overflow-hidden">{facetTags.length ? facetTags.map((tag) => <span key={tag} className="rounded-full border border-[#E7D3DD] bg-[#FFF7FB] px-2 py-1 text-[9px] font-semibold capitalize text-[#7E294F]">{String(tag).replace(/-/g, " ")}</span>) : <span className="text-xs text-neutral-400">—</span>}</div></td>
                            <td className="px-4 py-4">
                              <input value={templateItem.category || ""} onChange={(event) => updateLocalTemplate(templateItem.id, "category", event.target.value)} list="template-category-options" className="w-full rounded-lg border border-black/10 bg-[#FFFCFD] px-2.5 py-2 text-xs text-[#32113A] outline-none focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]" placeholder="Wedding" />
                            </td>
                            <td className="px-4 py-4">
                              <select value={templateItem.defaultMusicId || ""} onChange={(event) => updateLocalTemplate(templateItem.id, "defaultMusicId", event.target.value || null)} className="w-full rounded-lg border border-black/10 bg-[#FFFCFD] px-2.5 py-2 text-xs text-[#32113A] outline-none focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]">
                                <option value="">No default music</option>
                                {musicTracks.filter((track) => !track.isCustomUrl).map((track) => <option key={track.id} value={track.id}>{track.title}</option>)}
                              </select>
                            </td>
                            <td className="px-4 py-4"><div className="flex flex-wrap gap-1">{durations.length ? durations.map((seconds) => <span key={seconds} className="rounded-md bg-[#F6EEF2] px-2 py-1 text-[10px] font-semibold text-[#7E294F]">{seconds}s</span>) : <span className="text-neutral-400">—</span>}</div></td>
                            <td className="px-4 py-4"><strong className="text-[#32113A]">{maxImages}</strong><span className="ml-1 text-xs text-neutral-400">photos</span></td>
                            <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${settings.captionPerImage ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{settings.captionPerImage ? "Per image" : "No"}</span></td>
                            <td className="px-4 py-4"><div className="font-heading text-lg font-extrabold text-[#32113A]">{Number(templateItem.renderCount || 0)}</div><div className="text-[10px] text-neutral-400">created</div></td>
                            <td className="px-4 py-4"><input type="number" value={templateItem.sortOrder} onChange={(event) => updateLocalTemplate(templateItem.id, "sortOrder", event.target.value)} className="w-full rounded-lg border border-black/10 bg-[#FFFCFD] px-2 py-2 text-xs text-[#32113A] outline-none focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]" /></td>
                            <td className="px-4 py-4"><label className="inline-flex items-center gap-2 text-xs font-semibold text-[#32113A]"><input type="checkbox" checked={templateItem.isActive !== false} onChange={(event) => updateLocalTemplate(templateItem.id, "isActive", event.target.checked)} className="h-4 w-4 accent-[#B31571]" /><span className={templateItem.isActive !== false ? "text-emerald-700" : "text-neutral-400"}>{templateItem.isActive !== false ? "Active" : "Hidden"}</span></label></td>
                            <td className="px-4 py-4"><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTemplate(templateItem)} className="rounded-full border border-[#DDBFCC] bg-white px-3 py-2 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Edit</button><button type="button" onClick={() => setAssetTemplateId(templateItem.id)} className="rounded-full border border-[#DDBFCC] bg-white px-3 py-2 text-xs font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Assets</button><button type="button" onClick={() => saveTemplate(templateItem)} disabled={savingId === templateItem.id} className="inline-flex items-center justify-center rounded-full bg-[#32113A] px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#52184D] disabled:cursor-not-allowed disabled:opacity-60">{savingId === templateItem.id ? "Saving..." : "Save"}</button></div></td>
                          </tr>
                        );
                      })}
                      {!loading && templates.length === 0 && <tr><td colSpan={12} className="px-5 py-10 text-center text-sm text-neutral-500">No templates found. Restart the backend once to seed the default templates.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              {assetTemplateId && templates.find((item) => item.id === assetTemplateId) && <AdminTemplateAssetManager template={templates.find((item) => item.id === assetTemplateId)} credential={credential} onClose={() => setAssetTemplateId("")} />}
              <AdminEditTemplateModal template={editingTemplate} credential={credential} musicTracks={musicTracks} onClose={() => setEditingTemplate(null)} onSaved={(updated) => setTemplates((current) => current.map((item) => item.id === updated.id ? updated : item))} />
              <datalist id="template-category-options">
                {[...new Set(["Wedding", "Engagement", "Birthday", "Anniversary", "Reception", ...categories])].map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </>
          )}
        </section>
      </main>
    </MarketingLayout>
  );
}

export {
  AdminDashboardPage,
  AdminTemplatesPage,
  AdminMusicPage,
  AdminTemplateAssetsPage,
  AdminCategoryFormsPage,
  AdminTemplateSettingsPage,
  AdminCreditPacksPage,
  AdminUsersPage,
  AdminApiClientsPage,
  AdminRendersPage,
  AdminErrorLogsPage,
  AdminSettingsPage,
  AdminAudiencesPage,
  AdminAIPage,
};
