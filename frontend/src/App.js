import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  Clapperboard,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Gift,
  Heart,
  Images,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  Music,
  Palette,
  PartyPopper,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import axios from "axios";
import { guessCountry } from "@/lib/country";
import { HomePricingSection } from "@/components/Pricing";
import HomeHero from "@/components/HomeHero";
import privacyContent from "@/content/privacy.json";
import aboutContent from "@/content/about.json";
import contactContent from "@/content/contact.json";
import "@/App.css";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// The create flow is the heaviest page; it loads only when someone opens it.
const CreateFlowPage = lazy(() => import("@/pages/CreateFlow"));
const AIVideoPage = lazy(() => import("@/pages/AIVideoFlow"));
const NewYearPage = lazy(() => import("@/pages/NewYearFlow"));
const PricingPage = lazy(() => import("@/pages/PricingPage"));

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
const RECAPTCHA_LOAD_TIMEOUT_MS = 15000;
let recaptchaReadyPromise = null;

// Resolves once grecaptcha.execute is usable. The script's own load event is
// too early: api.js only defines grecaptcha.ready and then fetches the real
// library, so the first caller has to wait for ready() to fire.
function loadRecaptcha() {
  if (window.grecaptcha?.execute) return Promise.resolve();
  if (recaptchaReadyPromise) return recaptchaReadyPromise;

  const script = document.createElement("script");
  let timer;
  recaptchaReadyPromise = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("reCAPTCHA timed out while loading")), RECAPTCHA_LOAD_TIMEOUT_MS);
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(RECAPTCHA_SITE_KEY)}`;
    script.async = true;
    script.onload = () => {
      if (window.grecaptcha?.ready) window.grecaptcha.ready(resolve);
      else reject(new Error("reCAPTCHA is not ready"));
    };
    script.onerror = () => reject(new Error("reCAPTCHA failed to load"));
    document.head.appendChild(script);
  }).catch((error) => {
    // Forget the failed attempt so the next click can load it again.
    recaptchaReadyPromise = null;
    script.remove();
    throw error;
  }).finally(() => clearTimeout(timer));

  return recaptchaReadyPromise;
}

async function executeRecaptcha() {
  if (!RECAPTCHA_SITE_KEY) return "";
  await loadRecaptcha();
  return window.grecaptcha.execute(RECAPTCHA_SITE_KEY, { action: RECAPTCHA_ACTION });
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
    const response = await axios.post(`${API}/auth/google`, { credential, source: 'Web', country: guessCountry() });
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
    // never competes with the first paint.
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

  return (
    <div className={className}>
      <div ref={buttonRef} />
      {!scriptReady && <p role="status" className="text-sm text-neutral-600">Loading Google sign-in…</p>}
    </div>
  );
}

// Credit balance. Other screens that change it (create flow, top-up) announce the
// new value with a "wallet-balance" window event.
function useWalletBalance() {
  const { credential } = useAuth();
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    if (!credential) return undefined;
    let live = true;
    axios.get(`${API}/wallet`, { headers: { Authorization: `Bearer ${credential}` } })
      .then((r) => { if (live) setBalance(r.data.balance); })
      .catch(() => {});
    const onBalance = (event) => { if (typeof event.detail === "number") setBalance(event.detail); };
    window.addEventListener("wallet-balance", onBalance);
    return () => { live = false; window.removeEventListener("wallet-balance", onBalance); };
  }, [credential]);

  return balance;
}

function CreditsChip({ balance, reloadDocument }) {
  if (balance == null) return null;
  return (
    <Link
      reloadDocument={reloadDocument}
      to="/pricing"
      className="inline-flex items-center gap-1.5 rounded-full border border-[#F2D9A0] bg-[#FFF8E6] px-3 py-2 text-sm font-bold text-[#7A4B00] transition hover:bg-[#FFF1CC]"
      title="Your credits. See pricing to buy more."
      data-testid="header-credits"
    >
      <Gift className="h-4 w-4" aria-hidden="true" /> {balance}<span className="hidden font-semibold sm:inline"> credits</span>
    </Link>
  );
}

function UserMenu({ balance, reloadDocument }) {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const label = user.name || user.email;

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!wrapRef.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const item = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#3E2B3C] transition hover:bg-[#FFF0F7]";

  return (
    <div ref={wrapRef} className="sm:relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        data-testid="account-menu-btn"
        className="flex items-center gap-2 rounded-full border border-[#EBD3E0] bg-white p-1 shadow-sm sm:pr-2 transition hover:bg-[#FFF7FB] focus-visible:ring-2 focus-visible:ring-[#B41374] lg:pr-3"
      >
        {user.picture ? (
          <img src={user.picture} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#6012A8] to-[#C80A76] text-xs font-bold text-white">
            {(label || "U").slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-[110px] truncate text-sm font-semibold text-[#32113A] xl:block">{(user.name || "").split(" ")[0] || user.email}</span>
        <ChevronDown className={`hidden h-4 w-4 text-neutral-500 transition sm:block ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="absolute inset-x-3 top-full z-50 mt-1 rounded-2xl sm:inset-x-auto sm:right-0 sm:mt-2 sm:w-64 sm:rounded-2xl border border-[#ECD5E2] bg-white p-2 shadow-[0_22px_50px_rgba(50,17,58,0.2)]">
          <div className="border-b border-[#F3E6EE] px-3 pb-3 pt-2">
            <div className="truncate text-sm font-bold text-[#32113A]">{user.name || user.email}</div>
            {user.name && <div className="truncate text-xs text-neutral-500">{user.email}</div>}
          </div>
          {balance != null && (
            <div className="mx-0 my-2 flex items-center justify-between rounded-xl bg-[#FFF8E6] px-3 py-2.5 text-[#7A4B00]">
              <span className="text-xs">Available<span className="block text-lg font-extrabold leading-tight">{balance} credits</span></span>
              <Link reloadDocument={reloadDocument} to="/pricing" role="menuitem" className="text-xs font-bold text-[#85155F] underline decoration-[#85155F]/40 underline-offset-4">Buy more</Link>
            </div>
          )}
          <Link reloadDocument={reloadDocument} to="/my-downloads" role="menuitem" className={item}><Download className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> My Downloads</Link>
          <Link reloadDocument={reloadDocument} to="/my-orders" role="menuitem" className={item}><Receipt className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> My Orders</Link>
          {isAdminUser(user) && (
            <Link reloadDocument={reloadDocument} to="/admin/templates" role="menuitem" className={item}><ShieldCheck className="h-4 w-4 text-[#B41374]" aria-hidden="true" /> Admin</Link>
          )}
          <div className="my-1 border-t border-[#F3E6EE]" />
          <button type="button" role="menuitem" onClick={signOut} className={`${item} w-full`}>
            <LogOut className="h-4 w-4 text-neutral-500" aria-hidden="true" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

const pageMeta = {
  "/": {
    title: "Video Invitation Maker | Invita Videos",
    description:
      "Make video invitations for weddings, engagements, and birthdays with customizable templates, or create one with AI. Start with 100 free credits.",
  },
  "/pricing": {
    title: "Pricing: Video Invitation Credits from ₹100 | Invita Videos",
    description:
      "Start with 100 free credits. A 10-second invitation video costs 20 credits; credit packs start at ₹100 or $2. No subscription, and credits never expire.",
  },
  "/create-video": {
    title: "Create Your Invitation Video | Invita Videos",
    description:
      "Choose a design and add your wedding, engagement, or birthday details, photos, and music.",
  },
  "/create/ai": {
    title: "AI Wedding Invitation Video Maker | Invita Videos",
    description: "Add your names, wedding date, and optional photos to create an AI wedding invitation video.",
  },
  "/create/new-year": {
    // Same as route-pages/new-year.js, which link previews read.
    title: "Star in Your Own New Year 2027 Video",
    description: "Add one photo and AI puts you in front of a blazing 2027, with your own greeting and music. Ready for WhatsApp, Reels and Stories.",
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
const INDEXABLE_PATHS = new Set(["/", "/pricing", "/about", "/contact", "/privacy"]);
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
    // public/index.html carries the homepage's country versions; no other route has them.
    if (normalizedPath !== "/") document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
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

function SiteHeader({ reloadDocument }) {
  const { user } = useAuth();
  const balance = useWalletBalance();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-black/5 bg-[#fffdf9]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-5 sm:py-3 lg:px-10">
        <Link reloadDocument={reloadDocument} to="/" className="flex items-center" aria-label="Invita Videos home">
          <img
            src="/images/ivlogo-header.webp"
            width="560"
            height="142"
            alt="Invita Videos"
            className="h-9 w-auto max-w-[150px] rounded-xl object-contain sm:h-10 sm:max-w-[320px] lg:h-14 lg:max-w-[390px]"
            data-testid="app-title"
          />
        </Link>

        <nav
          id="main-navigation"
          className={`order-3 w-full flex-col gap-1 border-t border-black/5 pb-2 pt-2 sm:order-2 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:border-0 sm:p-0 ${menuOpen ? "flex" : "hidden"}`}
          aria-label="Main navigation"
        >
          <NavLink reloadDocument={reloadDocument} to="/" end className={navClass}>Home</NavLink>
          {/* Plain <a>: a static page served by nginx, not a React route. */}
          <a href="/wedding-invitation-video-templates/" className={navClass({ isActive: false })}>Templates</a>
          <NavLink reloadDocument={reloadDocument} to="/pricing" className={navClass}>Pricing</NavLink>
          <NavLink reloadDocument={reloadDocument} to="/about" className={navClass}>About</NavLink>
          <NavLink reloadDocument={reloadDocument} to="/contact" className={navClass}>Contact</NavLink>
          {!user && <NavLink reloadDocument={reloadDocument} to="/login" className={(state) => `${navClass(state)} sm:hidden`}>Sign in</NavLink>}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          {user && <CreditsChip balance={balance} reloadDocument={reloadDocument} />}
          {user ? <UserMenu balance={balance} reloadDocument={reloadDocument} /> : (
            <NavLink reloadDocument={reloadDocument} to="/login" className="hidden shrink-0 rounded-full border border-[#EBD3E0] bg-white px-4 py-2.5 text-sm font-semibold text-[#32113A] hover:bg-[#F3E8F5] sm:inline-flex">
              Sign in
            </NavLink>
          )}
          <Link
            reloadDocument={reloadDocument}
            to="/create-video"
            className={`items-center gap-2 rounded-full bg-[#32113A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#52184D] ${user ? "hidden sm:inline-flex" : "inline-flex"}`}
          >
            <span>Create<span className="hidden sm:inline"> Video</span></span> <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#EBD3E0] bg-white text-[#32113A] sm:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}

function SiteFooter({ reloadDocument }) {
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
            <Link reloadDocument={reloadDocument} to="/" className="hover:text-white">Home</Link>
            <Link reloadDocument={reloadDocument} to="/create-video" className="hover:text-white">Create Video</Link>
            <Link reloadDocument={reloadDocument} to="/pricing" className="hover:text-white">Pricing</Link>
            <Link reloadDocument={reloadDocument} to="/about" className="hover:text-white">About us</Link>
            <Link reloadDocument={reloadDocument} to="/contact" className="hover:text-white">Contact us</Link>
            <Link reloadDocument={reloadDocument} to="/privacy" className="hover:text-white">Privacy policy</Link>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F2B94B]">Invitation videos</div>
          {/* Plain <a>: these are static pages served by nginx, not React routes. */}
          <div className="mt-4 grid gap-2 text-sm text-white/70">
            <a href="/wedding-invitation-video-maker/" className="hover:text-white">Wedding invitation video maker</a>
            <a href="/wedding-invitation-video-templates/" className="hover:text-white">Wedding invitation video templates</a>
            <a href="/ai-invitation-video-maker/" className="hover:text-white">AI invitation video maker</a>
            <a href="/engagement-invitation-video-maker/" className="hover:text-white">Engagement invitation video maker</a>
            <a href="/birthday-invitation-video-maker/" className="hover:text-white">Birthday invitation video maker</a>
            <a href="/save-the-date-video/" className="hover:text-white">Save the date video</a>
            <a href="/indian-wedding-invitation-video/" className="hover:text-white">Indian wedding invitation video</a>
            <a href="/nikah-invitation-video/" className="hover:text-white">Nikah invitation video</a>
            <a href="/how-to-make-wedding-invitation-video/" className="hover:text-white">How to make a wedding invitation video</a>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F2B94B]">Get in touch</div>
          <a className="mt-4 inline-flex items-center gap-2 text-sm text-white/70 hover:text-white" href="mailto:info@invitavideos.com">
            <Mail className="h-4 w-4" aria-hidden="true" /> info@invitavideos.com
          </a>
        </div>
      </div>
      <nav aria-label="Country" className="flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-white/10 px-6 pt-5 text-sm text-white/70">
        <a href="/" className="hover:text-white">India</a>
        <a href="/us/" className="hover:text-white">United States</a>
      </nav>
      <div className="px-6 py-5 text-center text-xs text-white/45">
        © {new Date().getFullYear()} Invita Videos. Made for celebrations worth remembering.
      </div>
    </footer>
  );
}

export function LandingPageChrome({ footer }) {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <SiteHeader reloadDocument />
      {createPortal(<SiteFooter reloadDocument />, footer)}
    </AuthProvider>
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
    title: "Start free",
    copy: "New accounts get 100 free credits, and you only pay for the videos you make. No subscription.",
  },
];

// Seasonal link to the New Year AI video. Hidden once the season is over, and
// whenever the server has the feature switched off.
const NEW_YEAR_ENDS = new Date(2027, 0, 11);

function NewYearBanner() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (new Date() >= NEW_YEAR_ENDS) return;
    axios.get(`${API}/new-year-videos/info`).then((r) => setEnabled(Boolean(r.data?.enabled))).catch(() => {});
  }, []);
  if (!enabled) return null;
  return (
    <Link
      to="/create/new-year"
      onClick={() => window.gtag?.("event", "new_year_banner_click", { landing_page: "/" })}
      className="group flex items-center justify-center gap-3 bg-[#32113A] px-4 py-2.5 text-white"
      data-testid="new-year-banner"
    >
      <img src="/samples/new-year/banner.jpg" alt="" width="36" height="48" className="h-12 w-9 shrink-0 rounded-lg object-cover object-top" />
      <span className="text-sm leading-5"><strong className="font-semibold">Star in your own New Year 2027 video.</strong> <span className="text-white/80">Made with AI from one photo.</span></span>
      <ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  );
}

function LandingPage() {
  return (
    <MarketingLayout>
      <main>
        <NewYearBanner />
        <HomeHero />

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

        <HomePricingSection />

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
              Start with 100 free credits <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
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

        {/* Shared with the prebuilt static page (route-pages/about.js). */}
        <section className="px-6 py-16 lg:px-10 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <div className="section-label text-[#9B256D]">{aboutContent.makes.label}</div>
              <h2 className="mt-3 font-heading text-4xl font-extrabold text-[#32113A]">{aboutContent.makes.title}</h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {aboutContent.makes.items.map(([title, copy, href]) => (
                <article key={title} className="rounded-3xl border border-[#ECD5E2] bg-white p-7">
                  {/* Plain <a>: these are static pages served by nginx, not React routes. */}
                  <h3 className="font-heading text-2xl font-extrabold text-[#32113A]"><a href={href} className="hover:text-[#AE1A70]">{title}</a></h3>
                  <p className="mt-3 leading-7 text-neutral-600">{copy}</p>
                </article>
              ))}
            </div>
            <div className="mt-14 grid gap-10 md:grid-cols-2">
              <div>
                <h2 className="font-heading text-3xl font-extrabold text-[#32113A]">{aboutContent.how.title}</h2>
                <ol className="mt-4 list-decimal space-y-3 pl-5 leading-7 text-neutral-600">
                  {aboutContent.how.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </div>
              <div>
                <h2 className="font-heading text-3xl font-extrabold text-[#32113A]">{aboutContent.cost.title}</h2>
                <p className="mt-4 leading-7 text-neutral-600">{aboutContent.cost.copy} <Link to="/pricing" className="font-semibold text-[#AE1A70] underline">See pricing</Link></p>
              </div>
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

// The link people share (its preview is in route-pages/new-year.js). Keeps ?utm_… tags.
function NewYearShortLink() {
  const { search } = useLocation();
  return <Navigate to={`/create/new-year${search}`} replace />;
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
const AdminPricingPage = lazyAdminPage("AdminPricingPage");
const AdminUsersPage = lazyAdminPage("AdminUsersPage");
const AdminApiClientsPage = lazyAdminPage("AdminApiClientsPage");
const AdminRendersPage = lazyAdminPage("AdminRendersPage");
const AdminErrorLogsPage = lazyAdminPage("AdminErrorLogsPage");
const AdminSettingsPage = lazyAdminPage("AdminSettingsPage");
const AdminAudiencesPage = lazyAdminPage("AdminAudiencesPage");
const AdminAIPage = lazyAdminPage("AdminAIPage");
const AdminAIStoryTestsPage = lazyAdminPage("AdminAIStoryTestsPage");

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
          <h1 className="mt-6 font-heading text-3xl font-extrabold text-[#32113A]">Sign in to Invita Videos</h1>
          <p className="mt-3 text-sm leading-6 text-neutral-600">Use your Google account to create and manage your invitation videos.</p>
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
  const [busyId, setBusyId] = useState(null);
  const authHeader = useMemo(() => ({ headers: { Authorization: `Bearer ${credential}` } }), [credential]);

  const load = useCallback(() => {
    axios.get(`${API}/renders/mine`, authHeader).then((r) => setRenders(r.data)).catch(() => setRenders([]));
  }, [authHeader]);
  useEffect(() => { load(); }, [load]);

  // Paid videos can be kept permanently (copied to cloud storage).
  const saveVideo = async (id) => {
    setBusyId(id);
    try {
      await axios.post(`${API}/renders/${id}/save`, {}, authHeader);
      toast.success("Saved. This video will stay in your downloads.");
      load();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not save the video");
    } finally {
      setBusyId(null);
    }
  };
  // Watermarked previews (AI quick videos, or a paid length tried for free) are
  // unlocked with credits, which makes a clean copy.
  const unlockVideo = async (r) => {
    setBusyId(r.id);
    try {
      await axios.post(`${API}/${r.aiMode ? "ai-videos" : "renders"}/${r.id}/unlock`, {}, authHeader);
      toast.success("Unlocking — your clean video will appear here in a minute.");
      load();
    } catch (error) {
      const detail = error?.response?.data?.detail;
      toast.error((typeof detail === "string" ? detail : detail?.message) || "Could not unlock the video");
    } finally {
      setBusyId(null);
    }
  };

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
                      {r.savedUrl ? (
                        <span className="font-semibold text-emerald-700">Saved · kept permanently</span>
                      ) : r.locked ? (
                        <span className="font-semibold text-[#8D1B63]">Preview with watermark · unlock to download or share</span>
                      ) : r.expired ? (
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
                        {r.locked ? (
                          <button type="button" disabled={busyId === r.id || Boolean(r.unlockedRenderId)} onClick={() => unlockVideo(r)} className="rounded-full bg-[#C80A76] px-4 py-2 text-xs font-bold text-white hover:bg-[#A4176D] disabled:opacity-60">{r.unlockedRenderId ? "Unlocked — see below" : `Unlock · ${r.unlockCredits} credits`}</button>
                        ) : (
                          <a href={`${BACKEND_URL}${r.video_url}?download=true`} className="rounded-full bg-[#C80A76] px-4 py-2 text-xs font-bold text-white hover:bg-[#A4176D]">Download</a>
                        )}
                        {r.canSave && <button type="button" disabled={busyId === r.id} onClick={() => saveVideo(r.id)} className="rounded-full border border-[#ECD5E2] px-4 py-2 text-xs font-bold text-[#32113A] hover:bg-[#FFF0F7] disabled:opacity-60">{busyId === r.id ? "Saving…" : "Save video"}</button>}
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
        {/* Shared with the prebuilt static page (route-pages/contact.js). */}
        <section className="mx-auto grid max-w-7xl gap-10 px-6 pb-20 lg:grid-cols-2 lg:px-10">
          <div>
            <h2 className="font-heading text-3xl font-extrabold text-[#32113A]">{contactContent.include.title}</h2>
            <p className="mt-3 leading-7 text-neutral-600">{contactContent.intro}</p>
            <ul className="mt-4 list-disc space-y-3 pl-5 leading-7 text-neutral-600">
              {contactContent.include.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div>
            <h2 className="font-heading text-3xl font-extrabold text-[#32113A]">{contactContent.faq.title}</h2>
            {contactContent.faq.items.map(([q, a]) => (
              <details key={q} className="border-b border-[#ECD5E2] py-4">
                <summary className="cursor-pointer font-semibold text-[#32113A]">{q}</summary>
                <p className="mt-2 leading-7 text-neutral-600">{a}</p>
              </details>
            ))}
            <p className="mt-4 text-neutral-600"><Link to="/pricing" className="font-semibold text-[#AE1A70] underline">See pricing</Link> · <Link to="/privacy" className="font-semibold text-[#AE1A70] underline">Privacy policy</Link></p>
          </div>
        </section>
      </main>
    </MarketingLayout>
  );
}

// Shared with the prebuilt static page (route-pages/privacy.js).
const privacySections = privacyContent.sections;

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
            <p className="mt-4 text-sm font-semibold text-neutral-400">Last updated: {privacyContent.lastUpdated}</p>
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
          <Route
            path="/create-video"
            element={
              <Suspense fallback={<MarketingLayout><main className="px-6 py-24 text-center text-sm text-neutral-500">Loading…</main></MarketingLayout>}>
                <CreateFlowPage />
              </Suspense>
            }
          />
          <Route
            path="/create/ai"
            element={
              <Suspense fallback={<MarketingLayout><main className="px-6 py-24 text-center text-sm text-neutral-500">Loading…</main></MarketingLayout>}>
                <AIVideoPage />
              </Suspense>
            }
          />
          <Route path="/new-year" element={<NewYearShortLink />} />
          <Route
            path="/create/new-year"
            element={
              <Suspense fallback={<MarketingLayout><main className="px-6 py-24 text-center text-sm text-neutral-500">Loading…</main></MarketingLayout>}>
                <NewYearPage />
              </Suspense>
            }
          />
          <Route
            path="/pricing"
            element={
              <Suspense fallback={<MarketingLayout><main className="px-6 py-24 text-center text-sm text-neutral-500">Loading…</main></MarketingLayout>}>
                <PricingPage />
              </Suspense>
            }
          />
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
          <Route path="/admin/pricing" element={<AdminGate><AdminPricingPage /></AdminGate>} />
          <Route path="/admin/template-settings" element={<Navigate to="/admin/templates" replace />} />
          <Route path="/admin/credit-packs" element={<Navigate to="/admin/pricing" replace />} />
          <Route path="/admin/users" element={<AdminGate><AdminUsersPage /></AdminGate>} />
          <Route path="/admin/api-clients" element={<AdminGate><AdminApiClientsPage /></AdminGate>} />
          <Route path="/admin/renders" element={<AdminGate><AdminRendersPage /></AdminGate>} />
          <Route path="/admin/error-logs" element={<AdminGate><AdminErrorLogsPage /></AdminGate>} />
          <Route path="/admin/settings" element={<AdminGate><AdminSettingsPage /></AdminGate>} />
          <Route path="/admin/audiences" element={<AdminGate><AdminAudiencesPage /></AdminGate>} />
          <Route path="/admin/ai" element={<AdminGate><AdminAIPage /></AdminGate>} />
          <Route path="/admin/ai/story-tests" element={<AdminGate><AdminAIStoryTestsPage /></AdminGate>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}

export { ADMIN_EMAILS, BACKEND_URL, GoogleSignInButton, MarketingLayout, NotFoundPage, executeRecaptcha, isAdminUser, isTokenExpired, musicCategoryList, useAuth };

export default App;
