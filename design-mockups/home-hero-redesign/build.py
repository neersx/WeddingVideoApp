"""Home page hero mockups, rendered to PNG with headless Chrome.

    python3 build.py && ./render.sh

hero-a-template-fan    Split hero, one primary button, three real templates fanned out, event tabs
hero-b-try-it          Split hero with a two-field form; the phone shows the typed names live
hero-c-reel-wall       Dark, full-width wall of template previews behind a centred headline

Each board shows the desktop hero in a browser and the first screen on a phone.
Copy is draft; numbers match the live credit model (100 welcome credits, credits never expire).
"""
import sys
from pathlib import Path

OUT = Path(__file__).parent
sys.path.insert(0, str(OUT.parent / "admin-portal-redesign"))
from build import CSS, browser, foot, head, ic, phone  # noqa: E402

LOGO = "../../frontend/public/images/ivlogo-header.webp"
PV = "../../frontend/public/previews/"
IMG = {
    "royal-blush": PV + "dreamwedds-royal-blush.0bf2bb12.webp",
    "marigold": PV + "marigold.b9363516.webp",
    "royal-palace": PV + "royal-palace.35802460.webp",
    "ring-reveal": PV + "ring-reveal.e277e4c7.webp",
    "velvet-ring": PV + "velvet-ring.804c45f8.webp",
    "engagement-glow": PV + "engagement-glow.9bc09134.webp",
    "moonlit-garden": PV + "moonlit-garden.d50baeee.webp",
    "emerald-nikah": PV + "dreamwedds-emerald-nikah.707c77ae.webp",
    "golden-hour": PV + "golden-hour.08d7a598.webp",
    "birthday-era": PV + "birthday-era-v1.065f0232.webp",
    "confetti-pop": PV + "confetti-pop.118a4889.webp",
    "royal-scroll": PV + "royal-scroll.02050cf5.webp",
    "circle-the-date": PV + "circle-the-date.a71376a6.webp",
    "boarding-pass": PV + "boarding-pass.48a3954f.webp",
    "midnight": PV + "midnight.35c4a40a.webp",
    "heartbeat": PV + "heartbeat.ffda1013.webp",
}

EXTRA = """
.app>.site{display:block;flex:1;min-width:0}
.browser.fit{height:auto}
.site{background:#FFFDF9;font-family:'IBM Plex Sans',sans-serif;color:#281E28;position:relative;overflow:hidden}
.sh{display:flex;align-items:center;gap:22px;padding:12px 40px;border-bottom:1px solid rgba(0,0,0,.05);background:rgba(255,253,249,.92);position:relative;z-index:3}
.sh img{height:40px}
.sh nav{display:flex;gap:4px;margin-left:auto;margin-right:auto}
.sh nav a{font-size:14px;font-weight:500;color:#5B4559;padding:8px 13px;border-radius:99px}
.sh nav a.on{background:#F3E8F5;color:var(--ink);font-weight:600}
.sh .in{font-size:14px;font-weight:600;border:1px solid #EBD3E0;border-radius:99px;padding:9px 16px;background:#fff;color:var(--ink)}
.sh .cv{font-size:14px;font-weight:600;border-radius:99px;padding:10px 17px;background:var(--ink);color:#fff;display:flex;align-items:center;gap:6px}
.sh.dark{background:rgba(26,8,30,.55);border-color:rgba(255,255,255,.08)}
.sh.dark nav a{color:rgba(255,255,255,.75)}.sh.dark nav a.on{background:rgba(255,255,255,.12);color:#fff}
.sh.dark img{background:#fff;border-radius:12px;padding:3px 8px}
.sh.dark .in{background:transparent;border-color:rgba(255,255,255,.3);color:#fff}
.sh.dark .cv{background:#F2B94B;color:#32113A}
.h1{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;letter-spacing:-.04em;line-height:.98;color:var(--ink)}
.gt{background:var(--grad);-webkit-background-clip:text;color:transparent}
.lede{color:#5f5260;line-height:1.6}
.eb{display:inline-flex;align-items:center;gap:8px;border:1px solid #E9C9DC;background:rgba(255,255,255,.85);border-radius:99px;padding:7px 14px;font-size:11.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:#85155F}
.cta{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:16px 26px;font-size:16px;font-weight:700;background:var(--grad);color:#fff;box-shadow:0 14px 30px rgba(200,10,118,.3)}
.cta2{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:15px 22px;font-size:15px;font-weight:600;border:1px solid #E9C9DC;background:#fff;color:var(--ink)}
.trust{display:flex;flex-wrap:wrap;gap:10px 22px;font-size:13.5px;color:#5f5260}
.trust span{display:inline-flex;align-items:center;gap:7px}.trust .i{color:#B41374}
.tabs{display:inline-flex;background:#fff;border:1px solid var(--line);border-radius:99px;padding:4px;gap:2px}
.tabs span{white-space:nowrap;font-size:13px;font-weight:600;padding:8px 15px;border-radius:99px;color:#6B5A69}
.tabs span.on{background:var(--ink);color:#fff}
.ph{border-radius:30px;background:#fff;padding:7px;box-shadow:0 30px 70px rgba(67,26,53,.25);position:absolute}
.ph img{display:block;width:100%;border-radius:24px;aspect-ratio:9/16;object-fit:cover}
.lbl2{position:absolute;left:50%;bottom:-16px;transform:translateX(-50%);background:#fff;border:1px solid var(--line);border-radius:99px;padding:6px 13px;font-size:12.5px;font-weight:600;color:var(--ink);white-space:nowrap;box-shadow:0 8px 20px rgba(67,26,53,.12)}
.float{position:absolute;display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.95);border:1px solid #fff;border-radius:16px;padding:10px 14px;box-shadow:0 16px 40px rgba(67,26,53,.16);z-index:4}
.float .ico{width:34px;height:34px;border-radius:11px;display:grid;place-items:center}
.float b{display:block;font-size:13.5px;color:var(--ink)}.float small{font-size:11px;color:var(--mute)}
.blob{position:absolute;border-radius:50%;filter:blur(60px)}
.field{background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px 14px}
.field small{display:block;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:600;color:var(--mute)}
.field div{font-size:16px;font-weight:500;color:var(--ink);margin-top:3px}
.field.focus{border-color:var(--mag);box-shadow:0 0 0 4px rgba(200,10,118,.1)}
.caret{display:inline-block;width:2px;height:18px;background:var(--mag);vertical-align:-3px;margin-left:1px}
.poster{border-radius:18px;overflow:hidden;flex:none;box-shadow:0 18px 40px rgba(0,0,0,.35)}
.poster img{display:block;width:100%;aspect-ratio:9/16;object-fit:cover}
.why{position:absolute;right:16px;top:16px;background:#32113A;color:#fff;font-size:11px;font-weight:600;border-radius:99px;padding:4px 10px}
"""

CHECK = lambda t: f'<span>{ic("check", 15)}{t}</span>'  # noqa: E731
TRUST = ["100 free credits", "No watermark with credits", "WhatsApp-ready MP4", "Credits never expire"]


def header(dark=False):
    nav = "".join(f'<a class="{"on" if n == "Home" else ""}">{n}</a>' for n in ("Home", "Templates", "Pricing", "About"))
    return f'<div class="sh{" dark" if dark else ""}"><img src="{LOGO}" alt=""><nav>{nav}</nav><span class="in">Sign in</span><span class="cv">Create Video {ic("arrow", 15)}</span></div>'


def mhead(dark=False):
    bg = "rgba(26,8,30,.6)" if dark else "rgba(255,253,249,.95)"
    btn = "background:#F2B94B;color:#32113A" if dark else "background:var(--ink);color:#fff"
    mc = "#fff" if dark else "var(--ink)"
    return f'''<div style="display:flex;align-items:center;gap:10px;padding:8px 14px;background:{bg};position:relative;z-index:3">
<img src="{LOGO}" style="height:30px;{"filter:brightness(1.6)" if dark else ""}"><span style="margin-left:auto;font-size:12px;font-weight:600;border-radius:99px;padding:7px 12px;{btn}">Create</span>
<span style="color:{mc}">{ic("menu", 20)}</span></div>'''


def phone_card(key, w, style, label=None, rot=0):
    lb = f'<span class="lbl2">{label}</span>' if label else ""
    return f'<div class="ph" style="width:{w}px;transform:rotate({rot}deg);{style}"><img src="{IMG[key]}">{lb}</div>'


# ------------------------------------------------------------------ A: template fan
def a_desktop():
    left = f'''<div style="position:relative;z-index:2;padding-top:14px">
<span class="eb">{ic("spark", 14)}Wedding · Engagement · Birthday</span>
<div class="h1" style="font-size:66px;margin-top:22px">Make a video invitation<br><span class="gt">in minutes</span></div>
<p class="lede" style="font-size:18px;max-width:520px;margin-top:20px">Pick a design, add your names, date and photos, and get a vertical MP4 to send on WhatsApp. No editing needed.</p>
<div style="display:flex;gap:12px;margin-top:30px;align-items:center"><span class="cta">Create my invitation, free {ic("arrow", 17)}</span><span class="cta2">{ic("play", 15)}Browse templates</span></div>
<div class="trust" style="margin-top:26px;max-width:540px">{"".join(CHECK(t) for t in TRUST)}</div>
<div style="display:flex;align-items:center;gap:10px;margin-top:30px;font-size:13.5px;color:#5f5260">
<span style="width:34px;height:34px;border-radius:11px;background:#F3E8FB;color:#6012A8;display:grid;place-items:center">{ic("spark", 17)}</span>
<span>Short on time? <b style="color:#85155F;text-decoration:underline;text-underline-offset:3px">Let AI write and design it</b></span></div></div>'''
    right = f'''<div style="position:relative;height:620px">
<div style="position:absolute;top:0;left:50%;transform:translateX(-50%);z-index:5"><span class="tabs"><span class="on">Wedding</span><span>Engagement</span><span>Birthday</span><span>Save the date</span></span></div>
{phone_card("marigold", 210, "left:0;top:110px;z-index:1", None, -8)}
{phone_card("royal-palace", 210, "right:0;top:110px;z-index:1", None, 8)}
{phone_card("royal-blush", 260, "left:50%;margin-left:-130px;top:66px;z-index:3", "Royal Blush · playing")}
<div class="float" style="left:-6px;bottom:44px"><span class="ico" style="background:#FFF0F7;color:#C80A76">{ic("clock", 17)}</span><span><b>Ready in minutes</b><small>You only fill in details</small></span></div>
<div class="float" style="right:-4px;top:82px"><span class="ico" style="background:#FBF0DC;color:#C98A12">{ic("music", 17)}</span><span><b>Music included</b><small>Or add your own song</small></span></div></div>'''
    return f'''<div class="site" style="padding:0 0 46px;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">{header()}
<div class="blob" style="left:-90px;top:120px;width:340px;height:340px;background:rgba(246,182,212,.4)"></div>
<div class="blob" style="right:-60px;top:40px;width:380px;height:380px;background:rgba(247,206,122,.32)"></div>
<div style="display:grid;grid-template-columns:1.02fr .98fr;gap:30px;padding:44px 70px 0;align-items:center">{left}{right}</div></div>'''


def a_phone():
    return f'''{mhead()}<div class="site" style="flex:1;padding:14px 18px;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<div class="h1" style="font-size:36px;text-align:center">Make a video invitation <span class="gt">in minutes</span></div>
<p class="lede" style="font-size:14px;text-align:center;margin-top:10px">Pick a design, add your details, send it on WhatsApp.</p>
<div style="display:flex;justify-content:center;margin-top:12px"><span class="tabs" style="transform:scale(.86)"><span class="on">Wedding</span><span>Engagement</span><span>Birthday</span></span></div>
<div style="position:relative;height:300px;margin-top:4px">
{phone_card("marigold", 124, "left:6px;top:34px;z-index:1;padding:5px;border-radius:20px", None, -7)}
{phone_card("royal-palace", 124, "right:6px;top:34px;z-index:1;padding:5px;border-radius:20px", None, 7)}
{phone_card("royal-blush", 152, "left:50%;margin-left:-76px;top:8px;z-index:3;padding:5px;border-radius:22px", None)}</div>
<span class="cta" style="display:flex;justify-content:center;padding:14px;font-size:15px;margin-top:6px">Create my invitation, free {ic("arrow", 16)}</span>
<div style="text-align:center;font-size:12px;color:#5f5260;margin-top:10px">100 free credits · No watermark · Never expire</div></div>'''


def board_a():
    body = head("Home hero · Concept A", "Template fan", "Shows three real designs instead of one reel, with one clear button. Event tabs swap the three designs, so visitors see their own occasion straight away.", ["One primary button", "Real templates", "Event tabs", "Trust row"])
    frame = browser("invitavideos.com", a_desktop()).replace('class="browser"', 'class="browser fit"', 1)
    body += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame}<div class="col">{phone(a_phone())}<div class="cap"><b>Phone, first screen</b>Header shrinks to one row, so the designs and the button fit above the fold.</div></div></div>'
    body += foot([("Why it should help", "Today the three event buttons look equal and there's no main action. One gradient button plus “Browse templates” gives a clear first step."), ("Low build cost", "Uses the preview images we already ship; tabs only swap three image sources. The centre one can play its webm."), ("Trade-off", "Loses the single showcase reel and its sound button. The reel can move to the “How it works” section.")])
    return body


# ------------------------------------------------------------------ B: try it
def b_desktop():
    form = f'''<div style="background:#fff;border:1px solid var(--line);border-radius:26px;padding:20px;box-shadow:0 24px 60px rgba(67,26,53,.1);max-width:540px;margin-top:28px">
<div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:14px;font-weight:600;color:var(--ink)">Try it with your names</span><span class="tabs" style="transform:scale(.92);transform-origin:right"><span class="on">Wedding</span><span>Engagement</span><span>Birthday</span></span></div>
<div style="display:grid;grid-template-columns:1.4fr 1fr;gap:10px;margin-top:14px">
<div class="field focus"><small>Your names</small><div>Aarav &amp; Meera<span class="caret"></span></div></div>
<div class="field"><small>Date</small><div>14 Feb 2027</div></div></div>
<span class="cta" style="display:flex;justify-content:center;margin-top:14px">Make my invitation {ic("arrow", 17)}</span>
<div style="text-align:center;font-size:12.5px;color:var(--mute);margin-top:10px">Free to start with 100 credits. You'll pick the design next.</div></div>'''
    left = f'''<div style="position:relative;z-index:2">
<span class="eb">{ic("spark", 14)}No editing needed</span>
<div class="h1" style="font-size:62px;margin-top:20px">Make a video invitation<br><span class="gt">in minutes</span></div>
<p class="lede" style="font-size:17.5px;max-width:520px;margin-top:16px">Type your names and see them on a real invitation. Add photos, venue and music next, then send the MP4 on WhatsApp.</p>{form}
<div class="trust" style="margin-top:20px">{"".join(CHECK(t) for t in TRUST[1:])}</div></div>'''
    names = '''<div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(180deg,rgba(236,216,222,0),#ECD8DE 28%)"></div>
<div style="position:absolute;left:0;right:0;bottom:6%;text-align:center;color:#5A2340;font-family:'Cormorant Garamond',serif">
<div style="font-size:33px;font-weight:600;line-height:1">Aarav &amp; Meera</div>
<div style="font-size:11px;letter-spacing:.28em;text-transform:uppercase;font-family:'IBM Plex Sans';font-weight:600;margin-top:10px">14 February 2027</div></div>'''
    right = f'''<div style="position:relative;height:640px;display:flex;justify-content:center">
<div style="position:absolute;top:30px;width:330px;height:590px;border-radius:40px;transform:rotate(4deg);background:linear-gradient(135deg,rgba(122,26,181,.2),rgba(236,38,125,.18),rgba(246,176,0,.26))"></div>
<div class="ph" style="width:318px;top:16px;left:50%;margin-left:-159px;border-radius:36px;padding:9px">
<div style="position:relative;border-radius:28px;overflow:hidden"><img src="{IMG["royal-blush"]}" style="border-radius:0">{names}</div></div>
<div class="float" style="left:10px;top:120px"><span class="ico" style="background:#E5F5EE;color:#12805C">{ic("eye", 17)}</span><span><b>Live preview</b><small>Updates as you type</small></span></div>
<div class="float" style="right:6px;bottom:250px"><span class="ico" style="background:#FFF0F7;color:#C80A76">{ic("image", 17)}</span><span><b>Add up to 4 photos</b><small>On photo templates</small></span></div>
<div style="position:absolute;bottom:-4px;display:flex;gap:8px">{"".join(f'<span style="width:44px;height:78px;border-radius:9px;overflow:hidden;border:2px solid {"#C80A76" if k == "royal-blush" else "#fff"};box-shadow:0 6px 14px rgba(0,0,0,.12)"><img src="{IMG[k]}" style="width:100%;height:100%;object-fit:cover"></span>' for k in ("royal-blush", "marigold", "royal-palace", "moonlit-garden", "emerald-nikah"))}</div></div>'''
    return f'''<div class="site" style="padding:0 0 40px;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">{header()}
<div class="blob" style="left:-90px;top:200px;width:340px;height:340px;background:rgba(199,163,240,.35)"></div>
<div class="blob" style="right:-40px;top:60px;width:380px;height:380px;background:rgba(246,182,212,.4)"></div>
<div style="display:grid;grid-template-columns:1.05fr .95fr;gap:30px;padding:40px 70px 0;align-items:center">{left}{right}</div></div>'''


def b_phone():
    return f'''{mhead()}<div class="site" style="flex:1;padding:12px 18px;background:linear-gradient(180deg,#FFF6FB,#FFFDF9)">
<div class="h1" style="font-size:32px;text-align:center">Make a video invitation <span class="gt">in minutes</span></div>
<div style="position:relative;margin:12px auto 0;width:150px;border-radius:20px;overflow:hidden;box-shadow:0 18px 40px rgba(67,26,53,.25);border:5px solid #fff">
<img src="{IMG["royal-blush"]}" style="display:block;width:100%;aspect-ratio:9/16;object-fit:cover">
<div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(180deg,rgba(236,216,222,0),#ECD8DE 28%)"></div>
<div style="position:absolute;left:0;right:0;bottom:7%;text-align:center;color:#5A2340;font-family:'Cormorant Garamond',serif;font-size:19px;font-weight:600">Aarav &amp; Meera<div style="font-family:'IBM Plex Sans';font-size:7px;letter-spacing:.24em;margin-top:4px">14 FEBRUARY 2027</div></div></div>
<div class="field focus" style="margin-top:14px;padding:8px 12px"><small>Your names</small><div style="font-size:14px">Aarav &amp; Meera<span class="caret" style="height:14px"></span></div></div>
<span class="cta" style="display:flex;justify-content:center;padding:13px;font-size:15px;margin-top:10px">Make my invitation {ic("arrow", 16)}</span>
<div style="text-align:center;font-size:11.5px;color:#5f5260;margin-top:8px">Free to start · 100 credits · No watermark</div></div>'''


def board_b():
    body = head("Home hero · Concept B", "Try it with your names", "The hero becomes the first step of making a video. Visitors type their names, see them on a real design, and carry them into the create flow.", ["Interactive", "Live preview", "Prefills create flow", "Design strip"])
    frame = browser("invitavideos.com", b_desktop()).replace('class="browser"', 'class="browser fit"', 1)
    body += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame}<div class="col">{phone(b_phone())}<div class="cap"><b>Phone, first screen</b>Preview on top, one field and the button below it.</div></div></div>'
    body += foot([("Why it should help", "Typing a name is a small commitment that makes the next step feel personal; the names are already filled in on the create page."), ("Build cost", "Medium: the create page needs to read names, date and event from the link, and the hero needs a text overlay on the poster."), ("Trade-off", "The overlay is an approximation of the real template text, so it must stay close to what the video will show.")])
    return body


# ------------------------------------------------------------------ C: reel wall
WALL = [
    ["marigold", "ring-reveal", "royal-palace", "birthday-era", "moonlit-garden", "velvet-ring", "circle-the-date", "royal-scroll"],
    ["engagement-glow", "royal-blush", "confetti-pop", "emerald-nikah", "golden-hour", "boarding-pass", "midnight", "heartbeat"],
]


def wall(w, gap, offset):
    rows = ""
    for i, row in enumerate(WALL):
        cards = "".join(f'<div class="poster" style="width:{w}px"><img src="{IMG[k]}"></div>' for k in row)
        rows += f'<div style="display:flex;gap:{gap}px;margin-left:{offset if i else -offset * 0.4}px;margin-top:{gap}px">{cards}</div>'
    return rows


def c_desktop():
    return f'''<div class="site" style="background:#1A081E;padding-bottom:0">
<div style="position:absolute;inset:0;transform:rotate(-8deg) scale(1.25);transform-origin:center;opacity:.55">{wall(190, 20, -60)}</div>
<div style="position:absolute;inset:0;background:radial-gradient(ellipse 60% 62% at 50% 50%,rgba(26,8,30,.96),rgba(26,8,30,.72) 60%,rgba(26,8,30,.35))"></div>
{header(dark=True)}
<div style="position:relative;z-index:2;text-align:center;padding:86px 70px 0">
<span class="eb" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.2);color:#F2B94B">{ic("spark", 14)}Designs for weddings, engagements and birthdays</span>
<div class="h1" style="font-size:76px;color:#fff;margin-top:26px">Make a video invitation<br><span style="background:linear-gradient(90deg,#F7A8D0,#F2B94B);-webkit-background-clip:text;color:transparent">they'll watch twice</span></div>
<p style="font-size:19px;line-height:1.6;color:rgba(255,255,255,.75);max-width:640px;margin:20px auto 0">Choose a design, add your names, date and photos, and send a vertical MP4 on WhatsApp in minutes.</p>
<div style="display:flex;justify-content:center;gap:12px;margin-top:32px"><span class="cta" style="background:#F2B94B;color:#32113A;box-shadow:0 14px 34px rgba(242,185,75,.35)">Start free with 100 credits {ic("arrow", 17)}</span>
<span class="cta2" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.25);color:#fff">{ic("play", 15)}Watch a sample</span></div>
<div style="display:flex;justify-content:center;gap:10px;margin-top:26px">{"".join(f'<span style="font-size:13.5px;font-weight:600;color:#fff;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);border-radius:99px;padding:9px 16px">{e} {ic("arrow", 13)}</span>' for e in ("Wedding", "Engagement", "Birthday", "Save the date", "Make it with AI"))}</div>
</div>
<div style="position:relative;z-index:2;margin:70px 70px 0;display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid rgba(255,255,255,.12)">
{"".join(f'<div style="padding:20px 10px 26px;text-align:center"><div class="h1" style="font-size:28px;color:#fff">{n}</div><div style="font-size:13px;color:rgba(255,255,255,.6);margin-top:6px">{t}</div></div>' for n, t in (("100", "free credits to start"), ("Minutes", "from details to video"), ("1080×1920", "MP4 for WhatsApp and reels"), ("Never", "do credits expire")))}</div></div>'''


def c_phone():
    return f'''<div class="site" style="flex:1;background:#1A081E;display:flex;flex-direction:column">
<div style="position:absolute;inset:0;transform:rotate(-8deg) scale(1.3);opacity:.5;top:-40px">{wall(92, 10, -20)}</div>
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,8,30,.55),rgba(26,8,30,.95) 42%)"></div>
{mhead(dark=True)}
<div style="position:relative;z-index:2;padding:150px 20px 0;text-align:center">
<div class="h1" style="font-size:34px;color:#fff">Make a video invitation <span style="background:linear-gradient(90deg,#F7A8D0,#F2B94B);-webkit-background-clip:text;color:transparent">they'll watch twice</span></div>
<p style="font-size:13.5px;line-height:1.55;color:rgba(255,255,255,.72);margin-top:10px">Add your names, date and photos. Send it on WhatsApp in minutes.</p>
<span class="cta" style="display:flex;justify-content:center;padding:14px;font-size:15px;margin-top:16px;background:#F2B94B;color:#32113A">Start free with 100 credits</span>
<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:12px">{"".join(f'<span style="font-size:12px;font-weight:600;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:99px;padding:6px 11px">{e}</span>' for e in ("Wedding", "Engagement", "Birthday"))}</div></div></div>'''


def board_c():
    body = head("Home hero · Concept C", "Reel wall", "A dark, full-width hero with a slowly moving wall of real designs behind a centred headline. The most visual option; it says “lots of choice” at a glance.", ["Full width", "Moving wall", "One gold button", "Stat bar"])
    frame = browser("invitavideos.com", c_desktop()).replace('class="browser"', 'class="browser fit"', 1)
    body += f'<div style="display:flex;gap:40px;align-items:flex-start">{frame}<div class="col">{phone(c_phone(), dark=True)}<div class="cap"><b>Phone, first screen</b>The wall fills the top; headline and button sit on the dark part.</div></div></div>'
    body += foot([("Why it should help", "Strongest first impression and the clearest sign of range. The stat bar answers “how much, how long, what format” in one line."), ("Build cost", "Low to medium: two rows of preview images moving with CSS; pause the motion when the visitor prefers reduced motion."), ("Trade-off", "Dark is a big change from the light pink site, and the headline changes, so it needs an A/B test before it replaces the current one.")])
    return body


def page(title, body):
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{EXTRA}</style></head><body>{body}</body></html>'


if __name__ == "__main__":
    for name, fn in (("hero-a-template-fan", board_a), ("hero-b-try-it", board_b), ("hero-c-reel-wall", board_c)):
        (OUT / f"{name}.html").write_text(page(name, fn()))
        print("wrote", name)
