// Layout for every admin page: grouped sidebar on desktop, drawer plus bottom
// tab bar on mobile.
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Film, FileText, Home, Image, KeyRound, Layers, LogOut, Menu, Music, Settings, Sparkles, Tag, Target, Users, X } from "lucide-react";
import { useAuth } from "@/App";

export const ADMIN_MENU = [
  ["Overview", [["/admin", "Dashboard", Home]]],
  ["Catalog", [
    ["/admin/templates", "Templates", Layers],
    ["/admin/music", "Music", Music],
    ["/admin/template-assets", "Asset library", Image],
    ["/admin/categories", "Category forms", FileText],
    ["/admin/audiences", "Audiences & defaults", Target],
  ]],
  ["Revenue", [
    ["/admin/pricing", "Pricing & credits", Tag],
    ["/admin/ai", "AI videos", Sparkles],
  ]],
  ["Operations", [
    ["/admin/renders", "Video renders", Film],
    ["/admin/error-logs", "Error logs", AlertTriangle],
    ["/admin/users", "Users", Users],
    ["/admin/api-clients", "API clients", KeyRound],
  ]],
  ["System", [["/admin/settings", "Settings", Settings]]],
];

const TAB_BAR = [
  ["/admin", "Home", Home],
  ["/admin/templates", "Templates", Layers],
  ["/admin/pricing", "Pricing", Tag],
  ["/admin/renders", "Renders", Film],
];

const LEAVE_MESSAGE = "You have unsaved changes. Leave without saving?";

function SideNav({ guard }) {
  const { user, signOut } = useAuth();
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[#1E0B24] px-3 py-4 text-[#D5C3D8]">
      <div className="flex items-center gap-2.5 px-2 pb-3">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] text-xs font-bold text-white">IV</span>
        <span className="font-heading text-lg font-extrabold text-white">Invita Admin</span>
      </div>
      <nav aria-label="Admin portal">
        {ADMIN_MENU.map(([group, items]) => (
          <div key={group}>
            <div className="px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8F7793]">{group}</div>
            {items.map(([path, label, Icon]) => (
              <NavLink key={path} to={path} end={path === "/admin"} onClick={guard} className={({ isActive }) => `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${isActive ? "bg-gradient-to-r from-[#C80A76]/45 to-[#6012A8]/20 text-white shadow-[inset_2px_0_0_#F25DAE]" : "hover:bg-white/5 hover:text-white"}`}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto space-y-1 pt-4">
        <Link to="/" onClick={guard} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium hover:bg-white/5 hover:text-white"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to website</Link>
        <button type="button" onClick={() => signOut()} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" aria-hidden="true" />Sign out</button>
        <div className="truncate px-2.5 pt-1 text-[11px] text-[#8F7793]">{user?.email}</div>
      </div>
    </div>
  );
}

export default function AdminShell({ crumb, dirty = false, children }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Asks before in-app navigation throws away unsaved edits.
  const guard = (event) => {
    if (dirty && !window.confirm(LEAVE_MESSAGE)) event.preventDefault();
    else setOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FBF7F9] text-[#281E28]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block"><SideNav guard={guard} /></aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <SideNav guard={guard} />
            <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute right-3 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[#F3E6EE] bg-white/95 px-4 backdrop-blur lg:px-6">
          <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="lg:hidden"><Menu className="h-6 w-6 text-[#32113A]" /></button>
          <div className="text-sm text-neutral-500">Admin <span className="mx-1">›</span> <b className="font-semibold text-[#32113A]">{crumb}</b></div>
        </header>
        <main className="min-w-0 px-4 pb-28 pt-5 lg:px-6 lg:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-[#F3E6EE] bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden" aria-label="Admin shortcuts">
        {TAB_BAR.map(([path, label, Icon]) => (
          <NavLink key={path} to={path} end={path === "/admin"} onClick={guard} className={({ isActive }) => `flex flex-col items-center gap-0.5 px-2 text-[10px] font-semibold ${isActive ? "text-[#C80A76]" : "text-[#A48FA2]"}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />{label}
          </NavLink>
        ))}
        <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 px-2 text-[10px] font-semibold text-[#A48FA2]"><Menu className="h-5 w-5" aria-hidden="true" />More</button>
      </nav>
    </div>
  );
}
