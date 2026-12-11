"""Pricing mockups for the public website, rendered to PNG with headless Chrome.

    python3 build.py && ./render.sh

home-a-packs        Home section, option A: welcome + three packs, cost strip under them
home-b-costs        Home section, option B: "what a video costs" first, packs alongside
pricing-desktop     The new /pricing page, full length
pricing-mobile      The /pricing page on a phone, in four screens

Copy comes from DRAFT.md; numbers match the live credit model.
"""
import sys
from pathlib import Path

OUT = Path(__file__).parent
sys.path.insert(0, str(OUT.parent / "admin-portal-redesign"))
from build import CSS, browser, foot, head, ic, phone  # noqa: E402

ICONS_EXTRA = {
    "gift": '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13"/><path d="M12 8S10.5 3 7.5 3.5 7 8 12 8zM12 8s1.5-5 4.5-4.5S17 8 12 8z"/>',
    "shield": '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    "refresh": '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    "drop": '<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>',
}


def icx(name, size=16, style=""):
    if name in ICONS_EXTRA:
        return f'<svg class="i" viewBox="0 0 24 24" style="width:{size}px;height:{size}px;{style}">{ICONS_EXTRA[name]}</svg>'
    return ic(name, size, style)


LOGO = "../../frontend/public/images/ivlogo-header.webp"

PACKS = [  # id, name, credits, bonus, inr, usd, makes, tag
    ("starter", "Starter", 10, 0, "₹100", "$2", "Tops up a shortfall", None),
    ("value", "Value", 50, 5, "₹500", "$10", "2 videos of 10 s, or 1 of 20 s", None),
    ("pro", "Pro", 100, 20, "₹1,000", "$20", "6 videos of 10 s, or 3 of 20 s", "Best value"),
]
COSTS = [  # label, sub, credits, inr, usd, icon
    ("10 seconds", "Template video", 20, "₹200", "$4", "film"),
    ("20 seconds", "Template video", 40, "₹400", "$8", "film"),
    ("30 seconds", "Template video", 60, "₹600", "$12", "film"),
    ("AI · quick", "Written and designed by AI", 60, "₹600", "$12", "spark"),
    ("AI · full", "Your story, scenes and music", 100, "₹1,000", "$20", "spark"),
]

SITE_CSS = """
.app>.site{display:block;flex:1;min-width:0}
.browser.tall{width:1440px;height:auto}
.browser.fit{height:auto}
.site{background:var(--bg);font-family:'IBM Plex Sans',sans-serif;color:#281E28}
.sh{display:flex;align-items:center;gap:22px;padding:12px 40px;border-bottom:1px solid rgba(0,0,0,.05);background:rgba(255,253,249,.92)}
.sh img{height:40px}
.sh nav{display:flex;gap:4px;margin-left:auto}
.sh nav a{font-size:14px;font-weight:500;color:#5B4559;padding:8px 13px;border-radius:99px}
.sh nav a.on{background:#F3E8F5;color:var(--ink);font-weight:600}
.sh .in{font-size:14px;font-weight:600;border:1px solid #EBD3E0;border-radius:99px;padding:9px 16px;background:#fff;color:var(--ink)}
.sh .cv{font-size:14px;font-weight:600;border-radius:99px;padding:10px 17px;background:var(--ink);color:#fff;display:flex;align-items:center;gap:6px}
.eyebrow{font-size:12.5px;letter-spacing:.2em;text-transform:uppercase;font-weight:600;color:#B41374}
.h2{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;letter-spacing:-.03em;color:var(--ink);line-height:1.02}
.lede{color:#5f5260;line-height:1.6}
.cur{display:inline-flex;border:1px solid var(--line);background:#fff;border-radius:99px;padding:4px;gap:2px}
.cur span{font-size:13px;font-weight:600;padding:7px 14px;border-radius:99px;color:#6B5A69}
.cur span.on{background:var(--ink);color:#fff}
.pk{background:#fff;border:1px solid var(--line);border-radius:26px;padding:24px;position:relative;display:flex;flex-direction:column}
.pk .nm{font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}
.pk .pr{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:44px;letter-spacing:-.03em;color:var(--ink);margin-top:10px;line-height:1}
.pk .pr small{font-family:'IBM Plex Sans',Arial,sans-serif;font-weight:500;font-size:14px;color:var(--mute);letter-spacing:0;margin-left:6px}
.pk .cr{margin-top:12px;font-size:15px;color:#3E2B3C}.pk .cr b{color:var(--ink)}
.pk .bn{display:inline-block;margin-left:6px;font-size:11.5px;font-weight:700;color:#12805C;background:#E5F5EE;border-radius:99px;padding:2px 8px}
.pk .mk{margin-top:14px;padding-top:14px;border-top:1px dashed var(--line);font-size:13.5px;color:#5f5260;line-height:1.5}
.pk .go{margin-top:auto;padding-top:18px}
.pk .bt{display:flex;justify-content:center;align-items:center;gap:6px;border-radius:99px;padding:12px;font-size:14px;font-weight:600;border:1px solid #E9C9DC;color:var(--ink);background:#fff}
.pk.best{border:2px solid transparent;background:linear-gradient(#fff,#fff) padding-box,var(--grad) border-box;box-shadow:0 24px 60px rgba(200,10,118,.14)}
.pk.best .bt{background:var(--grad);border:0;color:#fff;box-shadow:0 10px 24px rgba(200,10,118,.28)}
.pk .tagb{position:absolute;top:-12px;right:22px;background:var(--grad);color:#fff;font-size:11.5px;font-weight:700;border-radius:99px;padding:4px 11px;letter-spacing:.04em}
.pk.free{background:linear-gradient(160deg,#32113A,#5A1650);border:0;color:#fff}
.pk.free .nm{color:#F2B94B}.pk.free .pr{color:#fff}.pk.free .pr small{color:rgba(255,255,255,.6)}
.pk.free .cr{color:rgba(255,255,255,.85)}.pk.free .cr b{color:#fff}
.pk.free .mk{border-color:rgba(255,255,255,.18);color:rgba(255,255,255,.72)}
.pk.free .bt{background:#F2B94B;border:0;color:#32113A}
.strip{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid var(--line);border-radius:22px;padding:14px 18px}
.strip .lb{font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap}
.ct{display:flex;align-items:center;gap:8px;background:#FFF6FB;border:1px solid #F4DCEA;border-radius:99px;padding:7px 13px;font-size:13px;color:#4d3a4c;white-space:nowrap}
.ct b{color:var(--ink)}
.lnk{font-weight:600;color:#85155F;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.note{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#5f5260}
.note .i{color:#B41374}
.chk{display:flex;align-items:center;gap:8px;font-size:14px;color:#4d3a4c}
.chk .i{color:#B41374}
/* pricing page */
.tbl{width:100%;border-collapse:collapse}
.tbl th{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--mute);font-weight:600;text-align:left;padding:0 18px 12px}
.tbl td{padding:15px 18px;border-top:1px solid var(--line2);font-size:15px;color:#3E2B3C}
.tbl td.n{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:20px;color:var(--ink)}
.vi{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none}
.step{background:#fff;border:1px solid var(--line);border-radius:24px;padding:24px}
.step .no{width:34px;height:34px;border-radius:50%;background:var(--grad);color:#fff;font-weight:700;display:grid;place-items:center;font-size:14px}
.step h4{font-size:21px;margin-top:16px;color:var(--ink)}
.step p{font-size:14.5px;color:#5f5260;line-height:1.55;margin-top:6px}
.faq{border-top:1px solid var(--line)}
.faq div{border-bottom:1px solid var(--line);padding:16px 4px}
.faq b{display:flex;justify-content:space-between;font-size:16px;color:var(--ink);font-weight:600}
.faq p{font-size:14.5px;color:#5f5260;line-height:1.55;margin-top:6px}
.ftr{background:#241027;color:rgba(255,255,255,.65);padding:30px 40px;display:flex;justify-content:space-between;font-size:13px}
.ftr b{font-family:'Cabinet Grotesk',sans-serif;font-size:20px;color:#fff}
.wm{position:relative;border-radius:18px;overflow:hidden;background:linear-gradient(160deg,#F8C55B,#E2562A);display:grid;place-items:center;color:#fff;font-family:'Cormorant Garamond',serif;font-weight:600}
.wm:after{content:"Invita Videos  ·  Invita Videos  ·  Invita Videos";position:absolute;inset:0;display:grid;place-items:center;transform:rotate(-24deg);font-family:'IBM Plex Sans',Arial,sans-serif;font-weight:700;font-size:13px;letter-spacing:.1em;color:rgba(255,255,255,.42);white-space:nowrap}
"""


def site_header(active="Pricing"):
    nav = "".join(f'<a class="{"on" if n == active else ""}">{n}</a>' for n in ("Home", "Pricing", "About", "Contact"))
    return f'<div class="sh"><img src="{LOGO}" alt=""><nav>{nav}</nav><span class="in">Sign in</span><span class="cv">Create Video {icx("arrow", 15)}</span></div>'


def cur(on="inr"):
    return f'<span class="cur"><span class="{"on" if on == "inr" else ""}">₹ India</span><span class="{"on" if on == "usd" else ""}">$ Other countries</span></span>'


def pack_card(p, cta="Buy credits", usd=False, compact=False):
    pid, name, credits, bonus, inr, usd_p, makes, tag = p
    price = usd_p if usd else inr
    other = inr if usd else usd_p
    bonus_html = f'<span class="bn">+{bonus} bonus</span>' if bonus else ""
    t = f'<span class="tagb">{tag}</span>' if tag else ""
    per = {"starter": "₹10", "value": "₹9.09", "pro": "₹8.33"}[pid]
    extra = "" if compact else f'<div style="font-size:12.5px;color:var(--mute);margin-top:4px">{per} a credit</div>'
    return f'''<div class="pk {"best" if tag else ""}">{t}<div class="nm">{name}</div>
<div class="pr">{price}<small>or {other}</small></div>{extra}
<div class="cr"><b>{credits + bonus} credits</b>{bonus_html}</div>
<div class="mk">{makes}</div><div class="go"><span class="bt">{cta}</span></div></div>'''


def welcome_card(cta="Sign up free"):
    return f'''<div class="pk free"><div class="nm">{icx("gift", 14, "vertical-align:-2px;margin-right:4px")}Welcome</div>
<div class="pr">Free<small>when you sign up</small></div>
<div class="cr"><b>100 credits</b></div>
<div class="mk">5 videos of 10 s, 2 of 20 s, or 1 full AI video. No card needed.</div>
<div class="go"><span class="bt">{cta}</span></div></div>'''


def cost_strip():
    items = "".join(f'<span class="ct">{l} <b>{c} credits</b></span>' for l, c in (("10 s", 20), ("20 s", 40), ("30 s", 60), ("AI video", "60–100")))
    return f'<div class="strip"><span class="lb">What a video costs</span>{items}<span class="lnk" style="margin-left:auto">See full pricing {icx("arrow", 15)}</span></div>'


def section_frame(inner, h=None):
    return f'<div class="site">{inner}</div>'


# ------------------------------------------------------------------ Home A
def home_a_desktop():
    cards = welcome_card() + "".join(pack_card(p) for p in PACKS)
    return f'''<div style="padding:64px 70px 56px;background:linear-gradient(180deg,#FFFDF9,#FFF7FB)">
<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:30px">
<div><div class="eyebrow">Pricing</div><div class="h2" style="font-size:52px;margin-top:12px">Start with 100 free credits</div>
<p class="lede" style="font-size:18px;max-width:640px;margin-top:14px">Every new account gets 100 credits, enough for five 10-second videos. Buy more only when you need them, from ₹100.</p></div>
{cur()}</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:34px">{cards}</div>
<div style="margin-top:20px">{cost_strip()}</div>
<div class="note" style="margin-top:16px">{icx("drop", 16)}Out of credits? Make one free video a day, with a watermark.</div>
</div>'''


def home_a_phone():
    small = "".join(f'''<div style="display:flex;align-items:center;gap:12px;background:#fff;border:{"2px solid #C80A76" if p[7] else "1px solid var(--line)"};border-radius:18px;padding:12px 14px;margin-top:9px">
<div style="flex:1"><div style="font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--mute)">{p[1]}{' · <span style="color:#C80A76">Best value</span>' if p[7] else ""}</div>
<div style="font-size:13px;color:#3E2B3C;margin-top:2px"><b style="color:var(--ink)">{p[2] + p[3]} credits</b>{f' <span class="bn" style="font-size:10px;padding:1px 6px;color:#12805C;background:#E5F5EE;border-radius:99px;font-weight:700">+{p[3]}</span>' if p[3] else ""}</div></div>
<div class="hd" style="font-size:24px;color:var(--ink)">{p[4]}</div></div>''' for p in PACKS)
    return f'''<div class="site" style="padding:16px 18px;overflow:hidden;flex:1">
<div class="eyebrow" style="font-size:10.5px">Pricing</div>
<div class="h2" style="font-size:30px;margin-top:6px">Start with 100 free credits</div>
<p class="lede" style="font-size:13px;margin-top:8px">Enough for five 10-second videos. Buy more only when you need them.</p>
<div style="margin-top:12px;transform:scale(.86);transform-origin:left">{cur()}</div>
<div style="background:linear-gradient(160deg,#32113A,#5A1650);border-radius:20px;padding:14px 16px;color:#fff;margin-top:8px;display:flex;align-items:center;gap:12px">
<div style="flex:1"><div style="font-size:11px;font-weight:600;letter-spacing:.12em;color:#F2B94B">WELCOME</div><div style="font-size:13px;margin-top:2px;color:rgba(255,255,255,.85)"><b style="color:#fff">100 credits</b> when you sign up</div></div>
<div class="hd" style="font-size:24px">Free</div></div>
{small}
<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">{"".join(f'<span class="ct" style="font-size:11px;padding:5px 9px">{l} <b>{c}</b></span>' for l, c in (("10 s", 20), ("20 s", 40), ("30 s", 60), ("AI", "60–100")))}</div>
<div class="lnk" style="font-size:13px;margin-top:12px">See full pricing {icx("arrow", 14)}</div>
</div>'''


def board_home_a():
    body = head("Home section · Option A", "Packs up front", "A full-width section after “How it works”: the free welcome credits as the first card, then the three packs in ₹ or $. What a video costs sits in one line underneath, with a link to the pricing page.", ["Welcome credits first", "<b>₹</b> / <b>$</b> toggle", "Best value highlighted"])
    frame = browser("invitavideos.com", section_frame(site_header("Home") + home_a_desktop())).replace('class="browser"', 'class="browser fit"', 1)
    body += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame}'
    body += f'<div>{phone(home_a_phone())}<div class="cap"><b>Phone</b>Cards become rows; the welcome credits stay on top.</div></div></div>'
    body += foot([("Leads with free", "The first card is the 100 welcome credits, so the section reads as “start free”, not “pay”."), ("Prices follow the visitor", "₹ is picked for India and $ elsewhere, using the same country guess as sign-in. The toggle switches it."), ("Short on purpose", "Only the headline numbers. Every detail lives on the pricing page.")])
    return body


# ------------------------------------------------------------------ Home B
def home_b_desktop():
    tiles = "".join(f'''<div style="background:#fff;border:1px solid var(--line);border-radius:22px;padding:18px 18px 16px">
<div class="vi" style="background:{"#F3E8FB" if i == "spark" else "#FFF0F7"};color:{"#6012A8" if i == "spark" else "#C80A76"}">{icx(i, 19)}</div>
<div style="font-size:14px;font-weight:600;color:var(--ink);margin-top:12px">{l}</div><div style="font-size:12px;color:var(--mute);margin-top:1px">{s}</div>
<div class="hd" style="font-size:30px;color:var(--ink);margin-top:10px">{c}<span style="font-family:IBM Plex Sans,Arial,sans-serif;font-size:13px;font-weight:500;color:var(--mute);margin-left:5px">credits</span></div></div>''' for l, s, c, _, _, i in COSTS)
    packs = "".join(f'''<div style="display:flex;align-items:center;gap:14px;padding:14px 0;border-top:1px solid rgba(255,255,255,.12)">
<div style="flex:1"><div style="font-weight:600;color:#fff;font-size:15px">{p[1]}{' <span style="font-size:11px;background:#F2B94B;color:#32113A;border-radius:99px;padding:2px 8px;margin-left:6px;font-weight:700">Best value</span>' if p[7] else ""}</div>
<div style="font-size:13px;color:rgba(255,255,255,.65);margin-top:2px">{p[2] + p[3]} credits{f" · includes {p[3]} bonus" if p[3] else ""}</div></div>
<div class="hd" style="font-size:26px;color:#fff">{p[4]}</div></div>''' for p in PACKS)
    return f'''<div style="padding:64px 70px 60px;background:#FFF7FB;border-top:1px solid #EFDDE7">
<div style="display:grid;grid-template-columns:1.35fr 1fr;gap:36px;align-items:start">
<div><div class="eyebrow">Pricing</div><div class="h2" style="font-size:50px;margin-top:12px">Pay per video.<br>Start with 100 free credits.</div>
<p class="lede" style="font-size:17px;max-width:620px;margin-top:14px">You see the price before you create. A 10-second invitation costs 20 credits, so your welcome credits cover five.</p>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:28px">{tiles}<div style="border:1.5px dashed #E9C9DC;border-radius:22px;padding:18px;display:flex;flex-direction:column;justify-content:center;gap:10px">
<div class="chk">{icx("check", 16)}No subscription</div><div class="chk">{icx("check", 16)}Credits never expire</div><div class="chk">{icx("check", 16)}Failed videos refunded</div></div></div></div>
<div style="background:linear-gradient(165deg,#32113A,#5A1650);border-radius:30px;padding:28px;color:#fff;box-shadow:0 30px 70px rgba(50,17,58,.25);margin-top:34px">
<div style="display:flex;justify-content:space-between;align-items:center"><div class="hd" style="font-size:24px">Credit packs</div>
<span class="cur" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.15)"><span style="background:#fff;color:#32113A">₹</span><span style="color:rgba(255,255,255,.7)">$</span></span></div>
<div style="display:flex;align-items:center;gap:14px;margin-top:18px;background:rgba(242,185,75,.14);border:1px solid rgba(242,185,75,.35);border-radius:16px;padding:12px 14px">
{icx("gift", 22, "color:#F2B94B")}<div style="flex:1;font-size:14px"><b>100 credits free</b><div style="font-size:12.5px;color:rgba(255,255,255,.7)">when you sign up</div></div><span class="hd" style="font-size:22px;color:#F2B94B">₹0</span></div>
<div style="margin-top:10px">{packs}</div>
<div style="display:flex;gap:10px;margin-top:18px"><span style="flex:1;text-align:center;background:#F2B94B;color:#32113A;font-weight:700;border-radius:99px;padding:13px;font-size:14px">Start free</span><span style="flex:1;text-align:center;border:1px solid rgba(255,255,255,.3);border-radius:99px;padding:13px;font-size:14px;font-weight:600">See full pricing</span></div>
<div style="font-size:12.5px;color:rgba(255,255,255,.6);margin-top:14px;text-align:center">Out of credits? One free video a day, with a watermark.</div>
</div></div></div>'''


def home_b_phone():
    tiles = "".join(f'''<div style="background:#fff;border:1px solid var(--line);border-radius:16px;padding:11px 12px">
<div style="font-size:12px;font-weight:600;color:var(--ink)">{l}</div><div class="hd" style="font-size:21px;color:var(--ink);margin-top:3px">{c}<span style="font-family:IBM Plex Sans,Arial,sans-serif;font-size:10.5px;color:var(--mute);font-weight:500;margin-left:3px">credits</span></div></div>''' for l, s, c, _, _, i in COSTS[:3] + COSTS[4:])
    packs = "".join(f'<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid rgba(255,255,255,.12);font-size:12.5px"><span>{p[1]} · {p[2] + p[3]} credits</span><b>{p[4]}</b></div>' for p in PACKS)
    return f'''<div class="site" style="padding:16px 18px;overflow:hidden;flex:1;background:#FFF7FB">
<div class="eyebrow" style="font-size:10.5px">Pricing</div>
<div class="h2" style="font-size:28px;margin-top:6px">Pay per video. Start with 100 free credits.</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">{tiles}</div>
<div style="background:linear-gradient(165deg,#32113A,#5A1650);border-radius:20px;padding:14px 16px;color:#fff;margin-top:12px">
<div style="display:flex;justify-content:space-between;font-size:13px;padding-bottom:8px"><span>{icx("gift", 14, "color:#F2B94B;vertical-align:-2px")} <b>100 credits free</b></span><b style="color:#F2B94B">₹0</b></div>{packs}
<div style="text-align:center;background:#F2B94B;color:#32113A;font-weight:700;border-radius:99px;padding:10px;font-size:13px;margin-top:10px">Start free</div></div>
<div class="lnk" style="font-size:13px;margin-top:12px">See full pricing {icx("arrow", 14)}</div></div>'''


def board_home_b():
    body = head("Home section · Option B", "Cost first", "Answers “what does one video cost?” before anything else: five tiles in credits, with the packs and the welcome credits in a dark card beside them.", ["Price per video first", "Packs in one card", "Trust points"])
    frame = browser("invitavideos.com", section_frame(site_header("Home") + home_b_desktop())).replace('class="browser"', 'class="browser fit"', 1)
    body += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame}'
    body += f'<div>{phone(home_b_phone())}<div class="cap"><b>Phone</b>Tiles two by two, then the packs card.</div></div></div>'
    body += foot([("Matches how people think", "Visitors want to know what one invitation costs; packs come second."), ("Calmer on the page", "One dark card instead of four pack cards, so it sits well between the brighter sections."), ("Trade-off", "Bonus credits and the best-value pack get less attention than in Option A.")])
    return body


# ------------------------------------------------------------------ Pricing page
def pricing_page(usd=False):
    hero = f'''<div style="position:relative;overflow:hidden;padding:70px 70px 56px;text-align:center;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<div style="position:absolute;left:-80px;top:20px;width:320px;height:320px;border-radius:50%;background:rgba(246,182,212,.35);filter:blur(60px)"></div>
<div style="position:absolute;right:-60px;top:-30px;width:360px;height:360px;border-radius:50%;background:rgba(247,206,122,.3);filter:blur(60px)"></div>
<div style="position:relative"><span class="eyebrow" style="display:inline-flex;align-items:center;gap:8px;border:1px solid #E9C9DC;background:rgba(255,255,255,.8);border-radius:99px;padding:8px 16px;font-size:11.5px;letter-spacing:.16em">{icx("tag", 14)}Pricing</span>
<div class="h2" style="font-size:66px;margin-top:22px">Simple pricing, <span style="background:var(--grad);-webkit-background-clip:text;color:transparent">no subscription</span></div>
<p class="lede" style="font-size:19px;max-width:700px;margin:16px auto 0">Sign up and get 100 free credits. Pay only for the videos you make, and top up when you need more.</p>
<div style="margin-top:26px">{cur("usd" if usd else "inr")}</div>
<div style="display:flex;justify-content:center;gap:28px;margin-top:24px">{"".join(f'<span class="chk">{icx("check", 16)}{t}</span>' for t in ("100 credits free when you sign up", "Credits never expire", "1 free video a day, even with no credits"))}</div></div></div>'''

    steps = "".join(f'<div class="step"><div class="no">{n}</div><h4>{t}</h4><p>{d}</p></div>' for n, t, d in (
        (1, "Sign up, get 100 credits", "They’re added to your account straight away. No card needed."),
        (2, "Make your video", "Each video costs credits based on its length. You see the price before you create it."),
        (3, "Top up when you need to", "Buy a pack in ₹ or $. Bigger packs come with bonus credits.")))
    how = f'''<div style="padding:30px 70px 10px"><div class="eyebrow">How credits work</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:16px">{steps}</div></div>'''

    rows = "".join(f'''<tr><td><div style="display:flex;align-items:center;gap:12px"><div class="vi" style="background:{"#F3E8FB" if i == "spark" else "#FFF0F7"};color:{"#6012A8" if i == "spark" else "#C80A76"}">{icx(i, 18)}</div>
<div><b style="color:var(--ink)">{l}</b><div style="font-size:13px;color:var(--mute)">{s}</div></div></div></td><td class="n">{c}</td><td style="color:var(--mute)">about {u if usd else r}</td></tr>''' for l, s, c, r, u, i in COSTS)
    includes = "".join(f'<div class="chk">{icx("check", 16)}{t}</div>' for t in ("Your names, dates and venue", "Your photos (on photo templates)", "Music", "A link to share", "MP4 download for 10 days"))
    costs = f'''<div style="padding:46px 70px 10px;display:grid;grid-template-columns:1.55fr 1fr;gap:26px;align-items:start">
<div><div class="eyebrow">What a video costs</div><div class="h2" style="font-size:38px;margin-top:10px">Priced by length</div>
<div style="background:#fff;border:1px solid var(--line);border-radius:26px;padding:20px 6px 8px;margin-top:20px">
<table class="tbl"><tr><th>Video</th><th>Credits</th><th>Price</th></tr>{rows}</table></div>
<p style="font-size:13px;color:var(--mute);margin-top:12px;line-height:1.5">Price uses the Starter rate ({"$0.20" if usd else "₹10"} a credit). With bonus credits in Value and Pro, each video costs less. A few special templates have their own price, always shown before you create.</p></div>
<div style="margin-top:70px"><div style="background:#fff;border:1px solid var(--line);border-radius:26px;padding:24px">
<div class="hd" style="font-size:21px">Every video includes</div><div style="display:grid;gap:12px;margin-top:16px">{includes}</div></div>
<div style="background:#FFF6FB;border:1px solid #F4DCEA;border-radius:26px;padding:22px 24px;margin-top:16px">
<div class="hd" style="font-size:19px">Your 100 welcome credits make</div>
<div style="display:grid;gap:8px;margin-top:12px;font-size:14px;color:#4d3a4c">{"".join(f"<div>· {t}</div>" for t in ("5 videos of 10 seconds", "2 videos of 20 seconds (20 credits left)", "1 of 30 seconds and 2 of 10 seconds", "1 full AI video"))}</div></div></div></div>'''

    packs = f'''<div style="padding:50px 70px 10px"><div style="display:flex;justify-content:space-between;align-items:flex-end">
<div><div class="eyebrow">Credit packs</div><div class="h2" style="font-size:38px;margin-top:10px">Buy only what you need</div></div>{cur("usd" if usd else "inr")}</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:26px">{"".join(pack_card(p, usd=usd) for p in PACKS)}</div>
<div class="note" style="justify-content:center;margin-top:18px">{icx("shield", 16)}Secure checkout with Razorpay. Credits are added as soon as payment is confirmed.</div></div>'''

    daily = f'''<div style="padding:46px 70px 10px"><div style="display:grid;grid-template-columns:260px 1fr;gap:34px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:30px;padding:28px 34px">
<div class="wm" style="height:170px;font-size:34px">A &amp; R</div>
<div><div class="eyebrow">Out of credits?</div><div class="h2" style="font-size:34px;margin-top:8px">One free video a day</div>
<p class="lede" style="font-size:16px;margin-top:10px;max-width:640px">You can still make one video a day for free. It has a watermark. If you like it, remove the watermark later by paying that video’s usual credits, with nothing to fill in again.</p></div></div></div>'''

    qa = (("Do credits expire?", "No. Credits you get or buy stay in your account until you use them."),
          ("What happens if a video fails?", "The credits are returned to your account automatically."),
          ("Can I see the price before I create a video?", "Yes. It’s shown on the create button, and nothing is charged until you confirm."),
          ("Which currency will I pay in?", "Rupees in India and US dollars elsewhere. Credits work the same in both."),
          ("How do I pay?", "Through Razorpay’s secure checkout. UPI, cards and net banking are available in India."),
          ("How long can I download my video?", "The file is kept for 10 days after it’s made. Save it to keep it."))
    faq = f'''<div style="padding:50px 70px 10px;display:grid;grid-template-columns:.8fr 1.6fr;gap:40px">
<div><div class="eyebrow">Questions</div><div class="h2" style="font-size:38px;margin-top:10px">Good to know</div><p class="lede" style="font-size:15px;margin-top:10px">Something else? Write to info@invitavideos.com.</p></div>
<div class="faq">{"".join(f'<div><b>{q}<span style="color:#B41374">–</span></b><p>{a}</p></div>' if k < 2 else f'<div><b>{q}<span style="color:#B41374">+</span></b></div>' for k, (q, a) in enumerate(qa))}</div></div>'''

    cta = f'''<div style="padding:50px 70px 56px"><div style="border-radius:32px;background:linear-gradient(120deg,#32113A,#6A1458 60%,#8A1D4F);padding:44px 50px;display:flex;align-items:center;justify-content:space-between;color:#fff">
<div><div class="h2" style="font-size:40px;color:#fff">Make your first invitation free</div><p style="font-size:16px;color:rgba(255,255,255,.72);margin-top:8px">100 credits are waiting when you sign up.</p></div>
<div style="display:flex;gap:12px"><span style="background:#F2B94B;color:#32113A;font-weight:700;border-radius:99px;padding:14px 24px;font-size:15px">Create a video</span><span style="border:1px solid rgba(255,255,255,.35);border-radius:99px;padding:14px 22px;font-size:15px;font-weight:600">{icx("spark", 15, "vertical-align:-2px;margin-right:4px")}Create with AI</span></div></div></div>'''

    ftr = '<div class="ftr"><b>Invita Videos</b><span>Home · Pricing · About · Contact · Privacy</span></div>'
    return site_header() + hero + how + costs + packs + daily + faq + cta + ftr


def board_pricing_desktop():
    body = head("New page · /pricing", "Everything about pricing, on one page", "Hero with the three promises, how credits work, what each video costs, the packs, the free daily video, questions, and a closing call to action. Linked from the header, the home section and the create flow.", ["<b>₹</b> / <b>$</b> everywhere", "Prices from the server", "FAQ for search"])
    frame = browser("invitavideos.com/pricing", '<div class="site">' + pricing_page() + "</div>").replace('class="browser"', 'class="browser tall"', 1)
    body += f'<div style="width:1440px;margin:0 auto">{frame}</div>'
    body += foot([("Never out of date", "Video prices and packs load from the same endpoints the create flow uses, so an admin price change shows here straight away."), ("Shows the bonus", "Each pack shows its price per credit and what it makes, so Pro’s 20 bonus credits are easy to see."), ("Good for search", "The page has its own title, description and FAQ markup for questions like “invitation video price”.")])
    return body


def m_page():
    """A phone-sized version of the page, written separately (not a scaled desktop)."""
    s = {}
    s["hero"] = f'''<div style="padding:14px 18px;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<div style="display:flex;justify-content:space-between;align-items:center"><img src="{LOGO}" style="height:26px"><span style="font-size:12px;font-weight:600;background:var(--ink);color:#fff;border-radius:99px;padding:7px 12px">Create</span></div>
<div class="eyebrow" style="font-size:10px;margin-top:22px">Pricing</div>
<div class="h2" style="font-size:34px;margin-top:6px">Simple pricing, <span style="background:var(--grad);-webkit-background-clip:text;color:transparent">no subscription</span></div>
<p class="lede" style="font-size:13.5px;margin-top:10px">Sign up and get 100 free credits. Pay only for the videos you make.</p>
<div style="margin-top:14px;transform:scale(.9);transform-origin:left">{cur()}</div>
<div style="display:grid;gap:8px;margin-top:14px">{"".join(f'<span class="chk" style="font-size:13px">{icx("check", 15)}{t}</span>' for t in ("100 credits free when you sign up", "Credits never expire", "1 free video a day"))}</div>
<div class="eyebrow" style="font-size:10px;margin-top:24px">What a video costs</div>
<div style="background:#fff;border:1px solid var(--line);border-radius:18px;margin-top:10px">{"".join(f'<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;{"border-top:1px solid var(--line2)" if k else ""}"><div class="vi" style="width:30px;height:30px;border-radius:9px;background:{"#F3E8FB" if i == "spark" else "#FFF0F7"};color:{"#6012A8" if i == "spark" else "#C80A76"}">{icx(i, 15)}</div><div style="flex:1;font-size:13px"><b style="color:var(--ink)">{l}</b><div style="font-size:11px;color:var(--mute)">about {r}</div></div><b class="hd" style="font-size:18px;color:var(--ink)">{c}</b></div>' for k, (l, sub, c, r, u, i) in enumerate(COSTS))}</div></div>'''
    s["packs"] = f'''<div style="padding:14px 18px">
<div class="eyebrow" style="font-size:10px">Credit packs</div><div class="h2" style="font-size:26px;margin-top:5px">Buy only what you need</div>
{"".join(f'<div style="margin-top:{18 if p[7] else 12}px;transform:scale(1);">{pack_card(p, compact=True)}</div>' for p in PACKS[::-1])}</div>'''
    s["daily"] = f'''<div style="padding:14px 18px">
<div class="note" style="font-size:12px">{icx("shield", 14)}Secure checkout with Razorpay.</div>
<div style="background:#fff;border:1px solid var(--line);border-radius:22px;padding:16px;margin-top:14px">
<div class="wm" style="height:120px;font-size:26px">A &amp; R</div>
<div class="eyebrow" style="font-size:10px;margin-top:14px">Out of credits?</div><div class="h2" style="font-size:24px;margin-top:4px">One free video a day</div>
<p class="lede" style="font-size:13px;margin-top:8px">It has a watermark. Remove it later for that video’s usual credits.</p></div>
<div style="background:#FFF6FB;border:1px solid #F4DCEA;border-radius:22px;padding:16px;margin-top:12px">
<div class="hd" style="font-size:17px">Your 100 welcome credits make</div>
<div style="display:grid;gap:6px;margin-top:10px;font-size:13px;color:#4d3a4c"><div>· 5 videos of 10 seconds</div><div>· 2 videos of 20 seconds</div><div>· 1 full AI video</div></div></div></div>'''
    s["faq"] = f'''<div style="padding:14px 18px">
<div class="eyebrow" style="font-size:10px">Questions</div><div class="h2" style="font-size:26px;margin-top:5px">Good to know</div>
<div class="faq" style="margin-top:10px">{"".join(f'<div style="padding:12px 2px"><b style="font-size:13.5px">{q}<span style="color:#B41374">{"–" if k == 0 else "+"}</span></b>{f"<p style=font-size:12.5px>{a}</p>" if k == 0 else ""}</div>' for k, (q, a) in enumerate((("Do credits expire?", "No. Credits stay in your account until you use them."), ("What if a video fails?", ""), ("Can I see the price first?", ""), ("Which currency will I pay in?", ""), ("How do I pay?", ""))))}</div>
<div style="border-radius:22px;background:linear-gradient(120deg,#32113A,#6A1458);padding:18px;color:#fff;margin-top:16px">
<div class="h2" style="font-size:22px;color:#fff">Make your first invitation free</div><div style="text-align:center;background:#F2B94B;color:#32113A;font-weight:700;border-radius:99px;padding:11px;font-size:13px;margin-top:12px">Create a video</div></div></div>'''
    return s


def board_pricing_mobile():
    body = head("New page · /pricing on a phone", "Same page, one column", "Costs come straight after the hero, because that’s what people want to know first. Packs stack with Pro on top, then the free daily video, the welcome-credit examples and the questions.", ["Pro first on phones", "Tap to open answers", "Thumb-sized buttons"])
    s = m_page()
    caps = [("Top", "Hero, promises and what each video costs."), ("Packs", "Pro first, each with its bonus."), ("Free video", "The daily watermarked video, explained."), ("End", "Questions and the closing call to action.")]
    wrap = '<div style="flex:1;overflow:hidden">{}</div>'
    cells = "".join(f'<div>{phone(wrap.format(s[k]))}<div class="cap"><b>{t}</b>{d}</div></div>' for k, (t, d) in zip(("hero", "packs", "daily", "faq"), caps))
    body += f'<div style="display:flex;justify-content:space-between;gap:30px">{cells}</div>'
    body += foot([("Read in order", "Costs, then packs, then the safety net. Each screen answers the next question."), ("Prices in one currency", "Only the visitor’s currency shows on phones; the toggle at the top switches it."), ("Short answers", "The questions start closed except the first, to keep the page short.")])
    return body


def page(title, body, width=1800):
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{SITE_CSS}body{{width:{width}px}}</style></head><body>{body}</body></html>'


if __name__ == "__main__":
    for name, title, fn in (
        ("home-a-packs", "Home pricing A", board_home_a),
        ("home-b-costs", "Home pricing B", board_home_b),
        ("pricing-desktop", "Pricing page", board_pricing_desktop),
        ("pricing-mobile", "Pricing page mobile", board_pricing_mobile),
    ):
        (OUT / f"{name}.html").write_text(page(title, fn()))
    print("ok")
