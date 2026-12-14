// The simplified "create a video" flow.
//
// Pick an event (wedding / engagement / birthday) → names + date → optional
// photos → review and create. A look and a soundtrack are chosen automatically
// for the event; both stay one tap away from "Change".
//
// One component, two layouts: phones get one step per screen, wide screens get
// every section on one page beside a live preview. Both share the same state
// (`useCreateFlow`) and the same section components.
//
// Loaded lazily from App.js; shared helpers (auth, API base, reCAPTCHA) come
// from there, which is safe because this chunk loads after App.js has run.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Cake,
  Check,
  ChevronDown,
  Download,
  Gem,
  Heart,
  ImagePlus,
  Lock,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreditTopUpModal } from "@/components/CreditTopUpModal";
// Sample clip + thumbnail per template, made by scripts/generate_template_previews.py.
import { useTemplatePreviews } from "@/lib/templatePreviews";
import { API, BACKEND_URL, GoogleSignInButton, MarketingLayout, executeRecaptcha, isTokenExpired, useAuth } from "@/App";

// ───────────────────────────── configuration ─────────────────────────────

// `defaultLook` is the fallback default: it reads well with no photos at all
// and is free at every length. `defaultLookFor` may pick an audience-specific
// one instead (see AUDIENCE_DEFAULT_LOOKS). `categories` are the server
// template categories shown as looks for the event.
const EVENTS = [
  {
    id: "wedding",
    label: "Wedding",
    blurb: "Invitation, save the date, ceremony & reception",
    icon: Heart,
    categories: ["Wedding", "DreamWedds"],
    musicCategory: "Wedding",
    defaultLook: "royal-palace",
    eyebrow: "Together with their families",
    nameLabels: ["Partner one", "Partner two"],
    namePlaceholders: ["Aisha", "Rohan"],
    dateLabel: "Wedding date",
    message: "Together with their families, they invite you to celebrate the beginning of their forever.",
    displayMessage:
      "The moment we've all been waiting for — {{brideFirstName}} & {{groomFirstName}} invite you to witness their wedding vows{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} in {{location}}{{/location}}.",
  },
  {
    id: "engagement",
    label: "Engagement",
    blurb: "Invite guests to your engagement or ring ceremony",
    icon: Gem,
    categories: ["Engagement"],
    musicCategory: "Engagement",
    defaultLook: "ring-reveal",
    eyebrow: "Engagement invitation",
    nameLabels: ["Partner one", "Partner two"],
    namePlaceholders: ["Aisha", "Rohan"],
    dateLabel: "Engagement date",
    message: "Your presence would mean the world to us.",
    displayMessage:
      "{{brideFirstName}} & {{groomFirstName}} invite you to their engagement ceremony{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}.",
  },
  {
    id: "birthday",
    label: "Birthday",
    blurb: "Kids, milestones, surprise parties",
    icon: Cake,
    categories: ["Birthday"],
    musicCategory: "Birthday",
    defaultLook: "confetti-pop",
    eyebrow: "You're invited",
    nameLabels: ["First name", "Last name"],
    namePlaceholders: ["Priya", "Sharma"],
    dateLabel: "Party date",
    message: "Come celebrate a wonderful birthday filled with cake, music and memories!",
    displayMessage:
      "You're invited to celebrate {{brideFirstName}}'s birthday{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}.",
  },
];
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((event) => [event.id, event]));

// Looks that rely on the guest's own photos: without one they render mostly
// empty. Checked by rendering every template with no photos.
// Default look per event and audience. Admins set these in Admin → Audiences &
// defaults (served by /create-flow/config); this table is only the fallback
// if that request fails.
const FALLBACK_DEFAULT_LOOKS = {
  wedding: { us: "circle-the-date", muslim: "dreamwedds-emerald-nikah" },
};
const defaultLookFor = (event, audience, configured) =>
  configured?.[event.id]?.[audience] || configured?.[event.id]?.default || FALLBACK_DEFAULT_LOOKS[event.id]?.[audience] || event.defaultLook;

// Who the visitor probably is, from their browser's time zone and language
// (no IP lookup). Matches the templates' `facets.cultures` tags: "us",
// "indian", "muslim". `?audience=` overrides it, which also helps testing.
const MUSLIM_MAJORITY_ZONES = /^(Asia\/(Karachi|Dhaka|Dubai|Riyadh|Qatar|Kuwait|Bahrain|Muscat|Jakarta|Kuala_Lumpur|Tehran|Baghdad|Amman|Beirut)|Africa\/(Cairo|Casablanca|Algiers|Tunis)|Europe\/Istanbul)$/;
function detectAudience() {
  try {
    const param = new URLSearchParams(window.location.search).get("audience");
    if (["us", "indian", "muslim"].includes(param)) return param;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const langs = (navigator.languages || [navigator.language || ""]).map((l) => l.toLowerCase());
    if (zone === "Asia/Kolkata" || zone === "Asia/Calcutta" || langs.some((l) => l.endsWith("-in"))) return "indian";
    if (MUSLIM_MAJORITY_ZONES.test(zone)) return "muslim";
    if (zone.startsWith("America/") && (langs.some((l) => l === "en-us" || l === "es-us") || langs.every((l) => !l.includes("-")))) return "us";
    if (langs.some((l) => l.endsWith("-us"))) return "us";
  } catch {
    // Fall through: no preference.
  }
  return null;
}
export const AUDIENCE = detectAudience();
// 0 = made for this visitor, 1 = universal or untagged, 2 = made for someone else.
const audienceRank = (look) => {
  const tags = look.facets?.cultures || [];
  if (AUDIENCE && tags.includes(AUDIENCE)) return 0;
  if (!tags.length || tags.includes("universal")) return 1;
  return 2;
};

const NEEDS_PHOTO = new Set(["poster", "story", "birthday-era-v1", "golden-hour", "dreamwedds-royal-blush", "dreamwedds-emerald-nikah"]);

const STEPS = ["event", "basics", "photos", "review"];
const MESSAGE_MAX = 120;
const MAX_EVENTS = 6;

const RENDER_MESSAGES = [
  "Setting the scene…",
  "Arranging your details…",
  "Cueing the music…",
  "Animating your names…",
  "Adding a little sparkle…",
  "Almost ready to celebrate…",
];

// ───────────────────────────── helpers ─────────────────────────────

export const track = (name, params) => window.gtag?.("event", name, params);

export const formatDate = (iso) => {
  const [year, month, day] = String(iso || "").split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
};

const eventForCategory = (category) => EVENTS.find((event) => event.categories.includes(category))?.id || null;

// Start on 20s (room for photos, still short) when the look offers it.
const pickDuration = (options) => (options.includes(20) ? 20 : options[0] || 20);

export function useIsDesktop() {
  const query = "(min-width: 1024px)";
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return matches;
}

// A plain `<a download>` is ignored for cross-origin URLs, so fetch the file and
// save it through an object URL.
export async function downloadVideoFile(videoUrl) {
  const response = await fetch(`${videoUrl}${videoUrl.includes("?") ? "&" : "?"}download=1`);
  if (!response.ok) throw new Error("Download failed");
  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "invitavideos-invitation.mp4";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

// ───────────────────────────── state ─────────────────────────────

function useCreateFlow() {
  const { user, credential, signOut } = useAuth();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const requestedLook = useRef(params.get("template"));
  const requestedEvent = params.get("event");

  const [eventId, setEventId] = useState(EVENT_BY_ID[requestedEvent] ? requestedEvent : null);
  const [step, setStep] = useState(EVENT_BY_ID[requestedEvent] ? 1 : 0);
  const [templates, setTemplates] = useState(null);
  const [lookDefaults, setLookDefaults] = useState(null);
  const [template, setTemplate] = useState(null);
  const [manifest, setManifest] = useState(null);

  const [partnerOne, setPartnerOne] = useState("");
  const [partnerTwo, setPartnerTwo] = useState("");
  // Birthday only: the age they're turning. Optional; templates use it for the
  // big number and to pick a kids' or grown-up style (see ConfettiPop.tsx).
  const [age, setAge] = useState("");
  const [date, setDate] = useState("");
  const [city, setCity] = useState("");
  const [venueName, setVenueName] = useState("");
  const [message, setMessage] = useState("");
  const [messageTouched, setMessageTouched] = useState(false);
  const [schedule, setSchedule] = useState([]);
  const [duration, setDuration] = useState(20);
  const [photos, setPhotos] = useState([]);
  const [photoRoles, setPhotoRoles] = useState({});
  const [uploading, setUploading] = useState(false);
  const [musicId, setMusicId] = useState(null);
  const [musicTouched, setMusicTouched] = useState(false);

  const [jobStatus, setJobStatus] = useState("idle");
  const [jobProgress, setJobProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState(null);
  const [renderMeta, setRenderMeta] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [resumeAfterLogin, setResumeAfterLogin] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [resumeAfterTopUp, setResumeAfterTopUp] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [freePreviewLeft, setFreePreviewLeft] = useState(true);
  const [humanPass, setHumanPass] = useState(null);
  const pollRef = useRef(null);

  const event = EVENT_BY_ID[eventId] || null;
  const rendering = jobStatus === "queued" || jobStatus === "rendering";

  // Looks for this event: no-photo-friendly ones first, the default at the front.
  const looks = useMemo(() => {
    if (!templates || !event) return [];
    return templates
      .filter((item) => event.categories.includes(item.category) && item.isActive !== false)
      .sort((a, b) => {
        const preferred = defaultLookFor(event, AUDIENCE, lookDefaults);
        if (a.id === preferred) return -1;
        if (b.id === preferred) return 1;
        const audienceOrder = audienceRank(a) - audienceRank(b);
        if (audienceOrder) return audienceOrder;
        const needA = NEEDS_PHOTO.has(a.id) ? 1 : 0;
        const needB = NEEDS_PHOTO.has(b.id) ? 1 : 0;
        return needA - needB || (a.sortOrder || 100) - (b.sortOrder || 100);
      });
  }, [templates, event, lookDefaults]);
  const look = looks.find((item) => item.id === template) || null;

  // Server-resolved limits for the chosen look (lengths, photo caps, credit cost).
  const details = manifest && manifest.templateId === template ? manifest.steps?.details : null;
  const photoCfg = manifest && manifest.templateId === template ? manifest.steps?.photos : null;
  const durations = useMemo(() => details?.durations || [10, 20, 30], [details]);
  const costOf = useCallback(
    (seconds) => Number(details?.pricing?.byDuration?.[String(seconds)] ?? details?.pricing?.default ?? 0),
    [details],
  );
  const cost = costOf(duration);
  // Only some birthday looks use the age; the server's form manifest says which.
  const asksAge = Boolean(details?.fields?.some((field) => field.key === "age"));
  const insufficientCredits = cost > 0 && (walletBalance == null || walletBalance < cost);
  const maxPhotos = Number(photoCfg?.imagesPerDuration?.[String(duration)]) || photoCfg?.maxImages || 6;
  // Some looks (e.g. the text-message save-the-date) don't use photos at all.
  const usesPhotos = photoCfg?.enabled !== false;
  const needsPhoto = Boolean(template && usesPhotos && NEEDS_PHOTO.has(template));
  const previewIntent = useRef(false);
  const pendingAction = useRef("create");
  const signedIn = Boolean(user && credential && !isTokenExpired(credential));

  // ---- loading ----
  useEffect(() => {
    let cancelled = false;
    // Load the admin's default looks with the templates, so the pre-selected
    // look is never picked before those settings arrive.
    Promise.allSettled([axios.get(`${API}/templates`), axios.get(`${API}/create-flow/config`)]).then(([list, config]) => {
      if (cancelled) return;
      if (config.status === "fulfilled") setLookDefaults(config.value.data?.defaults || null);
      setTemplates(list.status === "fulfilled" && Array.isArray(list.value.data) ? list.value.data : []);
    });
    return () => { cancelled = true; };
  }, []);

  // A `?template=` link from a landing page chooses the event and look.
  useEffect(() => {
    const requested = requestedLook.current;
    if (!templates || !requested) return;
    requestedLook.current = null;
    const match = templates.find((item) => item.id === requested && item.isActive !== false);
    const matchEvent = match && eventForCategory(match.category);
    if (!matchEvent) return;
    setEventId(matchEvent);
    setTemplate(match.id);
    setStep((current) => Math.max(current, 1));
  }, [templates]);

  // Keep the look valid for the event, defaulting to the event's own.
  useEffect(() => {
    if (!event || !looks.length) return;
    if (looks.some((item) => item.id === template)) return;
    setTemplate((looks.find((item) => item.id === defaultLookFor(event, AUDIENCE, lookDefaults)) || looks.find((item) => item.id === event.defaultLook) || looks[0]).id);
  }, [event, looks, template, lookDefaults]);

  useEffect(() => {
    if (!template) { setManifest(null); return undefined; }
    let cancelled = false;
    axios.get(`${API}/templates/${template}/form`).then((r) => { if (!cancelled) setManifest(r.data); }).catch(() => { if (!cancelled) setManifest(null); });
    return () => { cancelled = true; };
  }, [template]);

  useEffect(() => {
    if (!details) return;
    setDuration((current) => (durations.includes(Number(current)) ? current : pickDuration(durations)));
  }, [details, durations]);

  // Soundtrack follows the look until the user picks one themselves.
  useEffect(() => {
    if (!musicTouched) setMusicId(look?.defaultMusicId || null);
  }, [look, musicTouched]);


  // Starter message follows the event until the user edits it.
  useEffect(() => {
    if (event && !messageTouched) setMessage(event.message);
  }, [event, messageTouched]);

  useEffect(() => {
    if (photos.length > maxPhotos) {
      setPhotos((current) => current.slice(0, maxPhotos));
      toast.info(`A ${duration}s video fits up to ${maxPhotos} photos — extras were removed.`);
    }
  }, [maxPhotos, photos.length, duration]);

  const refreshWallet = useCallback(() => {
    if (!credential) { setWalletBalance(null); return; }
    axios.get(`${API}/wallet`, { headers: { Authorization: `Bearer ${credential}` } }).then((r) => { setWalletBalance(r.data.balance); setFreePreviewLeft(r.data.freePreviewLeft !== false); }).catch(() => {});
  }, [credential]);
  useEffect(() => { refreshWallet(); }, [refreshWallet]);
  useEffect(() => { if (walletBalance != null) window.dispatchEvent(new CustomEvent("wallet-balance", { detail: walletBalance })); }, [walletBalance]);

  useEffect(() => () => { clearInterval(pollRef.current); pollRef.current = null; }, []);

  // ---- actions ----
  const chooseEvent = (id) => {
    if (id !== eventId) {
      setEventId(id);
      setTemplate(null);
      setMusicTouched(false);
      setMessageTouched(false);
      setSchedule([]);
    }
    track("create_flow_event_selected", { event_type: id });
  };

  const goToStep = (index) => {
    setStep(index);
    track("create_flow_step", { step_name: STEPS[index] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const uploadPhotos = async (files) => {
    const selected = Array.from(files).slice(0, Math.max(0, maxPhotos - photos.length));
    if (!selected.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of selected) {
        const form = new FormData();
        form.append("file", file);
        const response = await axios.post(`${API}/upload`, form);
        urls.push(response.data.url);
      }
      setPhotos((current) => [...current, ...urls].slice(0, maxPhotos));
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Upload failed. Please try another photo.");
    } finally {
      setUploading(false);
    }
  };

  // Redeemed ahead of the render so a failed check shows up while the person is
  // still on the form, not after the video is queued. Single-use, short-lived.
  const ensureHumanPass = useCallback(async () => {
    if (humanPass && humanPass.expiresAt > Date.now()) return humanPass.token;
    const recaptchaToken = await executeRecaptcha();
    const { data } = await axios.post(`${API}/verify-human`, { recaptchaToken });
    const expiresAt = Date.now() + Math.max(0, Number(data.expiresIn || 0) - 60) * 1000;
    setHumanPass({ token: data.token, expiresAt });
    return data.token;
  }, [humanPass]);

  const basicsError = () => {
    if (!partnerOne.trim()) return event?.id === "birthday" ? "Add the birthday person's name" : "Add both names";
    if (event?.id !== "birthday" && !partnerTwo.trim()) return "Add both names";
    if (!date) return `Pick the ${event?.dateLabel?.toLowerCase() || "date"}`;
    return null;
  };

  const pollJob = useCallback((id) => {
    clearInterval(pollRef.current);
    const interval = setInterval(async () => {
      try {
        const response = await axios.get(`${API}/renders/${id}`);
        if (pollRef.current !== interval) return;
        const { status, progress, error } = response.data;
        setJobStatus(status);
        setJobProgress(Number(progress) || 0);
        if (status === "done") {
          clearInterval(interval);
          pollRef.current = null;
          setRenderMeta({ id, canSave: Boolean(response.data.canSave), savedUrl: response.data.savedUrl || null, locked: Boolean(response.data.locked), unlockCredits: response.data.unlockCredits || null });
          track("invitation_video_ready");
          setVideoUrl(`${BACKEND_URL}${response.data.video_url}?t=${Date.now()}`);
          refreshWallet();
        } else if (status === "failed") {
          clearInterval(interval);
          pollRef.current = null;
          toast.error(error || "Something went wrong while making your video. Please try again.");
          refreshWallet();
        }
      } catch {
        // Transient network errors are ignored while the render is in flight.
      }
    }, 2000);
    pollRef.current = interval;
  }, [refreshWallet]);

  const submitRender = useCallback(async ({ preview = false } = {}) => {
    setVideoUrl(null);
    setJobProgress(0);
    setJobStatus("queued");
    try {
      const humanToken = await ensureHumanPass();
      const ageNumber = asksAge ? parseInt(age, 10) : NaN;
      const birthdayFields = ageNumber >= 1 && ageNumber <= 120
        ? { firstName: partnerOne.trim(), lastName: partnerTwo.trim(), age: ageNumber }
        : null;
      const namedPhotos = event.id === "wedding" && usesPhotos && maxPhotos > 1
        ? photos.filter(url => photoRoles[url]).map(url => ({ imageUrl: url, role: photoRoles[url] }))
        : [];
      const payload = {
        template,
        couple: { partnerOne: partnerOne.trim(), partnerTwo: partnerTwo.trim() },
        eventDate: formatDate(date),
        venue: { name: venueName.trim(), city: city.trim() },
        message: message.trim(),
        displayMessage: event.displayMessage,
        photos: usesPhotos ? photos : [],
        ...(namedPhotos.length ? { fields: { namedPhotos } } : {}),
        ...(birthdayFields ? { fields: birthdayFields } : {}),
        musicId: musicId || null,
        schedule: ["wedding", "engagement"].includes(event.id) ? schedule.filter((row) => row.name.trim()).map((row) => ({ name: row.name.trim(), time: row.time.trim() })) : [],
        durationInSeconds: Number(duration) || 20,
        tags: [event.id],
        humanToken,
        ...(preview ? { preview: true } : {}),
      };
      const response = await axios.post(`${API}/renders`, payload, { headers: { Authorization: `Bearer ${credential}` } });
      track("invitation_render_started", { template_id: template, template_category: event.label, duration_seconds: Number(duration) || 20, photo_count: photos.length, watermarked_preview: preview });
      pollJob(response.data.jobId);
    } catch (error) {
      setJobStatus("failed");
      const status = error?.response?.status;
      if (status === 401) {
        signOut({ silent: true });
        setResumeAfterLogin(true);
        setLoginOpen(true);
        toast.error("Please sign in again to create your video");
      } else if (!error?.response && error?.message?.includes("reCAPTCHA")) {
        toast.error("Security check could not be completed. Please refresh and try again.");
      } else if (status === 403) {
        setHumanPass(null);
        const detail = error?.response?.data?.detail;
        toast.error(typeof detail === "string" ? detail : "Security check failed. Please try again.");
      } else {
        const detail = error?.response?.data?.detail;
        toast.error((typeof detail === "string" ? detail : detail?.message) || "Could not start your video. Please try again.");
        refreshWallet();
      }
    }
  }, [refreshWallet, template, partnerOne, partnerTwo, age, asksAge, date, venueName, city, message, event, photos, photoRoles, usesPhotos, maxPhotos, musicId, schedule, duration, credential, signOut, ensureHumanPass, pollJob]);

  // "Create my video" (or "Try it free" with a watermark): checks everything in
  // the order the person would fix it.
  const run = async (preview) => {
    const problem = basicsError();
    if (problem) {
      toast.error(problem);
      goToStep(1);
      return;
    }
    if (needsPhoto && photos.length < 1) {
      toast.error("This look needs at least one photo — add one, or pick a different look.");
      goToStep(2);
      return;
    }
    previewIntent.current = preview;
    if (!signedIn) {
      if (credential && isTokenExpired(credential)) signOut({ silent: true });
      setResumeAfterLogin(true);
      setLoginOpen(true);
      return;
    }
    if (!preview && insufficientCredits) {
      toast.error(`This ${duration}s video costs ${cost} credits. Top up to continue, or make today's free watermarked video.`);
      pendingAction.current = "create";
      setResumeAfterTopUp(true);
      setTopUpOpen(true);
      return;
    }
    await submitRender({ preview });
  };
  const create = () => run(false);
  const createPreview = () => run(true);

  // Signing in resumes the creation that prompted it.
  useEffect(() => {
    if (!signedIn || !resumeAfterLogin) return;
    setResumeAfterLogin(false);
    setLoginOpen(false);
    // Re-run the gates: a fresh account may still need credits for this length.
    if (!previewIntent.current && cost > 0 && walletBalance != null && walletBalance < cost) {
      pendingAction.current = "create";
      setResumeAfterTopUp(true);
      setTopUpOpen(true);
      return;
    }
    submitRender({ preview: previewIntent.current });
  }, [signedIn, resumeAfterLogin, submitRender, cost, walletBalance]);

  // Pay to remove the watermark: re-renders the preview clean at the full price.
  const doUnlock = async (balance) => {
    const id = renderMeta?.id;
    if (!id) return;
    const price = Number(renderMeta.unlockCredits || cost);
    if (balance != null && balance < price) {
      toast.error(`Removing the watermark costs ${price} credits. Top up to continue.`);
      pendingAction.current = "unlock";
      setResumeAfterTopUp(true);
      setTopUpOpen(true);
      return;
    }
    try {
      const response = await axios.post(`${API}/renders/${id}/unlock`, {}, { headers: { Authorization: `Bearer ${credential}` } });
      setVideoUrl(null);
      setRenderMeta(null);
      setJobProgress(0);
      setJobStatus("queued");
      track("invitation_preview_unlocked", { template_id: template, duration_seconds: Number(duration) });
      pollJob(response.data.jobId);
    } catch (error) {
      const detail = error?.response?.data?.detail;
      if (error?.response?.status === 402) {
        pendingAction.current = "unlock";
        setResumeAfterTopUp(true);
        setTopUpOpen(true);
      }
      toast.error((typeof detail === "string" ? detail : detail?.message) || "Could not remove the watermark. Please try again.");
    }
  };

  const unlockPreview = () => doUnlock(walletBalance);

  const handleTopUpSuccess = (newBalance) => {
    setWalletBalance(newBalance);
    setTopUpOpen(false);
    if (resumeAfterTopUp) {
      setResumeAfterTopUp(false);
      const price = pendingAction.current === "unlock" ? Number(renderMeta?.unlockCredits || cost) : cost;
      if (price <= newBalance) {
        if (pendingAction.current === "unlock") doUnlock(newBalance);
        else submitRender();
      }
    }
  };

  const reset = () => {
    clearInterval(pollRef.current);
    pollRef.current = null;
    setVideoUrl(null);
    setJobStatus("idle");
    setJobProgress(0);
    setPhotos([]);
    setPhotoRoles({});
    setRenderMeta(null);
    setEventId(null);
    setTemplate(null);
    setMusicTouched(false);
    setMessageTouched(false);
    setPartnerOne("");
    setPartnerTwo("");
    setAge("");
    setDate("");
    setCity("");
    setVenueName("");
    setSchedule([]);
    setStep(0);
    window.scrollTo({ top: 0 });
  };

  return {
    renderMeta, setRenderMeta,
    user, credential, signedIn, event, eventId, looks, look, template, step, rendering, jobStatus, jobProgress, videoUrl,
    partnerOne, partnerTwo, age, asksAge, date, city, venueName, message, schedule, duration, durations, photos, photoRoles, setPhotoRoles, uploading, musicId,
    cost, costOf, insufficientCredits, freePreviewLeft, maxPhotos, needsPhoto, usesPhotos, walletBalance, loginOpen, topUpOpen,
    setPartnerOne, setPartnerTwo, setAge, setDate, setCity, setVenueName, setSchedule, setDuration, setTemplate, setPhotos, setLoginOpen, setTopUpOpen,
    setMessage: (value) => { setMessage(value); setMessageTouched(true); },
    setMusicId: (value) => { setMusicId(value); setMusicTouched(true); },
    chooseEvent, goToStep, uploadPhotos, basicsError, create, createPreview, unlockPreview, reset, ensureHumanPass, handleTopUpSuccess, setResumeAfterTopUp,
  };
}

// ───────────────────────────── building blocks ─────────────────────────────

export const Field = ({ label, optional, children }) => (
  <label className="block rounded-2xl border border-[#ECD5E2] bg-white px-4 py-2.5 transition focus-within:border-[#C80A76] focus-within:shadow-[0_0_0_3px_rgba(200,10,118,0.10)]">
    <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7A6478]">
      {label}
      {optional && <span className="rounded-full bg-[#F3E8F0] px-2 py-0.5 text-[10px] normal-case tracking-normal">Optional</span>}
    </span>
    {children}
  </label>
);
export const inputClass = "mt-0.5 w-full border-0 bg-transparent p-0 text-base font-medium text-[#32113A] outline-none placeholder:text-[#B7A4B4]";

export const SectionTitle = ({ n, title, badge }) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <h2 className="flex items-center gap-2.5 font-heading text-xl font-extrabold tracking-tight text-[#32113A]">
      {n && <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] text-xs text-white">{n}</span>}
      {title}
    </h2>
    {badge}
  </div>
);
export const Optional = () => <span className="rounded-full bg-[#F3E8F0] px-3 py-1 text-xs font-semibold text-[#7A6478]">Optional</span>;

export const PrimaryButton = ({ children, className = "", ...props }) => (
  <button
    type="button"
    className={`inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-6 py-3.5 text-base font-semibold text-white shadow-[0_12px_26px_rgba(138,20,104,0.24)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    {...props}
  >
    {children}
  </button>
);

// The "free video with a watermark" option for users out of credits. Asks for a
// confirmation first, so nobody is surprised by the watermark or the daily limit.
export function FreeWatermarkOption({ price, onConfirm, disabled, testId = "try-preview-btn" }) {
  const [open, setOpen] = useState(false);
  const confirm = () => {
    setOpen(false);
    toast.info("Making your free video with a watermark. Only 1 free video can be made a day.");
    onConfirm();
  };
  return (
    <div className="mt-3 rounded-2xl border border-[#ECD5E2] bg-white p-3 text-center">
      <button type="button" onClick={() => setOpen(true)} disabled={disabled} className="text-sm font-semibold text-[#8D1B63] underline-offset-2 hover:underline disabled:opacity-50" data-testid={testId}>Make today's free video (with watermark)</button>
      <p className="mt-1 text-[11px] leading-4 text-[#7A6478]">Out of credits? You can make 1 free video a day. It has a watermark until you remove it with {price} credits.</p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-3xl border-[#EBD3E0] bg-white p-6" data-testid="watermark-notice">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#32113A]"><Lock className="h-5 w-5 text-[#C80A76]" aria-hidden="true" /> This video will have a watermark</DialogTitle>
            <DialogDescription className="pt-1 leading-6 text-[#7A6478]">You're out of credits, so this is your free video for today.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 rounded-2xl border border-[#F3DDB8] bg-[#FFF8EE] px-4 py-3 text-sm leading-5 text-[#4d3a4c]">
            <li><b>Only 1 free video can be made a day.</b> This uses today's.</li>
            <li>You can watch it, but downloading and sharing are locked.</li>
            <li>Remove the watermark any time for {price} credits.</li>
          </ul>
          <PrimaryButton className="mt-3" onClick={confirm} data-testid={`${testId}-confirm`}>Make it with a watermark</PrimaryButton>
          <button type="button" onClick={() => setOpen(false)} className="text-sm text-[#7A6478]">Not now</button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const FreeUsedNote = () => (
  <p className="mt-3 rounded-2xl border border-[#ECD5E2] bg-white p-3 text-center text-[11px] leading-4 text-[#7A6478]" data-testid="free-used-note">
    You've used today's free video. Only 1 free video can be made a day. Top up credits, or come back tomorrow.
  </p>
);

// "Make it with AI" entry, shown only while AI videos are switched on.
function AIEntryCard({ compact }) {
  const [pricing, setPricing] = useState(null);
  useEffect(() => {
    let cancelled = false;
    axios.get(`${API}/ai-videos/pricing`).then((r) => { if (!cancelled) setPricing(r.data); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);
  if (!pricing?.enabled) return null;
  return (
    <Link
      to="/create/ai"
      onClick={() => track("ai_video_entry_clicked", { layout: compact ? "desktop" : "mobile" })}
      className={`flex items-center gap-4 rounded-3xl bg-gradient-to-br from-[#6012A8] via-[#C80A76] to-[#E66B24] text-white shadow-[0_14px_30px_rgba(138,20,104,0.25)] transition hover:-translate-y-0.5 ${compact ? "mb-6 px-6 py-4" : "mb-5 p-4"}`}
      data-testid="ai-entry-card"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Sparkles className="h-6 w-6" aria-hidden="true" /></span>
      <span className="min-w-0">
        <span className="block font-heading text-xl font-extrabold">Make it with AI</span>
        <span className="block text-sm text-white/90">Tell us about your wedding; AI picks the look, music and words.</span>
      </span>
      <ArrowRight className="ml-auto h-5 w-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function EventPicker({ f, compact }) {
  if (compact) {
    return (
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you celebrating?">
        {EVENTS.map((item) => {
          const Icon = item.icon;
          const selected = f.eventId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => f.chooseEvent(item.id)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-base font-semibold transition ${selected ? "border-[#C80A76] bg-[#FFF0F7] text-[#8D1B63]" : "border-[#ECD5E2] bg-white text-[#32113A] hover:border-[#D9A9C6]"}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" /> {item.label}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="space-y-3" role="radiogroup" aria-label="What are you celebrating?">
      {EVENTS.map((item) => {
        const Icon = item.icon;
        const selected = f.eventId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => { f.chooseEvent(item.id); f.goToStep(1); }}
            className={`relative flex w-full items-center gap-4 rounded-3xl border-[1.5px] bg-white p-4 text-left transition ${selected ? "border-[#C80A76] shadow-[0_0_0_3px_rgba(200,10,118,0.10)]" : "border-[#ECD5E2] hover:border-[#D9A9C6]"}`}
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#FFF0F7] text-[#B41374]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
            <span>
              <span className="block font-heading text-xl font-extrabold text-[#32113A]">{item.label}</span>
              <span className="mt-0.5 block text-sm leading-5 text-[#7A6478]">{item.blurb}</span>
            </span>
            <ArrowRight className="ml-auto h-5 w-5 shrink-0 text-[#C9A5BB]" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

function BasicsSection({ f }) {
  const event = f.event;
  if (!event) return null;
  const birthday = event.id === "birthday";
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={event.nameLabels[0]}>
          <input className={inputClass} value={f.partnerOne} onChange={(e) => f.setPartnerOne(e.target.value)} placeholder={event.namePlaceholders[0]} autoComplete="off" maxLength={40} data-testid="name-one-input" />
        </Field>
        <Field label={event.nameLabels[1]} optional={birthday}>
          <input className={inputClass} value={f.partnerTwo} onChange={(e) => f.setPartnerTwo(e.target.value)} placeholder={event.namePlaceholders[1]} autoComplete="off" maxLength={40} data-testid="name-two-input" />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={event.dateLabel}>
          <input type="date" className={inputClass} value={f.date} onChange={(e) => f.setDate(e.target.value)} data-testid="date-input" />
        </Field>
        <Field label="City" optional>
          <input className={inputClass} value={f.city} onChange={(e) => f.setCity(e.target.value)} placeholder="Austin" autoComplete="off" maxLength={60} data-testid="city-input" />
        </Field>
      </div>
      {f.asksAge && (
        <Field label="Turning" optional>
          <input type="number" inputMode="numeric" min={1} max={120} className={inputClass} value={f.age}
            onChange={(e) => f.setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="5" data-testid="age-input" />
          <span className="mt-0.5 block text-xs text-[#9B8598]">Shown as the big number. Ages 1–12 get the kids' party style.</span>
        </Field>
      )}
    </div>
  );
}

export function PhotoRoleTags({ index, role, onChange }) {
  return <div role="group" aria-label={`Photo ${index + 1} role`} className="flex flex-wrap gap-1">
    {["Bride", "Groom"].map(label => {
      const value = label.toLowerCase();
      const selected = role === value;
      return <button key={value} type="button" aria-pressed={selected} onClick={() => onChange(selected ? undefined : value)}
        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${selected ? "bg-[#8D1B63] text-white" : "bg-[#F3E8F0] text-[#674453]"}`}>
        {label}
      </button>;
    })}
  </div>;
}

// Video length and its price.
function LengthSection({ f }) {
  if (f.durations.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Video length" className="grid grid-cols-3 gap-2">
      {f.durations.map((seconds) => {
        const price = f.costOf(seconds);
        const selected = Number(f.duration) === Number(seconds);
        return (
          <button key={seconds} type="button" role="radio" aria-checked={selected} onClick={() => f.setDuration(Number(seconds))} data-testid={`length-${seconds}`}
            className={`rounded-2xl border px-3 py-2.5 text-left transition ${selected ? "border-[#C80A76] bg-[#FFF0F7] shadow-[0_0_0_3px_rgba(200,10,118,0.10)]" : "border-[#ECD5E2] bg-white hover:border-[#D9A9C6]"}`}>
            <span className="block font-heading text-lg font-extrabold text-[#32113A]">{seconds}s</span>
            <span className="block text-[11px] font-semibold text-[#8D1B63]">{price > 0 ? `${price} credits` : "Free"}</span>
          </button>
        );
      })}
    </div>
  );
}

function PhotosSection({ f }) {
  const inputRef = useRef(null);
  const { photos, maxPhotos, uploading } = f;
  const showRoles = f.event?.id === "wedding" && maxPhotos > 1;
  if (!f.usesPhotos) {
    return (
      <p className="rounded-2xl border border-[#ECD5E2] bg-white px-4 py-3 text-sm leading-6 text-[#7A6478]">
        <span className="font-semibold text-[#32113A]">{f.look?.name || "This look"}</span> doesn't use photos — it's built from your names, date and city.
        {photos.length ? " Your photos are kept in case you switch to another look." : ""}
      </p>
    );
  }
  return (
    <div>
      {showRoles && photos.length > 0 && <p className="mb-3 text-sm text-[#7A6478]">Tag solo portraits as Bride or Groom. The other photos are used as couple photos.</p>}
      {photos.length > 0 && (
        <div className={`mb-3 grid gap-2.5 sm:grid-cols-4 ${showRoles ? "grid-cols-2" : "grid-cols-3"}`}>
          {photos.map((url, index) => (
            <div key={url} className="space-y-2">
            <div className="group relative aspect-square overflow-hidden rounded-2xl border border-black/10">
              <img src={`${BACKEND_URL}${url}`} alt={`Your photo ${index + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => f.setPhotos(photos.filter((_, i) => i !== index))} className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white" aria-label={`Remove photo ${index + 1}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {showRoles && <PhotoRoleTags index={index} role={f.photoRoles[url]}
              onChange={role => f.setPhotoRoles(roles => ({...roles, [url]: role}))} />}
            </div>
          ))}
        </div>
      )}
      {photos.length < maxPhotos && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex w-full flex-col items-center gap-1.5 rounded-3xl border-2 border-dashed border-[#D9A9C6] bg-[#FFF6FB] px-4 py-6 text-center transition hover:border-[#B6548F]"
          data-testid="photo-upload-btn"
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-[#B41374] shadow-[0_4px_12px_rgba(138,20,104,0.12)]">
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          </span>
          <span className="text-sm font-semibold text-[#32113A]">{uploading ? "Uploading…" : photos.length ? "Add more photos" : "Add your photos"}</span>
          <span className="text-xs text-[#7A6478]">Up to {maxPhotos} · JPG, PNG or WebP</span>
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" data-testid="photo-file-input" onChange={(e) => { f.uploadPhotos(e.target.files); e.target.value = ""; }} />
      {!photos.length && (
        <p className="mt-3 text-sm leading-6 text-[#7A6478]">
          {f.needsPhoto ? "This look needs at least one photo. Add one, or choose a look below that works without." : "No photos? No problem — we'll use the designed background of the look you choose."}
        </p>
      )}
    </div>
  );
}

function LookTile({ look, selected, needsPhoto, onSelect }) {
  const [c0, c1, c2] = [look.bg || "#32113A", look.swatch?.[1] || look.bg || "#6D3B63", look.swatch?.[2] || "#D4AF37"];
  const poster = useTemplatePreviews()[look.id]?.poster;
  const [posterFailed, setPosterFailed] = useState(false);
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className="w-[96px] shrink-0 text-center" data-testid={`look-${look.id}`}>
      <span
        className={`relative block h-[170px] w-[96px] overflow-hidden rounded-2xl border-[2.5px] transition ${selected ? "border-[#C80A76] shadow-[0_0_0_3px_rgba(200,10,118,0.12)]" : "border-transparent"}`}
        style={{ background: `linear-gradient(165deg, ${c0} 0%, ${c1} 70%, ${c2} 130%)` }}
      >
        {poster && !posterFailed ? (
          <img src={poster} alt="" loading="lazy" width="96" height="170" onError={() => setPosterFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="absolute inset-x-0 top-[40%] px-1 text-center text-[17px] leading-5" style={{ color: look.text || "#fff", fontFamily: look.font || "serif" }}>{look.name}</span>
        )}
        {selected && <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[#C80A76] text-white"><Check className="h-3 w-3" /></span>}
        {needsPhoto && <span className="absolute inset-x-1 bottom-1.5 rounded-full bg-black/45 px-1 py-0.5 text-[9px] font-semibold text-white">Needs a photo</span>}
      </span>
      <span className={`mt-1.5 block text-xs ${selected ? "font-semibold text-[#32113A]" : "text-[#7A6478]"}`}>{look.name}</span>
    </button>
  );
}

function LookSection({ f }) {
  if (!f.looks.length) return <div className="h-[150px] animate-pulse rounded-2xl bg-[#F3E8F0]" aria-busy="true" />;
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2" role="list">
      {f.looks.map((item) => (
        <LookTile key={item.id} look={item} selected={item.id === f.template} needsPhoto={NEEDS_PHOTO.has(item.id) && !f.photos.length} onSelect={() => f.setTemplate(item.id)} />
      ))}
    </div>
  );
}

function MusicSection({ f }) {
  const [tracks, setTracks] = useState([]);
  const [open, setOpen] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    axios.get(`${API}/music`).then((r) => { if (!cancelled) setTracks(r.data); }).catch(() => {});
    return () => { cancelled = true; audioRef.current?.pause(); };
  }, []);

  const eligible = tracks.filter((item) => !item.isCustomUrl && (!Array.isArray(item.categories) || !item.categories.length || item.categories.includes(f.event?.musicCategory)));
  const selected = tracks.find((item) => item.id === f.musicId);

  const toggle = (item) => {
    audioRef.current?.pause();
    if (playingId === item.id) { setPlayingId(null); return; }
    const audio = new Audio(`${BACKEND_URL}${item.url}`);
    audio.volume = 0.7;
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    audioRef.current = audio;
    setPlayingId(item.id);
  };

  return (
    <div className="rounded-2xl border border-[#ECD5E2] bg-white">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF0F7] text-[#B41374]"><Music className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7A6478]">{f.musicId ? "Picked for you" : "No music"}</div>
          <div className="truncate text-sm font-semibold text-[#32113A]">{selected ? selected.title : f.musicId ? "Soundtrack" : "Silent video"}</div>
        </div>
        {selected && (
          <button type="button" onClick={() => toggle(selected)} className="grid h-9 w-9 place-items-center rounded-full bg-[#F3E8F0] text-[#32113A]" aria-label={playingId === selected.id ? "Pause preview" : "Play preview"}>
            {playingId === selected.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
        <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 text-sm font-semibold text-[#C80A76]" aria-expanded={open}>
          Change <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <ul className="space-y-1 border-t border-[#F1E3EC] p-2">
          {[{ id: null, title: "No music", mood: "A silent video" }, ...eligible].map((item) => {
            const active = (f.musicId || null) === item.id;
            return (
              <li key={item.id || "none"} className={`flex items-center gap-2 rounded-xl px-2 ${active ? "bg-[#FFF0F7]" : ""}`}>
                <button type="button" onClick={() => f.setMusicId(item.id)} className="min-w-0 flex-1 py-2 text-left">
                  <span className="block truncate text-sm font-semibold text-[#32113A]">{item.title}</span>
                  {item.mood && <span className="block truncate text-xs text-[#7A6478]">{item.mood}{item.duration ? ` · ${item.duration}s` : ""}</span>}
                </button>
                {item.id && (
                  <button type="button" onClick={() => toggle(item)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-[#32113A] shadow-sm" aria-label={playingId === item.id ? "Pause preview" : `Play ${item.title}`}>
                    {playingId === item.id ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                )}
                {active && <Check className="h-4 w-4 shrink-0 text-[#C80A76]" aria-label="Selected" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Everything that used to be mandatory-looking but is rarely needed.
function MoreOptions({ f }) {
  const [open, setOpen] = useState(false);
  const { event } = f;
  const wedding = event?.id === "wedding";
  const updateRow = (index, key, value) => f.setSchedule(f.schedule.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  return (
    <div className="rounded-2xl border border-[#ECD5E2] bg-white">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-4 py-3 text-left" aria-expanded={open}>
        <span>
          <span className="block text-sm font-semibold text-[#32113A]">More options</span>
          <span className="block text-xs text-[#7A6478]">{wedding ? "Venue, message, events" : "Venue, message"}</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-[#7A6478] transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-[#F1E3EC] p-4">
          <Field label="Venue" optional>
            <input className={inputClass} value={f.venueName} onChange={(e) => f.setVenueName(e.target.value)} placeholder="Rosewood Gardens" maxLength={80} />
          </Field>
          {event.id === "engagement" && (
            <Field label="Ceremony time" optional>
              <input className={inputClass} value={f.schedule[0]?.time || ""} placeholder="6 PM" maxLength={20}
                onChange={(e) => f.setSchedule(e.target.value ? [{ name: "Ring ceremony", time: e.target.value }] : [])} />
            </Field>
          )}
          <Field label={`Message (${f.message.length}/${MESSAGE_MAX})`} optional>
            <textarea className={`${inputClass} resize-none`} rows={3} maxLength={MESSAGE_MAX} value={f.message} onChange={(e) => f.setMessage(e.target.value)} />
          </Field>
          {wedding && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7A6478]">Events <span className="ml-1 rounded-full bg-[#F3E8F0] px-2 py-0.5 text-[10px] normal-case tracking-normal">Optional</span></span>
                <button type="button" disabled={f.schedule.length >= MAX_EVENTS} onClick={() => f.setSchedule([...f.schedule, { name: "", time: "" }])} className="inline-flex items-center gap-1 text-sm font-semibold text-[#C80A76] disabled:opacity-40">
                  <Plus className="h-4 w-4" /> Add event
                </button>
              </div>
              <div className="space-y-2">
                {f.schedule.map((row, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input className="min-w-0 flex-1 rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm outline-none focus:border-[#C80A76]" value={row.name} onChange={(e) => updateRow(index, "name", e.target.value)} placeholder="Ceremony" maxLength={40} aria-label={`Event ${index + 1} name`} />
                    <input className="w-28 rounded-xl border border-[#ECD5E2] bg-white px-3 py-2 text-sm outline-none focus:border-[#C80A76]" value={row.time} onChange={(e) => updateRow(index, "time", e.target.value)} placeholder="4:30 PM" maxLength={20} aria-label={`Event ${index + 1} time`} />
                    <button type="button" onClick={() => f.setSchedule(f.schedule.filter((_, i) => i !== index))} className="text-[#A99BA2] hover:text-red-500" aria-label={`Remove event ${index + 1}`}><X className="h-4 w-4" /></button>
                  </div>
                ))}
                {!f.schedule.length && <p className="text-sm text-[#7A6478]">Ceremony, reception, rehearsal dinner… add up to {MAX_EVENTS} with their times.</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// A faithful-enough stand-in for the video: the look's colours, plus the user's
// own words and first photo, updating as they type.
function LivePreview({ f, className = "" }) {
  const { event, look, partnerOne, partnerTwo, date, city, photos } = f;
  const names = event?.id === "birthday" ? [partnerOne, partnerTwo].filter(Boolean).join(" ") || "Priya" : `${partnerOne || event?.namePlaceholders[0] || "Aisha"} & ${partnerTwo || event?.namePlaceholders[1] || "Rohan"}`;
  const bg = look?.bg || "#4A1635";
  const accent = look?.swatch?.[2] || "#D4AF37";
  const text = look?.text || "#FFF8F0";
  const dateText = formatDate(date) || "Your date";
  return (
    <div className={`relative aspect-[9/16] w-full overflow-hidden rounded-[1.6rem] shadow-[0_24px_60px_rgba(67,26,53,0.28)] ${className}`} style={{ background: `linear-gradient(165deg, ${bg} 0%, ${look?.swatch?.[1] || bg} 75%, ${accent} 160%)`, color: text }}>
      {photos[0] && <img src={`${BACKEND_URL}${photos[0]}`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
      <div className="absolute inset-0" style={{ background: photos[0] ? "linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.55))" : "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.14), transparent 55%)" }} />
      <div className="relative flex h-full flex-col items-center justify-center px-6 text-center" style={{ fontFamily: look?.font || "'Cormorant Garamond', serif" }}>
        <div className="text-[10px] uppercase tracking-[0.28em] opacity-80" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>{event?.eyebrow || "Your celebration"}</div>
        <div className="mt-3 text-[2.1rem] font-semibold leading-[1.05] sm:text-[2.4rem]">{names}</div>
        <div className="mt-3 h-px w-10" style={{ background: accent }} />
        <div className="mt-3 text-lg italic opacity-90">{dateText}</div>
        {city && <div className="mt-1 text-sm opacity-75">{city}</div>}
      </div>
      <div className="absolute left-3 top-3 rounded-full bg-black/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur">{look?.name || "Preview"} · {f.duration}s</div>
    </div>
  );
}

/**
 * The preview area: the selected look's real sample video ("Sample"), or the
 * live mock-up with the user's own words ("Yours"). Falls back to "Yours" for
 * templates without a generated preview.
 */
function PreviewPanel({ f, className = "" }) {
  const previews = useTemplatePreviews();
  const preview = f.template ? previews[f.template] : null;
  const [tab, setTab] = useState("sample");
  const [muted, setMuted] = useState(true);
  const videoRef = useRef(null);
  const showSample = Boolean(preview) && tab === "sample";
  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !muted;
    setMuted(!muted);
    if (muted) video.play().catch(() => {});
  };
  return (
    <div className={className}>
      {preview && (
        <div className="mb-3 flex justify-center">
          <div className="inline-flex rounded-full border border-[#ECD5E2] bg-white p-1 text-xs font-semibold" role="tablist" aria-label="Preview">
            {[["sample", "Sample video"], ["yours", "With your details"]].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`rounded-full px-3 py-1.5 transition ${tab === key ? "bg-[#32113A] text-white" : "text-[#7A6478]"}`} data-testid={`preview-tab-${key}`}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {showSample ? (
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.6rem] bg-[#32113A] shadow-[0_24px_60px_rgba(67,26,53,0.28)]">
          <video key={preview.video} ref={videoRef} src={preview.video} poster={preview.poster} autoPlay muted={muted} loop playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Sample ${f.look?.name || ""} video`} data-testid="sample-video" />
          <button type="button" onClick={toggleSound} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur" aria-label={muted ? "Play sample with sound" : "Mute sample"}>
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />} {muted ? "Sound" : "Mute"}
          </button>
          <span className="absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur">Sample · {f.look?.name}</span>
        </div>
      ) : (
        <LivePreview f={f} />
      )}
      <p className="mt-2 text-center text-[11px] text-[#7A6478]">{showSample ? "A sample made with this look. Yours will use your names, date, photos and music." : "A quick mock-up with your details. The real video is animated with music."}</p>
    </div>
  );
}

function CreateBar({ f }) {
  const label = f.cost > 0 ? `Create my video · ${f.cost} credits` : "Create my video";
  return (
    <div>
      <PrimaryButton onClick={f.create} data-testid="create-video-btn"><Sparkles className="h-4 w-4" aria-hidden="true" /> {label}</PrimaryButton>
      <p className="mt-2 text-center text-xs text-[#7A6478]">
        {f.cost > 0 ? (f.signedIn ? `You have ${f.walletBalance ?? 0} credits.` : "Sign in with Google — new accounts get 100 free credits.") : f.signedIn ? "Free · takes about a minute" : "Free · you'll sign in with Google to save it"}
      </p>
      {f.signedIn && f.insufficientCredits && (f.freePreviewLeft ? <FreeWatermarkOption price={f.cost} onConfirm={f.createPreview} /> : <FreeUsedNote />)}
    </div>
  );
}

function RenderingView({ f }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((v) => (v + 1) % RENDER_MESSAGES.length), 2600);
    return () => clearInterval(timer);
  }, []);
  const pct = Math.max(0, Math.min(100, Math.round(f.jobProgress * 100)));
  return (
    <div className="mx-auto max-w-sm text-center" role="status" aria-live="polite">
      <div className="relative mx-auto w-[220px]">
        <LivePreview f={f} />
        <div className="absolute inset-0 grid place-items-center rounded-[1.6rem] bg-black/45 backdrop-blur-[2px]"><Loader2 className="h-9 w-9 animate-spin text-white" /></div>
      </div>
      <h2 className="mt-6 font-heading text-2xl font-extrabold text-[#32113A]">Making your video… {f.jobStatus === "rendering" ? `${pct}%` : ""}</h2>
      <p className="mt-1 h-6 text-sm text-[#7A6478]">{RENDER_MESSAGES[index]}</p>
      <div className="mx-auto mt-4 h-2 max-w-[260px] overflow-hidden rounded-full bg-[#EBD3E0]"><div className="h-full rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] transition-all duration-500" style={{ width: `${f.jobStatus === "rendering" ? Math.max(pct, 6) : 6}%` }} /></div>
      <p className="mt-3 text-xs text-[#7A6478]">This usually takes a minute or two. You can keep this tab open.</p>
    </div>
  );
}

function ResultView({ f }) {
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  // Paid videos can be copied to permanent storage (they'd otherwise expire after 10 days).
  const save = async () => {
    setSaving(true);
    try {
      const { data } = await axios.post(`${API}/renders/${f.renderMeta.id}/save`, {}, { headers: { Authorization: `Bearer ${f.credential}` } });
      f.setRenderMeta({ ...f.renderMeta, savedUrl: data.savedUrl, canSave: false });
      toast.success("Saved. Find it any time in My Downloads.");
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save the video");
    } finally {
      setSaving(false);
    }
  };
  const download = async () => {
    setDownloading(true);
    try {
      await downloadVideoFile(f.videoUrl);
      track("invitation_video_downloaded", { template_id: f.template, template_category: f.event?.label });
    } catch {
      toast.error("Could not download the video. Please try again.");
    } finally {
      setDownloading(false);
    }
  };
  const share = async () => {
    const shareData = { title: "You're invited", text: "Watch our invitation", url: f.videoUrl.split("?")[0] };
    track("invitation_video_shared", { template_id: f.template });
    if (navigator.share) {
      try { await navigator.share(shareData); } catch { /* cancelled */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shareData.url}`)}`, "_blank", "noopener");
  };
  if (f.renderMeta?.locked) {
    const price = f.renderMeta.unlockCredits;
    return (
      <div className="mx-auto max-w-sm text-center">
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">Your preview is ready</h2>
        <p className="mt-2 text-sm leading-6 text-[#7A6478]">This is the watermarked version. Remove the watermark to download and share it.</p>
        <video src={f.videoUrl} controls playsInline autoPlay muted loop className="mx-auto mt-5 aspect-[9/16] w-[240px] rounded-[1.4rem] bg-[#32113A] shadow-[0_24px_60px_rgba(67,26,53,0.28)]" aria-label="Your watermarked preview" />
        <div className="mt-6 space-y-3">
          <PrimaryButton onClick={f.unlockPreview} data-testid="unlock-video-btn"><Lock className="h-4 w-4" /> Remove watermark · {price} credits</PrimaryButton>
          <p className="text-xs text-[#7A6478]">{f.signedIn ? `You have ${f.walletBalance ?? 0} credits.` : ""} Your video is saved in My Downloads, so you can unlock it later.</p>
          <button type="button" onClick={f.reset} className="text-sm font-semibold text-[#C80A76]" data-testid="create-new-reel-btn">Make another video</button>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-sm text-center">
      <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">Your video is ready 🎉</h2>
      <video src={f.videoUrl} controls playsInline autoPlay muted loop className="mx-auto mt-5 aspect-[9/16] w-[240px] rounded-[1.4rem] bg-[#32113A] shadow-[0_24px_60px_rgba(67,26,53,0.28)]" aria-label="Your finished invitation video" />
      <div className="mt-6 space-y-3">
        <PrimaryButton onClick={download} disabled={downloading} data-testid="download-video-btn">
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {downloading ? "Preparing download…" : "Download video"}
        </PrimaryButton>
        <button type="button" onClick={share} className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E8C9DB] bg-white px-6 py-3 text-base font-semibold text-[#8D1B63] transition hover:bg-[#FFF0F7]"><Share2 className="h-4 w-4" /> Share</button>
        {f.renderMeta?.canSave && !f.renderMeta.savedUrl && (
          <button type="button" onClick={save} disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E8C9DB] bg-white px-6 py-3 text-sm font-semibold text-[#32113A] transition hover:bg-[#FFF0F7] disabled:opacity-60" data-testid="save-video-btn">{saving ? "Saving…" : "Save to my videos (kept permanently)"}</button>
        )}
        {f.renderMeta?.savedUrl && <p className="text-xs font-semibold text-emerald-700">Saved · it will stay in My Downloads</p>}
        <button type="button" onClick={f.reset} className="text-sm font-semibold text-[#C80A76]" data-testid="create-new-reel-btn">Make another video</button>
      </div>
    </div>
  );
}

// ───────────────────────────── page ─────────────────────────────

function ProgressBar({ step }) {
  return (
    <div className="mb-5">
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((name, index) => <span key={name} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24]" : "bg-[#EBD3E0]"}`} />)}
      </div>
      <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C80A76]">Step {step + 1} of {STEPS.length}</div>
    </div>
  );
}

const MOBILE_COPY = {
  event: { title: "What are you celebrating?", hint: "Pick one. We'll choose a beautiful look and music for you." },
  basics: { title: "Tell us the basics", hint: "Just the essentials. You can fine-tune later." },
  photos: { title: "Choose a style", hint: "Pick a look. Some use your photos — adding them is optional." },
  review: { title: "Here's your video", hint: "Looks and music are already chosen. Change anything you like." },
};

function MobileFlow({ f }) {
  const name = STEPS[f.step];
  const next = () => {
    if (name === "basics") {
      const problem = f.basicsError();
      if (problem) { toast.error(problem); return; }
      f.ensureHumanPass().catch(() => {}); // warm the security pass; surfaced properly on create
    }
    if (name === "photos" && f.needsPhoto && !f.photos.length) { toast.error("This look needs a photo. Add one, or pick another look."); return; }
    f.goToStep(f.step + 1);
  };
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-3 flex items-center gap-3">
        {f.step > 0 && <button type="button" onClick={() => f.goToStep(f.step - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-[#ECD5E2] bg-white text-[#32113A]" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>}
      </div>
      <ProgressBar step={f.step} />
      <h1 className="font-heading text-[1.7rem] font-extrabold leading-tight tracking-tight text-[#32113A]">{MOBILE_COPY[name].title}</h1>
      <p className="mt-1.5 text-sm leading-6 text-[#7A6478]">{MOBILE_COPY[name].hint}</p>
      <div className="mt-5 space-y-5">
        {name === "event" && <><AIEntryCard /><EventPicker f={f} /></>}
        {name === "basics" && <BasicsSection f={f} />}
        {name === "photos" && (<><LookSection f={f} /><div><SectionTitle title="Photos" badge={f.usesPhotos ? <Optional /> : null} /><PhotosSection f={f} /></div></>)}
        {name === "review" && (
          <>
            <PreviewPanel f={f} className="mx-auto max-w-[260px]" />
            <div><SectionTitle title="Look" /><LookSection f={f} /></div>
            <div><SectionTitle title="Video length" /><LengthSection f={f} /></div>
            <div><SectionTitle title="Music" badge={<Optional />} /><MusicSection f={f} /></div>
            <MoreOptions f={f} />
          </>
        )}
      </div>
      <div className="mt-7">
        {name === "review" ? <CreateBar f={f} /> : name !== "event" && <PrimaryButton onClick={next} data-testid="continue-btn">{name === "photos" && f.usesPhotos && !f.photos.length && !f.needsPhoto ? "Skip photos" : "Continue"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></PrimaryButton>}
      </div>
    </div>
  );
}

function DesktopFlow({ f }) {
  return (
    <div className="mx-auto grid max-w-[1180px] gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="rounded-[2rem] border border-[#EADFD9] bg-white p-8 shadow-[0_20px_70px_rgba(74,22,53,0.07)]">
        <AIEntryCard compact />
        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C80A76]">Create your video</div>
        <h1 className="mb-4 mt-1 font-heading text-4xl font-extrabold tracking-tight text-[#32113A]">What are you celebrating?</h1>
        <EventPicker f={f} compact />
        {f.event ? (
          <div className="mt-6 divide-y divide-[#F1E3EC]">
            <section className="py-6"><SectionTitle n="1" title="The basics" /><BasicsSection f={f} /></section>
            <section className="py-6"><SectionTitle n="2" title="Video length" /><LengthSection f={f} /></section>
            <section className="py-6"><SectionTitle n="3" title="Photos" badge={<Optional />} /><PhotosSection f={f} /></section>
            <section className="py-6"><SectionTitle n="4" title="Look" badge={<span className="text-xs font-semibold text-[#C80A76]">Picked for {f.event.label.toLowerCase()}s</span>} /><LookSection f={f} /></section>
            <section className="py-6"><SectionTitle n="5" title="Music" badge={<Optional />} /><MusicSection f={f} /><div className="mt-4"><MoreOptions f={f} /></div></section>
            <section className="pt-6"><div className="max-w-sm"><CreateBar f={f} /></div></section>
          </div>
        ) : (
          <p className="mt-6 text-[#7A6478]">Pick an event to begin. We'll choose a beautiful look and music for you.</p>
        )}
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[2rem] bg-gradient-to-b from-[#FFF1F7] to-[#FFF8EE] p-6">
          <PreviewPanel f={f} className="mx-auto max-w-[300px]" />
        </div>
      </aside>
    </div>
  );
}

export default function CreateFlowPage() {
  const f = useCreateFlow();
  const desktop = useIsDesktop();
  const done = Boolean(f.videoUrl);

  return (
    <MarketingLayout>
      <main className="create-video-shell px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <Dialog open={f.loginOpen} onOpenChange={f.setLoginOpen}>
          <DialogContent className="max-w-md rounded-3xl border-[#EBD3E0] bg-white p-0 shadow-[0_24px_80px_rgba(50,17,58,0.22)]">
            <div className="rounded-t-3xl bg-[#FFF6FA] px-6 py-5">
              <DialogHeader>
                <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">One last step</DialogTitle>
                <DialogDescription className="pt-2 leading-6 text-neutral-600">Sign in with Google to create your video. It starts automatically, and we'll keep it in your downloads.</DialogDescription>
              </DialogHeader>
            </div>
            <div className="px-6 pb-6 pt-4"><GoogleSignInButton className="min-h-[40px] min-w-[200px]" text="continue_with" /></div>
          </DialogContent>
        </Dialog>
        <CreditTopUpModal
          open={f.topUpOpen}
          onClose={() => { f.setTopUpOpen(false); f.setResumeAfterTopUp(false); }}
          credential={f.credential}
          userEmail={f.user?.email}
          requiredCredits={f.cost}
          onSuccess={f.handleTopUpSuccess}
        />
        {done ? (
          <ResultView f={f} />
        ) : f.rendering ? (
          <RenderingView f={f} />
        ) : desktop ? (
          <DesktopFlow f={f} />
        ) : (
          <MobileFlow f={f} />
        )}
      </main>
    </MarketingLayout>
  );
}
