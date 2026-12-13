// Everything about one template on one screen: list on the left, tabs on the right.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Plus, Search, Trash2 } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { API, BACKEND_URL, useAuth } from "@/App";
import AdminShell from "./AdminShell";
import { creditCost, effectiveCost, moneyFor, ratePack, withSettingDefaults } from "./pricingUtils";

const TABS = [["pricing", "Limits & pricing"], ["overview", "Overview & music"], ["assets", "Assets"], ["demo", "Demo video"], ["json", "Advanced JSON"]];
const input = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#C80A76]";
const card = "rounded-2xl border border-[#ECD5E2] bg-white p-4 sm:p-5";

const draftFromSettings = (settings) => {
  const s = withSettingDefaults(settings);
  return {
    raw: s,
    maxImages: s.maxImages,
    maxSlides: s.maxSlides,
    durations: [...s.durations].map(Number).sort((a, b) => a - b),
    captionPerImage: Boolean(s.captionPerImage),
    imagesPerDuration: { ...(s.imagesPerDuration || {}) },
    prices: { ...(s.pricing?.byDuration || {}) },
    customMusicFallbackUrl: s.customMusicFallbackUrl || "",
  };
};

const draftFromTemplate = (t) => ({
  ...draftFromSettings(t.settings),
  category: t.category || "",
  isActive: t.isActive !== false,
  sortOrder: t.sortOrder ?? 100,
  defaultMusicId: t.defaultMusicId || "",
});

const buildSettings = (d) => {
  const pick = (source) => Object.fromEntries(d.durations
    .map((sec) => [String(sec), source[String(sec)]])
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => [k, Number(v)]));
  return {
    ...d.raw,
    maxImages: Number(d.maxImages),
    maxSlides: Number(d.maxSlides),
    durations: d.durations,
    captionPerImage: d.captionPerImage,
    imagesPerDuration: pick(d.imagesPerDuration),
    pricing: { ...(d.raw.pricing || {}), default: Number(d.raw.pricing?.default || 0), byDuration: pick(d.prices) },
    customMusicFallbackUrl: d.customMusicFallbackUrl.trim(),
  };
};

const META_KEYS = ["category", "isActive", "sortOrder", "defaultMusicId"];
const metaChanged = (a, b) => META_KEYS.some((k) => String(a[k]) !== String(b[k]));
const settingsChanged = (a, b) => JSON.stringify(buildSettings(a)) !== JSON.stringify(buildSettings(b));

function describeChanges(base, d, tracks) {
  const out = [];
  const trackName = (id) => tracks.find((m) => m.id === id)?.title || "none";
  const before = buildSettings(base);
  const after = buildSettings(d);
  new Set([...base.durations, ...d.durations]).forEach((sec) => {
    if (!d.durations.includes(sec)) return out.push(`${sec}s removed`);
    if (!base.durations.includes(sec)) return out.push(`${sec}s added`);
    const [a, b] = [creditCost(before, sec), creditCost(after, sec)];
    if (a !== b) out.push(`${sec}s credits ${a} → ${b}`);
    const [x, y] = [before.imagesPerDuration[sec] ?? "default", after.imagesPerDuration[sec] ?? "default"];
    if (x !== y) out.push(`${sec}s max photos ${x} → ${y}`);
  });
  if (before.maxImages !== after.maxImages) out.push(`max photos ${before.maxImages} → ${after.maxImages}`);
  if (before.maxSlides !== after.maxSlides) out.push(`max slides ${before.maxSlides} → ${after.maxSlides}`);
  if (before.captionPerImage !== after.captionPerImage) out.push(`photo captions ${after.captionPerImage ? "on" : "off"}`);
  if (before.customMusicFallbackUrl !== after.customMusicFallbackUrl) out.push("fallback music URL");
  if (base.category !== d.category) out.push(`category → ${d.category}`);
  if (base.isActive !== d.isActive) out.push(d.isActive ? "set live" : "hidden from users");
  if (String(base.sortOrder) !== String(d.sortOrder)) out.push(`sort order ${d.sortOrder}`);
  if (base.defaultMusicId !== d.defaultMusicId) out.push(`music → ${trackName(d.defaultMusicId)}`);
  if (!out.length && settingsChanged(base, d)) out.push("advanced settings");
  return out;
}

function Thumb({ t, className }) {
  return <span className={`grid shrink-0 place-items-center rounded-lg border border-black/10 italic ${className}`} style={{ backgroundColor: t.bg, color: t.text, fontFamily: t.font }}>{t.name.slice(0, 1)}</span>;
}

function PricingTab({ d, update, rate }) {
  const [newLength, setNewLength] = useState("");
  const addLength = () => {
    const sec = Number(newLength);
    if (!Number.isInteger(sec) || sec < 5 || sec > 60) return toast.error("Length must be between 5 and 60 seconds");
    if (d.durations.includes(sec)) return toast.error(`${sec}s is already listed`);
    update({ durations: [...d.durations, sec].sort((a, b) => a - b) });
    setNewLength("");
  };
  const defaultCost = Number(d.raw.pricing?.default || 0);
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <section className={`${card} xl:col-span-2`}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Video lengths & pricing</h3>
        <p className="mt-0.5 text-xs text-neutral-500">What users can pick and what each length costs. A length left at 0 uses the default price of 2 credits a second (10s = 20, 20s = 40, 30s = 60). {rate ? `Money is shown at the ${rate.name} pack rate.` : "Add an active credit pack to see money values."}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[10px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
              <tr className="border-b border-[#F3E6EE]"><th className="py-2 pr-2 sm:pr-3">Length</th><th className="py-2 pr-2 sm:pr-3">Max photos</th><th className="py-2 pr-2 sm:pr-3">Credits</th><th className="py-2 pr-2 sm:pr-3">User pays</th><th /></tr>
            </thead>
            <tbody>
              {d.durations.map((sec) => {
                const own = d.prices[String(sec)];
                const cost = effectiveCost(own === undefined || own === "" ? defaultCost : Number(own), sec);
                return (
                  <tr key={sec} className="border-b border-[#F7EEF3]">
                    <td className="py-2 pr-2 sm:pr-3"><span className="rounded-lg bg-[#F7EEF3] px-2.5 py-1.5 text-xs font-bold text-[#32113A]">{sec}s</span></td>
                    <td className="py-2 pr-2 sm:pr-3"><input aria-label={`Max photos for ${sec} seconds`} type="number" min={1} max={Number(d.maxImages) || 12} className={`${input} !w-16 sm:!w-20`} placeholder={String(d.maxImages)} value={d.imagesPerDuration[String(sec)] ?? ""} onChange={(e) => update({ imagesPerDuration: { ...d.imagesPerDuration, [sec]: e.target.value } })} /></td>
                    <td className="py-2 pr-2 sm:pr-3"><input aria-label={`Credits for ${sec} seconds`} type="number" min={0} step={1} className={`${input} !w-16 sm:!w-20`} placeholder={String(cost)} value={own ?? ""} onChange={(e) => update({ prices: { ...d.prices, [sec]: e.target.value } })} /></td>
                    <td className="py-2 pr-2 sm:pr-3 text-xs font-semibold">{cost ? <span className="text-[#32113A]">{moneyFor(rate, cost) || `${cost} credits`}</span> : <span className="text-emerald-700">Free</span>}</td>
                    <td className="py-2 text-right"><button type="button" aria-label={`Remove ${sec} seconds`} disabled={d.durations.length === 1} onClick={() => update({ durations: d.durations.filter((x) => x !== sec) })} className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <input aria-label="New length in seconds" type="number" min={5} max={60} className={`${input} !w-32`} placeholder="Seconds" value={newLength} onChange={(e) => setNewLength(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addLength(); }} />
          <button type="button" onClick={addLength} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#C80A76]"><Plus className="h-4 w-4" />Add a length</button>
        </div>
      </section>
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Media rules</h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-neutral-500">Max photos<input type="number" min={1} max={12} className={`${input} mt-1`} value={d.maxImages} onChange={(e) => update({ maxImages: e.target.value })} /></label>
          <label className="text-xs font-semibold text-neutral-500">Max slides<input type="number" min={1} max={24} className={`${input} mt-1`} value={d.maxSlides} onChange={(e) => update({ maxSlides: e.target.value })} /></label>
        </div>
        <label className="mt-4 flex items-center justify-between gap-3 text-sm font-semibold text-[#32113A]"><span>Caption on each photo<span className="block text-xs font-normal text-neutral-500">Users type a line per photo</span></span><Switch className="data-[state=checked]:bg-[#C80A76]" checked={d.captionPerImage} onCheckedChange={(v) => update({ captionPerImage: v })} /></label>
      </section>
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Fallback music</h3>
        <p className="mt-0.5 text-xs text-neutral-500">Used when a user picks "My Music" but their link is missing or unreachable.</p>
        <input aria-label="Fallback music URL" className={`${input} mt-3`} placeholder="https://example.com/song.mp3" value={d.customMusicFallbackUrl} onChange={(e) => update({ customMusicFallbackUrl: e.target.value })} />
      </section>
    </div>
  );
}

function OverviewTab({ t, d, update, tracks, categories, onEditAll }) {
  const track = tracks.find((m) => m.id === d.defaultMusicId);
  const tags = [...new Set(Object.values(t.facets || {}).flat().filter(Boolean))];
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Availability</h3>
        <label className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold text-[#32113A]">Visible to users<Switch className="data-[state=checked]:bg-[#C80A76]" checked={d.isActive} onCheckedChange={(v) => update({ isActive: v })} /></label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-neutral-500">Category<input list="template-category-options" className={`${input} mt-1`} value={d.category} onChange={(e) => update({ category: e.target.value })} /></label>
          <label className="text-xs font-semibold text-neutral-500">Sort order<input type="number" className={`${input} mt-1`} value={d.sortOrder} onChange={(e) => update({ sortOrder: e.target.value })} /></label>
        </div>
        <datalist id="template-category-options">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      </section>
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Default music</h3>
        <select aria-label="Default music" className={`${input} mt-3`} value={d.defaultMusicId} onChange={(e) => update({ defaultMusicId: e.target.value })}>
          <option value="">No default music</option>
          {tracks.filter((m) => !m.isCustomUrl).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
        {track && <p className="mt-2 text-xs text-neutral-500">Selected: {track.title}</p>}
        <Link to="/admin/music" className="mt-3 inline-block text-sm font-semibold text-[#C80A76]">Manage music library →</Link>
      </section>
      <section className={`${card} xl:col-span-2`}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Details</h3>
        <p className="mt-1 text-sm text-neutral-600">{t.desc || "No description."}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">{tags.map((tag) => <span key={tag} className="rounded-full border border-[#E7D3DD] bg-[#FFF7FB] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#7E294F]">{String(tag).replace(/-/g, " ")}</span>)}</div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" onClick={onEditAll} className="rounded-xl border border-[#DDBFCC] px-4 py-2 text-sm font-semibold text-[#8D1B63] hover:bg-[#FFF0F7]">Edit name, tags, colours & screens</button>
          <Link to="/admin/audiences" className="text-sm font-semibold text-[#C80A76]">Audience defaults →</Link>
          <Link to="/admin/categories" className="text-sm font-semibold text-[#C80A76]">Category form fields →</Link>
        </div>
      </section>
    </div>
  );
}

function JsonTab({ d, onApply }) {
  const current = JSON.stringify(buildSettings(d), null, 2);
  const [text, setText] = useState(current);
  const apply = () => {
    let parsed;
    try { parsed = JSON.parse(text); } catch { return toast.error("Invalid JSON"); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return toast.error("Settings must be a JSON object");
    if (parsed.durations !== undefined && !Array.isArray(parsed.durations)) return toast.error("durations must be a list");
    onApply(draftFromSettings(parsed));
    toast.info("JSON applied. Press Save changes to keep it.");
  };
  return (
    <section className={card}>
      <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Render settings (JSON)</h3>
      <textarea aria-label="Render settings JSON" rows={18} spellCheck={false} className={`${input} mt-3 font-mono text-xs`} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" onClick={apply} className="mt-2 rounded-xl bg-[#32113A] px-4 py-2 text-sm font-semibold text-white">Apply JSON</button>
    </section>
  );
}

// Demo video shown on the public site (home hero, create flow) for this template.
// Saves immediately — it is not part of the Save bar's draft.
function DemoTab({ t, auth, onChange }) {
  const [file, setFile] = useState(null);
  const [poster, setPoster] = useState(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const demo = t.demo;
  const href = (u) => (u && u.startsWith("/") ? `${BACKEND_URL}${u}` : u);

  const save = async () => {
    if (!file && !url.trim()) return toast.error("Choose a video file or paste a video URL");
    const form = new FormData();
    if (file) { form.append("file", file); if (poster) form.append("poster", poster); } else form.append("videoUrl", url.trim());
    setBusy(true);
    try {
      const r = await axios.post(`${API}/admin/templates/${t.id}/demo`, form, auth);
      onChange(r.data);
      setFile(null); setPoster(null); setUrl("");
      toast.success("Demo video saved — live on the public site");
    } catch (e) { toast.error(e?.response?.data?.detail || "Could not save the demo video"); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm("Remove this demo video? The built-in preview (if any) will be used again.")) return;
    setBusy(true);
    try { onChange((await axios.delete(`${API}/admin/templates/${t.id}/demo`, auth)).data); toast.success("Demo video removed"); }
    catch (e) { toast.error(e?.response?.data?.detail || "Could not remove the demo video"); } finally { setBusy(false); }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">Current demo</h3>
        {demo ? (
          <>
            <video key={demo.video} src={href(demo.video)} poster={href(demo.poster)} controls muted playsInline className="mt-3 aspect-[9/16] w-full rounded-xl bg-[#32113A] object-cover" />
            <p className="mt-2 text-xs text-neutral-500">{demo.source === "url" ? "Linked URL" : "Uploaded file"}{demo.poster ? "" : " · no poster image"}</p>
            <button type="button" onClick={remove} disabled={busy} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"><Trash2 className="h-4 w-4" />Remove</button>
          </>
        ) : <p className="mt-3 text-sm text-neutral-600">None assigned. The public site uses the built-in preview for this template, if it has one.</p>}
      </section>
      <section className={card}>
        <h3 className="font-heading text-lg font-extrabold text-[#32113A]">{demo ? "Replace demo video" : "Assign a demo video"}</h3>
        <p className="mt-1 text-sm text-neutral-600">Shown on the home page hero, the create flow's "Sample video" and the public landing pages that feature this template. Use a portrait 9:16 clip, ideally 15–30 s and under 8 MB. Search engines still see the built-in preview in the page source; visitors see yours.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-neutral-500">Video file (.webm or .mp4, max 40 MB)<input type="file" accept=".webm,.mp4,video/webm,video/mp4" onChange={(e) => { setFile(e.target.files?.[0] || null); if (e.target.files?.[0]) setUrl(""); }} className={`${input} mt-1`} /></label>
          <label className="text-xs font-semibold text-neutral-500">Poster image (optional, .webp/.jpg/.png)<input type="file" accept=".webp,.jpg,.jpeg,.png,image/*" disabled={!file} onChange={(e) => setPoster(e.target.files?.[0] || null)} className={`${input} mt-1 disabled:opacity-50`} /></label>
        </div>
        <p className="mt-1 text-[11px] text-neutral-500">No poster? One is taken from the video automatically when the server has ffmpeg.</p>
        <div className="my-3 text-center text-xs font-semibold uppercase tracking-[0.14em] text-neutral-400">or</div>
        <label className="text-xs font-semibold text-neutral-500">Link an existing video (https:// or /api/… — e.g. a render's URL from Video activity)<input value={url} disabled={Boolean(file)} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className={`${input} mt-1 disabled:opacity-50`} /></label>
        <button type="button" onClick={save} disabled={busy || (!file && !url.trim())} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Check className="h-4 w-4" />{busy ? "Saving…" : "Save demo video"}</button>
      </section>
    </div>
  );
}

export default function TemplateStudio({ EditModal, AssetManager }) {
  const { credential } = useAuth();
  const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);
  const [templates, setTemplates] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [packs, setPacks] = useState([]);
  const [drafts, setDrafts] = useState({}); // only templates with edits
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [tab, setTab] = useState("pricing");
  const [editing, setEditing] = useState(null);
  const [params, setParams] = useSearchParams();

  const load = useCallback(() => {
    axios.get(`${API}/admin/templates`, auth).then((r) => setTemplates(r.data)).catch((e) => { setTemplates([]); toast.error(e?.response?.data?.detail || "Failed to load templates"); });
    axios.get(`${API}/music`).then((r) => setTracks(r.data)).catch(() => {});
    axios.get(`${API}/admin/credit-packs`, auth).then((r) => setPacks(r.data)).catch(() => {});
  }, [auth]);
  useEffect(() => { load(); }, [load]);

  const list = templates || [];
  const categories = [...new Set(list.map((t) => t.category))].sort();
  const visible = list.filter((t) => (!category || t.category === category) && `${t.name} ${t.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  const selectedId = params.get("t");
  // Desktop always shows a template; on mobile the list shows until one is tapped.
  const t = list.find((x) => x.id === selectedId) || list[0];
  const base = t ? draftFromTemplate(t) : null;
  const d = t ? drafts[t.id] || base : null;
  const changes = t && drafts[t.id] ? describeChanges(base, d, tracks) : [];
  const isDirty = (x) => drafts[x.id] && (metaChanged(draftFromTemplate(x), drafts[x.id]) || settingsChanged(draftFromTemplate(x), drafts[x.id]));
  const anyDirty = list.some(isDirty);
  const rate = ratePack(packs);

  const update = (patch) => setDrafts((all) => ({ ...all, [t.id]: { ...(all[t.id] || base), ...patch } }));
  const discard = (id) => setDrafts((all) => { const next = { ...all }; delete next[id]; return next; });
  const replaceTemplate = (updated) => setTemplates((all) => all.map((x) => (x.id === updated.id ? updated : x)));

  const save = async () => {
    const settings = buildSettings(d);
    if (!(settings.maxImages >= 1 && settings.maxImages <= 12)) return toast.error("Max photos must be between 1 and 12");
    if (!(settings.maxSlides >= 1 && settings.maxSlides <= 24)) return toast.error("Max slides must be between 1 and 24");
    if (!d.category.trim()) return toast.error("Category is required");
    if (settings.customMusicFallbackUrl && !settings.customMusicFallbackUrl.startsWith("https://")) return toast.error("Fallback music URL must start with https://");
    setSaving(true);
    try {
      if (settingsChanged(base, d)) {
        const r = await axios.patch(`${API}/admin/templates/${t.id}/settings`, { settings }, auth);
        replaceTemplate(r.data);
      }
      if (metaChanged(base, d)) {
        const r = await axios.patch(`${API}/admin/templates/${t.id}`, { category: d.category.trim(), isActive: d.isActive, sortOrder: Number(d.sortOrder) || 100, defaultMusicId: d.defaultMusicId || null }, auth);
        replaceTemplate(r.data);
      }
      discard(t.id);
      toast.success(`${t.name} saved`);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to save template");
    } finally { setSaving(false); }
  };

  const select = (id) => { setParams({ t: id }); window.scrollTo(0, 0); };

  return (
    <AdminShell crumb={t && selectedId ? `Templates › ${t.name}` : "Templates"} dirty={anyDirty}>
      {templates === null ? <div className={card}>Loading templates…</div> : !t ? <div className={card}>No templates found. Restart the backend once to seed the default templates.</div> : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className={`${selectedId ? "hidden lg:flex" : "flex"} flex-col overflow-hidden rounded-2xl border border-[#ECD5E2] bg-white lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-6rem)]`}>
            <div className="space-y-2.5 p-3">
              <h1 className="font-heading text-xl font-extrabold text-[#32113A]">Templates</h1>
              <label className="flex items-center gap-2 rounded-xl border border-[#ECD5E2] px-3 py-2"><Search className="h-4 w-4 text-neutral-400" /><input aria-label="Search templates" className="w-full bg-transparent text-sm outline-none" placeholder={`Search ${list.length} templates`} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
              <div className="flex flex-wrap gap-1.5">
                {["", ...categories].map((c) => <button type="button" key={c || "all"} onClick={() => setCategory(c)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${category === c ? "border-[#32113A] bg-[#32113A] text-white" : "border-[#ECD5E2] text-[#5B4559]"}`}>{c || "All"} {c ? list.filter((x) => x.category === c).length : list.length}</button>)}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {visible.map((x) => (
                <button type="button" key={x.id} onClick={() => select(x.id)} className={`flex w-full items-center gap-3 border-t border-[#F7EEF3] px-3 py-2.5 text-left ${x.id === t.id ? "lg:bg-[#FFF0F7] lg:shadow-[inset_3px_0_0_#C80A76]" : "hover:bg-[#FFFBFD]"}`}>
                  <Thumb t={x} className="h-11 w-9 text-lg" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#32113A]">{x.name}</span><span className="block truncate text-[11px] text-neutral-500">{x.category} · {x.renderCount || 0} renders</span></span>
                  <span className="text-right text-[11px] font-semibold">
                    {isDirty(x) ? <span className="text-[#E66B24]">Unsaved</span> : <span className={x.isActive !== false ? "text-emerald-700" : "text-neutral-400"}>{x.isActive !== false ? "Live" : "Hidden"}</span>}
                  </span>
                </button>
              ))}
              {!visible.length && <p className="p-4 text-sm text-neutral-500">No templates match.</p>}
            </div>
          </aside>

          <div className={`${selectedId ? "block" : "hidden lg:block"} min-w-0`}>
            <button type="button" onClick={() => setParams({})} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[#8D1B63] lg:hidden"><ArrowLeft className="h-4 w-4" />All templates</button>
            <div className="flex items-center gap-4">
              <Thumb t={t} className="h-20 w-16 text-2xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-heading text-3xl font-extrabold text-[#32113A]">{t.name}</h2><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.isActive !== false ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{t.isActive !== false ? "Live" : "Hidden"}</span></div>
                <div className="mt-1 text-xs text-neutral-500">{t.category} · {t.style || "Standard"} · {t.renderCount || 0} renders · <span className="font-mono">{t.id}</span></div>
              </div>
            </div>
            <div className="mt-4 flex gap-1 overflow-x-auto border-b border-[#ECD5E2]" role="tablist">
              {TABS.map(([id, label]) => <button type="button" role="tab" aria-selected={tab === id} key={id} onClick={() => setTab(id)} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === id ? "border-[#C80A76] text-[#32113A]" : "border-transparent text-neutral-500"}`}>{label}</button>)}
            </div>
            <div className="mt-4">
              {tab === "pricing" && <PricingTab key={t.id} d={d} update={update} rate={rate} />}
              {tab === "overview" && <OverviewTab t={t} d={d} update={update} tracks={tracks} categories={categories} onEditAll={() => { if (!isDirty(t) || window.confirm("Saving in the full editor replaces your unsaved changes. Continue?")) setEditing(t); }} />}
              {tab === "assets" && <div className="[&>section]:mt-0"><AssetManager key={t.id} template={t} credential={credential} onClose={() => setTab("pricing")} /></div>}
              {tab === "demo" && <DemoTab key={t.id} t={t} auth={auth} onChange={replaceTemplate} />}
              {tab === "json" && <JsonTab key={`${t.id}-${JSON.stringify(buildSettings(d))}`} d={d} onApply={update} />}
            </div>
            {isDirty(t) && (
              <div className="sticky bottom-20 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#1E0B24] px-4 py-3 text-sm text-white shadow-2xl lg:bottom-4">
                <span className="h-2 w-2 rounded-full bg-[#E66B24]" />
                <span className="min-w-0 flex-1"><b>{changes.length} unsaved {changes.length === 1 ? "change" : "changes"}</b> <span className="text-[#BFA9C3]">· {changes.join(" · ")}</span></span>
                <button type="button" onClick={() => discard(t.id)} disabled={saving} className="rounded-xl border border-white/20 px-4 py-2 font-semibold">Discard</button>
                <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-4 py-2 font-semibold disabled:opacity-60"><Check className="h-4 w-4" />{saving ? "Saving…" : "Save changes"}</button>
              </div>
            )}
          </div>
        </div>
      )}
      <EditModal template={editing} credential={credential} musicTracks={tracks} onClose={() => setEditing(null)} onSaved={(updated) => { replaceTemplate(updated); discard(updated.id); }} />
    </AdminShell>
  );
}
