"""Pricing page hero mockups. python3 build.py && ./render.sh

A  Packs in the hero       dark card with the welcome credits and the three packs beside the headline
B  What can I make?        pick 100 free / Value / Pro and see how many videos that buys
C  Free first              one big "100 free credits = 5 videos" card, costs and packs as a strip below

Numbers match the live credit model (see ../pricing-redesign/DRAFT.md).
"""
import importlib.util
from pathlib import Path

OUT = Path(__file__).parent
spec = importlib.util.spec_from_file_location("pb", OUT.parent / "pricing-redesign" / "build.py")
pb = importlib.util.module_from_spec(spec); spec.loader.exec_module(pb)
CSS, SITE_CSS, icx, cur, site_header, PACKS, COSTS = pb.CSS, pb.SITE_CSS, pb.icx, pb.cur, pb.site_header, pb.PACKS, pb.COSTS
browser, phone, head, foot = pb.browser, pb.phone, pb.head, pb.foot

EXTRA = """
.hero{position:relative;overflow:hidden;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)}
.blob{position:absolute;border-radius:50%;filter:blur(60px)}
.h1{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;letter-spacing:-.035em;line-height:1;color:var(--ink)}
.gt{background:var(--grad);-webkit-background-clip:text;color:transparent}
.cta{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:15px 26px;font-size:16px;font-weight:700;background:var(--grad);color:#fff;box-shadow:0 14px 30px rgba(200,10,118,.3)}
.cta2{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:14px 22px;font-size:15px;font-weight:600;border:1px solid #E9C9DC;background:#fff;color:var(--ink)}
.chip2{display:inline-flex;align-items:center;gap:8px;border:1px solid #E9C9DC;background:rgba(255,255,255,.85);border-radius:99px;padding:7px 14px;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:#85155F}
.sel{display:flex;gap:8px}
.sel div{flex:1;border:1.5px solid var(--line);border-radius:16px;padding:10px 12px;background:#fff}
.sel div.on{border-color:var(--mag);background:#FFF6FB;box-shadow:0 0 0 3px rgba(200,10,118,.08)}
.sel b{display:block;font-family:'Cabinet Grotesk',sans-serif;font-size:22px;color:var(--ink)}
.sel span{font-size:12px;color:var(--mute)}
.res{display:flex;align-items:center;gap:14px;padding:13px 0;border-top:1px solid var(--line2)}
.res .n{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:34px;color:var(--ink);width:44px;text-align:center;line-height:1}
.res .t{font-size:15px;color:var(--ink);font-weight:600}.res .t small{display:block;font-weight:400;font-size:12.5px;color:var(--mute);margin-top:1px}
.mini{width:30px;height:52px;border-radius:7px;background:linear-gradient(160deg,#F8C55B,#E2562A);display:inline-block;box-shadow:0 6px 14px rgba(226,86,42,.28);position:relative}
.mini:after{content:"";position:absolute;left:50%;top:6px;width:10px;height:2px;border-radius:2px;background:rgba(255,255,255,.7);transform:translateX(-50%)}
.tile{background:#fff;border:1px solid var(--line);border-radius:20px;padding:14px 16px}
.tile .a{font-size:13px;font-weight:600;color:var(--ink)}.tile .c{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:26px;color:var(--ink);margin-top:2px}
.tile .c small{font-family:'IBM Plex Sans',sans-serif;font-size:12px;color:var(--mute);font-weight:500;margin-left:4px}
"""
TRUST = ["Credits never expire", "No subscription", "1 free video a day, even with no credits"]
chk = lambda t, c="": f'<div class="chk" style="{c}">{icx("check", 16)}{t}</div>'  # noqa: E731
def row(items, gap=22): return f'<div style="display:flex;gap:{gap}px;flex-wrap:wrap">{"".join(chk(t) for t in items)}</div>'
def logo_hdr(): return site_header("Pricing")
def wrap(inner): return f'<div class="site">{logo_hdr()}{inner}</div>'
def frame(inner): return browser("invitavideos.com/pricing", wrap(inner)).replace('class="browser"', 'class="browser fit"', 1)
STRIP = '<div style="background:#fff;border-top:1px solid #EFDDE7;padding:18px 70px;display:flex;gap:26px;justify-content:center;font-size:13.5px;color:#5f5260"><b style="color:var(--ink)">How credits work</b><span>1. Sign up, get 100 credits</span><span>2. Make a video, see the price first</span><span>3. Top up when you need to</span></div>'

# ----------------------------------------------------------------- A
def a_desktop():
    packs = "".join(f'''<div style="display:flex;align-items:center;gap:14px;padding:13px 0;border-top:1px solid rgba(255,255,255,.12)">
<div style="flex:1"><div style="font-weight:600;color:#fff;font-size:15px">{p[1]}{' <span style="font-size:11px;background:#F2B94B;color:#32113A;border-radius:99px;padding:2px 8px;margin-left:6px;font-weight:700">Best value</span>' if p[7] else ""}</div>
<div style="font-size:13px;color:rgba(255,255,255,.65);margin-top:2px">{p[2] + p[3]} credits{f" · {p[3]} bonus" if p[3] else ""}</div></div>
<div class="hd" style="font-size:26px;color:#fff">{p[4]}</div></div>''' for p in PACKS)
    left = f'''<div><span class="chip2">{icx("tag", 14)}Pricing</span>
<div class="h1" style="font-size:68px;margin-top:22px">Simple pricing,<br><span class="gt">no subscription</span></div>
<p class="lede" style="font-size:19px;max-width:520px;margin-top:20px">Sign up and get 100 free credits. Pay only for the videos you make, and top up when you need more.</p>
<div style="display:flex;gap:12px;margin-top:30px"><span class="cta">Start free with 100 credits {icx("arrow", 17)}</span><span class="cta2">See what a video costs</span></div>
<div style="margin-top:28px">{row(TRUST, 20)}</div></div>'''
    card = f'''<div style="background:linear-gradient(165deg,#32113A,#5A1650);border-radius:30px;padding:28px;color:#fff;box-shadow:0 30px 70px rgba(50,17,58,.25)">
<div style="display:flex;justify-content:space-between;align-items:center"><div class="hd" style="font-size:24px">Credit packs</div>
<span class="cur" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.15)"><span style="background:#fff;color:#32113A">₹ India</span><span style="color:rgba(255,255,255,.7)">$ Other</span></span></div>
<div style="display:flex;align-items:center;gap:14px;margin-top:18px;background:rgba(242,185,75,.14);border:1px solid rgba(242,185,75,.35);border-radius:16px;padding:12px 14px">
{icx("gift", 22, "color:#F2B94B")}<div style="flex:1;font-size:14px"><b>100 credits free</b><div style="font-size:12.5px;color:rgba(255,255,255,.7)">when you sign up · makes 5 videos of 10 s</div></div><span class="hd" style="font-size:22px;color:#F2B94B">₹0</span></div>
<div style="margin-top:8px">{packs}</div>
<div style="font-size:12.5px;color:rgba(255,255,255,.6);margin-top:12px;text-align:center">Out of credits? One free video a day, with a watermark.</div></div>'''
    return f'''<div class="hero" style="padding:64px 70px 56px"><div class="blob" style="left:-80px;top:20px;width:320px;height:320px;background:rgba(246,182,212,.35)"></div><div class="blob" style="right:-60px;top:-30px;width:360px;height:360px;background:rgba(247,206,122,.3)"></div>
<div style="position:relative;display:grid;grid-template-columns:1.05fr .95fr;gap:50px;align-items:center">{left}{card}</div></div>{STRIP}'''

def a_phone():
    return f'''<div class="site" style="padding:16px 18px;flex:1;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<span class="chip2" style="font-size:10px;padding:5px 10px">Pricing</span>
<div class="h1" style="font-size:34px;margin-top:12px">Simple pricing, <span class="gt">no subscription</span></div>
<p class="lede" style="font-size:13.5px;margin-top:10px">Sign up and get 100 free credits. Pay only for the videos you make.</p>
<span class="cta" style="display:flex;justify-content:center;padding:13px;font-size:14.5px;margin-top:14px">Start free with 100 credits</span>
<div style="background:linear-gradient(165deg,#32113A,#5A1650);border-radius:22px;padding:14px 16px;color:#fff;margin-top:14px;font-size:13px">
<div style="display:flex;justify-content:space-between;padding-bottom:8px"><b style="color:#F2B94B">100 credits free</b><b style="color:#F2B94B">₹0</b></div>
{"".join(f'<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid rgba(255,255,255,.12)"><span>{p[1]} · {p[2] + p[3]} credits</span><b>{p[4]}</b></div>' for p in PACKS)}</div></div>'''

def board_a():
    b = head("Pricing hero · Concept A", "Packs in the hero", "The prices are on screen before any scrolling. Headline and button on the left, a dark card with the welcome credits and the three packs on the right.", ["Prices above the fold", "Single start button", "Matches the home pricing section"])
    b += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame(a_desktop())}<div class="col">{phone(a_phone())}<div class="cap"><b>Phone</b>Button first, then the packs card.</div></div></div>'
    b += foot([("Why it should help", "Visitors come to this page to see prices. Showing them straight away removes a scroll and a decision."), ("Trade-off", "The page repeats the packs lower down, so the card needs the same data and the same currency switch."), ("Build cost", "Low: the packs data and the switch already exist on the page.")])
    return b

# ----------------------------------------------------------------- B
def b_desktop():
    left = f'''<div><span class="chip2">{icx("tag", 14)}Pricing</span>
<div class="h1" style="font-size:64px;margin-top:22px">Pay per video.<br><span class="gt">Start with 100 free.</span></div>
<p class="lede" style="font-size:19px;max-width:500px;margin-top:20px">No subscription and credits never expire. A 10-second video costs 20 credits, and you see the price before you create it.</p>
<div style="display:flex;gap:12px;margin-top:30px"><span class="cta">Start free {icx("arrow", 17)}</span><span class="cta2">Buy credits</span></div>
<div style="margin-top:26px">{cur("inr")}</div></div>'''
    card = f'''<div style="background:#fff;border:1px solid var(--line);border-radius:30px;padding:26px;box-shadow:0 28px 70px rgba(67,26,53,.12)">
<div class="hd" style="font-size:23px">What can I make?</div><div style="font-size:14px;color:var(--mute);margin:4px 0 14px">Pick a starting point</div>
<div class="sel"><div class="on"><b>100</b><span>Free on sign up</span></div><div><b>55</b><span>Value · ₹500</span></div><div><b>120</b><span>Pro · ₹1,000</span></div></div>
<div style="margin-top:14px">
<div class="res"><span class="n">5</span><span class="t">videos of 10 seconds<small>20 credits each</small></span></div>
<div class="res"><span class="n">2</span><span class="t">videos of 20 seconds<small>40 credits each · 20 credits left</small></span></div>
<div class="res"><span class="n">1</span><span class="t">video of 30 seconds, plus 2 of 10<small>60 credits</small></span></div>
<div class="res"><span class="n">1</span><span class="t">full AI video<small>100 credits</small></span></div></div>
<div style="font-size:12.5px;color:var(--mute);margin-top:6px;text-align:center">Choose one kind of video; the options above are alternatives, not a combined total.</div></div>'''
    return f'''<div class="hero" style="padding:60px 70px 50px"><div class="blob" style="left:-80px;top:40px;width:320px;height:320px;background:rgba(199,163,240,.3)"></div><div class="blob" style="right:-40px;top:-30px;width:360px;height:360px;background:rgba(246,182,212,.4)"></div>
<div style="position:relative;display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center">{left}{card}</div></div>{STRIP}'''

def b_phone():
    return f'''<div class="site" style="padding:16px 18px;flex:1;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<div class="h1" style="font-size:31px">Pay per video. <span class="gt">Start with 100 free.</span></div>
<p class="lede" style="font-size:13px;margin-top:8px">No subscription. Credits never expire.</p>
<span class="cta" style="display:flex;justify-content:center;padding:12px;font-size:14px;margin-top:12px">Start free</span>
<div style="background:#fff;border:1px solid var(--line);border-radius:20px;padding:14px;margin-top:14px">
<div class="hd" style="font-size:17px">What can I make?</div>
<div class="sel" style="margin-top:10px"><div class="on" style="padding:7px 8px"><b style="font-size:17px">100</b><span style="font-size:10px">Free</span></div><div style="padding:7px 8px"><b style="font-size:17px">55</b><span style="font-size:10px">₹500</span></div><div style="padding:7px 8px"><b style="font-size:17px">120</b><span style="font-size:10px">₹1,000</span></div></div>
<div class="res" style="padding:9px 0"><span class="n" style="font-size:26px;width:34px">5</span><span class="t" style="font-size:13px">videos of 10 s<small>20 credits each</small></span></div>
<div class="res" style="padding:9px 0"><span class="n" style="font-size:26px;width:34px">2</span><span class="t" style="font-size:13px">videos of 20 s<small>40 credits each</small></span></div></div></div>'''

def board_b():
    b = head("Pricing hero · Concept B", "What can I make?", "Answers “what do I actually get?” instead of listing prices. Visitors tap 100 free, Value or Pro and see how many videos each buys.", ["Interactive", "Shows value, not just price", "Currency switch kept"])
    b += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame(b_desktop())}<div class="col">{phone(b_phone())}<div class="cap"><b>Phone</b>The selector sits under the headline and button.</div></div></div>'
    b += foot([("Why it should help", "People can’t picture what 55 or 120 credits means; this turns credits into videos."), ("Trade-off", "A little interactive logic, and the numbers must stay tied to the live prices so they never go stale."), ("Build cost", "Medium: the page already computes the welcome example; extend it to the packs.")])
    return b

# ----------------------------------------------------------------- C
def c_desktop():
    tiles = "".join(f'<div class="tile"><div class="a">{l}</div><div class="c">{c}<small>credits</small></div></div>' for l, s, c, r, u, i in COSTS[:3])
    packs = "".join(f'<div class="tile" style="display:flex;justify-content:space-between;align-items:center"><span class="a">{p[1]} · {p[2] + p[3]} credits</span><span class="hd" style="font-size:20px">{p[4]}</span></div>' for p in PACKS)
    return f'''<div class="hero" style="padding:58px 70px 0;text-align:center"><div class="blob" style="left:-80px;top:20px;width:320px;height:320px;background:rgba(246,182,212,.35)"></div><div class="blob" style="right:-60px;top:-30px;width:360px;height:360px;background:rgba(247,206,122,.3)"></div>
<div style="position:relative"><span class="chip2">{icx("tag", 14)}Pricing</span>
<div class="h1" style="font-size:66px;margin-top:20px">Your first videos are <span class="gt">on us</span></div>
<p class="lede" style="font-size:19px;max-width:640px;margin:16px auto 0">Sign up and get 100 free credits. After that you pay only for the videos you make. No subscription.</p>
<div style="display:flex;justify-content:center;align-items:center;gap:28px;margin:30px auto 0;background:#fff;border:1px solid var(--line);border-radius:30px;padding:22px 34px;width:max-content;box-shadow:0 24px 60px rgba(200,10,118,.12)">
<div style="text-align:left"><div class="hd" style="font-size:52px;line-height:1"><span class="gt">100</span> <span style="font-size:22px;color:var(--ink)">free credits</span></div><div style="font-size:14px;color:var(--mute);margin-top:6px">= 5 videos of 10 seconds, no watermark</div></div>
<div style="display:flex;gap:7px;align-items:flex-end"><span class="mini"></span><span class="mini"></span><span class="mini"></span><span class="mini"></span><span class="mini"></span></div>
<span class="cta">Start free {icx("arrow", 17)}</span></div>
<div style="margin-top:22px;display:flex;justify-content:center">{row(TRUST, 26)}</div></div>
<div style="position:relative;margin:38px -70px 0;background:#fff;border-top:1px solid #EFDDE7;padding:26px 70px 30px;text-align:left">
<div style="display:grid;grid-template-columns:1.25fr 1fr;gap:30px;align-items:start"><div><div class="eyebrow" style="margin-bottom:10px">What a video costs</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">{tiles}</div></div>
<div><div class="eyebrow" style="margin-bottom:10px">Top up when you need to · from ₹100</div><div style="display:grid;gap:8px">{packs}</div></div></div></div></div>'''

def c_phone():
    return f'''<div class="site" style="padding:16px 18px;flex:1;background:linear-gradient(180deg,#FFF6FB,#FFFDF9);text-align:center">
<span class="chip2" style="font-size:10px;padding:5px 10px">Pricing</span>
<div class="h1" style="font-size:34px;margin-top:12px">Your first videos are <span class="gt">on us</span></div>
<div style="background:#fff;border:1px solid var(--line);border-radius:22px;padding:16px;margin-top:14px;box-shadow:0 18px 40px rgba(200,10,118,.12)">
<div class="hd" style="font-size:40px;line-height:1"><span class="gt">100</span></div><div style="font-size:14px;font-weight:600;color:var(--ink);margin-top:2px">free credits</div>
<div style="display:flex;gap:6px;justify-content:center;margin:12px 0"><span class="mini" style="width:22px;height:38px"></span><span class="mini" style="width:22px;height:38px"></span><span class="mini" style="width:22px;height:38px"></span><span class="mini" style="width:22px;height:38px"></span><span class="mini" style="width:22px;height:38px"></span></div>
<div style="font-size:12.5px;color:var(--mute)">= 5 videos of 10 seconds</div>
<span class="cta" style="display:flex;justify-content:center;padding:12px;font-size:14px;margin-top:12px">Start free</span></div>
<div style="font-size:12px;color:#5f5260;margin-top:10px">Credits never expire · No subscription</div></div>'''

def board_c():
    b = head("Pricing hero · Concept C", "Free first", "Leads with the offer: 100 free credits shown as five little videos. The cost table and the packs sit in a strip at the bottom of the hero.", ["One big offer", "Costs and packs under it", "Simplest copy"])
    b += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame(c_desktop())}<div class="col">{phone(c_phone())}<div class="cap"><b>Phone</b>The offer card is the whole first screen.</div></div></div>'
    b += foot([("Why it should help", "Best for first-time visitors: the benefit is clear in a second, and the paid prices are still in view."), ("Trade-off", "Returning buyers see the packs lower down than in A, and the hero is taller."), ("Build cost", "Low: mostly layout, uses data the page already has.")])
    return b

def page(title, body):
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{SITE_CSS}{EXTRA}</style></head><body>{body}</body></html>'

if __name__ == "__main__":
    for n, f in (("hero-a-packs", board_a), ("hero-b-calculator", board_b), ("hero-c-free-first", board_c)):
        (OUT / f"{n}.html").write_text(page(n, f())); print("wrote", n)
