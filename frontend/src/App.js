import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  Clapperboard,
  Clock,
  FileText,
  Gift,
  Heart,
  Images,
  KeyRound,
  LogOut,
  Mail,
  Music,
  Palette,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import axios from "axios";
import "@/App.css";
import { DEFAULT_TEMPLATES, TemplatePicker } from "@/components/TemplatePicker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Creator-only components (date picker, animation library, uploader, payments)
// load on demand so marketing visitors don't download them.
// Each gets its own Suspense boundary, so loading one never blanks the page.
const lazyNamed = (load, name) => {
  const Component = lazy(() => load().then((module) => ({ default: module[name] })));
  return function LazyComponent(props) {
    return (
      <Suspense fallback={<div className="min-h-[4rem]" aria-busy="true" />}>
        <Component {...props} />
      </Suspense>
    );
  };
};
const DetailsForm = lazyNamed(() => import("@/components/DetailsForm"), "DetailsForm");
const ScheduleBuilder = lazyNamed(() => import("@/components/ScheduleBuilder"), "ScheduleBuilder");
const PhotoUploader = lazyNamed(() => import("@/components/PhotoUploader"), "PhotoUploader");
const DynamicForm = lazyNamed(() => import("@/components/DynamicForm"), "DynamicForm");
const PreviewPane = lazyNamed(() => import("@/components/PreviewPane"), "PreviewPane");
const MusicPicker = lazyNamed(() => import("@/components/MusicPicker"), "MusicPicker");
const CreditTopUpModal = lazyNamed(() => import("@/components/CreditTopUpModal"), "CreditTopUpModal");

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID || "";
const CONFIGURED_ADMIN_EMAILS = (process.env.REACT_APP_ADMIN_EMAILS || "")
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);
const ADMIN_EMAILS = CONFIGURED_ADMIN_EMAILS.length ? CONFIGURED_ADMIN_EMAILS : ["neer19ultimate@gmail.com"];
const RECAPTCHA_SITE_KEY = process.env.REACT_APP_RECAPTCHA_SITE_KEY || "";
const RECAPTCHA_ACTION = "render_video";
export const API = `${BACKEND_URL}/api`;
const musicCategoryList = (categories) => Array.isArray(categories)
  ? categories
  : String(categories || "").split(",").map((item) => item.trim()).filter(Boolean);
const AUTH_STORAGE_KEY = "invitavideos.googleUser";
const AUTH_CREDENTIAL_STORAGE_KEY = "invitavideos.googleCredential";
let recaptchaScriptPromise = null;

const defaultDisplayMessage =
  "The moment we've all been waiting for — {{brideFirstName}} & {{groomFirstName}} invite you to witness their wedding vows{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} in {{location}}{{/location}}.";

const initialDetails = {
  partnerOne: "Aisha",
  partnerTwo: "Rohan",
  eventDate: "November 21, 2026",
  venueName: "The Leela Palace",
  venueCity: "Udaipur",
  message:
    "Together with their families, they invite you to celebrate the beginning of their forever.",
  displayMessage: defaultDisplayMessage,
  durationInSeconds: 10,
  tags: "",
};

const categoryDefaults = {
  Wedding: initialDetails,
  Engagement: {
    ...initialDetails,
    message: "With joy in their hearts, they invite you to celebrate the beginning of their forever.",
    displayMessage: "We said yes! {{brideFirstName}} & {{groomFirstName}} invite you to celebrate their engagement{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}.",
  },
  Birthday: {
    ...initialDetails,
    partnerOne: "Aarav",
    partnerTwo: "Sharma",
    eventDate: "October 18, 2026",
    venueName: "The Garden House",
    venueCity: "Mumbai",
    message: "Come celebrate a wonderful birthday filled with cake, music and memories!",
    displayMessage: "You're invited to celebrate {{brideFirstName}}'s birthday{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}.",
  },
};

const weddingSchedule = [
  { name: "Haldi", time: "10:00 AM" },
  { name: "Sangeet", time: "7:00 PM" },
  { name: "Wedding", time: "11:30 AM" },
];

// Wedding/Engagement/Birthday keep their bespoke, already-polished forms
// (calendar picker, tag suggestions, dedicated schedule builder). Any other
// category — including future ones created via the admin Category forms page —
// renders fully from the server's form manifest via DynamicForm.
const LEGACY_CATEGORIES = ["Wedding", "Engagement", "Birthday"];

// Client-side mirror of the server's data-driven required-field checks (the
// server re-validates and is authoritative). Returns an error string, or null
// if everything required is present. Handles repeaters (min items + required
// item subfields) as well as scalar fields.
function validateDataDrivenFields(fieldDefs, values) {
  for (const field of fieldDefs) {
    if (field.type === "repeater") {
      const rows = Array.isArray(values[field.key]) ? values[field.key] : [];
      const min = field.minItems || (field.required ? 1 : 0);
      if (rows.length < min) return `Add at least ${min} ${(field.label || "entries").toLowerCase()}`;
      for (let i = 0; i < rows.length; i++) {
        for (const sub of field.itemFields || []) {
          if (sub.required && !String(rows[i]?.[sub.key] ?? "").trim()) {
            return `${field.label} #${i + 1}: "${sub.label || sub.key}" is required`;
          }
        }
      }
      continue;
    }
    if (field.required && !String(values[field.key] ?? "").trim()) {
      return `"${field.label}" is required`;
    }
  }
  return null;
}

function loadRecaptchaScript() {
  if (!RECAPTCHA_SITE_KEY) return Promise.resolve();
  if (window.grecaptcha?.execute) return Promise.resolve();
  if (recaptchaScriptPromise) return recaptchaScriptPromise;

  recaptchaScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector("script[data-recaptcha-v3]");
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(RECAPTCHA_SITE_KEY)}`;
    script.async = true;
    script.defer = true;
    script.dataset.recaptchaV3 = "true";
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });

  return recaptchaScriptPromise;
}

async function executeRecaptcha() {
  if (!RECAPTCHA_SITE_KEY) return "";
  await loadRecaptchaScript();
  if (!window.grecaptcha?.ready || !window.grecaptcha?.execute) {
    throw new Error("reCAPTCHA is not ready");
  }

  return new Promise((resolve, reject) => {
    window.grecaptcha.ready(() => {
      window.grecaptcha
        .execute(RECAPTCHA_SITE_KEY, { action: RECAPTCHA_ACTION })
        .then(resolve)
        .catch(reject);
    });
  });
}

const AuthContext = createContext(null);

function decodeJwtPayload(token) {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Google ID tokens carry `exp` (seconds). Treat as expired 30s early to avoid a
// token dying mid-request. If we cannot read `exp`, defer to the server's 401.
function isTokenExpired(token) {
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  return Date.now() >= payload.exp * 1000 - 30000;
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
    } catch {
      return null;
    }
  });
  const [credential, setCredential] = useState(() => localStorage.getItem(AUTH_CREDENTIAL_STORAGE_KEY) || "");

  const signInWithGoogle = useCallback(async (credential) => {
    const response = await axios.post(`${API}/auth/google`, { credential, source: 'Web' });
    const nextUser = response.data.user;
    setUser(nextUser);
    setCredential(credential);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    localStorage.setItem(AUTH_CREDENTIAL_STORAGE_KEY, credential);
    window.gtag?.("event", "login", { method: "Google" });
    toast.success(`Welcome ${nextUser.name || nextUser.email}`);
    return nextUser;
  }, []);

  const signOut = useCallback((options = {}) => {
    setUser(null);
    setCredential("");
    localStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_CREDENTIAL_STORAGE_KEY);
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    if (!options.silent) toast.info("Signed out");
  }, []);

  // Watchdog: when an idle user's token expires, sign them out so the UI stops
  // showing them as logged in. Form state lives elsewhere and is preserved.
  useEffect(() => {
    if (!credential) return undefined;
    const check = () => {
      if (isTokenExpired(credential)) {
        signOut({ silent: true });
        toast.info("Your session expired — please sign in again.");
      }
    };
    check();
    const timer = window.setInterval(check, 30000);
    return () => window.clearInterval(timer);
  }, [credential, signOut]);

  const value = useMemo(() => ({ user, credential, signInWithGoogle, signOut }), [user, credential, signInWithGoogle, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

function isAdminUser(user) {
  return Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase()));
}

function GoogleSignInButton({ className = "", text = "signin_with", onSuccess }) {
  const buttonRef = useRef(null);
  const { signInWithGoogle } = useAuth();
  const [scriptReady, setScriptReady] = useState(Boolean(window.google?.accounts?.id));

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined;
    if (window.google?.accounts?.id) {
      setScriptReady(true);
      return undefined;
    }

    // Injected only once the page has finished loading, so the sign-in script
    // never competes with the first paint (the header renders this button).
    const loadGsi = () => {
      const gsiSrc = "https://accounts.google.com/gsi/client";
      if (document.querySelector(`script[src="${gsiSrc}"]`)) return;
      const script = document.createElement("script");
      script.src = gsiSrc;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    };
    if (document.readyState === "complete") loadGsi();
    else window.addEventListener("load", loadGsi, { once: true });

    const check = window.setInterval(() => {
      if (window.google?.accounts?.id) {
        setScriptReady(true);
        window.clearInterval(check);
      }
    }, 200);

    return () => {
      window.clearInterval(check);
      window.removeEventListener("load", loadGsi);
    };
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !scriptReady || !buttonRef.current || !window.google?.accounts?.id) {
      return;
    }

    buttonRef.current.innerHTML = "";
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response) => {
        try {
          const nextUser = await signInWithGoogle(response.credential);
          onSuccess?.(nextUser);
        } catch (error) {
          toast.error(error?.response?.data?.detail || "Google sign-in failed");
        }
      },
      use_fedcm_for_prompt: true,
    });
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "outline",
      size: "large",
      shape: "pill",
      text,
    });
  }, [scriptReady, signInWithGoogle, text, onSuccess]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <span className={`inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 ${className}`}>
        Google login not configured
      </span>
    );
  }

  return <div ref={buttonRef} className={className} />;
}

function UserMenu() {
  const { user, signOut } = useAuth();

  if (!user) {
    return <GoogleSignInButton className="min-h-[40px] min-w-[190px]" />;
  }

  return (
    <div className="flex items-center gap-2 rounded-full border border-[#EBD3E0] bg-white px-2 py-1 shadow-sm">
      {user.picture ? (
        <img src={user.picture} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F8EAF2] text-xs font-bold text-[#A4176D]">
          {(user.name || user.email || "U").slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="hidden max-w-[120px] truncate text-xs font-semibold text-[#32113A] sm:block">
        {user.name || user.email}
      </span>
      <button
        type="button"
        onClick={signOut}
        className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition hover:bg-[#FFF3F8] hover:text-[#A4176D]"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

const pageMeta = {
  "/": {
    title: "Invita Videos | Create Wedding Invitation Videos Online",
    description:
      "Make a wedding or save-the-date invitation video online in minutes. Pick a template, add your photos, music and ceremony details, then share by text, WhatsApp or Instagram.",
  },
  "/create-video": {
    title: "Create Your Wedding Invitation Video | Invita Videos",
    description:
      "Choose a design, add your wedding details, photos and music, and create a share-ready invitation video.",
  },
  "/login": {
    title: "Sign In | Invita Videos",
    description: "Sign in to create and manage your personalized invitation videos.",
  },
  "/about": {
    title: "About Invita Videos | Wedding Stories in Motion",
    description:
      "Learn how Invita Videos makes it simple for couples to turn wedding details and memories into beautiful invitation videos.",
  },
  "/contact": {
    title: "Contact Invita Videos | Wedding Video Support",
    description:
      "Contact Invita Videos for help creating, customising or sharing your wedding invitation video.",
  },
  "/privacy": {
    title: "Privacy Policy | Invita Videos",
    description:
      "How Invita Videos collects, uses and protects your information across our website and mobile apps.",
  },
  "/admin/templates": {
    title: "Template Admin | Invita Videos",
    description: "Manage invitation template categories and availability.",
  },
};

// Only public marketing pages should appear in search. Sign-in-gated, account and
// admin routes (and unknown paths, which render the 404 page) are marked noindex.
const INDEXABLE_PATHS = new Set(["/", "/about", "/contact", "/privacy"]);
const INDEX_ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";

function PageMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const meta = pageMeta[normalizedPath] || pageMeta["/"];
    const canonicalUrl = `https://invitavideos.com${normalizedPath}`;
    const indexable = INDEXABLE_PATHS.has(normalizedPath);
    document.title = meta.title;

    const setMeta = (selector, value) => {
      const element = document.querySelector(selector);
      if (element) element.setAttribute("content", value);
    };

    setMeta('meta[name="description"]', meta.description);
    setMeta('meta[property="og:title"]', meta.title);
    setMeta('meta[property="og:description"]', meta.description);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[name="twitter:title"]', meta.title);
    setMeta('meta[name="twitter:description"]', meta.description);

    setMeta('meta[name="robots"]', indexable ? INDEX_ROBOTS : "noindex,follow");

    let canonical = document.querySelector('link[rel="canonical"]');
    if (indexable) {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
      }
      canonical.setAttribute("href", canonicalUrl);
    } else if (canonical) {
      canonical.remove();
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}

const navClass = ({ isActive }) =>
  `rounded-full px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? "bg-[#F3E8F5] text-[#6B145E]"
      : "text-neutral-600 hover:bg-black/5 hover:text-neutral-950"
  }`;

function SiteHeader() {
  const { user } = useAuth();
  const showAdminMenu = isAdminUser(user);

  return (
    <header className="sticky top-0 z-50 border-b border-black/5 bg-[#fffdf9]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 lg:px-10">
        <Link to="/" className="flex items-center" aria-label="Invita Videos home">
          <img
            src="/images/ivlogo-header.webp"
            width="560"
            height="142"
            alt="Invita Videos"
            className="h-16 w-auto max-w-[250px] rounded-xl object-contain sm:h-10 sm:max-w-[320px] lg:h-14 lg:max-w-[390px]"
            data-testid="app-title"
          />
        </Link>

        <nav className="order-3 flex w-full items-center justify-center gap-1 border-t border-black/5 pt-3 sm:order-2 sm:w-auto sm:border-0 sm:pt-0" aria-label="Main navigation">
          <NavLink to="/" end className={navClass}>Home</NavLink>
          <NavLink to="/about" className={navClass}>About</NavLink>
          <NavLink to="/contact" className={navClass}>Contact</NavLink>
          {user && <NavLink to="/my-downloads" className={navClass}>My Downloads</NavLink>}
          {user && <NavLink to="/my-orders" className={navClass}>My Orders</NavLink>}
          {showAdminMenu && <NavLink to="/admin/templates" className={navClass}>Admin</NavLink>}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          <UserMenu />
          <Link
            to="/create-video"
            className="inline-flex items-center gap-2 rounded-full bg-[#32113A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#52184D]"
          >
            Create Video <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#241027] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <div className="font-heading text-2xl font-extrabold">Invita Videos</div>
          <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
            Personalized wedding invitation videos that help every celebration begin with a beautiful story.
          </p>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F2B94B]">Explore</div>
          <div className="mt-4 grid gap-2 text-sm text-white/70">
            <Link to="/" className="hover:text-white">Home</Link>
            <Link to="/create-video" className="hover:text-white">Create Video</Link>
            <Link to="/about" className="hover:text-white">About us</Link>
            <Link to="/contact" className="hover:text-white">Contact us</Link>
            <Link to="/privacy" className="hover:text-white">Privacy policy</Link>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F2B94B]">Invitation videos</div>
          {/* Plain <a>: these are static pages served by nginx, not React routes. */}
          <div className="mt-4 grid gap-2 text-sm text-white/70">
            <a href="/wedding-invitation-video-maker/" className="hover:text-white">Wedding invitation video maker</a>
            <a href="/save-the-date-video/" className="hover:text-white">Save the date video</a>
            <a href="/indian-wedding-invitation-video/" className="hover:text-white">Indian wedding invitation video</a>
            <a href="/nikah-invitation-video/" className="hover:text-white">Nikah invitation video</a>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F2B94B]">Get in touch</div>
          <a className="mt-4 inline-flex items-center gap-2 text-sm text-white/70 hover:text-white" href="mailto:info@invitavideos.com">
            <Mail className="h-4 w-4" aria-hidden="true" /> info@invitavideos.com
          </a>
        </div>
      </div>
      <div className="border-t border-white/10 px-6 py-5 text-center text-xs text-white/45">
        © {new Date().getFullYear()} Invita Videos. Made for celebrations worth remembering.
      </div>
    </footer>
  );
}

function MarketingLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#281E28]">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}

const serviceCards = [
  {
    icon: Palette,
    title: "Beautiful templates",
    copy: "Choose from modern, traditional, floral, royal and culturally inspired invitation video designs.",
  },
  {
    icon: Wand2,
    title: "Easy personalisation",
    copy: "Add the couple's names, wedding dates, venues, event schedules, messages and photographs.",
  },
  {
    icon: Clock,
    title: "Videos created in minutes",
    copy: "No complicated editing tools or technical skills are required to create your invitation.",
  },
  {
    icon: Music,
    title: "Music included",
    copy: "Each invitation video includes music selected to complement the design you choose.",
  },
  {
    icon: PartyPopper,
    title: "Perfect for every celebration",
    copy: "Create videos for weddings, engagements, save-the-dates, receptions and other ceremonies.",
  },
  {
    icon: Gift,
    title: "Free to create",
    copy: "Create and share beautiful invitation videos without expensive design services.",
  },
];

function LandingPage() {
  const heroVideoRef = useRef(null);
  const [heroMuted, setHeroMuted] = useState(true);
  const [heroVideoWanted, setHeroVideoWanted] = useState(false);

  // The reel is the heaviest thing on the page: fetch it only after the page has
  // loaded and the player is close to the viewport (it's below the fold on phones).
  useEffect(() => {
    let observer;
    const watch = () => {
      const video = heroVideoRef.current;
      if (!video) return;
      if (!("IntersectionObserver" in window)) {
        setHeroVideoWanted(true);
        return;
      }
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHeroVideoWanted(true);
          observer.disconnect();
        }
      }, { rootMargin: "200px" });
      observer.observe(video);
    };
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
    return () => {
      window.removeEventListener("load", watch);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return undefined;

    let soundEnabled = false;
    const options = { passive: true };

    const removeListeners = () => {
      window.removeEventListener("pointerdown", enableSound);
      window.removeEventListener("keydown", enableSound);
      window.removeEventListener("scroll", enableSound, options);
    };

    const enableSound = async () => {
      if (soundEnabled || !heroVideoRef.current?.getAttribute("src")) return;

      try {
        heroVideoRef.current.muted = false;
        heroVideoRef.current.volume = 0.8;
        await heroVideoRef.current.play();
        soundEnabled = true;
        setHeroMuted(false);
        removeListeners();
      } catch {
        // Most browsers require a click or tap before sound can start. If a
        // scroll attempt is rejected, the pointer and keyboard listeners stay.
        heroVideoRef.current.muted = true;
        setHeroMuted(true);
      }
    };

    window.addEventListener("pointerdown", enableSound);
    window.addEventListener("keydown", enableSound);
    window.addEventListener("scroll", enableSound, options);

    return removeListeners;
  }, []);

  const toggleHeroSound = async () => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (!video.getAttribute("src")) setHeroVideoWanted(true);

    const shouldUnmute = video.muted;
    video.muted = !shouldUnmute;
    setHeroMuted(!shouldUnmute);
    if (shouldUnmute) {
      video.volume = 0.8;
      try {
        await video.play();
      } catch {
        video.muted = true;
        setHeroMuted(true);
      }
    }
  };

  return (
    <MarketingLayout>
      <main>
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FFF6FB] via-[#FFFBFE] to-[#FFFDF9] px-6 pb-20 pt-12 lg:px-10 lg:pb-28 lg:pt-16">
          <div className="absolute -left-28 top-16 h-80 w-80 rounded-full bg-[#F6B6D4]/30 blur-3xl" aria-hidden="true" />
          <div className="absolute -right-16 top-0 h-96 w-96 rounded-full bg-[#F7CE7A]/25 blur-3xl" aria-hidden="true" />
          <div className="absolute left-1/2 bottom-0 h-72 w-72 -translate-x-1/2 rounded-full bg-[#C7A3F0]/20 blur-3xl" aria-hidden="true" />
          <div
            className="absolute inset-0 opacity-[0.55] [background-image:radial-gradient(circle_at_1px_1px,rgba(138,20,104,0.09)_1px,transparent_0)] [background-size:26px_26px]"
            aria-hidden="true"
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E9C9DC] bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#85155F] shadow-[0_6px_20px_rgba(138,20,104,0.08)] backdrop-blur">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Free wedding templates · no editing skills needed
              </div>
              <h1 className="mx-auto mt-7 max-w-3xl font-heading text-5xl font-extrabold leading-[0.98] tracking-[-0.04em] text-[#32113A] sm:text-6xl lg:mx-0 lg:text-[4.4rem]">
                Create Wedding &amp; Engagement Invitation Videos{" "}
                <span className="relative whitespace-nowrap">
                  <span className="relative z-10 bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] bg-clip-text text-transparent">
                    in Minutes
                  </span>
                  <svg className="absolute -bottom-2 left-0 z-0 h-3 w-full text-[#F4B93E]" viewBox="0 0 300 12" fill="none" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 8C60 3 150 2 298 6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-neutral-600 lg:mx-0">
                Choose a beautiful template, add your event details and photos, and create a personalized invitation video with music. Every wedding template is free.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                <Link to="/create-video" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-6 py-3.5 font-semibold text-white shadow-[0_14px_32px_rgba(138,20,104,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_20px_44px_rgba(138,20,104,0.3)]">
                  Start creating for free <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="/wedding-invitation-video-maker/" className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-6 py-3.5 font-semibold text-[#32113A] transition hover:border-[#B6548F]/50 hover:bg-[#FFF8FB]">
                  Wedding invitation video maker
                </a>
              </div>
              <div className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-neutral-600 lg:justify-start">
                {["Beautiful templates", "Photos and music", "Ready in minutes"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative flex justify-center lg:justify-end">
              <div className="absolute left-1/2 top-1/2 -z-10 h-[92%] w-[88%] -translate-x-1/2 -translate-y-1/2 rotate-3 rounded-[3rem] bg-gradient-to-br from-[#7A1AB5]/22 via-[#EC267D]/18 to-[#F6B000]/28 blur-[2px]" aria-hidden="true" />
              <div className="relative w-full max-w-[360px] rounded-[2.35rem] border border-white/70 bg-white p-2.5 shadow-[0_28px_90px_rgba(67,26,53,0.22)] sm:max-w-[390px]">
                <div className="absolute left-1/2 top-5 z-10 h-1.5 w-14 -translate-x-1/2 rounded-full bg-black/45" aria-hidden="true" />
                <video
                  ref={heroVideoRef}
                  src={heroVideoWanted ? "/brand/hero-reel-720.webm" : undefined}
                  poster="/brand/hero-poster.webp"
                  className="aspect-[9/16] w-full rounded-[1.85rem] bg-[#32113A] object-cover"
                  autoPlay
                  loop
                  muted={heroMuted}
                  playsInline
                  preload="none"
                  aria-label="Invita Videos vertical wedding invitation reel preview"
                />
                <div className="pointer-events-none absolute left-5 top-6 rounded-full border border-white/25 bg-black/45 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-md">
                  Invitation reel · 9:16
                </div>
                <button
                  type="button"
                  onClick={toggleHeroSound}
                  className="absolute bottom-6 right-6 inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/55 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-black/70 focus:outline-none focus:ring-2 focus:ring-white"
                  aria-label={heroMuted ? "Enable preview sound" : "Mute preview sound"}
                >
                  {heroMuted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                  {heroMuted ? "Sound on" : "Mute"}
                </button>

                <div className="pointer-events-none absolute -left-6 top-24 hidden rounded-2xl border border-white/70 bg-white/90 px-4 py-3 shadow-[0_16px_40px_rgba(67,26,53,0.16)] backdrop-blur sm:flex sm:items-center sm:gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8EAF2] text-[#A4176D]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-extrabold text-[#32113A]">Ready in minutes</span>
                    <span className="block text-[11px] text-neutral-500">No editing needed</span>
                  </span>
                </div>

                <div className="pointer-events-none absolute -right-5 bottom-28 hidden rounded-2xl border border-white/70 bg-white/90 px-4 py-3 shadow-[0_16px_40px_rgba(67,26,53,0.16)] backdrop-blur sm:flex sm:items-center sm:gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF0DC] text-[#C98A12]">
                    <Music className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-extrabold text-[#32113A]">Music included</span>
                    <span className="block text-[11px] text-neutral-500">Matched to your design</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[#EFDDE7] bg-[#FFF7FB] px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <div className="section-label text-[#9B256D]">What makes us special</div>
              <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">
                Everything you need to invite with feeling.
              </h2>
              <p className="mt-4 text-lg leading-8 text-neutral-600">
                Invita Videos turns the practical details of your celebration into an invitation people will want to watch twice.
              </p>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {serviceCards.map(({ icon: Icon, title, copy }) => (
                <article key={title} className="rounded-3xl border border-[#EDD6E2] bg-white p-6 shadow-[0_12px_40px_rgba(81,25,62,0.05)] transition hover:-translate-y-1 hover:border-[#D9A9C6] hover:shadow-[0_20px_50px_rgba(81,25,62,0.1)]">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F8EAF2] text-[#A4176D]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 font-heading text-xl font-extrabold text-[#32113A]">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-neutral-600">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="text-center">
              <div className="section-label text-[#9B256D]">Simple by design</div>
              <h2 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">From your details to their screens.</h2>
            </div>
            <div className="mt-14 grid gap-8 md:grid-cols-3">
              {[
                ["01", "Choose your style", "Start with a wedding video template that feels like your celebration."],
                ["02", "Make it yours", "Add your names, date, venue, schedule, message, photos and music."],
                ["03", "Create and share", "Render your invitation and share the finished video with family and friends."],
              ].map(([number, title, copy]) => (
                <article key={number} className="relative border-l border-[#DDB6CF] pl-7">
                  <div className="font-heading text-5xl font-extrabold text-[#EACBDD]">{number}</div>
                  <h3 className="mt-3 font-heading text-2xl font-extrabold text-[#32113A]">{title}</h3>
                  <p className="mt-3 leading-7 text-neutral-600">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-[#EFDDE7] bg-[#FFF7FB] px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2">
            <article className="rounded-[2rem] border border-[#ECD5E2] bg-white p-8 shadow-[0_16px_50px_rgba(81,25,62,0.06)] sm:p-10">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8EAF2] text-[#A4176D]">
                <Heart className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-6 font-heading text-3xl font-extrabold text-[#32113A]">Our mission</h2>
              <p className="mt-4 text-lg leading-8 text-neutral-600">
                To make beautiful digital wedding invitations accessible to every couple. We simplify the entire process so you can create elegant invitation videos quickly and share them instantly with friends and family.
              </p>
            </article>
            <article className="rounded-[2rem] border border-[#ECD5E2] bg-white p-8 shadow-[0_16px_50px_rgba(81,25,62,0.06)] sm:p-10">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8EAF2] text-[#A4176D]">
                <CalendarHeart className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-6 font-heading text-3xl font-extrabold text-[#32113A]">Our vision</h2>
              <p className="mt-4 text-lg leading-8 text-neutral-600">
                To become the easiest and most loved platform for creating digital invitations. We keep adding new templates, regional styles, languages, music and personalisation options so every couple can create an invitation that feels uniquely theirs.
              </p>
            </article>
          </div>
        </section>

        <section className="px-6 pb-20 pt-16 lg:px-10 lg:pb-28 lg:pt-24">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 overflow-hidden rounded-[2rem] bg-[#32113A] px-7 py-10 text-white shadow-[0_24px_70px_rgba(50,17,58,0.2)] sm:px-10 lg:flex-row lg:items-center lg:px-14 lg:py-14">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F4C14E]">Your celebration · your story · your invitation</div>
              <h2 className="mt-3 max-w-2xl font-heading text-4xl font-extrabold tracking-tight">Create a beautiful invitation and share your special moment with everyone you love.</h2>
            </div>
            <Link to="/create-video" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-[#32113A] transition hover:-translate-y-0.5 hover:bg-[#FFF4FA]">
              Start creating for free <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function CreateVideoPage() {
  const { user, credential, signOut } = useAuth();
  // `?template=` comes from the static landing pages. It may name a template that
  // only exists server-side, so it's applied again once the live list loads.
  const requestedTemplateRef = useRef(new URLSearchParams(window.location.search).get("template"));
  const [template, setTemplate] = useState(() =>
    DEFAULT_TEMPLATES.some((item) => item.id === requestedTemplateRef.current) ? requestedTemplateRef.current : "marigold",
  );
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
  const [details, setDetails] = useState(initialDetails);
  const [schedule, setSchedule] = useState([
    ...weddingSchedule,
  ]);
  const [photos, setPhotos] = useState([]);
  // Generic value bag + per-photo captions for data-driven (non-legacy) categories.
  // Captions are index-aligned with `photos` so the first caption box can exist
  // (and be typed into) before the first upload finishes.
  const [fields, setFields] = useState({});
  const [photoCaptions, setPhotoCaptions] = useState([]);
  const [categoryDefs, setCategoryDefs] = useState([]);
  const [formManifest, setFormManifest] = useState(null);
  const [musicId, setMusicId] = useState("tere-sang");
  const [customMusicUrl, setCustomMusicUrl] = useState("");
  const [jobStatus, setJobStatus] = useState("idle");
  const [jobProgress, setJobProgress] = useState(0);
  const [jobId, setJobId] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [resumeRenderAfterLogin, setResumeRenderAfterLogin] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  // reCAPTCHA is redeemed as the user leaves the Details step, in exchange for a
  // short-lived pass ({ token, expiresAt }) spent at render time. A v3 token is
  // single-use and expires in ~2 minutes, so it can't simply be minted early and
  // held — and checking only at submit meant a failure surfaced after every
  // photo had already been uploaded.
  const [humanPass, setHumanPass] = useState(null);
  const [verifyingHuman, setVerifyingHuman] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [resumeRenderAfterTopUp, setResumeRenderAfterTopUp] = useState(false);
  const pollRef = useRef(null);

  const rendering = jobStatus === "queued" || jobStatus === "rendering";
  const selectedTemplate = templates.find((item) => item.id === template);
  const category = selectedTemplate?.category || "Wedding";
  const isLegacyCategory = LEGACY_CATEGORIES.includes(category);
  const activeCategoryDef = categoryDefs.find((c) => c.name === category) || null;
  const categoryTypes = useMemo(() => Object.fromEntries(categoryDefs.map((c) => [c.name, c.type || "personal"])), [categoryDefs]);

  // Server-resolved form manifest for the selected template — category fields
  // already capability-gated and merged with template settings.
  const manifest = formManifest && formManifest.templateId === template ? formManifest : null;
  const isDataDriven = !isLegacyCategory && Boolean(manifest?.hasForm ?? activeCategoryDef?.form);
  const formSchema = useMemo(
    () => (manifest?.hasForm ? { fields: manifest.steps.details.fields } : activeCategoryDef?.form),
    [manifest, activeCategoryDef],
  );
  const durationOptions = manifest?.steps?.details?.durations || [10, 20, 30];
  const minImages = manifest?.steps?.photos?.minImages || 1;
  const captionPerImage = Boolean(manifest?.steps?.photos?.captionPerImage);
  const captionMaxLength = manifest?.steps?.photos?.captionMaxLength || 120;
  // Effective image cap depends on the chosen duration (shorter reels hold fewer).
  const imagesPerDuration = manifest?.steps?.photos?.imagesPerDuration || {};
  const overallMaxImages = manifest?.steps?.photos?.maxImages || 4;
  const maxImages = Number(imagesPerDuration[String(details.durationInSeconds)]) || overallMaxImages;
  // Credit pricing (billing/pricing.py on the backend) — the same map the
  // /renders endpoint charges against, so what's shown here can't drift.
  const pricingByDuration = manifest?.steps?.details?.pricing?.byDuration || {};
  const pricingDefault = Number(manifest?.steps?.details?.pricing?.default || 0);
  const templateHasPaidDurations = pricingDefault > 0 || Object.values(pricingByDuration).some((v) => Number(v) > 0);
  const selectedDurationCost = Number(pricingByDuration[String(details.durationInSeconds)] ?? pricingDefault);
  const insufficientCredits = selectedDurationCost > 0 && (walletBalance == null || walletBalance < selectedDurationCost);
  const missingCaption = captionPerImage && photos.some((_, i) => !((photoCaptions[i] || "").trim()));

  // Step-awareness: categories declare which shared steps they use. Timeline
  // has no shared photo step (images live in the form) and derives its length
  // from screen count rather than a user pick.
  const usesPhotoStep = manifest ? Boolean(manifest.steps?.photos?.enabled) : true;
  const durationMode = manifest?.steps?.details?.durationMode || "pick";
  const secondsPerScreen = Number(manifest?.steps?.details?.secondsPerScreen || 2.5);
  const timelineCfg = manifest?.steps?.details?.timeline || {};
  const timelineItems = Array.isArray(fields.timelineItems) ? fields.timelineItems : [];
  const derivedScreens = timelineItems.length + Number(timelineCfg.fixedScreens || 3);
  const derivedDuration = Math.round(Math.min(60, Math.max(5, derivedScreens * secondsPerScreen)));

  const wizardSteps = [
    { key: "category", label: "Category", title: "Choose your occasion and style", hint: "Start with a category, then choose a template." },
    { key: "details", label: "Details", title: "Add the essentials", hint: "Tell us who and what you are celebrating." },
    ...(usesPhotoStep ? [{ key: "images", label: "Images", title: "Add your memories", hint: "Upload your photos for the story." }] : []),
    { key: "music", label: "Music", title: "Set the mood", hint: "Choose a soundtrack for your video." },
  ];
  const currentStepKey = wizardSteps[wizardStep]?.key;

  // Return a usable pass, redeeming a fresh reCAPTCHA token if we don't hold one.
  // Throws on a failed check so callers can block the step.
  const ensureHumanPass = useCallback(async () => {
    if (humanPass && humanPass.expiresAt > Date.now()) return humanPass.token;
    const recaptchaToken = await executeRecaptcha();
    const { data } = await axios.post(`${API}/verify-human`, { recaptchaToken });
    // Expire a minute early so a pass can't lapse between this check and submit.
    const expiresAt = Date.now() + Math.max(0, Number(data.expiresIn || 0) - 60) * 1000;
    setHumanPass({ token: data.token, expiresAt });
    return data.token;
  }, [humanPass]);

  const goNext = async () => {
    if (currentStepKey === "details") {
      if (isDataDriven) {
        const missing = validateDataDrivenFields(formSchema?.fields || [], fields);
        if (missing) {
          toast.error(missing);
          return;
        }
      } else if (!details.partnerOne.trim() || !details.partnerTwo.trim()) {
        toast.error(category === "Birthday" ? "First and last name are required" : "Both names are required");
        return;
      }
      if (selectedDurationCost > 0) {
        if (!user || !credential) {
          toast.error(`This ${details.durationInSeconds}s video costs ${selectedDurationCost} credits — sign in to check your balance.`);
          setLoginPromptOpen(true);
          return;
        }
        if (insufficientCredits) {
          toast.error(`This ${details.durationInSeconds}s video costs ${selectedDurationCost} credits. Top up to continue.`);
          setResumeRenderAfterTopUp(false);
          setTopUpOpen(true);
          return;
        }
      }
      // Last gate on this step: prove the visitor is human now, so a failure is
      // reported here rather than after they've uploaded all their photos.
      setVerifyingHuman(true);
      try {
        await ensureHumanPass();
      } catch (error) {
        const detail = error?.response?.data?.detail;
        toast.error(typeof detail === "string" ? detail : "Security check could not be completed. Please refresh and try again.");
        return;
      } finally {
        setVerifyingHuman(false);
      }
    }
    if (currentStepKey === "images") {
      if (photos.length < minImages) {
        toast.error(`Add at least ${minImages} photo${minImages > 1 ? "s" : ""} to continue`);
        return;
      }
      if (missingCaption) {
        toast.error("Add a message for every photo before continuing");
        return;
      }
    }
    setWizardStep((step) => Math.min(wizardSteps.length - 1, step + 1));
  };

  const goBack = () => setWizardStep((step) => Math.max(0, step - 1));

  useEffect(() => {
    const defaults = categoryDefaults[category] || categoryDefaults.Wedding;
    setDetails((current) => ({ ...current, ...defaults }));
    setSchedule(category === "Wedding" ? [...weddingSchedule] : []);
    setFields({});
    setPhotoCaptions([]);
  }, [category]);

  useEffect(() => {
    axios.get(`${API}/categories`).then((r) => setCategoryDefs(r.data)).catch(() => setCategoryDefs([]));
  }, []);

  const refreshWallet = useCallback(() => {
    if (!credential) { setWalletBalance(null); return; }
    axios.get(`${API}/wallet`, { headers: { Authorization: `Bearer ${credential}` } })
      .then((r) => setWalletBalance(r.data.balance))
      .catch(() => {});
  }, [credential]);
  useEffect(() => { refreshWallet(); }, [refreshWallet]);

  useEffect(() => {
    if (!template) { setFormManifest(null); return; }
    let cancelled = false;
    axios.get(`${API}/templates/${template}/form`).then((r) => { if (!cancelled) setFormManifest(r.data); }).catch(() => { if (!cancelled) setFormManifest(null); });
    return () => { cancelled = true; };
  }, [template]);

  // Keep the selected duration valid when the template's allowed durations change.
  useEffect(() => {
    if (!durationOptions.includes(Number(details.durationInSeconds))) {
      setDetails((current) => ({ ...current, durationInSeconds: durationOptions[0] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, manifest]);

  // Seed schema defaults (e.g. a repeater's default rows) once per template,
  // without clobbering anything the user already entered.
  useEffect(() => {
    if (!formSchema) return;
    const defaults = {};
    (formSchema.fields || []).forEach((f) => { if (f.default !== undefined) defaults[f.key] = f.default; });
    if (Object.keys(defaults).length) setFields((current) => ({ ...defaults, ...current }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formSchema]);

  const setFieldValue = (key, value) => setFields((current) => ({ ...current, [key]: value }));

  // If the chosen duration lowers the image cap below what's already selected,
  // trim the extras (and their captions) so the user can't submit too many.
  useEffect(() => {
    if (photos.length > maxImages) {
      setPhotos((cur) => cur.slice(0, maxImages));
      setPhotoCaptions((cur) => cur.slice(0, maxImages));
      toast.info(`A ${details.durationInSeconds}s reel fits up to ${maxImages} photos — extra photos were removed.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxImages]);

  useEffect(() => {
    setMusicId(selectedTemplate?.defaultMusicId || null);
  }, [template, selectedTemplate?.defaultMusicId]);

  useEffect(() => () => {
    clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/templates`)
      .then((response) => {
        if (cancelled) return;
        const nextTemplates = Array.isArray(response.data) && response.data.length ? response.data : DEFAULT_TEMPLATES;
        setTemplates(nextTemplates);
        const isAvailable = (id) => nextTemplates.some((item) => item.id === id && item.isActive !== false);
        const requested = requestedTemplateRef.current;
        requestedTemplateRef.current = null;
        setTemplate((current) =>
          requested && isAvailable(requested)
            ? requested
            : isAvailable(current)
              ? current
              : nextTemplates[0]?.id || "marigold",
        );
      })
      .catch(() => {
        if (!cancelled) setTemplates(DEFAULT_TEMPLATES);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
          window.gtag?.("event", "invitation_video_ready");
          setVideoUrl(`${BACKEND_URL}${response.data.video_url}?t=${Date.now()}`);
          toast.success("Your invitation video is ready");
          refreshWallet(); // paid renders capture the hold on success — reflect the spend
        } else if (status === "failed") {
          clearInterval(interval);
          pollRef.current = null;
          toast.error(error || "Render failed");
          refreshWallet(); // failed renders release the hold — balance is back
        }
      } catch {
        // Transient errors are ignored while the render service is working.
      }
    }, 2000);
    pollRef.current = interval;
  }, [refreshWallet]);

  const submitRender = useCallback(async () => {
    setVideoUrl(null);
    setJobProgress(0);
    setJobStatus("queued");
    try {
      // Normally already held from the Details step; this only runs a check now
      // if the user skipped straight here or sat on the form past the TTL.
      const humanToken = await ensureHumanPass();
      const tags = String(details.tags || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 12);
      const payload = isDataDriven
        ? {
            template,
            category,
            fields,
            // Shared photo step only: Timeline carries its images inside `fields`.
            ...(usesPhotoStep ? { images: photos.map((url, index) => ({ imageUrl: url, text: photoCaptions[index] || "" })) } : {}),
            musicId: musicId || null,
            customMusicUrl: musicId === "my-music" ? customMusicUrl || undefined : undefined,
            // perScreen templates derive length from screen count (server re-computes authoritatively).
            durationInSeconds: durationMode === "perScreen" ? derivedDuration : Number(details.durationInSeconds) || 30,
            tags,
            humanToken,
          }
        : {
            template,
            couple: { partnerOne: details.partnerOne, partnerTwo: details.partnerTwo },
            eventDate: details.eventDate,
            venue: { name: details.venueName, city: details.venueCity },
            message: details.message,
            displayMessage: details.displayMessage,
            photos,
            musicId: musicId || null,
            customMusicUrl: musicId === "my-music" ? customMusicUrl || undefined : undefined,
            schedule: category === "Engagement" ? [{ name: "Engagement", time: details.eventDate }] : category === "Birthday" ? [] : schedule,
            durationInSeconds: Number(details.durationInSeconds) || 30,
            tags,
            humanToken,
          };
      const response = await axios.post(`${API}/renders`, payload, {
        headers: { Authorization: `Bearer ${credential}` },
      });
      setJobId(response.data.jobId);
      window.gtag?.("event", "invitation_render_started", {
        template_id: template,
        template_category: category,
        duration_seconds: Number(details.durationInSeconds) || 30,
      });
      toast.info("Render queued — this can take a couple of minutes");
      pollJob(response.data.jobId);
    } catch (error) {
      setJobStatus("failed");
      if (error?.response?.status === 401) {
        // Session expired mid-flow: clear the stale credential so the resume
        // effect's `!credential` guard blocks the retry loop, and re-prompt.
        // Form state is preserved (it lives outside auth), so the render resumes
        // automatically once the user signs in again.
        signOut({ silent: true });
        setResumeRenderAfterLogin(true);
        setLoginPromptOpen(true);
        toast.error("Please sign in again to render your video");
      } else if (!error?.response && error?.message?.includes("reCAPTCHA")) {
        toast.error("Security check could not be completed. Please refresh and try again.");
      } else if (error?.response?.status === 403) {
        // The pass was rejected (expired against the server clock, or the signing
        // secret rotated). Drop it so the next attempt redeems a fresh one rather
        // than replaying the same dead pass.
        setHumanPass(null);
        const detail = error?.response?.data?.detail;
        toast.error(typeof detail === "string" ? detail : "Security check failed. Please try again.");
      } else {
        // Most endpoints return a string `detail`; the credit-gate (402) on
        // /renders returns a structured {message, required, balance} instead
        // so the client can also read the numbers — render only the message.
        const detail = error?.response?.data?.detail;
        const message = typeof detail === "string" ? detail : detail?.message;
        toast.error(message || "Failed to queue render");
      }
    }
  }, [credential, template, details, photos, musicId, customMusicUrl, schedule, category, signOut, isDataDriven, fields, photoCaptions, usesPhotoStep, durationMode, derivedDuration, ensureHumanPass, pollJob]);

  const handleRender = async () => {
    if (!isDataDriven && (!details.partnerOne.trim() || !details.partnerTwo.trim())) {
      toast.error("Both partner names are required");
      return;
    }
    // Categories with in-form images (e.g. Timeline) have no shared photo step;
    // their required-image validation happens per-field instead.
    if (isDataDriven) {
      const missing = validateDataDrivenFields(formSchema?.fields || [], fields);
      if (missing) {
        toast.error(missing);
        return;
      }
    }
    if (usesPhotoStep && photos.length < minImages) {
      toast.error(`Add at least ${minImages} photo${minImages > 1 ? "s" : ""} before rendering`);
      return;
    }
    if (usesPhotoStep && missingCaption) {
      toast.error("Add a message for every photo before rendering");
      return;
    }
    // Proactively catch an expired/stale session before hitting the API, so we
    // redirect to login instead of firing a doomed request. Details are kept.
    if (!user || !credential || isTokenExpired(credential)) {
      if (credential && isTokenExpired(credential)) signOut({ silent: true });
      setResumeRenderAfterLogin(true);
      setLoginPromptOpen(true);
      return;
    }
    // Last-chance client-side check (the server re-checks and is the real
    // gate) — catches a balance that changed since the Details step.
    if (insufficientCredits) {
      toast.error(`This ${details.durationInSeconds}s video costs ${selectedDurationCost} credits. Top up to continue.`);
      setResumeRenderAfterTopUp(true);
      setTopUpOpen(true);
      return;
    }
    await submitRender();
  };

  // Called by CreditTopUpModal once /payments/verify confirms the top-up.
  // Uses the freshly-verified balance directly (not the stale `walletBalance`
  // closure). If the gate that opened the modal was the final "Generate"
  // click, resume straight into the render; if it was the Details step's
  // Continue click, just advance past it.
  const handleTopUpSuccess = (newBalance) => {
    setWalletBalance(newBalance);
    setTopUpOpen(false);
    const sufficientNow = selectedDurationCost <= newBalance;
    if (resumeRenderAfterTopUp) {
      setResumeRenderAfterTopUp(false);
      if (sufficientNow) submitRender();
      return;
    }
    if (sufficientNow) {
      setWizardStep((step) => Math.min(wizardSteps.length - 1, step + 1));
    }
  };

  // "Create New Reel" — clear the finished render and the form, back to step 1.
  const handleReset = () => {
    clearInterval(pollRef.current);
    pollRef.current = null;
    setVideoUrl(null);
    setJobId(null);
    setJobStatus("idle");
    setJobProgress(0);
    setPhotos([]);
    setPhotoCaptions([]);
    setFields({});
    setWizardStep(0);
  };

  useEffect(() => {
    if (!user || !credential || !resumeRenderAfterLogin) return;
    setResumeRenderAfterLogin(false);
    setLoginPromptOpen(false);
    submitRender();
  }, [user, credential, resumeRenderAfterLogin, submitRender]);

  return (
    <MarketingLayout>
      <main>
        <Dialog open={loginPromptOpen} onOpenChange={setLoginPromptOpen}>
          <DialogContent className="max-w-md rounded-3xl border-[#EBD3E0] bg-white p-0 shadow-[0_24px_80px_rgba(50,17,58,0.22)]">
            <div className="rounded-t-3xl bg-[#FFF6FA] px-6 py-5">
              <DialogHeader>
                <DialogTitle className="font-heading text-2xl font-extrabold text-[#32113A]">
                  Sign in to render your video
                </DialogTitle>
                <DialogDescription className="pt-2 leading-6 text-neutral-600">
                  Use Google to create or access your account. After login, your video render will start automatically.
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="px-6 pb-6">
              <div className="rounded-2xl border border-[#ECD5E2] bg-white p-4">
                <div className="section-label text-left text-[#9B256D]">Login / Register</div>
                <p className="mb-4 mt-2 text-sm leading-6 text-neutral-500">
                  We will save this render against your Google account so you can track how many invitation videos you create.
                </p>
                <GoogleSignInButton className="min-h-[40px]" text="continue_with" />
              </div>
            </div>
          </DialogContent>
        </Dialog>
        <CreditTopUpModal
          open={topUpOpen}
          onClose={() => { setTopUpOpen(false); setResumeRenderAfterTopUp(false); }}
          credential={credential}
          userEmail={user?.email}
          requiredCredits={selectedDurationCost}
          onSuccess={handleTopUpSuccess}
        />
        <section className="create-video-shell px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto mb-6 flex max-w-[1540px] flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="section-label text-left text-[#9B256D]">Create video</div>
              <h1 className="mt-2 font-editorial text-4xl font-semibold tracking-[-0.035em] text-[#4A1635] sm:text-5xl">Create your video</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#74656E]">Choose a style, add your story and preview every detail before you render.</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-[#74656E]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Changes update your preview as you create
            </div>
          </div>

          <div className="editorial-workspace mx-auto grid max-w-[1540px] grid-cols-1 overflow-hidden rounded-[2rem] border border-[#E8DDD8] bg-white shadow-[0_28px_90px_rgba(74,22,53,0.10)] lg:grid-cols-[176px_minmax(0,1fr)_370px] xl:grid-cols-[190px_minmax(0,1fr)_400px]">
            <aside className="editorial-step-rail border-b border-[#E8DDD8] bg-[#FBF7F1] p-4 lg:border-b-0 lg:border-r lg:p-5" aria-label="Video creation steps">
              <div className="grid grid-cols-4 gap-2 lg:sticky lg:top-24 lg:grid-cols-1 lg:gap-3">
                {wizardSteps.map((step, index) => {
                  const complete = index < wizardStep;
                  const current = index === wizardStep;
                  const StepIcon = { category: Palette, details: FileText, images: Images, music: Music }[step.key] || Sparkles;
                  return (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => index <= wizardStep && setWizardStep(index)}
                      className={`group relative flex min-w-0 flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center transition-[background-color,color,transform] duration-200 lg:flex-row lg:px-3 lg:py-3.5 lg:text-left ${current ? "bg-[#4A1635] text-white shadow-[0_10px_24px_rgba(74,22,53,0.18)]" : complete ? "text-[#8C315F] hover:bg-white" : "text-[#A99BA2]"}`}
                      aria-current={current ? "step" : undefined}
                      data-testid={`creator-step-${step.key}`}
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${current ? "border-white/20 bg-white/10" : complete ? "border-[#DDB5C9] bg-white" : "border-[#DDD3CE] bg-[#F7F1EC]"}`}>
                        {complete ? <CheckCircle2 className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="hidden text-[10px] font-bold uppercase tracking-[0.14em] opacity-55 lg:block">0{index + 1}</span>
                        <span className="block truncate text-[11px] font-semibold sm:text-xs lg:text-sm">{step.label === "Category" ? "Style" : step.label}</span>
                      </span>
                    </button>
                  );
                })}
                <div className="mt-4 hidden border-t border-[#E2D6D1] pt-5 lg:block">
                  <p className="font-editorial text-lg italic leading-6 text-[#9B6B7F]">Beautiful stories in every frame.</p>
                  <div className="mt-4 h-px w-10 bg-[#D4A34B]" />
                </div>
              </div>
            </aside>

            <div className="min-w-0 space-y-4 bg-[#FFFDFC] p-4 sm:p-6 lg:p-8">
              <div className="rounded-2xl border border-[#EADFD9] bg-white px-4 py-3 shadow-[0_8px_24px_rgba(74,22,53,0.04)]">
              {user ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    {user.picture ? (
                      <img src={user.picture} alt="" className="h-11 w-11 rounded-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F8EAF2] font-bold text-[#A4176D]">
                        {(user.name || user.email || "U").slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <div className="section-label text-left text-[#9B256D]">Signed in</div>
                      <div className="font-heading text-lg font-extrabold text-[#32113A]">{user.name || "Google account"}</div>
                      <div className="text-sm text-neutral-500">{user.email}</div>
                    </div>
                  </div>
                  <span className="inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    Your invitation can be linked to this account
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="section-label text-left text-[#9B256D]">Google Login</div>
                    <h2 className="mt-1 font-heading text-lg font-extrabold text-[#32113A]">Sign in to keep this workspace ready.</h2>
                    <p className="mt-1 text-sm leading-6 text-neutral-500">
                      You can still test the creator, but signing in lets us connect future saves, downloads and account history to you.
                    </p>
                  </div>
                  <GoogleSignInButton className="min-h-[40px] shrink-0" />
                </div>
              )}
            </div>
            <div className="rounded-[1.6rem] border border-[#EADFD9] bg-white p-5 shadow-[0_12px_40px_rgba(74,22,53,0.055)] sm:p-7">
              <div className="mb-7 flex items-start justify-between gap-4 border-b border-[#EEE4DF] pb-6">
                <div>
                <div className="section-label text-left text-[#9B256D]">Step {wizardStep + 1} of {wizardSteps.length}</div>
                <h2 className="mt-2 font-editorial text-3xl font-semibold tracking-[-0.025em] text-[#4A1635]">{wizardSteps[wizardStep].title}</h2>
                <p className="mt-1 text-sm text-neutral-500">{wizardSteps[wizardStep].hint}</p>
                </div>
                <span className="mt-1 hidden rounded-full border border-[#E8D8DF] bg-[#FFF8FB] px-3 py-1.5 text-xs font-semibold text-[#8C315F] sm:inline-flex">{Math.round(((wizardStep + 1) / wizardSteps.length) * 100)}% complete</span>
              </div>

              {currentStepKey === "category" && <>
                <TemplatePicker value={template} onChange={setTemplate} templates={templates} categoryTypes={categoryTypes} />
                {templateHasPaidDurations && (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    Reels in this template are paid for some durations — longer videos may require credits.
                  </div>
                )}
              </>}
              {currentStepKey === "details" && <div className="space-y-5">
                {isDataDriven ? (
                  <>
                    <DynamicForm schema={formSchema} values={fields} onChange={setFieldValue} />
                    {durationMode === "perScreen" ? (
                      <div className="rounded-xl border border-[#ECD5E2] bg-[#FFF8FB] px-4 py-3 text-sm text-neutral-600">
                        Your timeline has <strong className="text-[#32113A]">{timelineItems.length}</strong> moment{timelineItems.length === 1 ? "" : "s"} — including the opening and closing, that's a <strong className="text-[#32113A]">~{derivedDuration}s</strong> video. Length adjusts automatically as you add or remove moments.
                      </div>
                    ) : (
                    <fieldset className="space-y-2">
                      <legend className="mb-1 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-500">Video length</legend>
                      <div className="grid grid-cols-3 gap-2">
                        {durationOptions.map((seconds) => {
                          const selected = Number(details.durationInSeconds) === Number(seconds);
                          const cap = Number(imagesPerDuration[String(seconds)]) || overallMaxImages;
                          const cost = Number(pricingByDuration[String(seconds)] ?? pricingDefault);
                          return (
                            <button
                              type="button"
                              key={seconds}
                              onClick={() => setDetails((cur) => ({ ...cur, durationInSeconds: Number(seconds) }))}
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${selected ? "border-[#C80A76] bg-[#FFF0F7]" : "border-[#ECD5E2] bg-white hover:border-[#D9A9C6]"}`}
                            >
                              <span className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${selected ? "border-[#C80A76]" : "border-neutral-400"}`}>
                                {selected && <span className="h-2 w-2 rounded-full bg-[#C80A76]" />}
                              </span>
                              <span>
                                <span className="font-semibold text-[#32113A]">{seconds}s</span>
                                <span className="block text-[11px] text-neutral-500">up to {cap} photos · {cost > 0 ? `${cost} credits` : "free"}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    )}
                  </>
                ) : (
                  <>
                    <DetailsForm details={details} onChange={setDetails} category={category} isShowcase={template === "showcase" && category === "Wedding"} durationOptions={durationOptions} pricingByDuration={pricingByDuration} pricingDefault={pricingDefault} />
                    {category === "Wedding" && <div className="border-t border-[#ECD5E2] pt-5"><ScheduleBuilder schedule={schedule} onChange={setSchedule} /></div>}
                  </>
                )}
                {selectedDurationCost > 0 && (
                  <div className={`rounded-xl border px-4 py-3 text-sm ${insufficientCredits ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                    {insufficientCredits ? (
                      <>
                        This {details.durationInSeconds}s video costs {selectedDurationCost} credits.{" "}
                        {walletBalance == null ? "Sign in to check your credit balance." : `You have ${walletBalance}.`}{" "}
                        <button type="button" onClick={() => { setResumeRenderAfterTopUp(false); setTopUpOpen(true); }} className="font-bold underline">Top up credits</button>
                      </>
                    ) : (
                      <>This {details.durationInSeconds}s video costs {selectedDurationCost} credits — you have {walletBalance} available.</>
                    )}
                  </div>
                )}
              </div>}
              {currentStepKey === "images" && (
                <PhotoUploader
                  photos={photos}
                  onChange={setPhotos}
                  maxImages={maxImages}
                  minImages={minImages}
                  captionPerImage={captionPerImage}
                  captions={photoCaptions}
                  onCaptionsChange={setPhotoCaptions}
                  captionMaxLength={captionMaxLength}
                />
              )}
              {currentStepKey === "music" && <MusicPicker value={musicId} onChange={setMusicId} category={category} customMusicUrl={customMusicUrl} onCustomMusicUrlChange={setCustomMusicUrl} />}

              <div className="mt-7 flex items-center justify-between gap-3 border-t border-[#ECD5E2] pt-5">
                <button type="button" onClick={goBack} disabled={wizardStep === 0} className="rounded-full border border-[#E8C9DB] px-5 py-2.5 text-sm font-bold text-[#8D1B63] transition hover:bg-[#FFF0F7] disabled:cursor-not-allowed disabled:opacity-35">Back</button>
                {wizardStep < wizardSteps.length - 1 ? (
                  <button type="button" onClick={goNext} disabled={verifyingHuman} className="rounded-full bg-[#C80A76] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#A4176D] disabled:cursor-not-allowed disabled:opacity-60">{verifyingHuman ? "Checking…" : <>Continue <span aria-hidden="true">→</span></>}</button>
                ) : (
                  <button type="button" onClick={() => setWizardStep(0)} className="rounded-full border border-[#E8C9DB] px-5 py-2.5 text-sm font-bold text-[#8D1B63] transition hover:bg-[#FFF0F7]">Edit category</button>
                )}
              </div>
            </div>
          </div>
            <div className="border-t border-[#E8DDD8] bg-[#FBF7F1] p-5 lg:border-l lg:border-t-0 lg:p-6">
            <PreviewPane
              rendering={rendering}
              status={jobStatus}
              progress={jobProgress}
              jobId={jobId}
              videoUrl={videoUrl}
              onRender={handleRender}
              onReset={handleReset}
              canRender={usesPhotoStep ? photos.length >= minImages : timelineItems.length >= Number(timelineCfg.minItems || 1)}
              renderHint={usesPhotoStep ? `Add at least ${minImages} photo${minImages > 1 ? "s" : ""} to render` : `Add at least ${Number(timelineCfg.minItems || 1)} timeline moments to render`}
              template={selectedTemplate}
              details={details}
              category={category}
            />
          </div>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function AboutPage() {
  return (
    <MarketingLayout>
      <main>
        <section className="overflow-hidden px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
            <div>
              <div className="section-label text-[#9B256D]">About us</div>
              <h1 className="mt-4 font-heading text-5xl font-extrabold leading-[1.02] tracking-tight text-[#32113A] sm:text-6xl">Wedding invitations deserve more than a template and a date.</h1>
              <p className="mt-6 text-lg leading-8 text-neutral-600">
                Invita Videos helps couples turn the details of their celebration into a personal video story—one that feels warm, thoughtful and easy to share.
              </p>
              <p className="mt-4 text-lg leading-8 text-neutral-600">
                We bring together design, motion, music and your own memories in a simple creation experience, so you can focus on the celebration instead of learning complicated editing software.
              </p>
            </div>
            <div className="relative rounded-[2rem] bg-gradient-to-br from-[#4D159D] via-[#C60B75] to-[#EF8D22] p-[1px] shadow-[0_24px_70px_rgba(95,22,82,0.2)]">
              <div className="rounded-[calc(2rem-1px)] bg-[#FFF9FC] p-8 sm:p-10">
                <Heart className="h-10 w-10 text-[#C10D73]" aria-hidden="true" />
                <div className="mt-8 font-heading text-3xl font-extrabold text-[#32113A]">Our purpose</div>
                <p className="mt-4 text-lg leading-8 text-neutral-600">Make every couple feel that their invitation reflects them—not just their event details.</p>
                <div className="mt-8 border-t border-[#E9D2DF] pt-8">
                  <div className="font-heading text-3xl font-extrabold text-[#32113A]">Our approach</div>
                  <p className="mt-4 text-lg leading-8 text-neutral-600">Thoughtful design, useful choices and a clear path from idea to share-ready video.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#FFF4F9] px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <div className="section-label text-[#9B256D]">What matters to us</div>
              <h2 className="mt-3 font-heading text-4xl font-extrabold text-[#32113A]">Built around the people celebrating.</h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                [Users, "Easy for everyone", "A clear, approachable experience—no professional editing knowledge required."],
                [Sparkles, "Beautiful with purpose", "Every visual choice should make the story clearer, warmer and more memorable."],
                [Clapperboard, "Made for motion", "Invitations designed from the beginning for the way people watch and share today."],
              ].map(([Icon, title, copy]) => (
                <article key={title} className="rounded-3xl border border-[#ECD5E2] bg-white p-7">
                  <Icon className="h-6 w-6 text-[#AE1A70]" aria-hidden="true" />
                  <h3 className="mt-5 font-heading text-2xl font-extrabold text-[#32113A]">{title}</h3>
                  <p className="mt-3 leading-7 text-neutral-600">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-16 text-center lg:px-10 lg:py-24">
          <h2 className="font-heading text-4xl font-extrabold text-[#32113A]">Ready to tell your story?</h2>
          <Link to="/create-video" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#32113A] px-6 py-3.5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#52184D]">
            Create your invitation <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
    </MarketingLayout>
  );
}

function AdminGate({ children }) {
  const { user, credential } = useAuth();
  const location = useLocation();

  if (!user || !credential || isTokenExpired(credential)) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />;
  }

  return isAdminUser(user) ? (
    <Suspense fallback={<MarketingLayout><main className="px-6 py-20 text-center text-sm text-neutral-500">Loading admin…</main></MarketingLayout>}>
      {children}
    </Suspense>
  ) : <NotFoundPage />;
}

// Admin pages live in their own chunk; only admins ever download it.
const loadAdminPages = () => import("@/pages/AdminPages");
const lazyAdminPage = (name) => lazy(() => loadAdminPages().then((module) => ({ default: module[name] })));
const AdminDashboardPage = lazyAdminPage("AdminDashboardPage");
const AdminTemplatesPage = lazyAdminPage("AdminTemplatesPage");
const AdminMusicPage = lazyAdminPage("AdminMusicPage");
const AdminTemplateAssetsPage = lazyAdminPage("AdminTemplateAssetsPage");
const AdminCategoryFormsPage = lazyAdminPage("AdminCategoryFormsPage");
const AdminTemplateSettingsPage = lazyAdminPage("AdminTemplateSettingsPage");
const AdminCreditPacksPage = lazyAdminPage("AdminCreditPacksPage");
const AdminUsersPage = lazyAdminPage("AdminUsersPage");
const AdminApiClientsPage = lazyAdminPage("AdminApiClientsPage");
const AdminRendersPage = lazyAdminPage("AdminRendersPage");
const AdminErrorLogsPage = lazyAdminPage("AdminErrorLogsPage");
const AdminSettingsPage = lazyAdminPage("AdminSettingsPage");

function RequireUserGate({ children }) {
  const { user, credential } = useAuth();
  const location = useLocation();

  if (user && credential && !isTokenExpired(credential)) return children;

  return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />;
}

function getSafeReturnPath(locationState) {
  const from = locationState?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") && from !== "/login"
    ? from
    : "/";
}

function LoginPage() {
  const { user, credential } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const returnPath = getSafeReturnPath(location.state);

  if (user && credential && !isTokenExpired(credential)) {
    return <Navigate to={returnPath} replace />;
  }

  return (
    <MarketingLayout>
      <main className="px-6 py-16 lg:px-10">
        <section className="mx-auto max-w-lg rounded-3xl border border-[#ECD5E2] bg-white p-8 text-center shadow-[0_14px_46px_rgba(81,25,62,0.05)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF0F7] text-[#A4176D]">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="section-label mt-6 text-[#9B256D]">Sign in required</div>
          <h1 className="mt-2 font-heading text-3xl font-extrabold text-[#32113A]">Sign in to continue</h1>
          <p className="mt-3 text-sm leading-6 text-neutral-600">Use your Google account to securely continue to the requested page.</p>
          <div className="mt-6 flex justify-center">
            <GoogleSignInButton
              className="min-h-[40px]"
              text="continue_with"
              onSuccess={() => navigate(returnPath, { replace: true })}
            />
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function MyDownloadsPage() {
  const { credential } = useAuth();
  const [renders, setRenders] = useState(null);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  useEffect(() => {
    axios.get(`${API}/renders/mine`, authHeader).then((r) => setRenders(r.data)).catch(() => setRenders([]));
  }, [authHeader]);

  const daysLeft = (expiresAt) => {
    if (!expiresAt) return null;
    return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  };

  return (
    <MarketingLayout>
      <main className="px-6 py-12 lg:px-10 lg:py-16">
        <section className="mx-auto max-w-5xl">
          <div className="section-label text-left text-[#9B256D]">My Downloads</div>
          <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">Your invitation videos</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
            Videos stay downloadable for 10 days after they finish rendering. Once a video expires, the file is removed from our servers and can't be recovered — download it before then.
          </p>
          <div className="mt-8 space-y-4">
            {renders === null && <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">Loading your videos…</div>}
            {renders !== null && !renders.length && (
              <div className="rounded-3xl border border-[#ECD5E2] bg-white p-8 text-sm text-neutral-500">
                You haven't created any videos yet. <Link to="/create-video" className="font-semibold text-[#8D1B63] underline">Create one now</Link>.
              </div>
            )}
            {renders?.map((r) => {
              const left = daysLeft(r.expiresAt);
              const isDone = r.status === "done";
              return (
                <div key={r.id} className="flex flex-col gap-3 rounded-3xl border border-[#ECD5E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-heading text-lg font-extrabold capitalize text-[#32113A]">
                      {r.template} <span className="ml-2 rounded-full bg-[#FFF3F8] px-2.5 py-0.5 text-xs font-semibold text-[#8D1B63]">{r.durationInSeconds}s</span>
                    </div>
                    <div className="mt-1 text-xs text-neutral-500">
                      Created {r.created_at ? new Date(r.created_at).toLocaleString() : "—"} · {r.creditCost > 0 ? `${r.creditCost} credits` : "Free"}
                    </div>
                    <div className="mt-1 text-xs">
                      {r.expired ? (
                        <span className="font-semibold text-red-600">Expired — file removed</span>
                      ) : isDone && r.expiresAt ? (
                        <span className={left <= 2 ? "font-semibold text-amber-600" : "text-neutral-500"}>
                          {left > 0 ? `Expires in ${left} day${left === 1 ? "" : "s"}` : "Expires today"}
                        </span>
                      ) : (
                        <span className="capitalize text-neutral-500">{r.status}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDone && !r.expired ? (
                      <>
                        <a href={`${BACKEND_URL}${r.video_url}`} target="_blank" rel="noreferrer" className="rounded-full border border-[#ECD5E2] px-4 py-2 text-xs font-bold text-[#8D1B63] hover:bg-[#FFF0F7]">Preview</a>
                        <a href={`${BACKEND_URL}${r.video_url}?download=true`} className="rounded-full bg-[#C80A76] px-4 py-2 text-xs font-bold text-white hover:bg-[#A4176D]">Download</a>
                      </>
                    ) : (
                      <span className="rounded-full border border-[#ECD5E2] px-4 py-2 text-xs font-bold text-neutral-400">{r.expired ? "Unavailable" : "Not ready"}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function MyOrdersPage() {
  const { credential } = useAuth();
  const [payments, setPayments] = useState(null);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  useEffect(() => {
    axios.get(`${API}/payments/mine`, authHeader).then((r) => setPayments(r.data)).catch(() => setPayments([]));
  }, [authHeader]);

  const formatAmount = (amount, currency) => `${currency === "USD" ? "$" : "₹"}${(Number(amount || 0) / 100).toFixed(2)}`;
  const statusStyles = { paid: "bg-emerald-50 text-emerald-700", created: "bg-amber-50 text-amber-700", failed: "bg-red-50 text-red-700" };

  return (
    <MarketingLayout>
      <main className="px-6 py-12 lg:px-10 lg:py-16">
        <section className="mx-auto max-w-4xl">
          <div className="section-label text-left text-[#9B256D]">My Orders</div>
          <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight text-[#32113A] sm:text-5xl">Your purchase history</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">Every credit pack you've purchased, and what it added to your wallet.</p>
          <div className="mt-8 overflow-hidden rounded-3xl border border-[#ECD5E2] bg-white">
            {payments === null && <div className="p-8 text-sm text-neutral-500">Loading your orders…</div>}
            {payments !== null && !payments.length && (
              <div className="p-8 text-sm text-neutral-500">
                No purchases yet. <Link to="/create-video" className="font-semibold text-[#8D1B63] underline">Create a video</Link> to see paid-duration options.
              </div>
            )}
            <div className="divide-y divide-[#F0DDE7]">
              {payments?.map((p) => (
                <div key={p.id} className="flex flex-col gap-2 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold text-[#32113A]">{p.packName} · {p.credits} credits</div>
                    <div className="text-xs text-neutral-500">{p.created_at ? new Date(p.created_at).toLocaleString() : ""}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-[#32113A]">{formatAmount(p.amount, p.currency)}</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[p.status] || "bg-neutral-100 text-neutral-600"}`}>{p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function ContactPage() {
  const handleSubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const subject = encodeURIComponent(`Invita Videos enquiry from ${form.get("name")}`);
    const body = encodeURIComponent(
      `Name: ${form.get("name")}\nEmail: ${form.get("email")}\n\n${form.get("message")}`,
    );
    window.location.href = `mailto:info@invitavideos.com?subject=${subject}&body=${body}`;
  };

  return (
    <MarketingLayout>
      <main className="px-6 py-16 lg:px-10 lg:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <div className="section-label text-[#9B256D]">Contact us</div>
            <h1 className="mt-4 font-heading text-5xl font-extrabold leading-[1.03] tracking-tight text-[#32113A]">Let’s make your invitation feel just right.</h1>
            <p className="mt-6 text-lg leading-8 text-neutral-600">
              Need help creating a video, choosing a design or solving a rendering issue? Tell us what you need and we’ll get back to you as soon as we can.
            </p>
            <div className="mt-8 rounded-3xl border border-[#EBCFDE] bg-[#FFF6FA] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#B31571] shadow-sm">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="mt-4 text-sm font-semibold text-neutral-500">Email</div>
              <a className="mt-1 block font-heading text-xl font-extrabold text-[#32113A] hover:text-[#A3166A]" href="mailto:info@invitavideos.com">
                info@invitavideos.com
              </a>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-[2rem] border border-[#E7D4DF] bg-white p-6 shadow-[0_20px_60px_rgba(65,22,53,0.08)] sm:p-9">
            <h2 className="font-heading text-3xl font-extrabold text-[#32113A]">Send us a message</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-500">Submitting this form will open your email app with the message ready to send.</p>
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-neutral-700">
                Your name
                <input name="name" required autoComplete="name" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-4 py-3 font-normal outline-none transition focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]" placeholder="Your name" />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-neutral-700">
                Email address
                <input name="email" type="email" required autoComplete="email" className="rounded-xl border border-black/10 bg-[#FFFCFD] px-4 py-3 font-normal outline-none transition focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]" placeholder="you@example.com" />
              </label>
            </div>
            <label className="mt-5 grid gap-2 text-sm font-semibold text-neutral-700">
              How can we help?
              <textarea name="message" required rows="7" className="resize-y rounded-xl border border-black/10 bg-[#FFFCFD] px-4 py-3 font-normal outline-none transition focus:border-[#B22176] focus:ring-2 focus:ring-[#EFCBDD]" placeholder="Tell us about your invitation or the issue you are facing." />
            </label>
            <button type="submit" className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#6512AA] via-[#C90C76] to-[#E36A25] px-6 py-3.5 font-semibold text-white shadow-sm transition hover:-translate-y-0.5">
              Open email app <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </main>
    </MarketingLayout>
  );
}

const privacySections = [
  {
    title: "Information we collect",
    body: [
      "Account details — when you sign in with Google, we receive your name, email address and profile picture from your Google account. We never see or store your Google password.",
      "Event details you provide — names, event dates, venue, city, event schedule and personal messages you enter while creating an invitation video.",
      "Photos you upload — the photos you choose to include in your invitation video are uploaded to our servers so they can be rendered into your video.",
      "Rendered videos — the finished invitation videos created from your details and photos.",
      "Basic usage information — such as render job status and timestamps, used to operate the service and diagnose problems.",
    ],
  },
  {
    title: "How we use your information",
    body: [
      "To create your invitation videos — your details, photos and music selection are used solely to render the video you requested.",
      "To operate your account — your Google email identifies your account and the videos you have created.",
      "To support you — if you contact us, we use your message and email address to respond.",
      "We do not sell your personal information, and we do not use your photos or event details for advertising.",
    ],
  },
  {
    title: "Photos and videos",
    body: [
      "Photos are uploaded only when you choose them for a video, and they are used only to render that video.",
      "Your rendered videos are stored so you can preview, download and share them.",
      "You may request deletion of your uploaded photos and rendered videos at any time by contacting us.",
    ],
  },
  {
    title: "Sharing",
    body: [
      "We do not share your personal information with third parties for their own marketing.",
      "Google Sign-In is provided by Google and is subject to Google's own privacy policy.",
      "Videos are shared only when you choose to share them — through the share options on our website or mobile apps.",
    ],
  },
  {
    title: "Data retention and deletion",
    body: [
      "We keep your account details, photos and videos while your account is active so your creations remain available to you.",
      "To delete your data — including your account, uploaded photos and rendered videos — email us at info@invitavideos.com and we will remove it within 30 days.",
    ],
  },
  {
    title: "Security",
    body: [
      "All communication between your device and our servers is encrypted using HTTPS.",
      "Access to stored data is limited to what is needed to operate the service.",
    ],
  },
  {
    title: "Children's privacy",
    body: [
      "Invita Videos is not directed at children under 13, and we do not knowingly collect personal information from children. If you believe a child has provided us information, contact us and we will delete it.",
    ],
  },
  {
    title: "Changes to this policy",
    body: [
      "If we make meaningful changes to this policy, we will update this page and revise the date shown above. Continued use of the service after changes take effect means you accept the updated policy.",
    ],
  },
];

function PrivacyPage() {
  return (
    <MarketingLayout>
      <main>
        <section className="px-6 pb-10 pt-16 lg:px-10 lg:pt-24">
          <div className="mx-auto max-w-4xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F7] text-[#B31571]">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="section-label mt-6 text-left text-[#9B256D]">Privacy policy</div>
            <h1 className="mt-3 font-heading text-5xl font-extrabold leading-[1.03] tracking-tight text-[#32113A] sm:text-6xl">
              Your story stays yours.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-neutral-600">
              This policy explains what information Invita Videos collects, how we use it, and the choices you have. It applies to our website at invitavideos.com and our iOS and Android apps.
            </p>
            <p className="mt-4 text-sm font-semibold text-neutral-400">Last updated: 16 July 2026</p>
          </div>
        </section>

        <section className="px-6 pb-16 lg:px-10 lg:pb-24">
          <div className="mx-auto grid max-w-4xl gap-5">
            {privacySections.map((section) => (
              <article key={section.title} className="rounded-3xl border border-[#ECD5E2] bg-white p-7 sm:p-8">
                <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">{section.title}</h2>
                <ul className="mt-4 space-y-3">
                  {section.body.map((line) => (
                    <li key={line} className="flex gap-3 leading-7 text-neutral-600">
                      <CheckCircle2 className="mt-1.5 h-4 w-4 shrink-0 text-[#B31571]" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}

            <article className="rounded-3xl border border-[#EBCFDE] bg-[#FFF6FA] p-7 sm:p-8">
              <h2 className="font-heading text-2xl font-extrabold text-[#32113A]">Questions or requests</h2>
              <p className="mt-3 leading-7 text-neutral-600">
                For privacy questions, data access or deletion requests, contact us and we&rsquo;ll respond as soon as we can.
              </p>
              <a className="mt-5 inline-flex items-center gap-2 font-heading text-xl font-extrabold text-[#32113A] hover:text-[#A3166A]" href="mailto:info@invitavideos.com">
                <Mail className="h-5 w-5 text-[#B31571]" aria-hidden="true" /> info@invitavideos.com
              </a>
            </article>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

function NotFoundPage() {
  return (
    <MarketingLayout>
      <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
        <div className="font-heading text-7xl font-extrabold text-[#E6C7D9]">404</div>
        <h1 className="mt-4 font-heading text-4xl font-extrabold text-[#32113A]">This page missed the celebration.</h1>
        <p className="mt-4 text-neutral-600">The page you’re looking for may have moved or no longer exists.</p>
        <Link to="/" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#32113A] px-6 py-3 font-semibold text-white">
          Return home <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </main>
    </MarketingLayout>
  );
}

function App() {
  return (
    <AuthProvider>
      <div className="App">
        <PageMeta />
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/create-video" element={<RequireUserGate><CreateVideoPage /></RequireUserGate>} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/my-downloads" element={<RequireUserGate><MyDownloadsPage /></RequireUserGate>} />
          <Route path="/my-orders" element={<RequireUserGate><MyOrdersPage /></RequireUserGate>} />
          <Route path="/admin" element={<AdminGate><AdminDashboardPage /></AdminGate>} />
          <Route path="/admin/templates" element={<AdminGate><AdminTemplatesPage /></AdminGate>} />
          <Route path="/admin/music" element={<AdminGate><AdminMusicPage /></AdminGate>} />
          <Route path="/admin/template-assets" element={<AdminGate><AdminTemplateAssetsPage /></AdminGate>} />
          <Route path="/admin/categories" element={<AdminGate><AdminCategoryFormsPage /></AdminGate>} />
          <Route path="/admin/template-settings" element={<AdminGate><AdminTemplateSettingsPage /></AdminGate>} />
          <Route path="/admin/credit-packs" element={<AdminGate><AdminCreditPacksPage /></AdminGate>} />
          <Route path="/admin/users" element={<AdminGate><AdminUsersPage /></AdminGate>} />
          <Route path="/admin/api-clients" element={<AdminGate><AdminApiClientsPage /></AdminGate>} />
          <Route path="/admin/renders" element={<AdminGate><AdminRendersPage /></AdminGate>} />
          <Route path="/admin/error-logs" element={<AdminGate><AdminErrorLogsPage /></AdminGate>} />
          <Route path="/admin/settings" element={<AdminGate><AdminSettingsPage /></AdminGate>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}

export { ADMIN_EMAILS, BACKEND_URL, GoogleSignInButton, MarketingLayout, NotFoundPage, isAdminUser, musicCategoryList, useAuth };

export default App;
