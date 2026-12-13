import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Clock, LayoutGrid, Music, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useTemplatePreviews } from "@/lib/templatePreviews";

// Home page hero, design A ("template fan"). Three real templates per occasion;
// only the posters load up front. The centre template's clip is fetched after the
// page has loaded and the fan is on screen, and never for reduced-motion visitors.
// Keep the first-paint copy in public/index.html in step with this file.

export const HERO_EVENTS = [
  { id: "wedding", label: "Wedding", create: "wedding", looks: [["marigold", "Marigold"], ["dreamwedds-royal-blush", "Royal Blush"], ["royal-palace", "Royal Palace"]] },
  { id: "engagement", label: "Engagement", create: "engagement", looks: [["velvet-ring", "Velvet Ring"], ["ring-reveal", "Ring Reveal"], ["engagement-glow", "Engagement Glow"]] },
  { id: "birthday", label: "Birthday", create: "birthday", looks: [["confetti-pop", "Confetti Pop"], ["birthday-era-v1", "Birthday Era"], ["golden-hour", "Golden Hour"]] },
  { id: "save-the-date", label: "Save the date", create: "wedding", looks: [["boarding-pass", "Boarding Pass"], ["circle-the-date", "Circle the Date"], ["text-message", "Text Message"]] },
];

const TRUST = ["100 free credits", "No watermark with credits", "WhatsApp-ready MP4", "Credits never expire"];

const track = (name, params) => window.gtag?.("event", name, { landing_page: "/", ...params });

function useClipWanted(ref) {
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let observer;
    const watch = () => {
      const node = ref.current;
      if (!node) return;
      if (!("IntersectionObserver" in window)) { setWanted(true); return; }
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setWanted(true);
          observer.disconnect();
        }
      }, { rootMargin: "100px" });
      observer.observe(node);
    };
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
    return () => {
      window.removeEventListener("load", watch);
      observer?.disconnect();
    };
  }, [ref]);
  return wanted;
}

function SideCard({ id, name, side, previews }) {
  const poster = previews[id]?.poster;
  const tilt = side === "left" ? "-rotate-[8deg] left-0" : "rotate-[8deg] right-0";
  return (
    <Link
      to={`/create-video?template=${id}`}
      onClick={() => track("invitation_maker_start", { template_style: id, source: "hero_fan" })}
      className={`absolute top-[12%] z-10 w-[40%] rounded-[1.4rem] bg-white p-1.5 shadow-[0_24px_60px_rgba(67,26,53,0.22)] transition hover:-translate-y-1 sm:rounded-[1.75rem] sm:p-2 ${tilt}`}
      aria-label={`Use the ${name} template`}
    >
      <img src={poster} alt={`${name} template preview`} width="270" height="480" decoding="async" className="aspect-[9/16] w-full rounded-[1.1rem] bg-[#F3E8F5] object-cover sm:rounded-[1.4rem]" />
    </Link>
  );
}

export default function HomeHero() {
  const [eventId, setEventId] = useState("wedding");
  const [muted, setMuted] = useState(true);
  const fanRef = useRef(null);
  const videoRef = useRef(null);
  const clipWanted = useClipWanted(fanRef);
  const previews = useTemplatePreviews();

  const event = HERO_EVENTS.find((item) => item.id === eventId);
  const [left, centre, right] = event.looks;
  const centrePreview = previews[centre[0]] || {};

  const chooseEvent = (id) => {
    if (id === eventId) return;
    setEventId(id);
    setMuted(true);
    track("hero_event_tab", { event_type: id });
  };

  const toggleSound = async () => {
    const video = videoRef.current;
    if (!video) return;
    const unmute = video.muted;
    video.muted = !unmute;
    setMuted(!unmute);
    if (unmute) {
      try { await video.play(); } catch { video.muted = true; setMuted(true); }
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#FFF6FB] via-[#FFFBFE] to-[#FFFDF9] px-5 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-14">
      <div className="absolute -left-28 top-16 h-80 w-80 rounded-full bg-[#F6B6D4]/30 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-16 top-0 h-96 w-96 rounded-full bg-[#F7CE7A]/25 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <div className="text-center lg:text-left">
          <div className="hidden items-center gap-2 rounded-full border border-[#E9C9DC] bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#85155F] shadow-[0_6px_20px_rgba(138,20,104,0.08)] sm:inline-flex">
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Wedding · Engagement · Birthday
          </div>
          <h1 className="mx-auto max-w-3xl font-heading text-[2.6rem] font-extrabold leading-[0.98] tracking-[-0.04em] text-[#32113A] sm:mt-7 sm:text-6xl lg:mx-0 lg:text-[4.4rem]">
            Make a Video Invitation{" "}
            <span className="bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] bg-clip-text text-transparent">in Minutes</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-neutral-600 sm:mt-6 sm:text-lg sm:leading-8 lg:mx-0">
            Pick a design, add your names, date and photos, and get a vertical MP4 to send on WhatsApp. No editing needed.
          </p>

          <div className="mt-8 hidden flex-wrap items-center gap-3 lg:flex">
            <PrimaryButton event={event} />
            <a href="/wedding-invitation-video-templates/" onClick={() => track("hero_browse_templates", {})}
              className="inline-flex items-center gap-2 rounded-full border border-[#E9C9DC] bg-white px-6 py-4 font-semibold text-[#32113A] shadow-sm transition hover:bg-[#FFF0F7] focus-visible:ring-2 focus-visible:ring-[#B41374]">
              <LayoutGrid className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> Browse templates
            </a>
          </div>
          <TrustRow className="mt-7 hidden lg:flex" />
          <p className="mt-7 hidden text-sm text-neutral-600 lg:block">
            <span className="mr-2 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3E8FB] align-middle text-[#6012A8]"><Sparkles className="h-4 w-4" aria-hidden="true" /></span>
            Short on time?{" "}
            <Link to="/create/ai" onClick={() => track("ai_video_entry_clicked", { event_type: "wedding" })}
              className="font-semibold text-[#85155F] underline decoration-[#85155F]/40 underline-offset-4 hover:decoration-current focus-visible:ring-2 focus-visible:ring-[#B41374]">
              Let AI write and design it
            </Link>
          </p>
        </div>

        <div>
          <div className="flex justify-center">
            <div className="inline-flex max-w-full overflow-x-auto rounded-full border border-[#ECD5E2] bg-white p-1 shadow-sm" role="group" aria-label="Choose an occasion">
              {HERO_EVENTS.map((item) => (
                <button key={item.id} type="button" onClick={() => chooseEvent(item.id)} aria-pressed={item.id === eventId}
                  className={`whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-[#B41374] sm:px-4 sm:text-sm ${item.id === eventId ? "bg-[#32113A] text-white" : "text-[#6B5A69] hover:bg-[#FFF0F7]"}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div ref={fanRef} className="relative mx-auto mt-5 aspect-[1.05] w-full max-w-[340px] sm:mt-8 sm:max-w-[520px]">
            <SideCard key={`l-${left[0]}`} id={left[0]} name={left[1]} side="left" previews={previews} />
            <SideCard key={`r-${right[0]}`} id={right[0]} name={right[1]} side="right" previews={previews} />

            <div className="absolute left-1/2 top-0 z-20 w-[48%] -translate-x-1/2 rounded-[1.6rem] bg-white p-1.5 shadow-[0_28px_80px_rgba(67,26,53,0.26)] sm:rounded-[2rem] sm:p-2">
              <Link to={`/create-video?template=${centre[0]}`} onClick={() => track("invitation_maker_start", { template_style: centre[0], source: "hero_fan" })} aria-label={`Use the ${centre[1]} template`}>
                <video
                  key={centre[0]}
                  ref={videoRef}
                  src={clipWanted ? centrePreview.video : undefined}
                  poster={centrePreview.poster}
                  className="aspect-[9/16] w-full rounded-[1.25rem] bg-[#F3E8F5] object-cover sm:rounded-[1.6rem]"
                  autoPlay
                  loop
                  muted={muted}
                  playsInline
                  preload="none"
                  aria-label={`${centre[1]} invitation video preview`}
                />
              </Link>
              {clipWanted && (
                <button type="button" onClick={toggleSound}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-black/70 focus:outline-none focus:ring-2 focus:ring-white"
                  aria-label={muted ? "Turn preview sound on" : "Mute preview sound"}>
                  {muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  {muted ? "Sound on" : "Mute"}
                </button>
              )}
              <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#ECD5E2] bg-white px-3 py-1 text-xs font-semibold text-[#32113A] shadow-md">
                {centre[1]}
              </span>
            </div>

            <div className="pointer-events-none absolute -left-2 bottom-[2%] z-30 hidden items-center gap-3 rounded-2xl border border-white bg-white/95 px-4 py-3 shadow-[0_16px_40px_rgba(67,26,53,0.16)] sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF0F7] text-[#C80A76]"><Clock className="h-4 w-4" aria-hidden="true" /></span>
              <span><span className="block text-sm font-extrabold text-[#32113A]">Ready in minutes</span><span className="block text-[11px] text-neutral-500">You only fill in details</span></span>
            </div>
            <div className="pointer-events-none absolute -right-2 top-[8%] z-30 hidden items-center gap-3 rounded-2xl border border-white bg-white/95 px-4 py-3 shadow-[0_16px_40px_rgba(67,26,53,0.16)] sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF0DC] text-[#C98A12]"><Music className="h-4 w-4" aria-hidden="true" /></span>
              <span><span className="block text-sm font-extrabold text-[#32113A]">Music included</span><span className="block text-[11px] text-neutral-500">Or add your own song</span></span>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-4 lg:hidden">
            <PrimaryButton event={event} wide />
            <p className="text-center text-xs text-neutral-600">100 free credits · No watermark with credits · Credits never expire</p>
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
              <a href="/wedding-invitation-video-templates/" onClick={() => track("hero_browse_templates", {})} className="font-semibold text-[#85155F] underline decoration-[#85155F]/40 underline-offset-4">Browse templates</a>
              <Link to="/create/ai" onClick={() => track("ai_video_entry_clicked", { event_type: "wedding" })} className="font-semibold text-[#85155F] underline decoration-[#85155F]/40 underline-offset-4">Make it with AI</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PrimaryButton({ event, wide = false }) {
  return (
    <Link
      to={`/create-video?event=${event.create}`}
      onClick={() => track("invitation_maker_start", { event_type: event.create, source: "hero_primary", hero_tab: event.id })}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-7 py-4 text-base font-bold text-white shadow-[0_14px_30px_rgba(200,10,118,0.3)] transition hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#B41374] focus-visible:ring-offset-2 ${wide ? "w-full max-w-sm" : ""}`}
    >
      Create my invitation, free <ArrowRight className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
}

function TrustRow({ className = "" }) {
  return (
    <div className={`flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600 ${className}`}>
      {TRUST.map((item) => (
        <span key={item} className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> {item}</span>
      ))}
    </div>
  );
}
