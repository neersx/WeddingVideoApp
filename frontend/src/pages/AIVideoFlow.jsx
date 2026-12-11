// "Make it with AI": the couple types their details, the AI director (backend
// /api/ai-videos) picks the look, music and wording, and the regular renderer
// makes the video.
//
// Two modes:
//   Quick (30s) – names, date, venue, optional photo. First one free, then
//                 credits. Rendered with a watermark; downloading or sharing
//                 needs an unlock (a clean copy, no second AI call).
//   Full (≤45s) – couple, culture/country, every event with optional photos.
//                 Paid up front (charged when the video is ready).
//
// Phones get short steps; wide screens get one page with a sticky cost panel.
// Shares building blocks with the template flow in CreateFlow.jsx.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Download, ImagePlus, Loader2, Lock, Plus, Share2, Sparkles, Unlock, X, Zap, Clapperboard, Cloud } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreditTopUpModal } from "@/components/CreditTopUpModal";
import { API, BACKEND_URL, GoogleSignInButton, MarketingLayout, executeRecaptcha, isTokenExpired, useAuth } from "@/App";
import { AUDIENCE, Field, FreeUsedNote, FreeWatermarkOption, Optional, PhotoRoleTags, PrimaryButton, SectionTitle, downloadVideoFile, formatDate, inputClass, track, useIsDesktop } from "@/pages/CreateFlow";

// ───────────────────────────── configuration ─────────────────────────────

const DEFAULT_COUNTRY = { us: "United States", indian: "India", muslim: "" }[AUDIENCE] || "";
const COUNTRIES = ["United States", "India", "Pakistan", "Bangladesh", "United Kingdom", "Canada", "Australia", "United Arab Emirates", "Saudi Arabia", "Qatar", "Malaysia", "Indonesia", "Singapore", "Nepal", "Sri Lanka", "South Africa", "Mexico", "Ireland", "New Zealand", "Germany", "France"];
const CULTURES = ["Hindu", "Sikh", "Muslim", "Christian", "Jewish", "Jain", "Punjabi", "Gujarati", "Tamil", "Telugu", "Bengali", "Marathi", "Interfaith", "Civil / non-religious"];
// Latin-script languages only: the video fonts don't cover other scripts yet.
const LANGUAGES = ["English", "Spanish", "French", "Portuguese", "German", "Italian"];

const PRESETS = {
  indian: ["Haldi", "Mehndi", "Sangeet", "Wedding", "Reception"],
  muslim: ["Mehndi", "Nikah", "Walima", "Reception"],
  us: ["Welcome party", "Rehearsal dinner", "Ceremony", "Reception"],
  other: ["Mehndi", "Ceremony", "Reception", "Nikah"],
};
const BACKGROUNDS = {
  haldi: "Haldi turmeric", mehndi: "Mehndi henna", sangeet: "Sangeet drums", reception: "Reception table",
  mandap: "Marigold mandap", nikah: "Nikah dais", chapel: "Wedding chapel", chuppah: "Garden chuppah",
  phulkari: "Punjabi phulkari", sikh: "Sikh wedding textiles", garden: "Floral garden",
  "daylight-gurdwara": "Daylight gurdwara", "midnight-palace": "Evening palace",
};
const MAX_TOTAL_EVENTS = 4;
const MAX_COUPLE_PHOTOS = 4;
const NOTE_MAX = 200;
const FULL_STEPS = ["couple", "culture", "events", "review"];
const FULL_COPY = {
  couple: { title: "The couple", hint: "Names and a few photos (optional)." },
  culture: { title: "Culture & country", hint: "Helps AI choose the look and the words." },
  events: { title: "Your events", hint: "Add each one. Photos are optional." },
  review: { title: "Review", hint: "AI picks the look and music. Names and dates stay exactly as typed." },
};

// ───────────────────────────── helpers ─────────────────────────────

const authHeaders = (credential) => ({ headers: { Authorization: `Bearer ${credential}` } });
const errorText = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  return (typeof detail === "string" ? detail : detail?.message) || fallback;
};
const shortDate = (iso) => {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};
const shortTime = (hhmm) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (Number.isNaN(h) || hhmm === "") return "";
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")} ${suffix}` : `${hour} ${suffix}`;
};
const audienceFor = (country, culture) => {
  const c = `${culture}`.toLowerCase();
  const k = `${country}`.toLowerCase();
  if (/muslim|islam|nikah/.test(c)) return "muslim";
  if (/hindu|sikh|jain|punjabi|gujarati|tamil|telugu|bengali|marathi/.test(c) || k === "india") return "indian";
  if (/pakistan|bangladesh|emirates|saudi|qatar|malaysia|indonesia/.test(k)) return "muslim";
  if (/united states|usa/.test(k)) return "us";
  return AUDIENCE || "other";
};
let eventSeq = 0;
const newEvent = (name = "") => ({ key: `e${(eventSeq += 1)}`, name, date: "", time: "", venue: "", imageUrl: "" });

async function uploadPhoto(file) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await axios.post(`${API}/upload`, form);
  return data.url;
}

// ───────────────────────────── state ─────────────────────────────

function useAIVideo() {
  const { user, credential, signOut } = useAuth();
  const [params, setParams] = useSearchParams();
  const mode = ["quick", "full"].includes(params.get("mode")) ? params.get("mode") : null;
  const setMode = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set("mode", value); else next.delete("mode");
    setParams(next, { replace: false });
    window.scrollTo({ top: 0 });
  };
  const [step, setStep] = useState(0);

  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [culture, setCulture] = useState("");
  const [language, setLanguage] = useState("English");
  const [partnerOne, setPartnerOne] = useState("");
  const [partnerTwo, setPartnerTwo] = useState("");
  const [date, setDate] = useState("");
  const [venue, setVenue] = useState("");
  const [photos, setPhotos] = useState([]);
  const [photoRoles, setPhotoRoles] = useState({});
  const [events, setEvents] = useState(() => [{ ...newEvent("Wedding"), isMain: true }]);
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(null); // "couple" | event key

  const [pricing, setPricing] = useState(null);
  const [quote, setQuote] = useState(null);
  const [names, setNames] = useState({ templates: {}, music: {} });

  // phase: form → planning (AI thinking) → rendering → done
  const [phase, setPhase] = useState("form");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null); // {jobId, plan, plannedBy, locked, unlockCredits}
  const [video, setVideo] = useState(null); // {id, url, canSave, savedUrl, locked}
  const [unlocking, setUnlocking] = useState(false);

  const [loginOpen, setLoginOpen] = useState(false);
  const [topUp, setTopUp] = useState(null); // {required, then: "create" | "unlock"}
  const [humanPass, setHumanPass] = useState(null);
  const pollRef = useRef(null);
  const pendingRef = useRef(null); // action to resume after sign-in / top-up

  const signedIn = Boolean(user && credential && !isTokenExpired(credential));
  const balance = quote?.balance ?? null;
  const quickCost = Number(quote?.quickCost ?? pricing?.quickCredits ?? 60);
  const cost = mode === "full" ? Number(quote?.fullCost ?? pricing?.fullCredits ?? 100) : quickCost;
  // A locked (free, watermarked) quick video is unlocked for the quick price.
  const unlockCost = Number(result?.unlockCredits ?? quickCost);
  // Out of credits: a quick video can use the day's free watermarked video.
  const canFreePreview = mode === "quick" && signedIn && balance != null && balance < cost && quote?.freePreviewLeft !== false;
  const previewRef = useRef(false);
  const audience = audienceFor(country, culture);

  // ---- loading ----
  useEffect(() => {
    let cancelled = false;
    axios.get(`${API}/ai-videos/pricing`).then((r) => { if (!cancelled) setPricing(r.data); }).catch(() => { if (!cancelled) setPricing({ enabled: false }); });
    Promise.allSettled([axios.get(`${API}/templates`), axios.get(`${API}/music`)]).then(([t, m]) => {
      if (cancelled) return;
      setNames({
        templates: Object.fromEntries((t.status === "fulfilled" && Array.isArray(t.value.data) ? t.value.data : []).map((x) => [x.id, x.name])),
        music: Object.fromEntries((m.status === "fulfilled" && Array.isArray(m.value.data) ? m.value.data : []).map((x) => [x.id, x.title])),
      });
    });
    return () => { cancelled = true; };
  }, []);

  const refreshQuote = () => {
    if (!signedIn) { setQuote(null); return Promise.resolve(null); }
    return axios.get(`${API}/ai-videos/quote`, authHeaders(credential)).then((r) => { setQuote(r.data); return r.data; }).catch(() => null);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refreshQuote(); }, [signedIn, credential]);
  useEffect(() => () => clearInterval(pollRef.current), []);

  // ---- form helpers ----
  const addPhotos = async (files) => {
    const room = (mode === "quick" ? 1 : MAX_COUPLE_PHOTOS) - photos.length;
    const selected = Array.from(files).slice(0, Math.max(0, room));
    if (!selected.length) return;
    setUploading("couple");
    try {
      const urls = [];
      for (const file of selected) urls.push(await uploadPhoto(file));
      setPhotos((current) => [...current, ...urls]);
    } catch (error) {
      toast.error(errorText(error, "Upload failed. Please try another photo."));
    } finally {
      setUploading(null);
    }
  };
  const updateEvent = (key, patch) => setEvents((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  const addEvent = (name = "") => {
    const blank = events.find(e => !e.isMain && !e.name.trim());
    if (blank && name) { updateEvent(blank.key, { name }); return; }
    setEvents(list => list.length < MAX_TOTAL_EVENTS ? [...list, newEvent(name)] : list);
  };
  const removeEvent = key => setEvents(list => list.filter(e => e.isMain || e.key !== key));
  const setEventPhoto = async (key, file) => {
    if (!file) return;
    setUploading(key);
    try {
      updateEvent(key, { imageUrl: await uploadPhoto(file) });
    } catch (error) {
      toast.error(errorText(error, "Upload failed. Please try another photo."));
    } finally {
      setUploading(null);
    }
  };

  const filledEvents = useMemo(
    () => events.filter((e) => e.name.trim()).slice().sort((a, b) => Number(Boolean(b.isMain)) - Number(Boolean(a.isMain)) || (a.date || "9999").localeCompare(b.date || "9999")),
    [events],
  );
  const previewRequest = JSON.stringify({
    culture: culture.trim(), events: filledEvents.map(e => ({ name: e.name.trim(), venue: e.venue.trim(), time: shortTime(e.time) })),
  });
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (mode !== "full" || !JSON.parse(previewRequest).events.length) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.post(`${API}/ai-videos/event-backgrounds`, JSON.parse(previewRequest));
        if (active) setPreview({ request: previewRequest, styles: data });
      } catch {
        if (active) setPreview({ request: previewRequest, styles: [], unavailable: true });
      }
    }, 220);
    return () => { active = false; clearTimeout(timer); };
  }, [mode, previewRequest]);
  const backgroundsReady = preview?.request === previewRequest;
  const eventStyle = (event, index) => event.backgroundStyle || (backgroundsReady && preview.styles[index]) || "garden";
  const photoCount = photos.length + (mode === "full" ? filledEvents.filter((e) => e.imageUrl).length : 0);

  // ---- validation, in the order the person would fix things ----
  const problems = () => {
    if (!partnerOne.trim() || !partnerTwo.trim()) return { msg: "Add both names", step: 0 };
    if (mode === "quick") {
      if (!date) return { msg: "Pick the wedding date", step: 0 };
      return null;
    }
    if (!country.trim()) return { msg: "Add the country", step: 1 };
    if (!events[0].name.trim()) return { msg: "Enter the main wedding event name", step: 2 };
    if (filledEvents.some((e) => !e.date)) return { msg: "Add a date for each event", step: 2 };
    return null;
  };

  const ensureHumanPass = async () => {
    if (humanPass && humanPass.expiresAt > Date.now()) return humanPass.token;
    const recaptchaToken = await executeRecaptcha();
    const { data } = await axios.post(`${API}/verify-human`, { recaptchaToken });
    setHumanPass({ token: data.token, expiresAt: Date.now() + Math.max(0, Number(data.expiresIn || 0) - 60) * 1000 });
    return data.token;
  };

  const buildPayload = (humanToken) => {
    if (mode === "quick") {
      return {
        mode, country: country.trim(), culture: culture.trim(), language,
        partnerOne: partnerOne.trim(), partnerTwo: partnerTwo.trim(),
        eventDate: formatDate(date), venue: { name: venue.trim(), city: "" },
        photos: photos.slice(0, 1), events: [], note: "", humanToken,
        ...(previewRef.current ? { preview: true } : {}),
      };
    }
    const main = events[0];
    return {
      mode, country: country.trim(), culture: culture.trim(), language,
      partnerOne: partnerOne.trim(), partnerTwo: partnerTwo.trim(),
      eventDate: formatDate(main.date), venue: { name: main.venue.trim(), city: "" },
      photos: photos.slice(0, MAX_COUPLE_PHOTOS),
      photoRoles: Object.fromEntries(photos.filter((url) => photoRoles[url]).map((url) => [url, photoRoles[url]])),
      events: filledEvents.map((e, index) => ({ isMain: Boolean(e.isMain), backgroundStyle: eventStyle(e, index), name: e.name.trim(), date: shortDate(e.date), time: shortTime(e.time), venue: e.venue.trim(), imageUrl: e.imageUrl })),
      note: note.trim().slice(0, NOTE_MAX), humanToken,
    };
  };

  // ---- rendering ----
  const poll = (id, onDone) => {
    clearInterval(pollRef.current);
    const interval = setInterval(async () => {
      try {
        const { data } = await axios.get(`${API}/renders/${id}`);
        if (pollRef.current !== interval) return;
        setProgress(Number(data.progress) || 0);
        if (data.status === "done") {
          clearInterval(interval);
          pollRef.current = null;
          setVideo({ id, url: `${BACKEND_URL}${data.video_url}?t=${Date.now()}`, canSave: Boolean(data.canSave), savedUrl: data.savedUrl || null, locked: Boolean(data.locked) });
          setPhase("done");
          window.scrollTo({ top: 0 });
          refreshQuote();
          onDone?.();
        } else if (data.status === "failed") {
          clearInterval(interval);
          pollRef.current = null;
          toast.error(data.error || "Something went wrong while making your video. Please try again.");
          setPhase(video ? "done" : "form");
          setUnlocking(false);
          refreshQuote();
        }
      } catch {
        // Transient network errors are ignored while the render is in flight.
      }
    }, 2000);
    pollRef.current = interval;
  };

  const handleError = (error, retry) => {
    const status = error?.response?.status;
    if (status === 401) {
      signOut({ silent: true });
      pendingRef.current = retry;
      setLoginOpen(true);
      toast.error("Please sign in again to continue");
    } else if (status === 402) {
      const detail = error?.response?.data?.detail || {};
      pendingRef.current = retry;
      setTopUp({ required: Number(detail.required || detail.unlockCredits || cost) });
    } else if (status === 403) {
      setHumanPass(null);
      toast.error(errorText(error, "Security check failed. Please try again."));
    } else if (!error?.response && error?.message?.includes("reCAPTCHA")) {
      toast.error("Security check could not be completed. Please refresh and try again.");
    } else {
      toast.error(errorText(error, "Could not start your video. Please try again."));
    }
  };

  const submit = async () => {
    window.scrollTo({ top: 0 });
    setPhase("planning");
    setResult(null);
    setVideo(null);
    setProgress(0);
    try {
      const humanToken = await ensureHumanPass();
      const { data } = await axios.post(`${API}/ai-videos`, buildPayload(humanToken), authHeaders(credential));
      setResult(data);
      setPhase("rendering");
      track("ai_video_started", { mode, planned_by: data.plannedBy, template_id: data.plan?.template_id });
      poll(data.jobId);
    } catch (error) {
      setPhase("form");
      handleError(error, submit);
    }
  };

  // "Create my video": checks everything, then signs in / tops up / submits.
  // With `free`, makes the day's free watermarked quick video instead of paying.
  const run = async (free) => {
    previewRef.current = free;
    const problem = problems();
    if (problem) {
      toast.error(problem.msg);
      if (mode === "full") setStep(problem.step);
      return;
    }
    if (!signedIn) {
      if (credential && isTokenExpired(credential)) signOut({ silent: true });
      pendingRef.current = "create";
      setLoginOpen(true);
      return;
    }
    const latest = (await refreshQuote()) || quote;
    const price = mode === "full" ? Number(latest?.fullCost ?? cost) : Number(latest?.quickCost ?? cost);
    if (!free && price > 0 && Number(latest?.balance ?? 0) < price) {
      pendingRef.current = "create";
      setTopUp({ required: price });
      return;
    }
    await submit();
  };
  const create = () => run(false);
  const createFree = () => run(true);

  const unlock = async () => {
    if (!video) return;
    const latest = await refreshQuote();
    if (Number(latest?.balance ?? balance ?? 0) < unlockCost) {
      pendingRef.current = "unlock";
      setTopUp({ required: unlockCost });
      return;
    }
    setUnlocking(true);
    try {
      const { data } = await axios.post(`${API}/ai-videos/${video.id}/unlock`, {}, authHeaders(credential));
      track("ai_video_unlocked", { mode });
      window.scrollTo({ top: 0 });
      setPhase("rendering");
      setProgress(0);
      poll(data.jobId, () => { setUnlocking(false); toast.success("Unlocked. Download and share away!"); });
    } catch (error) {
      setUnlocking(false);
      handleError(error, "unlock");
    }
  };

  const save = async () => {
    try {
      const { data } = await axios.post(`${API}/renders/${video.id}/save`, {}, authHeaders(credential));
      setVideo((v) => ({ ...v, savedUrl: data.savedUrl, canSave: false }));
      toast.success("Saved. Find it any time in My videos.");
    } catch (error) {
      toast.error(errorText(error, "Could not save the video"));
    }
  };

  // Resume what sign-in or a top-up interrupted.
  const resume = () => {
    const action = pendingRef.current;
    pendingRef.current = null;
    if (action === "unlock") unlock();
    else if (action) create();
  };
  useEffect(() => {
    if (signedIn && loginOpen && pendingRef.current) {
      setLoginOpen(false);
      refreshQuote().then(() => resume());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);
  const onTopUpSuccess = (newBalance) => {
    setQuote((q) => (q ? { ...q, balance: newBalance } : q));
    setTopUp(null);
    refreshQuote().then(() => resume());
  };

  const startOver = () => {
    clearInterval(pollRef.current);
    setPhase("form");
    setResult(null);
    setVideo(null);
    setStep(0);
    window.scrollTo({ top: 0 });
  };

  return {
    user, credential, signedIn, mode, setMode, step, setStep,
    country, setCountry, culture, setCulture, language, setLanguage,
    partnerOne, setPartnerOne, partnerTwo, setPartnerTwo, date, setDate, venue, setVenue,
    photos, setPhotos, addPhotos, photoRoles, setPhotoRoles, events, addEvent, updateEvent, removeEvent, setEventPhoto, filledEvents, photoCount,
    note, setNote, uploading, audience, backgroundsReady, eventStyle, preview,
    pricing, quote, balance, cost, unlockCost, canFreePreview, names,
    phase, progress, result, video, unlocking,
    loginOpen, setLoginOpen, topUp, setTopUp, onTopUpSuccess,
    problems, create, createFree, unlock, save, startOver, retryQuick: create, refreshQuote,
    cancelPending: () => { pendingRef.current = null; },
  };
}

// ───────────────────────────── pieces ─────────────────────────────

const Thumb = ({ url, onRemove }) => (
  <span className="relative block h-16 w-16 overflow-hidden rounded-xl bg-[#F3E8F0]">
    <img src={`${BACKEND_URL}${url}`} alt="" className="h-full w-full object-cover" />
    {onRemove && <button type="button" onClick={onRemove} className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/55 text-white" aria-label="Remove photo"><X className="h-3 w-3" /></button>}
  </span>
);

function PriceBadge({ credits }) {
  return <span className="rounded-full bg-[#FFF0F7] px-2.5 py-1 text-[11px] font-bold text-[#8D1B63]">{credits} credits</span>;
}

function ModeChooser({ a }) {
  const card = (value, Icon, title, blurb, tags, badge) => (
    <button
      type="button"
      onClick={() => { a.setMode(value); track("ai_video_mode_selected", { mode: value }); }}
      className="relative w-full rounded-3xl border-[1.5px] border-[#ECD5E2] bg-white p-5 text-left transition hover:border-[#C80A76] hover:shadow-[0_0_0_3px_rgba(200,10,118,0.10)]"
      data-testid={`ai-mode-${value}`}
    >
      <span className="absolute right-4 top-4">{badge}</span>
      <span className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#32113A]"><Icon className="h-5 w-5 text-[#C80A76]" aria-hidden="true" /> {title}</span>
      <span className="mt-1.5 block pr-16 text-sm leading-5 text-[#7A6478]">{blurb}</span>
      <span className="mt-3 flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="rounded-full bg-[#F7EEF4] px-2.5 py-1 text-[11px] text-[#5E465C]">{t}</span>)}</span>
    </button>
  );
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-3xl bg-gradient-to-br from-[#6012A8] via-[#C80A76] to-[#E66B24] p-6 text-white shadow-[0_14px_30px_rgba(138,20,104,0.25)]">
        <div className="flex items-center gap-2 font-heading text-2xl font-extrabold"><Sparkles className="h-6 w-6" aria-hidden="true" /> Make it with AI</div>
        <p className="mt-1 text-sm text-white/90">Tell us about your wedding. AI picks the look, music and words; your names and dates stay exactly as you type them.</p>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {card("quick", Zap, "Quick · 30s", "Names, date and venue. Ready in about a minute.", ["Bride & groom", "Date", "Venue", "1 photo (optional)"], <PriceBadge credits={a.quote?.quickCost ?? a.pricing?.quickCredits ?? 60} />)}
        {card("full", Clapperboard, "Full · up to 45s", "Every event, your culture, your photos. Download included.", ["Mehndi", "Sangeet", "Nikah", "Wedding", "Reception", "+ photos"], <PriceBadge credits={a.pricing?.fullCredits ?? 100} />)}
      </div>
      <p className="mt-3 text-center text-xs text-[#7A6478]">Out of credits? You can make one free quick video a day, with a watermark.</p>
      <div className="mt-5 text-center"><Link to="/create-video" className="text-sm font-semibold text-[#C80A76]">or pick a template yourself →</Link></div>
    </div>
  );
}

function CoupleFields({ a }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Bride"><input className={inputClass} value={a.partnerOne} maxLength={40} onChange={(e) => a.setPartnerOne(e.target.value)} placeholder="Aisha" autoComplete="off" /></Field>
      <Field label="Groom"><input className={inputClass} value={a.partnerTwo} maxLength={40} onChange={(e) => a.setPartnerTwo(e.target.value)} placeholder="Rohan" autoComplete="off" /></Field>
    </div>
  );
}

function CountryField({ a }) {
  return (
    <Field label="Country">
      <input className={inputClass} list="ai-countries" value={a.country} maxLength={60} onChange={(e) => a.setCountry(e.target.value)} placeholder="Where is the wedding?" />
      <datalist id="ai-countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
    </Field>
  );
}

function CouplePhotos({ a }) {
  const max = a.mode === "quick" ? 1 : MAX_COUPLE_PHOTOS;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {max > 1 && a.photos.length > 0 && <p className="w-full text-sm text-[#7A6478]">Tag solo portraits as Bride or Groom. The other photos are used as couple photos.</p>}
      {a.photos.map((url, index) => (
        <div key={url} className="space-y-2 rounded-xl border border-[#ECD5E2] p-2">
          <Thumb url={url} onRemove={() => {
            a.setPhotos((photos) => photos.filter((photo) => photo !== url));
            a.setPhotoRoles((roles) => {
              const next = { ...roles };
              delete next[url];
              return next;
            });
          }} />
          {max > 1 && <PhotoRoleTags index={index} role={a.photoRoles[url]}
            onChange={role => a.setPhotoRoles(roles => ({...roles, [url]: role}))} />}
        </div>
      ))}
      {a.photos.length < max && (
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-[#D9A9C6] bg-[#FFF6FB] px-4 py-3 text-left">
          <input type="file" accept="image/*" disabled={Boolean(a.uploading)} multiple={max > 1} className="sr-only" onChange={(e) => { a.addPhotos(e.target.files); e.target.value = ""; }} />
          {a.uploading === "couple" ? <Loader2 className="h-5 w-5 animate-spin text-[#C80A76]" /> : <ImagePlus className="h-5 w-5 text-[#C80A76]" aria-hidden="true" />}
          <span><span className="block text-sm font-semibold text-[#32113A]">{a.mode === "quick" ? "Add a photo" : "Add wedding photos"}</span><span className="text-xs text-[#7A6478]">Optional · {max === 1 ? "makes it personal" : `up to ${max}`}</span></span>
        </label>
      )}
    </div>
  );
}

function QuickForm({ a }) {
  return (
    <div className="space-y-3">
      <CountryField a={a} />
      <CoupleFields a={a} />
      <Field label="Wedding date"><input type="date" className={inputClass} value={a.date} onChange={(e) => a.setDate(e.target.value)} /></Field>
      <Field label="Venue" optional><input className={inputClass} value={a.venue} maxLength={120} onChange={(e) => a.setVenue(e.target.value)} placeholder="Taj Lake Palace, Udaipur" /></Field>
      <CouplePhotos a={a} />
    </div>
  );
}

function CultureFields({ a }) {
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <CountryField a={a} />
      <Field label="Culture / tradition" optional>
        <input className={inputClass} list="ai-cultures" value={a.culture} maxLength={60} onChange={(e) => a.setCulture(e.target.value)} placeholder="e.g. Hindu · Punjabi" />
        <datalist id="ai-cultures">{CULTURES.map((c) => <option key={c} value={c} />)}</datalist>
      </Field>
      <Field label="Language of the video">
        <select className={inputClass} value={a.language} onChange={(e) => a.setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
      </Field>
    </div>
  );
}

function EventRow({ a, e, wide }) {
  const small = "w-full rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm text-[#32113A] outline-none focus:border-[#C80A76]";
  return (
    <div className={`rounded-2xl border-[1.5px] border-[#ECD5E2] bg-white p-3 ${wide ? "grid grid-cols-[56px_1.1fr_150px_120px_1.4fr_28px] items-center gap-2.5" : "space-y-2"}`}>
      <div className={wide ? "" : "flex items-center gap-2.5"}>
        <label className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border-[1.5px] border-dashed border-[#D9A9C6] bg-[#FFF6FB] text-[#C80A76]" title="Event photo (optional)">
          <input type="file" accept="image/*" className="sr-only" onChange={(ev) => { a.setEventPhoto(e.key, ev.target.files?.[0]); ev.target.value = ""; }} />
          {a.uploading === e.key ? <Loader2 className="h-4 w-4 animate-spin" /> : e.imageUrl ? <img src={`${BACKEND_URL}${e.imageUrl}`} alt="" className="h-full w-full object-cover" /> : <Plus className="h-4 w-4" aria-label="Add event photo" />}
        </label>
        {!wide && <input className={`${small} font-semibold`} value={e.name} maxLength={60} onChange={(ev) => a.updateEvent(e.key, { name: ev.target.value })} placeholder="Event name" aria-label="Event name" />}
        {!wide && !e.isMain && <button type="button" onClick={() => a.removeEvent(e.key)} className="shrink-0 text-[#B7A4B4]" aria-label="Remove event"><X className="h-4 w-4" /></button>}
      </div>
      {wide && <input className={`${small} font-semibold`} value={e.name} maxLength={60} onChange={(ev) => a.updateEvent(e.key, { name: ev.target.value })} placeholder="Event name" aria-label="Event name" />}
      <div className={wide ? "contents" : "grid grid-cols-2 gap-2"}>
        <input type="date" className={small} value={e.date} onChange={(ev) => a.updateEvent(e.key, { date: ev.target.value })} aria-label="Event date" />
        <input type="time" className={small} value={e.time} onChange={(ev) => a.updateEvent(e.key, { time: ev.target.value })} aria-label="Event time" />
      </div>
      <input className={small} value={e.venue} maxLength={120} onChange={(ev) => a.updateEvent(e.key, { venue: ev.target.value })} placeholder="Venue (optional)" aria-label="Event venue" />
      {wide && !e.isMain && <button type="button" onClick={() => a.removeEvent(e.key)} className="text-[#B7A4B4]" aria-label="Remove event"><X className="h-4 w-4" /></button>}
    </div>
  );
}

function EventsEditor({ a, wide }) {
  const used = new Set(a.events.map((e) => e.name.trim().toLowerCase()));
  const presets = (PRESETS[a.audience] || PRESETS.other).filter((p) => !used.has(p.toLowerCase()));
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">Main wedding event</h3>
      <EventRow a={a} e={a.events[0]} wide={wide} />
      <h3 className="pt-4 font-semibold">Other events <span className="text-sm font-normal">({a.events.length - 1} of {MAX_TOTAL_EVENTS - 1})</span></h3>
      {a.events.slice(1).map((e) => <EventRow key={e.key} a={a} e={e} wide={wide} />)}
      {a.events.length < MAX_TOTAL_EVENTS && <div className="flex flex-wrap gap-2 pt-1">
        {presets.map((p) => <button key={p} type="button" onClick={() => a.addEvent(p)} className="rounded-full border-[1.5px] border-[#ECD5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#32113A] hover:border-[#D9A9C6]">+ {p}</button>)}
        <button type="button" onClick={() => a.addEvent("")} className="rounded-full border-[1.5px] border-[#ECD5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#C80A76] hover:border-[#D9A9C6]">+ Other</button>
      </div>}
    </div>
  );
}

function NoteField({ a }) {
  return (
    <Field label="Note for the AI" optional>
      <input className={inputClass} value={a.note} maxLength={NOTE_MAX} onChange={(e) => a.setNote(e.target.value)} placeholder='e.g. "keep it elegant, we love old Bollywood music"' />
    </Field>
  );
}

function EventBackgroundReview({ a }) {
  if (!a.filledEvents.length) return null;
  return <section className="space-y-3">
    <h3 className="font-heading text-lg font-bold text-[#32113A]">Event backgrounds</h3>
    {!a.backgroundsReady && <p role="status" className="text-sm">Matching your events…</p>}
    {a.backgroundsReady && a.preview.unavailable && <p role="status" className="text-sm">Suggestions are unavailable. Choose a background or keep the floral garden.</p>}
    {a.backgroundsReady && a.filledEvents.map((e, index) => {
      const style = a.eventStyle(e, index);
      return <div key={e.key} className="flex items-center gap-3 rounded-xl border border-[#ECD5E2] bg-white p-3">
        <img src={`/images/event-backgrounds/${style}.jpg`} alt={BACKGROUNDS[style]} className="h-24 w-16 shrink-0 rounded-lg object-cover" />
        <div className="min-w-0 flex-1">
          <strong className="block break-words text-sm">{e.name}</strong>
          <div className="mb-1 text-xs text-[#7A6478]">{[shortDate(e.date), shortTime(e.time), e.venue].filter(Boolean).join(" · ")}</div>
          <label className="text-xs">Change background
            <select aria-label={`Change background for ${e.name}`} className="mt-1 block w-full rounded border border-[#ECD5E2] bg-white p-1 text-sm" value={e.backgroundStyle || ""} onChange={ev => a.updateEvent(e.key, { backgroundStyle: ev.target.value })}>
              <option value="">Automatic · {BACKGROUNDS[a.preview.styles[index] || "garden"]}</option>
              {Object.entries(BACKGROUNDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>;
    })}
  </section>;
}

function CostPanel({ a }) {
  const quick = a.mode === "quick";
  const row = (label, value, accent) => (
    <div className="flex justify-between gap-3"><span className="text-[#7A6478]">{label}</span><b className={accent ? "text-[#C80A76]" : "text-[#32113A]"}>{value}</b></div>
  );
  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-extrabold text-[#32113A]">Your video</h2>
      <div className="space-y-1.5 rounded-2xl border border-[#ECD5E2] bg-white p-4 text-sm">
        {row("Length", quick ? "30 seconds" : "up to 45 seconds")}
        {!quick && row("Events", `${a.filledEvents.length}`)}
        {row("Photos", a.photoCount || "None, designed background")}
        {row("Look & music", "✨ AI picks", true)}
        {row("Download & share", "Included")}
      </div>
      {!quick && <EventBackgroundReview a={a} />}
      <CreateButton a={a} />
      <p className="text-center text-xs leading-5 text-[#7A6478]">Credits are only taken when your video is ready.<br />Names, dates and venues appear exactly as you typed them.</p>
    </div>
  );
}

function CreateButton({ a }) {
  const label = a.cost > 0 ? `Create my video · ${a.cost} credits` : "Create my video";
  const hint = a.signedIn
    ? `You have ${a.balance ?? 0} credits.${(a.balance ?? 0) < a.cost ? " You'll top up first." : ""}`
    : "Sign in with Google — new accounts get 100 free credits.";
  const busy = a.phase !== "form" || Boolean(a.uploading);
  return (
    <div>
      <PrimaryButton onClick={a.create} disabled={busy || (a.mode === "full" && a.filledEvents.length > 0 && !a.backgroundsReady)} data-testid="ai-create-btn"><Sparkles className="h-4 w-4" aria-hidden="true" /> {label}</PrimaryButton>
      <p className="mt-2 text-center text-xs text-[#7A6478]">{hint}</p>
      {a.canFreePreview && <FreeWatermarkOption price={a.cost} onConfirm={a.createFree} disabled={busy} testId="ai-free-preview-btn" />}
      {a.mode === "quick" && a.signedIn && a.quote?.freePreviewLeft === false && (a.balance ?? 0) < a.cost && <FreeUsedNote />}
    </div>
  );
}

function StepBar({ step }) {
  return (
    <div className="mb-5">
      <div className="flex gap-1.5" aria-hidden="true">
        {FULL_STEPS.map((name, i) => <span key={name} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24]" : "bg-[#EBD3E0]"}`} />)}
      </div>
      <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C80A76]">Step {step + 1} of {FULL_STEPS.length}</div>
    </div>
  );
}

const BackButton = ({ onClick }) => (
  <button type="button" onClick={onClick} className="mb-3 grid h-9 w-9 place-items-center rounded-full border border-[#ECD5E2] bg-white text-[#32113A]" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
);

// ───────────────────────────── layouts ─────────────────────────────

function MobileQuick({ a }) {
  return (
    <div className="mx-auto max-w-md">
      <BackButton onClick={() => a.setMode(null)} />
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C80A76]">⚡ Quick video</div>
      <h1 className="mt-1 font-heading text-[1.7rem] font-extrabold leading-tight tracking-tight text-[#32113A]">The basics</h1>
      <p className="mt-1.5 text-sm text-[#7A6478]">That's all AI needs.</p>
      <div className="mt-5"><QuickForm a={a} /></div>
      <div className="mt-7"><CreateButton a={a} /></div>
    </div>
  );
}

function MobileFull({ a }) {
  const name = FULL_STEPS[a.step];
  const next = () => {
    const problem = a.problems();
    if (problem && problem.step <= a.step) { toast.error(problem.msg); return; }
    a.setStep(a.step + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div className="mx-auto max-w-md">
      <BackButton onClick={() => (a.step ? a.setStep(a.step - 1) : a.setMode(null))} />
      <StepBar step={a.step} />
      <h1 className="font-heading text-[1.7rem] font-extrabold leading-tight tracking-tight text-[#32113A]">{FULL_COPY[name].title}</h1>
      <p className="mt-1.5 text-sm leading-6 text-[#7A6478]">{FULL_COPY[name].hint}</p>
      <div className="mt-5 space-y-4">
        {name === "couple" && (<><CoupleFields a={a} /><CouplePhotos a={a} /></>)}
        {name === "culture" && <CultureFields a={a} />}
        {name === "events" && <EventsEditor a={a} />}
        {name === "review" && (<><NoteField a={a} /><CostPanel a={a} /></>)}
      </div>
      {name !== "review" && <div className="mt-7"><PrimaryButton onClick={next} data-testid="ai-continue-btn">Continue <ArrowRight className="h-4 w-4" aria-hidden="true" /></PrimaryButton></div>}
    </div>
  );
}

function DesktopForm({ a }) {
  const quick = a.mode === "quick";
  return (
    <div className="mx-auto grid max-w-[1180px] gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="rounded-[2rem] border border-[#EADFD9] bg-white p-8 shadow-[0_20px_70px_rgba(74,22,53,0.07)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C80A76]">✨ Make it with AI</div>
          <div className="flex gap-1 rounded-full bg-[#F3E8F0] p-1" role="radiogroup" aria-label="Video type">
            {[["quick", "⚡ Quick · 30s"], ["full", "🎬 Full · up to 45s"]].map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={a.mode === value} onClick={() => a.setMode(value)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${a.mode === value ? "bg-white text-[#8D1B63] shadow-sm" : "text-[#7A6478]"}`}>{label}</button>
            ))}
          </div>
        </div>
        <h1 className="mb-2 mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A]">Tell us about your wedding</h1>
        {quick ? (
          <div className="mt-6 max-w-xl"><QuickForm a={a} /></div>
        ) : (
          <div className="mt-4 divide-y divide-[#F1E3EC]">
            <section className="py-6"><SectionTitle n="1" title="The couple" /><div className="space-y-3"><CoupleFields a={a} /><CouplePhotos a={a} /></div></section>
            <section className="py-6"><SectionTitle n="2" title="Culture & country" badge={<span className="text-xs text-[#7A6478]">Helps AI choose the look and words</span>} /><CultureFields a={a} /></section>
            <section className="py-6"><SectionTitle n="3" title="Events" badge={<span className="rounded-full bg-[#F3E8F0] px-3 py-1 text-xs font-semibold text-[#7A6478]">Photos optional</span>} /><EventsEditor a={a} wide /></section>
            <section className="pt-6"><SectionTitle n="4" title="Anything else?" /><NoteField a={a} /></section>
          </div>
        )}
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[2rem] bg-gradient-to-b from-[#FFF1F7] to-[#FFF8EE] p-6"><CostPanel a={a} /></div>
      </aside>
    </div>
  );
}

function Working({ a }) {
  const plan = a.result?.plan;
  const look = plan && (a.names.templates[plan.template_id] || plan.template_id);
  const music = plan && (a.names.music[plan.music_id] || "");
  const pct = Math.max(0, Math.min(100, Math.round(a.progress * 100)));
  const unlockingNow = a.unlocking;
  const item = (state, text) => (
    <li className={`flex items-center gap-3 py-2 text-sm ${state === "todo" ? "text-[#B7A4B4]" : "text-[#32113A]"}`}>
      {state === "done" ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><Check className="h-3 w-3" /></span>
        : state === "now" ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#C80A76]" />
          : <span className="h-5 w-5 shrink-0 rounded-full bg-[#EBD3E0]" />}
      <span>{text}</span>
    </li>
  );
  const planning = a.phase === "planning";
  return (
    <div className="mx-auto max-w-sm text-center" role="status" aria-live="polite">
      <div className="mx-auto grid h-24 w-24 place-items-center rounded-full" style={{ background: `conic-gradient(#C80A76 0 ${planning ? 12 : Math.max(pct, 18)}%, #F1E2EC 0)` }}>
        <div className="grid h-[78px] w-[78px] place-items-center rounded-full bg-[#FFFDF9]"><Sparkles className="h-8 w-8 text-[#C80A76]" /></div>
      </div>
      <h2 className="mt-5 font-heading text-2xl font-extrabold text-[#32113A]">{unlockingNow ? "Making your clean copy" : "Making your video"}</h2>
      <p className="mt-1 text-sm text-[#7A6478]">About a minute. You can leave this page; it's saved to My videos.</p>
      <ul className="mt-5 rounded-2xl border border-[#ECD5E2] bg-white px-4 py-2 text-left">
        {unlockingNow ? (
          <>{item("done", "Same look, music and words")}{item("now", `Removing the watermark… ${pct ? `${pct}%` : ""}`)}{item("todo", "Ready to download")}</>
        ) : (
          <>
            {item(planning ? "now" : "done", planning ? "Reading your details…" : "Read your details")}
            {item(planning ? "todo" : "done", plan ? <>Picked <b>{look}</b></> : "Picking a look")}
            {item(planning ? "todo" : "done", plan ? (music ? <>Chose music: <b>{music}</b></> : "Chose the music") : "Choosing music")}
            {item(planning ? "todo" : "now", `Rendering your video…${!planning && pct ? ` ${pct}%` : ""}`)}
            {item("todo", "Ready to watch")}
          </>
        )}
      </ul>
    </div>
  );
}

function Result({ a }) {
  const [downloading, setDownloading] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const v = a.video;
  const plan = a.result?.plan;
  const why = a.result?.plannedBy === "ai" && plan?.rationale;
  const download = async () => {
    setDownloading(true);
    try {
      await downloadVideoFile(v.url);
      track("invitation_video_downloaded", { source: "ai", mode: a.mode });
    } catch {
      toast.error("Could not download the video. Please try again.");
    } finally {
      setDownloading(false);
    }
  };
  const share = async () => {
    const shareData = { title: "You're invited", text: "Watch our invitation", url: v.url.split("?")[0] };
    track("invitation_video_shared", { source: "ai" });
    if (navigator.share) {
      try { await navigator.share(shareData); } catch { /* cancelled */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shareData.url}`)}`, "_blank", "noopener");
  };
  const save = async () => { setSaving(true); await a.save(); setSaving(false); };
  const secondary = "inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E8C9DB] bg-white px-6 py-3 text-base font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <div className="mx-auto max-w-sm text-center">
      <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">{v.locked ? "Your preview is ready 🎉" : "Ready to share 🎉"}</h2>
      <video src={v.url} controls playsInline autoPlay muted loop className="mx-auto mt-5 aspect-[9/16] w-[240px] rounded-[1.4rem] bg-[#32113A] shadow-[0_24px_60px_rgba(67,26,53,0.28)]" aria-label="Your invitation video" />
      {why && (
        <div className="mt-4 rounded-2xl border border-[#ECD5E2] bg-white px-4 py-3 text-left text-sm leading-5 text-[#4d3a4c]">
          <div className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#C80A76]">Why this look</div>{why}
        </div>
      )}
      <div className="mt-5 space-y-3">
        {v.locked ? (
          <>
            <div className="flex gap-2">
              <button type="button" disabled className={secondary}><Lock className="h-4 w-4" /> Download</button>
              <button type="button" disabled className={secondary}><Lock className="h-4 w-4" /> Share</button>
            </div>
            <PrimaryButton onClick={() => { a.refreshQuote(); setUnlockOpen(true); }} data-testid="ai-unlock-btn"><Unlock className="h-4 w-4" /> Unlock to download · {a.unlockCost} credits</PrimaryButton>
            <p className="text-xs text-[#7A6478]">You can watch the preview as often as you like.</p>
            <button type="button" onClick={a.retryQuick} className="text-sm font-semibold text-[#C80A76]">↻ Try a different look{a.cost > 0 ? ` · ${a.cost} credits` : ""}</button>
          </>
        ) : (
          <>
            <PrimaryButton onClick={download} disabled={downloading} data-testid="ai-download-btn">{downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {downloading ? "Preparing download…" : "Download video"}</PrimaryButton>
            <button type="button" onClick={share} className={secondary}><Share2 className="h-4 w-4" /> Share</button>
            {v.canSave && !v.savedUrl && <button type="button" onClick={save} disabled={saving} className={`${secondary} text-sm`} data-testid="ai-save-btn"><Cloud className="h-4 w-4" /> {saving ? "Saving…" : "Save to My videos · kept forever"}</button>}
            {v.savedUrl && <p className="text-xs font-semibold text-emerald-700">Saved · it will stay in My videos</p>}
          </>
        )}
        <button type="button" onClick={a.startOver} className="block w-full text-sm font-semibold text-[#7A6478]">Edit details or make another</button>
      </div>
      <Dialog open={unlockOpen} onOpenChange={setUnlockOpen}>
        <DialogContent className="max-w-sm rounded-3xl border-[#EBD3E0] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">Unlock your video</DialogTitle>
            <DialogDescription className="pt-1 leading-6 text-[#7A6478]">We'll make a clean copy without the watermark, ready to download and share.</DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-between rounded-2xl border border-[#F3DDB8] bg-[#FFF8EE] px-4 py-3 text-sm">
            <span>Unlock<br /><b className="text-lg">{a.unlockCost} credits</b></span>
            <span className="text-right">{(a.balance ?? 0) >= a.unlockCost ? <>Balance after<br /><b className="text-lg">{(a.balance ?? 0) - a.unlockCost}</b></> : <>You have<br /><b className="text-lg">{a.balance ?? 0}</b></>}</span>
          </div>
          <PrimaryButton className="mt-3" disabled={a.unlocking} onClick={() => { setUnlockOpen(false); a.unlock(); }}>
            {(a.balance ?? 0) >= a.unlockCost ? `Unlock · ${a.unlockCost} credits` : "Buy credits & unlock"}
          </PrimaryButton>
          <button type="button" onClick={() => setUnlockOpen(false)} className="text-sm text-[#7A6478]">Not now</button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────────────────────── page ─────────────────────────────

export default function AIVideoPage() {
  const a = useAIVideo();
  const desktop = useIsDesktop();

  let body;
  if (a.pricing && a.pricing.enabled === false) {
    body = (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-heading text-3xl font-extrabold text-[#32113A]">AI videos are taking a short break</h1>
        <p className="mt-2 text-[#7A6478]">You can still make a beautiful video from a template.</p>
        <Link to="/create-video" className="mt-6 inline-block font-semibold text-[#C80A76]">Pick a template →</Link>
      </div>
    );
  } else if (a.phase === "done" && a.video) {
    body = <Result a={a} />;
  } else if (a.phase === "planning" || a.phase === "rendering") {
    body = <Working a={a} />;
  } else if (!a.mode) {
    body = <ModeChooser a={a} />;
  } else if (desktop) {
    body = <DesktopForm a={a} />;
  } else {
    body = a.mode === "quick" ? <MobileQuick a={a} /> : <MobileFull a={a} />;
  }

  return (
    <MarketingLayout>
      <main className="create-video-shell px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <Dialog open={a.loginOpen} onOpenChange={(open) => { a.setLoginOpen(open); if (!open) a.cancelPending(); }}>
          <DialogContent className="max-w-md rounded-3xl border-[#EBD3E0] bg-white p-0 shadow-[0_24px_80px_rgba(50,17,58,0.22)]">
            <div className="rounded-t-3xl bg-[#FFF6FA] px-6 py-5">
              <DialogHeader>
                <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">One last step</DialogTitle>
                <DialogDescription className="pt-2 leading-6 text-neutral-600">Sign in with Google to create your video. It starts automatically, and we'll keep it in My videos.</DialogDescription>
              </DialogHeader>
            </div>
            <div className="px-6 pb-6 pt-4"><GoogleSignInButton className="min-h-[40px] min-w-[200px]" text="continue_with" /></div>
          </DialogContent>
        </Dialog>
        <CreditTopUpModal
          open={Boolean(a.topUp)}
          onClose={() => { a.setTopUp(null); a.cancelPending(); }}
          credential={a.credential}
          userEmail={a.user?.email}
          requiredCredits={a.topUp?.required || a.cost}
          onSuccess={a.onTopUpSuccess}
        />
        {body}
      </main>
    </MarketingLayout>
  );
}
