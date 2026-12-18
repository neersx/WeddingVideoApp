// The "create a video" wizard.
//
// Six chapters: occasion → names, date and place → look and length → photos
// and music → other events → create. Birthdays skip the events chapter. A look
// and a soundtrack are pre-picked for the event, so every chapter after the
// second can be passed straight through.
//
// The "stage" shows the video while the person answers: the look's sample
// video while they choose a look, otherwise a mock-up built from their own
// words, photos and events. Phones get the stage on top with the chapter in a
// sheet below it; wide screens put the stage in a sticky column on the right.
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
    // The picture on the occasion card; the pre-selected look still comes from defaultLookFor.
    cardLook: "circle-the-date",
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

const STEPS = ["event", "basics", "look", "media", "events", "review"];
// Birthdays have no list of functions.
const stepsFor = (event) => (event?.id === "birthday" ? STEPS.filter((name) => name !== "events") : STEPS);
const MESSAGE_MAX = 120;
const MAX_EVENTS = 6;

// The main event's name, by occasion and audience; it is always the first row of the timeline.
const mainEventName = (event) => {
  if (event?.id === "wedding") return AUDIENCE === "muslim" ? "Nikah" : "Wedding";
  if (event?.id === "engagement") return AUDIENCE === "indian" ? "Engagement" : "Ring ceremony";
  return "";
};
// One-tap suggestions for other functions, by occasion and audience.
const EVENT_SUGGESTIONS = {
  wedding: {
    indian: ["Haldi", "Mehendi", "Sangeet", "Baraat", "Reception"],
    muslim: ["Mehndi", "Baraat", "Walima", "Reception"],
    default: ["Rehearsal dinner", "Welcome drinks", "Reception", "Farewell brunch"],
  },
  engagement: {
    indian: ["Roka", "Cocktail night", "Dinner"],
    default: ["Dinner", "After-party"],
  },
};
const suggestionsFor = (event) => {
  const byAudience = EVENT_SUGGESTIONS[event?.id];
  return byAudience ? byAudience[AUDIENCE] || byAudience.default : [];
};

// "2026-11-20" → "Fri, Nov 20". Used for the other events' rows.
export const formatShortDate = (iso) => {
  const [year, month, day] = String(iso || "").split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};
// Rows with a date first, in date order; rows without keep the order they were added in.
const byDate = (rows) => rows.map((row, index) => ({ row, index }))
  .sort((a, b) => (a.row.date && b.row.date ? a.row.date.localeCompare(b.row.date) : a.row.date ? -1 : b.row.date ? 1 : a.index - b.index) || a.index - b.index)
  .map(({ row }) => row);
const rowTime = (row) => [formatShortDate(row.date), row.time.trim()].filter(Boolean).join(" · ");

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
  // Other functions: { name, date (yyyy-mm-dd), time (free text, e.g. "After Asr"), venue }.
  const [schedule, setSchedule] = useState([]);
  // Optional time of the main event, shown as the first row of the timeline.
  const [mainTime, setMainTime] = useState("");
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
  const steps = stepsFor(event);
  const rendering = jobStatus === "queued" || jobStatus === "rendering";

  // Looks for this event: the default at the front, then the admin's sequence
  // (sortOrder, set in Admin → Audiences & defaults). Ties go to looks made for
  // this visitor's audience, then to looks that work without photos.
  const looks = useMemo(() => {
    if (!templates || !event) return [];
    return templates
      .filter((item) => event.categories.includes(item.category) && item.isActive !== false)
      .sort((a, b) => {
        const preferred = defaultLookFor(event, AUDIENCE, lookDefaults);
        if (a.id === preferred) return -1;
        if (b.id === preferred) return 1;
        const needA = NEEDS_PHOTO.has(a.id) ? 1 : 0;
        const needB = NEEDS_PHOTO.has(b.id) ? 1 : 0;
        return (a.sortOrder || 100) - (b.sortOrder || 100) || audienceRank(a) - audienceRank(b) || needA - needB;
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
      setMainTime("");
    }
    track("create_flow_event_selected", { event_type: id });
  };

  const goToStep = (index) => {
    setStep(index);
    track("create_flow_step", { step_name: steps[index] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goToStepName = (name) => goToStep(Math.max(0, steps.indexOf(name)));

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

  // The timeline as the renderer wants it: the main event (only when it has a
  // time), then the other functions in date order.
  const scheduleRows = useCallback(() => {
    if (!["wedding", "engagement"].includes(event?.id)) return [];
    const others = byDate(schedule.filter((row) => row.name.trim()))
      .map((row) => ({ name: row.name.trim(), time: rowTime(row), venue: row.venue.trim() }));
    const main = mainTime.trim() ? [{ name: mainEventName(event), time: mainTime.trim(), venue: venueName.trim(), isMain: true }] : [];
    return [...main, ...others];
  }, [event, schedule, mainTime, venueName]);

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
        schedule: scheduleRows(),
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
  }, [refreshWallet, template, partnerOne, partnerTwo, age, asksAge, date, venueName, city, message, event, photos, photoRoles, usesPhotos, maxPhotos, musicId, scheduleRows, duration, credential, signOut, ensureHumanPass, pollJob]);

  // "Create my video" (or "Try it free" with a watermark): checks everything in
  // the order the person would fix it.
  const run = async (preview) => {
    const problem = basicsError();
    if (problem) {
      toast.error(problem);
      goToStepName("basics");
      return;
    }
    if (needsPhoto && photos.length < 1) {
      toast.error("This look needs at least one photo — add one, or pick a different look.");
      goToStepName("media");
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
    setMainTime("");
    setStep(0);
    window.scrollTo({ top: 0 });
  };

  return {
    renderMeta, setRenderMeta,
    user, credential, signedIn, event, eventId, lookDefaults, looks, look, template, step, steps, rendering, mainTime, setMainTime, scheduleRows, jobStatus, jobProgress, videoUrl,
    partnerOne, partnerTwo, age, asksAge, date, city, venueName, message, schedule, duration, durations, photos, photoRoles, setPhotoRoles, uploading, musicId,
    cost, costOf, insufficientCredits, freePreviewLeft, maxPhotos, needsPhoto, usesPhotos, walletBalance, loginOpen, topUpOpen,
    setPartnerOne, setPartnerTwo, setAge, setDate, setCity, setVenueName, setSchedule, setDuration, setTemplate, setPhotos, setLoginOpen, setTopUpOpen,
    setMessage: (value) => { setMessage(value); setMessageTouched(true); },
    setMusicId: (value) => { setMusicId(value); setMusicTouched(true); },
    chooseEvent, goToStep, goToStepName, uploadPhotos, basicsError, create, createPreview, unlockPreview, reset, ensureHumanPass, handleTopUpSuccess, setResumeAfterTopUp,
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

const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, serif" };
const CHAPTER_WORDS = ["one", "two", "three", "four", "five", "six"];
const STEP_LABELS = { event: "Occasion", basics: "Names", look: "Look", media: "Media", events: "Events", review: "Create" };
const NEXT_LABELS = { look: "Next: choose a style", media: "Next: photos and music", events: "Next: other events", review: "Next: review" };

function ChapterHeader({ index, total, title, hint, onBack }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        {onBack && (
          <button type="button" onClick={onBack} className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#E9D3DF] bg-white text-[#32113A] transition hover:border-[#C80A76]" aria-label="Back" data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8D1B63]">{index === total - 1 ? "The final chapter" : `Chapter ${CHAPTER_WORDS[index]}`}</span>
        <span className="h-px flex-1 bg-[#E9D3DF]" aria-hidden="true" />
      </div>
      <h1 className="mt-3 text-[2.4rem] font-semibold leading-[1.04] text-[#32113A] lg:text-[2.9rem]" style={SERIF}>{title}</h1>
      {hint && <p className="mt-2 text-[15px] leading-6 text-[#6E5A68]">{hint}</p>}
    </div>
  );
}

// Chapter one: three big photo cards, each showing the look that occasion starts with.
function OccasionCards({ f }) {
  const previews = useTemplatePreviews();
  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="What are you celebrating?">
      {EVENTS.map((item, index) => {
        const Icon = item.icon;
        const selected = f.eventId === item.id;
        const poster = previews[item.cardLook || defaultLookFor(item, AUDIENCE, f.lookDefaults)]?.poster;
        const big = index === 0;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => { f.chooseEvent(item.id); f.goToStep(1); }}
            className={`group relative overflow-hidden rounded-[1.6rem] text-left transition hover:-translate-y-0.5 ${big ? "col-span-2 h-[230px] lg:h-[260px]" : "h-[170px]"} ${selected ? "ring-[3px] ring-[#C80A76] ring-offset-2 ring-offset-[#FBF6EF]" : ""}`}
            style={{ background: big ? "radial-gradient(circle at 80% 30%, #8D1B63 0%, #4A1635 45%, #1E0B22 100%)" : "linear-gradient(160deg,#4A1635,#8D1B63 60%,#E66B24 140%)" }}
            data-testid={`event-${item.id}`}
          >
            {/* The big card shows its poster whole, upright on the right; the small ones use it as a darkened backdrop. */}
            {poster && big && <img src={poster} alt="" loading="lazy" className="absolute bottom-4 right-4 top-4 aspect-[9/16] h-[calc(100%-2rem)] rotate-[4deg] rounded-xl object-cover shadow-[0_14px_30px_rgba(0,0,0,0.4)] transition duration-500 group-hover:rotate-[2deg] group-hover:scale-[1.03]" />}
            {poster && !big && <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]" />}
            {!big && <span className="absolute inset-0 bg-gradient-to-t from-[#1E0B22] via-[#1E0B22]/80 to-[#1E0B22]/25" aria-hidden="true" />}
            {!poster && <Icon className="absolute left-4 top-4 h-8 w-8 text-white/80" aria-hidden="true" />}
            <span className={`absolute bottom-0 left-0 p-4 ${big && poster ? "right-[140px] lg:right-[160px]" : "right-0"}`}>
              <span className={`block font-semibold leading-none text-white ${big ? "text-[2.1rem]" : "text-[1.6rem]"}`} style={SERIF}>{item.label}</span>
              <span className={`mt-1.5 block text-[13px] leading-5 text-white/90 ${big ? "" : "line-clamp-2"}`}>{item.blurb}</span>
            </span>
            {selected && <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-[#C80A76] text-white"><Check className="h-4 w-4" aria-hidden="true" /></span>}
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
  const indian = AUDIENCE === "indian" || AUDIENCE === "muslim";
  const nameOne = (
    <Field label={event.nameLabels[0]}>
      <input className={inputClass} value={f.partnerOne} onChange={(e) => f.setPartnerOne(e.target.value)} placeholder={event.namePlaceholders[0]} autoComplete="off" maxLength={40} data-testid="name-one-input" />
    </Field>
  );
  const nameTwo = (
    <Field label={event.nameLabels[1]} optional={birthday}>
      <input className={inputClass} value={f.partnerTwo} onChange={(e) => f.setPartnerTwo(e.target.value)} placeholder={event.namePlaceholders[1]} autoComplete="off" maxLength={40} data-testid="name-two-input" />
    </Field>
  );
  return (
    <div className="space-y-3">
      {birthday ? <div className="grid gap-3 sm:grid-cols-2">{nameOne}{nameTwo}</div> : (
        <>
          {nameOne}
          <div className="flex items-center gap-3 text-[1.7rem] italic leading-none text-[#B41374]" style={SERIF} aria-hidden="true">
            <span className="h-px flex-1 bg-[#E9D3DF]" />&amp;<span className="h-px flex-1 bg-[#E9D3DF]" />
          </div>
          {nameTwo}
        </>
      )}
      {f.asksAge && (
        <Field label="Turning" optional>
          <input type="number" inputMode="numeric" min={1} max={120} className={inputClass} value={f.age}
            onChange={(e) => f.setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="5" data-testid="age-input" />
          <span className="mt-0.5 block text-xs text-[#7A6478]">Shown as the big number. Ages 1–12 get the kids' party style.</span>
        </Field>
      )}
      <div className="flex items-center gap-3 pt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#8D1B63]">
        {birthday ? "The party" : `The ${mainEventName(event).toLowerCase()}`}<span className="h-px flex-1 bg-[#E9D3DF]" aria-hidden="true" />
      </div>
      <Field label={event.dateLabel}>
        <input type="date" className={inputClass} value={f.date} onChange={(e) => f.setDate(e.target.value)} data-testid="date-input" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Venue" optional>
          <input className={inputClass} value={f.venueName} onChange={(e) => f.setVenueName(e.target.value)} placeholder={indian ? "The Leela Palace" : "Rosewood Gardens"} autoComplete="off" maxLength={80} data-testid="venue-input" />
        </Field>
        <Field label="City" optional>
          <input className={inputClass} value={f.city} onChange={(e) => f.setCity(e.target.value)} placeholder={indian ? "Udaipur" : "Austin"} autoComplete="off" maxLength={60} data-testid="city-input" />
        </Field>
      </div>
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

// Video length and its price. Three lengths get friendly names, so nobody has to guess what 20s means.
const LENGTH_NAMES = ["Short", "Classic", "Full story"];
function LengthSection({ f }) {
  if (f.durations.length < 2) return null;
  const sorted = [...f.durations].map(Number).sort((a, b) => a - b);
  return (
    <div role="radiogroup" aria-label="Video length" className="grid grid-cols-3 gap-2">
      {f.durations.map((seconds) => {
        const price = f.costOf(seconds);
        const selected = Number(f.duration) === Number(seconds);
        const friendly = sorted.length === 3 ? LENGTH_NAMES[sorted.indexOf(Number(seconds))] : null;
        return (
          <button key={seconds} type="button" role="radio" aria-checked={selected} onClick={() => f.setDuration(Number(seconds))} data-testid={`length-${seconds}`}
            className={`rounded-2xl border px-2 py-3 text-center transition ${selected ? "border-[#C80A76] bg-[#FFF0F7] shadow-[0_0_0_3px_rgba(200,10,118,0.10)]" : "border-[#E9D3DF] bg-white hover:border-[#D9A9C6]"}`}>
            <span className="block text-base font-bold text-[#32113A]">{friendly || `${seconds}s`}</span>
            <span className="mt-0.5 block text-xs text-[#6E5A68]">{friendly ? `${seconds}s · ` : ""}{price > 0 ? `${price} credits` : "Free"}</span>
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

function LookCard({ look, poster, selected, best, needsPhoto, onSelect }) {
  const [posterFailed, setPosterFailed] = useState(false);
  const [c0, c1, c2] = [look.bg || "#32113A", look.swatch?.[1] || look.bg || "#6D3B63", look.swatch?.[2] || "#D4AF37"];
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect} data-testid={`look-${look.id}`}
      className={`group relative aspect-[9/14] overflow-hidden rounded-[1.4rem] border-[3px] text-left transition ${selected ? "border-[#C80A76] shadow-[0_12px_28px_rgba(200,10,118,0.22)]" : "border-transparent hover:border-[#E3BCD2]"}`}
      style={{ background: `linear-gradient(165deg, ${c0} 0%, ${c1} 70%, ${c2} 130%)` }}>
      {poster && !posterFailed ? (
        <img src={poster} alt="" loading="lazy" onError={() => setPosterFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-x-0 top-[38%] px-2 text-center text-xl leading-6" style={{ color: look.text || "#fff", fontFamily: look.font || "serif" }}>{look.name}</span>
      )}
      {best && <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#32113A] shadow-sm">Picked for you</span>}
      {selected && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-[#C80A76] text-white"><Check className="h-3.5 w-3.5" aria-hidden="true" /></span>}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2.5 pt-10">
        <span className="block text-[15px] font-bold leading-5 text-white">{look.name}</span>
        {needsPhoto && <span className="block text-[11px] font-semibold text-white/90">Needs a photo</span>}
      </span>
    </button>
  );
}

// Chapter three: the looks for this occasion as big poster cards, the best match first.
function LookCards({ f }) {
  const previews = useTemplatePreviews();
  const [showAll, setShowAll] = useState(false);
  if (!f.looks.length) return <div className="grid grid-cols-2 gap-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="aspect-[9/14] animate-pulse rounded-[1.4rem] bg-[#F3E8F0]" />)}</div>;
  const selectedIndex = f.looks.findIndex((item) => item.id === f.template);
  const shown = showAll ? f.looks : f.looks.slice(0, Math.max(6, selectedIndex + 1));
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Look">
        {shown.map((item, index) => (
          <LookCard key={item.id} look={item} poster={previews[item.id]?.poster} selected={item.id === f.template} best={index === 0}
            needsPhoto={NEEDS_PHOTO.has(item.id) && !f.photos.length} onSelect={() => f.setTemplate(item.id)} />
        ))}
      </div>
      {shown.length < f.looks.length && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-3 w-full rounded-full border border-[#E9D3DF] bg-white py-2.5 text-sm font-semibold text-[#8D1B63] transition hover:border-[#C80A76]" data-testid="more-looks-btn">
          Show {f.looks.length - shown.length} more looks
        </button>
      )}
    </div>
  );
}

// Music tracks, fetched once per page load.
let tracksPromise = null;
function useTracks() {
  const [tracks, setTracks] = useState([]);
  useEffect(() => {
    let live = true;
    if (!tracksPromise) tracksPromise = axios.get(`${API}/music`).then((r) => (Array.isArray(r.data) ? r.data : [])).catch(() => { tracksPromise = null; return []; });
    tracksPromise.then((list) => { if (live) setTracks(list); });
    return () => { live = false; };
  }, []);
  return tracks;
}

function MusicPicker({ f }) {
  const tracks = useTracks();
  const [showAll, setShowAll] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(null);
  useEffect(() => () => audioRef.current?.pause(), []);

  const recommended = f.look?.defaultMusicId || null;
  const eligible = tracks
    .filter((item) => !item.isCustomUrl && (!Array.isArray(item.categories) || !item.categories.length || item.categories.includes(f.event?.musicCategory)))
    .sort((a, b) => (b.id === recommended) - (a.id === recommended) || (b.id === f.musicId) - (a.id === f.musicId));
  const options = [...eligible, { id: null, title: "No music", mood: "A silent video" }];
  const shown = showAll ? options : options.filter((item, index) => index < 3 || item.id === f.musicId || item.id === null);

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
    <div>
      <ul className="space-y-2" role="radiogroup" aria-label="Music">
        {shown.map((item) => {
          const active = (f.musicId || null) === item.id;
          return (
            <li key={item.id || "none"} className={`flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${active ? "border-[#C80A76] bg-[#FFF0F7]" : "border-[#E9D3DF] bg-white"}`}>
              {item.id ? (
                <button type="button" onClick={() => toggle(item)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#32113A] text-white" aria-label={playingId === item.id ? `Pause ${item.title}` : `Play ${item.title}`}>
                  {playingId === item.id ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                </button>
              ) : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#F3E8F0] text-[#6E5A68]"><VolumeX className="h-4 w-4" aria-hidden="true" /></span>}
              <button type="button" role="radio" aria-checked={active} onClick={() => f.setMusicId(item.id)} className="min-w-0 flex-1 py-1 text-left" data-testid={`music-${item.id || "none"}`}>
                <span className="block truncate text-sm font-semibold text-[#32113A]">{item.title}</span>
                <span className="block truncate text-xs text-[#6E5A68]">{item.id && item.id === recommended ? `Picked for ${f.look?.name || "this look"}` : item.mood || ""}</span>
              </button>
              {active && <Check className="h-4 w-4 shrink-0 text-[#C80A76]" aria-label="Selected" />}
            </li>
          );
        })}
      </ul>
      {shown.length < options.length && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-sm font-semibold text-[#8D1B63] hover:underline">More tracks ({options.length - shown.length})</button>
      )}
    </div>
  );
}

const MediaCard = ({ icon: Icon, title, badge, children }) => (
  <div className="rounded-3xl border border-[#E9D3DF] bg-white p-4">
    <div className="mb-3 flex items-center gap-2.5">
      <Icon className="h-5 w-5 text-[#8D1B63]" aria-hidden="true" />
      <h2 className="text-lg font-bold text-[#32113A]">{title}</h2>
      {badge && <span className="ml-auto text-xs font-semibold text-[#2E7D4F]">{badge}</span>}
    </div>
    {children}
  </div>
);

// Chapter four: photos (only when the look uses them) and music.
function MediaSection({ f }) {
  return (
    <div className="space-y-4">
      {f.usesPhotos ? (
        <MediaCard icon={ImagePlus} title="Photos" badge={f.photos.length ? `${f.photos.length} of ${f.maxPhotos} added` : null}><PhotosSection f={f} /></MediaCard>
      ) : <PhotosSection f={f} />}
      <MediaCard icon={Music} title="Music"><MusicPicker f={f} /></MediaCard>
    </div>
  );
}

const smallInput = "w-full min-w-0 rounded-xl border border-[#E9D3DF] bg-white px-3 py-2.5 text-[15px] text-[#32113A] outline-none placeholder:text-[#9B8598] focus:border-[#C80A76]";

// Chapter five: a timeline of the functions, sorted by date, with the main event already on it.
function EventsSection({ f }) {
  const { event } = f;
  const main = mainEventName(event);
  const full = f.schedule.length >= MAX_EVENTS - 1;
  const taken = new Set(f.schedule.map((row) => row.name.trim().toLowerCase()));
  const suggestions = suggestionsFor(event).filter((name) => !taken.has(name.toLowerCase()) && name.toLowerCase() !== main.toLowerCase());
  const add = (name) => f.setSchedule([...f.schedule, { name, date: "", time: "", venue: "" }]);
  const update = (index, key, value) => f.setSchedule(f.schedule.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  const remove = (index) => f.setSchedule(f.schedule.filter((_, i) => i !== index));
  const entries = byDate([{ main: true, date: f.date }, ...f.schedule.map((row, index) => ({ ...row, index }))]);
  return (
    <div className="space-y-4">
      <ol className="relative space-y-3 pl-6">
        <span className="absolute bottom-6 left-[7px] top-6 w-0.5 bg-[#E9D3DF]" aria-hidden="true" />
        {entries.map((entry) => (
          <li key={entry.main ? "main" : entry.index} className="relative">
            <span className={`absolute -left-6 top-5 h-4 w-4 rounded-full border-2 border-[#FBF6EF] ${entry.main ? "bg-[#32113A]" : "bg-[#C80A76]"}`} aria-hidden="true" />
            {entry.main ? (
              <div className="rounded-2xl bg-[#F3E8F0] p-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-base font-bold text-[#32113A]">{main}</span>
                  <span className="text-xs font-semibold text-[#6E5A68]">Main event</span>
                </div>
                <div className="mt-0.5 text-sm text-[#5E4A59]">{[formatShortDate(f.date), f.venueName.trim()].filter(Boolean).join(" · ") || "Date from chapter two"}</div>
                <input className={`${smallInput} mt-2.5`} value={f.mainTime} onChange={(e) => f.setMainTime(e.target.value)} placeholder="Time (optional), e.g. 4:00 PM" maxLength={24} aria-label={`${main} time`} data-testid="main-time-input" />
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E9D3DF] bg-white p-3.5">
                <div className="flex items-center gap-2">
                  <input className="min-w-0 flex-1 bg-transparent text-base font-bold text-[#32113A] outline-none placeholder:text-[#9B8598]" value={entry.name} onChange={(e) => update(entry.index, "name", e.target.value)} placeholder="Event name" maxLength={40} aria-label="Event name" />
                  <button type="button" onClick={() => remove(entry.index)} className="grid h-8 w-8 place-items-center rounded-full text-[#7A6478] hover:bg-[#F3E8F0] hover:text-[#B42318]" aria-label={`Remove ${entry.name || "event"}`}><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>
                <div className="mt-2 grid grid-cols-[1.3fr_1fr] gap-2">
                  <input type="date" className={smallInput} value={entry.date} onChange={(e) => update(entry.index, "date", e.target.value)} aria-label={`${entry.name || "Event"} date`} />
                  <input className={smallInput} value={entry.time} onChange={(e) => update(entry.index, "time", e.target.value)} placeholder="7:30 PM" maxLength={24} aria-label={`${entry.name || "Event"} time`} />
                </div>
                <input className={`${smallInput} mt-2`} value={entry.venue} onChange={(e) => update(entry.index, "venue", e.target.value)} placeholder="Venue (optional)" maxLength={60} aria-label={`${entry.name || "Event"} venue`} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {!full && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((name) => (
            <button key={name} type="button" onClick={() => add(name)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9A9BC] bg-white px-3.5 py-2 text-sm font-semibold text-[#32113A] transition hover:border-[#C80A76]" data-testid={`add-event-${name}`}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {name}
            </button>
          ))}
          <button type="button" onClick={() => add("")} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9A9BC] bg-white px-3.5 py-2 text-sm font-semibold text-[#32113A] transition hover:border-[#C80A76]" data-testid="add-event-other">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Other
          </button>
        </div>
      )}
    </div>
  );
}

// The final chapter: a recap where every line jumps back to its chapter.
function ReviewSection({ f }) {
  const tracks = useTracks();
  const song = tracks.find((item) => item.id === f.musicId);
  const birthday = f.event?.id === "birthday";
  const names = birthday ? [f.partnerOne, f.partnerTwo].filter(Boolean).join(" ") : `${f.partnerOne} & ${f.partnerTwo}`;
  const extras = f.schedule.filter((row) => row.name.trim());
  const rows = [
    ["basics", names, [formatDate(f.date), f.venueName.trim(), f.city.trim()].filter(Boolean).join(" · ")],
    ["look", f.look?.name || "Look", `${f.duration}s video`],
    ["media", f.usesPhotos ? (f.photos.length ? `${f.photos.length} photo${f.photos.length > 1 ? "s" : ""}` : "No photos") : "Music", f.musicId ? song?.title || "Soundtrack" : "No music"],
    ...(f.steps.includes("events") ? [["events", extras.length ? `${extras.length + 1} events` : mainEventName(f.event), extras.length ? [mainEventName(f.event), ...extras.map((row) => row.name.trim())].join(", ") : "No other events"]] : []),
  ];
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-[#F1E3EC] overflow-hidden rounded-3xl border border-[#E9D3DF] bg-white">
        {rows.map(([step, title, detail]) => (
          <li key={step}>
            <button type="button" onClick={() => f.goToStepName(step)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#FFF6FB]" data-testid={`edit-${step}`}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-[#32113A]">{title}</span>
                <span className="block truncate text-sm text-[#6E5A68]">{detail}</span>
              </span>
              <span className="text-sm font-semibold text-[#C80A76]">Edit</span>
            </button>
          </li>
        ))}
      </ul>
      <Field label={`Message (${f.message.length}/${MESSAGE_MAX})`} optional>
        <textarea className={`${inputClass} resize-none`} rows={3} maxLength={MESSAGE_MAX} value={f.message} onChange={(e) => f.setMessage(e.target.value)} data-testid="message-input" />
      </Field>
    </div>
  );
}

// A faithful-enough stand-in for the video: the look's colours, plus the user's
// own words, first photo and events, updating as they type.
function LivePreview({ f, scene = "names", className = "" }) {
  const { event, look, partnerOne, partnerTwo, date, city, photos } = f;
  const names = event?.id === "birthday" ? [partnerOne, partnerTwo].filter(Boolean).join(" ") || event?.namePlaceholders[0] : `${partnerOne || event?.namePlaceholders[0] || "Aisha"} & ${partnerTwo || event?.namePlaceholders[1] || "Rohan"}`;
  const bg = look?.bg || "#4A1635";
  const accent = look?.swatch?.[2] || "#D4AF37";
  const text = look?.text || "#FFF8F0";
  const dateText = formatDate(date) || "Your date";
  const events = scene === "events" ? byDate([
    { name: mainEventName(event), date, time: f.mainTime },
    ...f.schedule.filter((row) => row.name.trim()),
  ]).map((row) => ({ name: row.name.trim(), time: rowTime(row) })).filter((row) => row.name) : [];
  const photo = scene === "names" && photos[0];
  return (
    <div className={`relative aspect-[9/16] w-full overflow-hidden rounded-[1.4rem] shadow-[0_24px_60px_rgba(0,0,0,0.35)] ${className}`} style={{ background: `linear-gradient(165deg, ${bg} 0%, ${look?.swatch?.[1] || bg} 75%, ${accent} 160%)`, color: text }}>
      {photo && <img src={`${BACKEND_URL}${photo}`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
      <div className="absolute inset-0" style={{ background: photo ? "linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.55))" : "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.14), transparent 55%)" }} />
      <div className="relative flex h-full flex-col items-center justify-center px-[9%] text-center" style={{ fontFamily: look?.font || "'Cormorant Garamond', serif" }}>
        {events.length ? (
          <>
            <div className="text-[9px] uppercase tracking-[0.26em] opacity-80" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>The celebrations</div>
            <ul className="mt-3 w-full space-y-2">
              {events.slice(0, 6).map((row, index) => (
                <li key={index} className="border-b border-current/20 pb-1.5" style={{ borderColor: "rgba(255,255,255,0.18)" }}>
                  <div className="text-[1.05rem] font-semibold leading-tight lg:text-[1.3rem]">{row.name}</div>
                  {row.time && <div className="text-[10px] opacity-85" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>{row.time}</div>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="text-[9px] uppercase tracking-[0.26em] opacity-80" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>{event?.eyebrow || "Your celebration"}</div>
            <div className="mt-3 break-words text-[1.6rem] font-semibold leading-[1.05] lg:text-[2.2rem]">{names}</div>
            <div className="mt-3 h-px w-10" style={{ background: accent }} />
            <div className="mt-3 text-base italic opacity-90 lg:text-lg">{dateText}</div>
            {city && <div className="mt-1 text-xs opacity-75 lg:text-sm">{city}</div>}
          </>
        )}
      </div>
      <div className="absolute left-2.5 top-2.5 max-w-[85%] truncate rounded-full bg-black/40 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur">{look?.name || "Preview"} · {f.duration}s</div>
    </div>
  );
}

// The numbered strip across the top of the stage; finished chapters can be revisited.
function Filmstrip({ f }) {
  return (
    <ol className="flex gap-1" aria-label="Progress">
      {f.steps.map((name, index) => {
        const current = index === f.step;
        const done = index < f.step;
        return (
          <li key={name} className={`min-w-0 ${index === f.step ? "flex-[2.2]" : "flex-1"}`}>
            <button type="button" disabled={!done} onClick={() => f.goToStep(index)} aria-current={current ? "step" : undefined}
              className={`h-8 w-full truncate rounded-md px-1 text-[11px] font-bold transition ${current ? "bg-white text-[#32113A]" : done ? "bg-white/45 text-[#1E0B22] hover:bg-white/70" : "bg-white/15 text-white/75"}`}>
              {current ? STEP_LABELS[name] : index + 1}
              <span className="sr-only">{current ? " (current step)" : ` ${STEP_LABELS[name]}${done ? ", done" : ""}`}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The live stage. Chapter one shows a sample from each occasion; choosing a
 * look plays that look's sample; every other chapter shows the mock-up with
 * the person's own details (and can switch to the sample).
 */
function Stage({ f, name }) {
  const previews = useTemplatePreviews();
  const preview = f.template ? previews[f.template] : null;
  const [mode, setMode] = useState(name === "look" ? "sample" : "yours");
  const [muted, setMuted] = useState(true);
  const videoRef = useRef(null);
  useEffect(() => { setMode(name === "look" ? "sample" : "yours"); }, [name]);
  const showSample = Boolean(preview) && mode === "sample";
  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !muted;
    setMuted(!muted);
    if (muted) video.play().catch(() => {});
  };
  return (
    <div className="relative overflow-hidden rounded-[2rem] px-4 pb-12 pt-4 lg:pb-6 lg:pt-5" style={{ background: "radial-gradient(circle at 50% 35%, #5A1F4C 0%, #1E0B22 75%)" }}>
      <Filmstrip f={f} />
      {name === "event" ? (
        <div className="mt-4 grid grid-cols-3 gap-2" aria-hidden="true">
          {EVENTS.map((item) => {
            const poster = previews[item.cardLook || defaultLookFor(item, AUDIENCE, f.lookDefaults)]?.poster;
            return (
              <div key={item.id} className={`relative aspect-[9/16] overflow-hidden rounded-xl bg-white/10 transition ${f.eventId && f.eventId !== item.id ? "opacity-50" : ""}`}>
                {poster && <img src={poster} alt="" className="h-full w-full object-cover" />}
              </div>
            );
          })}
          <p className="col-span-3 mt-2 text-center text-[1.45rem] font-semibold italic leading-tight text-white" style={SERIF}>Make an invitation people actually watch</p>
        </div>
      ) : (
        <>
          <div className="mx-auto mt-4 w-[min(44vw,188px)] lg:w-[264px]">
            {showSample ? (
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.4rem] bg-[#32113A] shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
                <video key={preview.video} ref={videoRef} src={preview.video} poster={preview.poster} autoPlay muted={muted} loop playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Sample ${f.look?.name || ""} video`} data-testid="sample-video" />
                <button type="button" onClick={toggleSound} className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur" aria-label={muted ? "Play sample with sound" : "Mute sample"}>
                  {muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />} {muted ? "Sound" : "Mute"}
                </button>
              </div>
            ) : (
              <LivePreview f={f} scene={name === "events" ? "events" : "names"} />
            )}
          </div>
          {preview && (
            <div className="mt-3 flex justify-center">
              <div className="inline-flex rounded-full bg-black/35 p-1 text-[11px] font-semibold" role="tablist" aria-label="Preview">
                {[["sample", "Sample video"], ["yours", "With your details"]].map(([key, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => setMode(key)} className={`rounded-full px-3 py-1.5 transition ${mode === key ? "bg-white text-[#32113A]" : "text-white/85"}`} data-testid={`preview-tab-${key}`}>{label}</button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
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

// The wait, made into a moment: a ring of progress around their own cover, and
// a checklist that names their photos, events and music.
function RenderingView({ f }) {
  const pct = Math.max(0, Math.min(100, Math.round(f.jobProgress * 100)));
  const shown = f.jobStatus === "rendering" ? Math.max(pct, 4) : 4;
  const extras = f.schedule.filter((row) => row.name.trim()).map((row) => row.name.trim());
  const steps = [
    "Names and date set",
    f.usesPhotos && f.photos.length ? `${f.photos.length} photo${f.photos.length > 1 ? "s" : ""} placed` : null,
    extras.length ? `${[mainEventName(f.event), ...extras].join(", ")} added` : null,
    f.musicId ? "Adding the soundtrack" : null,
    "Final touches",
  ].filter(Boolean);
  const doneCount = Math.floor((shown / 100) * steps.length);
  const r = 88;
  const circumference = 2 * Math.PI * r;
  const cover = f.photos[0] ? `${BACKEND_URL}${f.photos[0]}` : null;
  return (
    <div className="mx-auto max-w-md rounded-[2rem] px-6 py-10 text-center text-white" style={{ background: "radial-gradient(circle at 50% 25%, #4A1A45 0%, #1E0B22 70%)" }} role="status" aria-live="polite">
      <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F3B4D6]">The final chapter</div>
      <div className="relative mx-auto mt-6 h-[200px] w-[200px]">
        <svg width="200" height="200" viewBox="0 0 200 200" className="absolute inset-0" aria-hidden="true">
          <defs><linearGradient id="renderRing" x1="0" x2="1"><stop offset="0" stopColor="#C80A76" /><stop offset="1" stopColor="#E66B24" /></linearGradient></defs>
          <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
          <circle cx="100" cy="100" r={r} fill="none" stroke="url(#renderRing)" strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - shown / 100)} transform="rotate(-90 100 100)" style={{ transition: "stroke-dashoffset 0.6s ease" }} />
        </svg>
        <div className="absolute inset-[30px] overflow-hidden rounded-full">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <div className="scale-[1.6]"><LivePreview f={f} /></div>}
        </div>
      </div>
      <div className="mt-4 text-4xl font-bold">{f.jobStatus === "rendering" ? `${pct}%` : "Starting…"}</div>
      <h2 className="mt-1 text-[1.9rem] font-semibold leading-tight" style={SERIF}>Writing your names in gold…</h2>
      <ul className="mx-auto mt-5 max-w-xs space-y-2 text-left text-[15px]">
        {steps.map((label, index) => {
          const done = index < doneCount;
          const current = index === doneCount;
          return (
            <li key={label} className={`flex items-center gap-2.5 ${done ? "text-[#E9D7E4]" : current ? "font-bold text-white" : "text-white/55"}`}>
              {done ? <Check className="h-4 w-4 shrink-0 text-[#7FD3A2]" aria-hidden="true" /> : current ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#F3B4D6]" aria-hidden="true" /> : <span className="h-4 w-4 shrink-0 rounded-full border-2 border-white/30" aria-hidden="true" />}
              {label}
            </li>
          );
        })}
      </ul>
      <p className="mt-6 rounded-2xl bg-white/10 px-4 py-3 text-sm leading-6 text-[#E9D7E4]">This usually takes a minute or two. You can keep this tab open.</p>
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

const stepCopy = (name, f) => {
  const birthday = f.event?.id === "birthday";
  switch (name) {
    case "basics": return { title: birthday ? "The birthday star" : "The happy couple", hint: birthday ? "Who's celebrating, and when?" : "Their names, the date, and where it happens." };
    case "look": return { title: "Choose your style", hint: "Tap a look to watch it. You can change it any time." };
    case "media": return {
      title: "Add your memories",
      hint: !f.usesPhotos ? "Pick a soundtrack. This look is built from your words, so it doesn't use photos."
        : f.needsPhoto ? `${f.look?.name || "This look"} needs at least one photo, and fits up to ${f.maxPhotos}. Music is optional.`
          : `${f.look?.name || "This look"} has room for up to ${f.maxPhotos} photos and a soundtrack. Both are optional.`,
    };
    case "events": return { title: "The celebrations", hint: "Add the other functions. Each one gets its own line in the video." };
    case "review": return { title: "Ready when you are", hint: "Check everything once more. Tap any line to change it." };
    default: return { title: "What are we celebrating?", hint: "Pick one. We'll choose a look and music to match." };
  }
};

function Wizard({ f }) {
  const name = f.steps[f.step] || "event";
  const nextName = f.steps[f.step + 1];
  const { title, hint } = stepCopy(name, f);
  const main = mainEventName(f.event);
  const next = () => {
    if (name === "basics") {
      const problem = f.basicsError();
      if (problem) { toast.error(problem); return; }
      f.ensureHumanPass().catch(() => {}); // warm the security pass; surfaced properly on create
    }
    if (name === "media" && f.needsPhoto && !f.photos.length) { toast.error("This look needs a photo. Add one, or pick another look."); return; }
    f.goToStep(f.step + 1);
  };
  let nextLabel = NEXT_LABELS[nextName] || "Continue";
  if (name === "media" && f.usesPhotos && !f.photos.length && !f.needsPhoto) nextLabel = "Continue without photos";
  if (name === "events" && !f.schedule.some((row) => row.name.trim()) && !f.mainTime.trim()) nextLabel = `Skip: only the ${main.toLowerCase()}`;
  return (
    <div className="mx-auto max-w-[1120px] lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:order-2"><Stage f={f} name={name} /></div>
      <section className="relative -mt-8 rounded-[2rem] border border-[#EADFD9] bg-[#FBF6EF] px-5 pb-8 pt-4 shadow-[0_-12px_30px_rgba(30,11,34,0.14)] sm:px-7 lg:order-1 lg:mt-0 lg:p-9 lg:shadow-[0_20px_70px_rgba(74,22,53,0.07)]" aria-label={title}>
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[#E2CCDA] lg:hidden" aria-hidden="true" />
        <ChapterHeader index={f.step} total={f.steps.length} title={title} hint={hint} onBack={f.step > 0 ? () => f.goToStep(f.step - 1) : null} />
        <div className="mt-6 space-y-5">
          {name === "event" && <><OccasionCards f={f} /><AIEntryCard /></>}
          {name === "basics" && <BasicsSection f={f} />}
          {name === "look" && (
            <>
              <LookCards f={f} />
              <div>
                <h2 className="mb-2 text-sm font-bold text-[#5E4A59]">How long should it be?</h2>
                <LengthSection f={f} />
              </div>
            </>
          )}
          {name === "media" && <MediaSection f={f} />}
          {name === "events" && <EventsSection f={f} />}
          {name === "review" && <ReviewSection f={f} />}
        </div>
        {name !== "event" && (
          <div className="mt-7">
            {name === "review" ? <CreateBar f={f} /> : (
              <PrimaryButton onClick={next} data-testid="continue-btn">{nextLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" /></PrimaryButton>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default function CreateFlowPage() {
  const f = useCreateFlow();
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
        ) : (
          <Wizard f={f} />
        )}
      </main>
    </MarketingLayout>
  );
}
