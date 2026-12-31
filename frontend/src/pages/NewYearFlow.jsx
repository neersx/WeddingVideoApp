// New Year AI video (/new-year/, and the older /create/new-year): photo -> approve two AI pictures -> a
// short vertical video in which "2026" explodes into "2027".
// Backend: /api/new-year-videos (backend/ai/new_year.py). Pictures are free;
// credits are taken only when the user approves them, and returned on failure.
// The video id lives in the address (?v=), so a refresh doesn't lose the video.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { ArrowRight, Download, ImagePlus, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreditTopUpModal } from "@/components/CreditTopUpModal";
import { API, BACKEND_URL, GoogleSignInButton, MarketingLayout, executeRecaptcha, isTokenExpired, useAuth } from "@/App";
import copy from "@/content/newYear.json";
import PREVIEWS from "@/templatePreviews.json";
import { Field, PrimaryButton, SectionTitle, downloadVideoFile, inputClass, track } from "@/pages/CreateFlow";

const OUTFITS = [
  { id: "keep", label: "Keep my clothes" },
  { id: "indian", label: "Festive Indian" },
  { id: "western", label: "Formal evening" },
];
// "Happy New Year" is always in the video, above the 2027; this is the line at the bottom.
const GREETINGS = ["This Is Going to Be My Year", "I'm Going to Rock 2027", "Watch Me Rise", "My Legend Begins", "No Looking Back", "So Proud of You"];
const TIER_COPY = {
  standard: { name: "Standard", extra: "Quick and punchy" },
  premium: { name: "Premium", extra: "Longer, sharper, with the sunglasses move" },
};
const WORKING = {
  pictures: { title: "Creating your pictures", hint: "This usually takes a minute or two." },
  animating: { title: "Animating your video", hint: "This can take several minutes." },
  finishing: { title: "Adding your message and music", hint: "Nearly there." },
};
// Real videos made by this page's own flow, shrunk for the web (public/samples/new-year).
// Raise ?v= when they change: nginx lets browsers keep them for a year.
function Samples({ tiers }) {
  return (
    <section aria-label="Sample videos" className="grid grid-cols-2 gap-3" data-testid="new-year-samples">
      {tiers.map((t) => (
        <figure key={t.id}>
          <video
            src={`/samples/new-year/${t.id}.mp4?v=3`}
            poster={`/samples/new-year/${t.id}.jpg?v=3`}
            controls
            playsInline
            preload="none"
            aria-label={`${TIER_COPY[t.id].name} sample`}
            onPlay={(e) => {
              // One at a time, so the soundtracks don't overlap.
              e.currentTarget.closest("section").querySelectorAll("video").forEach((v) => { if (v !== e.currentTarget) v.pause(); });
              track("new_year_sample_played", { tier: t.id });
            }}
            className="aspect-[9/16] w-full rounded-2xl bg-black object-cover"
          />
          <figcaption className="mt-1.5 text-center text-xs font-semibold text-[#7A6478]">{TIER_COPY[t.id].name} sample · {t.seconds}s</figcaption>
        </figure>
      ))}
    </section>
  );
}
// The other videos people can make here: a section for each occasion, and on wide
// screens the same three as small quick links beside the form.
const createLink = (item, placement) => ({
  to: `/create-video?event=${item.event}`,
  onClick: () => track("new_year_invitation_click", { event_type: item.event, placement }),
});
function Invites({ done }) {
  return (
    <section aria-labelledby="new-year-invites" className="mt-14" data-testid="new-year-invites">
      <h2 id="new-year-invites" className="font-heading text-2xl font-extrabold tracking-tight text-[#32113A]">{done ? copy.invites.doneTitle : copy.invites.title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#5E465C]">{copy.invites.text}</p>
      <div className="mt-5 space-y-3">
        {copy.invites.items.map((item) => (
          <article key={item.event} className="flex gap-4 rounded-3xl border border-[#ECD5E2] bg-white p-4">
            <img src={PREVIEWS[item.look].poster} alt="" width="360" height="640" loading="lazy" className="h-36 w-20 shrink-0 rounded-2xl bg-[#F3E8F0] object-cover" />
            <div className="flex min-w-0 flex-col">
              <h3 className="font-heading text-base font-extrabold text-[#32113A]">{item.title}</h3>
              <p className="mt-1 text-sm leading-5 text-[#5E465C]">{item.text}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-4 pt-1">
                <Link {...createLink(item, done ? "video_done" : "section")} aria-label={`Create a video: ${item.name}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#C80A76] hover:underline">Create a video <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                {/* Plain <a>: a static page served by nginx, not a React route. */}
                <a href={item.href} aria-label={`Designs: ${item.name}`} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#7A6478] hover:underline">Designs</a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
function QuickLinks() {
  return (
    <nav aria-label={copy.invites.title} className="absolute left-full top-0 ml-8 hidden w-52 lg:block xl:ml-14 xl:w-64" data-testid="new-year-quick-links">
      <p className="mb-3 text-sm font-semibold text-[#7A6478]">{copy.invites.title}</p>
      <ul className="space-y-3">
        {copy.invites.items.map((item) => (
          <li key={item.event}>
            <Link {...createLink(item, "quick_link")} className="group flex items-center gap-3 rounded-2xl border border-[#ECD5E2] bg-white p-2.5 transition-colors hover:border-[#C80A76]">
              <img src={PREVIEWS[item.look].poster} alt="" width="360" height="640" className="h-20 w-12 shrink-0 rounded-xl bg-[#F3E8F0] object-cover" />
              <span className="min-w-0 flex-1 font-heading text-base font-extrabold text-[#32113A]">{item.name}</span>
              <ArrowRight className="mr-1 h-4 w-4 shrink-0 text-[#C80A76]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
const DownloadsLink = () => <Link to="/my-downloads" className="font-semibold text-[#C80A76] underline">My Downloads</Link>;
// The words search engines read; route-pages/new-year.js prints the same ones.
function About() {
  const heading = "font-heading text-2xl font-extrabold tracking-tight text-[#32113A]";
  return (
    <div className="mt-14 space-y-12 text-[#5E465C]">
      <section>
        <h2 className={heading}>{copy.stepsTitle}</h2>
        <ol className="mt-4 space-y-4">
          {copy.steps.map(([name, text], i) => (
            <li key={name} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#FFE3F1] text-sm font-bold text-[#8D1B63]" aria-hidden="true">{i + 1}</span>
              <div><h3 className="font-semibold text-[#32113A]">{name}</h3><p className="text-sm leading-6">{text}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2 className={heading}>{copy.pricesTitle}</h2>
        {copy.tiers.map((t) => (
          <div key={t.name} className="mt-4">
            <h3 className="font-semibold text-[#32113A]">{t.name}: ₹{t.inr} / ${usd(t.usd)} <span className="font-normal">({t.credits} credits)</span></h3>
            <p className="text-sm leading-6">{t.text}</p>
          </div>
        ))}
      </section>
      <section>
        <h2 className={heading}>{copy.faqTitle}</h2>
        {copy.faq.map(([q, a]) => (
          <details key={q} className="border-b border-[#ECD5E2] py-3.5">
            <summary className="cursor-pointer font-semibold text-[#32113A]">{q}</summary>
            <p className="mt-2 text-sm leading-6">{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
const usd = (n) => (Number.isInteger(n) ? n : n.toFixed(2)); // $4, $1.40
const waitText = (video) => {
  if (video.status !== "animating" || !video.waitMinutes) return null;
  const line = video.ahead ? `${video.ahead} ${video.ahead === 1 ? "video is" : "videos are"} ahead of yours. ` : "";
  return `${line}About ${video.waitMinutes} minutes. You can close this page and open it again from this address.`;
};
const errorText = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  return (typeof detail === "string" ? detail : detail?.message) || fallback;
};

export default function NewYearPage() {
  const { user, credential, signOut } = useAuth();
  const [params, setParams] = useSearchParams();
  const videoId = params.get("v");
  const signedIn = Boolean(user && credential && !isTokenExpired(credential));

  const [info, setInfo] = useState(null);
  const [photo, setPhoto] = useState("");
  const [uploading, setUploading] = useState(false);
  const [tier, setTier] = useState("standard");
  const [outfit, setOutfit] = useState("keep");
  const [greeting, setGreeting] = useState(GREETINGS[0]);
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [video, setVideo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [topUp, setTopUp] = useState(null);
  const pending = useRef(null); // what sign-in or a top-up interrupted

  const auth = { headers: { Authorization: `Bearer ${credential}` } };
  const credits = video?.credits ?? info?.tiers?.find((t) => t.id === tier)?.credits;
  const working = WORKING[video?.status];

  useEffect(() => {
    axios.get(`${API}/new-year-videos/info`).then((r) => setInfo(r.data)).catch(() => setInfo({ enabled: false }));
  }, []);

  const leaveVideo = useCallback(() => {
    setVideo(null);
    setParams({}, { replace: true });
  }, [setParams]);

  // Load the video in the address, then follow it while it's being made.
  useEffect(() => {
    if (!videoId || !signedIn) return undefined;
    let timer;
    let active = true;
    const load = async () => {
      let again = true;
      try {
        const { data } = await axios.get(`${API}/new-year-videos/${videoId}`, { headers: { Authorization: `Bearer ${credential}` } });
        if (!active) return;
        setVideo(data);
        again = Boolean(WORKING[data.status]);
      } catch (error) {
        if (!active) return;
        if (error?.response?.status === 404) { leaveVideo(); toast.error("We couldn't find that video."); return; }
        if (error?.response?.status === 401) { signOut({ silent: true }); return; }
      }
      if (again) timer = setTimeout(load, 4000);
    };
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [videoId, signedIn, credential, video?.status, leaveVideo, signOut]);

  const addPhoto = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      setPhoto((await axios.post(`${API}/upload`, form)).data.url);
    } catch (error) {
      toast.error(errorText(error, "Upload failed. Please try another photo."));
    } finally {
      setUploading(false);
    }
  };

  // Runs a request; sign-in and top-up needs open their dialog and resume after.
  const request = async (action, retry) => {
    if (!signedIn) {
      pending.current = retry;
      setLoginOpen(true);
      return;
    }
    setBusy(true);
    try {
      const { data } = await action();
      setVideo(data);
      if (data.id !== videoId) setParams({ v: data.id }, { replace: true });
      window.scrollTo({ top: 0 });
    } catch (error) {
      const status = error?.response?.status;
      if (status === 401) {
        signOut({ silent: true });
        pending.current = retry;
        setLoginOpen(true);
      } else if (status === 402) {
        pending.current = retry;
        setTopUp(Number(error.response.data?.detail?.required) || credits);
      } else {
        toast.error(errorText(error, "Something went wrong. Please try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  const createPictures = () => {
    if (!photo) { toast.error("Add a photo first"); return; }
    if (!greeting.trim()) { toast.error("Add your message"); return; }
    if (!consent) { toast.error("Please confirm the photo permission"); return; }
    request(async () => {
      const recaptchaToken = await executeRecaptcha();
      const { data } = await axios.post(`${API}/verify-human`, { recaptchaToken });
      track("new_year_pictures_started", { outfit, tier });
      return axios.post(`${API}/new-year-videos`, { photoUrl: photo, tier, outfit, greeting: greeting.trim(), name: name.trim(), consent, humanToken: data.token }, auth);
    }, "create");
  };
  const retryPictures = () => request(() => axios.post(`${API}/new-year-videos/${video.id}/pictures`, {}, auth), "pictures");
  const animate = () => request(() => {
    track("new_year_video_started", { tier: video.tier });
    return axios.post(`${API}/new-year-videos/${video.id}/animate`, {}, auth);
  }, "animate");

  const resume = () => {
    const action = { create: createPictures, pictures: retryPictures, animate }[pending.current];
    pending.current = null;
    action?.();
  };
  useEffect(() => {
    if (signedIn && loginOpen) {
      setLoginOpen(false);
      resume();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadVideoFile(`${BACKEND_URL}${video.videoUrl}`);
    } catch {
      toast.error("Download failed. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  let content;
  if (!info || (videoId && signedIn && !video)) {
    content = <p className="py-16 text-center text-sm text-[#7A6478]">Loading…</p>;
  } else if (videoId && !signedIn) {
    content = (
      <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-center">
        <p className="mb-5 text-[#5E465C]">Sign in to see your video.</p>
        <PrimaryButton onClick={() => setLoginOpen(true)}>Sign in</PrimaryButton>
      </div>
    );
  } else if (working) {
    content = (
      <div className="rounded-3xl border border-[#ECD5E2] bg-white px-6 py-16 text-center" role="status">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#C80A76] motion-reduce:animate-none" aria-hidden="true" />
        <h2 className="mt-5 font-heading text-xl font-extrabold text-[#32113A]">{working.title}</h2>
        <p className="mt-2 text-sm text-[#7A6478]">{waitText(video) || working.hint}</p>
        {video.status !== "pictures" && <p className="mt-2 text-sm text-[#7A6478]">When it's ready, you'll also find it in <DownloadsLink />.</p>}
      </div>
    );
  } else if (video?.status === "done") {
    content = (
      <div>
        <video src={`${BACKEND_URL}${video.videoUrl}`} poster={`${BACKEND_URL}${video.endUrl}`} controls playsInline className="mx-auto aspect-[9/16] w-full max-w-xs rounded-3xl bg-black" data-testid="new-year-video" />
        <PrimaryButton className="mt-6" onClick={download} disabled={downloading}><Download className="h-5 w-5" aria-hidden="true" /> {downloading ? "Downloading…" : "Download video"}</PrimaryButton>
        <p className="mt-3 text-center text-sm text-[#7A6478]">You can also find it in <DownloadsLink /> for 10 days.</p>
        <button type="button" onClick={leaveVideo} className="mt-3 w-full py-3 text-sm font-semibold text-[#C80A76]">Make another</button>
      </div>
    );
  } else if (video?.startUrl) {
    content = (
      <div>
        {video.error && <p className="mb-4 rounded-2xl bg-[#FFF0F7] p-4 text-sm text-[#8D1B63]" role="alert">{video.error} No credits were taken.</p>}
        <SectionTitle title="Happy with these?" />
        <p className="mb-4 text-sm text-[#7A6478]">Your video starts with the first picture and ends with the second. Check the face before you continue.</p>
        <div className="grid grid-cols-2 gap-3">
          {[["Start", video.startUrl], ["End", video.endUrl]].map(([label, url]) => (
            <figure key={label}>
              <img src={`${BACKEND_URL}${url}`} alt={`${label} of your video`} className="aspect-[9/16] w-full rounded-2xl bg-[#F3E8F0] object-cover" />
              <figcaption className="mt-1.5 text-center text-xs font-semibold text-[#7A6478]">{label}</figcaption>
            </figure>
          ))}
        </div>
        <PrimaryButton className="mt-6" onClick={animate} disabled={busy} data-testid="new-year-animate"><Sparkles className="h-5 w-5" aria-hidden="true" /> Make my video · {credits} credits</PrimaryButton>
        {video.waitMinutes > 0 && <p className="mt-3 text-center text-xs text-[#7A6478]">Ready in about {video.waitMinutes} minutes{video.ahead ? `, with ${video.ahead} ahead of you` : ""}.</p>}
        {video.pictureTriesLeft > 0 && (
          <button type="button" onClick={retryPictures} disabled={busy} className="mt-3 inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-[#C80A76] disabled:opacity-60">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try new pictures ({video.pictureTriesLeft} left)
          </button>
        )}
        <button type="button" onClick={leaveVideo} className="w-full py-2 text-sm font-semibold text-[#7A6478]">Use another photo</button>
      </div>
    );
  } else if (video?.status === "failed") {
    content = (
      <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-center">
        <p className="mb-5 text-[#5E465C]" role="alert">{video.error} No credits were taken.</p>
        <PrimaryButton onClick={leaveVideo}>Try another photo</PrimaryButton>
      </div>
    );
  } else if (!info.enabled) {
    content = (
      <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-center text-[#5E465C]">
        <p>New Year videos aren't available right now.</p>
        <Link to="/create-video" className="mt-4 inline-block font-semibold text-[#C80A76]">See our other video designs</Link>
      </div>
    );
  } else {
    content = (
      <div className="space-y-7">
        <Samples tiers={info.tiers} />
        <section>
          <SectionTitle n={1} title="Your photo" />
          <label className="flex cursor-pointer items-center gap-4 rounded-3xl border-[1.5px] border-dashed border-[#D9B3C9] bg-white p-4 transition focus-within:border-[#C80A76] hover:border-[#C80A76]">
            <span className="grid h-28 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#F3E8F0] text-[#C80A76]">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : photo ? <img src={`${BACKEND_URL}${photo}`} alt="Your upload" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6" aria-hidden="true" />}
            </span>
            <span className="text-sm leading-5 text-[#7A6478]">
              <span className="block text-base font-semibold text-[#32113A]">{uploading ? "Uploading…" : photo ? "Change photo" : "Add a photo"}</span>
              One person, facing the camera, in good light. A full-length photo works best.
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ""; }} data-testid="new-year-photo" />
          </label>
        </section>
        <section>
          <SectionTitle n={2} title="Outfit" />
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Outfit">
            {OUTFITS.map((o) => (
              <button key={o.id} type="button" aria-pressed={outfit === o.id} onClick={() => setOutfit(o.id)} className={`min-h-[52px] rounded-2xl border-[1.5px] px-2 text-sm font-semibold transition ${outfit === o.id ? "border-[#C80A76] bg-[#FFF0F7] text-[#8D1B63]" : "border-[#ECD5E2] bg-white text-[#5E465C]"}`}>{o.label}</button>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle n={3} title="Your message" />
          <div className="space-y-3">
            <p className="text-sm leading-5 text-[#7A6478]">“Happy New Year” drops in above the 2027. Your message appears below you.</p>
            <Field label="Message"><input className={inputClass} value={greeting} maxLength={60} onChange={(e) => setGreeting(e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Message ideas">
              {GREETINGS.map((g) => (
                <button key={g} type="button" aria-pressed={greeting.trim() === g} onClick={() => setGreeting(g)} className={`min-h-[44px] rounded-full border-[1.5px] px-4 text-sm font-semibold transition ${greeting.trim() === g ? "border-[#C80A76] bg-[#FFF0F7] text-[#8D1B63]" : "border-[#ECD5E2] bg-white text-[#5E465C]"}`}>{g}</button>
              ))}
            </div>
            <Field label="From" optional><input className={inputClass} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Emma & James" autoComplete="off" /></Field>
          </div>
        </section>
        <section>
          <SectionTitle n={4} title="Quality" />
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Quality">
            {info.tiers.map((t) => (
              <button key={t.id} type="button" aria-pressed={tier === t.id} onClick={() => setTier(t.id)} data-testid={`new-year-tier-${t.id}`} className={`rounded-2xl border-[1.5px] p-4 text-left transition ${tier === t.id ? "border-[#C80A76] bg-[#FFF0F7]" : "border-[#ECD5E2] bg-white"}`}>
                <span className="block font-heading text-base font-extrabold text-[#32113A]">{TIER_COPY[t.id].name}</span>
                <span className="mt-0.5 block text-sm text-[#7A6478]">{t.seconds} seconds · {t.resolution}</span>
                <span className="mt-0.5 block text-sm text-[#7A6478]">{TIER_COPY[t.id].extra}</span>
                <span className="mt-2 block text-base font-extrabold text-[#8D1B63]">₹{t.credits * 10} / ${usd(t.credits / 5)} <span className="whitespace-nowrap text-sm font-medium text-[#7A6478]">· {t.credits} credits</span></span>
              </button>
            ))}
          </div>
        </section>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-5 text-[#5E465C]">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#C80A76]" data-testid="new-year-consent" />
          <span>The person in this photo is 18 or over and agreed to this. The photo will be sent to our AI provider, Runway, to make the video. Runway may also use the photo and the results to train its AI. <Link to="/privacy" className="font-semibold text-[#C80A76]">Privacy</Link></span>
        </label>
        <div>
          <PrimaryButton onClick={createPictures} disabled={busy || uploading} data-testid="new-year-create">{busy ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Sparkles className="h-5 w-5" aria-hidden="true" />} Preview my pictures</PrimaryButton>
          <p className="mt-3 text-center text-xs text-[#7A6478]">The video costs {credits} bought credits; free welcome credits can't be used. You'll see the pictures before any are taken.</p>
        </div>
      </div>
    );
  }

  return (
    <MarketingLayout>
      <main className="bg-[#FFF9FC] px-5 py-10 sm:py-14">
        <div className="relative mx-auto max-w-lg">
          {video?.status !== "done" && <QuickLinks />}
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#32113A]">{copy.h1}</h1>
          <p className="mt-2 text-[#7A6478]">{copy.lede}</p>
          <p className="mb-8 mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#7A6478]"><strong className="rounded-full bg-[#C80A76] px-3 py-1 text-base font-extrabold text-white" data-testid="new-year-price">{copy.price}</strong> {copy.priceNote}</p>
          {content}
          {(!videoId || video?.status === "done") && <Invites done={Boolean(videoId)} />}
          {!videoId && <About />}
        </div>
      </main>
      <Dialog open={loginOpen} onOpenChange={(open) => { setLoginOpen(open); if (!open) pending.current = null; }}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle>Sign in to continue</DialogTitle>
            <DialogDescription>Your video is saved to your account.</DialogDescription>
          </DialogHeader>
          <GoogleSignInButton className="min-h-[40px] min-w-[200px]" text="continue_with" />
        </DialogContent>
      </Dialog>
      <CreditTopUpModal open={Boolean(topUp)} onClose={() => { setTopUp(null); pending.current = null; }} credential={credential} userEmail={user?.email} requiredCredits={topUp || credits} offer="new-year" note="Free welcome credits can't be used for this offer." onSuccess={() => { setTopUp(null); resume(); }} />
    </MarketingLayout>
  );
}
