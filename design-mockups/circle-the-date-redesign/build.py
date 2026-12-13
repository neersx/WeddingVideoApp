"""Circle the Date — three US save-the-date directions, four 9:16 screens each.

    python3 build.py && ./render.sh

concept-a-flash-film     Direct-flash photos, orange date stamp, film strip, Sharpie on a tear-off calendar
concept-b-wedding-times  The newspaper save-the-date: masthead, halftone photo, circled date in the calendar column
concept-c-euro-summer    Amalfi postcard: lemons, blue-and-white tiles, photo-filled lettering, a postmarked back

All three keep the template's signature moment — the date circled by hand — and add
what the current version lacks: the couple's photo, the names and date on screen early,
and a full frame instead of a small calendar in a mostly empty page.
Photos are the render-service preview couples (placeholders).
"""
import calendar
from pathlib import Path

OUT = Path(__file__).parent
PH = "../../render-service/preview-assets/photos/"
P1, P2, P3 = PH + "couple-1.jpg", PH + "couple-2.jpg", PH + "couple-3.jpg"
W, H = 360, 640
NAMES, DATE_DOT, DATE_LONG = "Emma &amp; James", "06.12.27", "Saturday, June 12, 2027"

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#EEE9E2;font-family:Inter,sans-serif;color:#221C18;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:28px}
.tag{font-size:12px;letter-spacing:.22em;text-transform:uppercase;font-weight:700;color:#C8323C}
h1{font-family:'Playfair Display',serif;font-size:38px;line-height:1.1;margin:6px 0 8px}
.idea{font-size:15px;line-height:1.55;color:#5c514a;max-width:900px}
.sw{display:flex;gap:8px;align-items:center}
.sw i{width:34px;height:34px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.sw span{font-size:11px;color:#7c716a;margin-left:6px;max-width:170px;line-height:1.4}
.row{display:flex;gap:34px}
.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:26px;overflow:hidden;box-shadow:0 22px 50px rgba(40,25,20,.22),0 0 0 6px #1d1418}
.layer{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute;left:0;right:0;text-align:center}
.cap{margin-top:20px}.cap b{display:block;font-size:14px;margin-bottom:4px}.cap p{font-size:12.5px;line-height:1.5;color:#6b6058}
.pf{font-family:'Playfair Display',serif}.mk{font-family:'Permanent Marker',cursive}.hd{font-family:Caveat,cursive}
.bl{font-family:'UnifrakturMaguntia',serif}.os{font-family:'Old Standard TT',serif}.ab{font-family:'Abril Fatface',serif}
.ps{font-family:'Pinyon Script',cursive}.cg{font-family:'Cormorant Garamond',serif}.vt{font-family:VT323,monospace}
.ph{position:absolute;background-size:cover;background-position:center 30%}
.grain{position:absolute;inset:0;opacity:.35;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .3 0 0 0 0 .2 0 0 0 .35 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")}
.halftone{filter:grayscale(1) contrast(1.35) brightness(1.05)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(20,16,12,.55) 28%,transparent 31%);background-size:4px 4px;mix-blend-mode:multiply;opacity:.55}
"""

FONTS = ("https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Caveat:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;1,500"
         "&family=Inter:wght@400;500;600;700;800&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=Permanent+Marker"
         "&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700&family=UnifrakturMaguntia&family=VT323&display=block")


def page(tag, title, idea, swatches, note, screens):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    cells = "".join(f'<div class="cell"><div class="screen">{b}</div><div class="cap"><b>{n}</b><p>{p}</p></div></div>' for n, p, b in screens)
    return (f'<!doctype html><html><head><meta charset="utf-8"><link href="{FONTS}" rel="stylesheet"><style>{CSS}</style></head><body>'
            f'<div class="top"><div><div class="tag">{tag}</div><h1>{title}</h1><p class="idea">{idea}</p></div><div class="sw">{sw}<span>{note}</span></div></div>'
            f'<div class="row">{cells}</div></body></html>')


def svg(body):
    return f'<svg class="layer" viewBox="0 0 {W} {H}">{body}</svg>'


def month_grid(x, y, cell, ink, muted, day_font, size, target=12, year=2027, month=6, head=True, head_font="Inter", rule=None):
    """June 2027 grid as SVG text; returns (svg, (cx, cy)) of the target day."""
    first = (calendar.weekday(year, month, 1) + 1) % 7
    days = calendar.monthrange(year, month)[1]
    out, pos = [], None
    if head:
        for i, d in enumerate("SMTWTFS"):
            out.append(f'<text x="{x + (i + .5) * cell:.1f}" y="{y}" text-anchor="middle" font-family="{head_font}" font-size="{size * .55:.1f}" font-weight="700" fill="{muted}">{d}</text>')
    if rule:
        out.append(f'<path d="M{x} {y + 8}H{x + cell * 7}" stroke="{rule}" stroke-width="1"/>')
    for d in range(1, days + 1):
        k = first + d - 1
        cx, cy = x + (k % 7 + .5) * cell, y + 14 + (k // 7 + .7) * cell
        bold = ' font-weight="700"' if d == target else ""
        out.append(f'<text x="{cx:.1f}" y="{cy:.1f}" text-anchor="middle" font-family="{day_font}" font-size="{size}"{bold} fill="{ink if d == target else muted}">{d}</text>')
        if d == target:
            pos = (cx, cy - size * .35)
    return "".join(out), pos


def hand_circle(cx, cy, r, colour, width=3.4):
    """A marker loop that overshoots its start, like the current template's circle."""
    return (f'<path d="M{cx - 4} {cy - r} C{cx + r * 1.15} {cy - r * 1.1} {cx + r * 1.3} {cy + r * .85} {cx + 2} {cy + r * .9} '
            f'C{cx - r * 1.2} {cy + r * .95} {cx - r * 1.25} {cy - r * .72} {cx + r * .25} {cy - r * .98}" fill="none" stroke="{colour}" stroke-width="{width}" stroke-linecap="round"/>')


# ---------------------------------------------------------------- A: Flash & Film

CREAM = "#F6F1E7"
RED = "#D7262E"


def tape(x, y, w, rot, colour="rgba(242,214,120,.78)"):
    return f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:20px;background:{colour};transform:rotate({rot}deg);box-shadow:0 1px 2px rgba(0,0,0,.12)"></div>'


def polaroid(x, y, w, src, rot, caption="", flash=True):
    h = w * 1.18
    fl = '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 38%,rgba(255,255,255,.28),transparent 55%,rgba(0,0,0,.35) 100%)"></div>' if flash else ""
    cap = f'<div class="mk" style="position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:{w * .085:.0f}px;color:#2A2420">{caption}</div>' if caption else ""
    return (f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:#FBFAF6;padding:{w * .06:.0f}px {w * .06:.0f}px {w * .22:.0f}px;'
            f'transform:rotate({rot}deg);box-shadow:0 10px 24px rgba(0,0,0,.25)"><div style="position:relative;width:100%;height:100%;overflow:hidden">'
            f'<div class="ph" style="inset:0;background-image:url({src});filter:saturate(1.15) contrast(1.08)"></div>{fl}</div>{cap}</div>')


def date_stamp(right, bottom, size=22):
    return (f'<div class="vt" style="position:absolute;right:{right}px;bottom:{bottom}px;font-size:{size}px;color:#FF9A2E;letter-spacing:2px;'
            f'text-shadow:0 0 4px #FF6A00,0 0 10px rgba(255,120,0,.7)">\'27 6 12</div>')


def a_calendar():
    grid, (cx, cy) = month_grid(44, 286, 39, "#221C18", "#6E635B", "Playfair Display", 17, head_font="Inter")
    return f"""<div class="layer" style="background:#E9E2D6"></div><div class="grain"></div>
<div style="position:absolute;left:26px;right:26px;top:156px;bottom:56px;background:{CREAM};box-shadow:0 14px 30px rgba(0,0,0,.18)">
 <div style="height:86px;background:{RED};display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">
  <div class="pf" style="font-size:44px;font-style:italic;line-height:1">June</div><div style="font-size:10px;letter-spacing:.5em;font-weight:700;margin-top:4px">2027</div></div>
 <div style="position:absolute;top:-8px;left:0;right:0;height:10px;background:repeating-linear-gradient(90deg,transparent 0 10px,#1d1418 10px 16px)"></div></div>
{svg(grid + hand_circle(cx, cy, 19, RED) + f'<path d="M{cx + 22} {cy + 20}C{cx + 44} {cy + 70} {cx + 34} {cy + 150} {cx - 20} {cy + 168}" stroke="{RED}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M{cx - 8} {cy + 158}L{cx - 22} {cy + 169}L{cx - 6} {cy + 176}" stroke="{RED}" stroke-width="2.6" fill="none" stroke-linecap="round"/>')}
<div class="mk" style="position:absolute;left:44px;top:{cy + 160:.0f}px;font-size:24px;color:{RED};transform:rotate(-4deg)">we're getting married!</div>
{polaroid(240, 40, 96, P3, 7)}{tape(252, 34, 64, -6)}
<div class="mk" style="position:absolute;left:30px;top:76px;font-size:24px;color:#2A2420;transform:rotate(-4deg)">E + J ♥</div>"""


def a_flash():
    return f"""<div class="layer" style="background:#0E0C0B"></div>
<div class="ph" style="left:0;right:0;top:0;bottom:0;background-image:url({P1});background-position:50% 40%;filter:saturate(1.2) contrast(1.15) brightness(1.05)"></div>
<div class="layer" style="background:radial-gradient(ellipse 55% 42% at 50% 40%,rgba(255,255,255,.22),transparent 60%),radial-gradient(ellipse at 50% 45%,transparent 45%,rgba(0,0,0,.75) 100%)"></div>
<div class="grain" style="opacity:.5"></div>
{date_stamp(26, 186, 30)}
<div class="abs mk" style="bottom:118px;font-size:44px;color:#fff;transform:rotate(-3deg);text-shadow:0 2px 10px rgba(0,0,0,.5)">save the date!</div>
<div class="abs pf" style="bottom:76px;font-size:24px;font-style:italic;color:#fff">{NAMES}</div>
<div class="abs" style="bottom:52px;font-size:10px;letter-spacing:.4em;font-weight:700;color:#FFD9B0">{DATE_DOT} · BROOKLYN, NY</div>"""


def a_strip():
    holes = "".join(f'<rect x="{x}" y="{y}" width="9" height="13" rx="2" fill="#E9E2D6"/>' for x in (64, 287) for y in range(8, 640, 24))
    frames = "".join(
        f'<div style="position:absolute;left:84px;top:{y}px;width:192px;height:170px;overflow:hidden"><div class="ph" style="inset:0;background-image:url({s});filter:saturate(1.15) contrast(1.08)"></div>'
        f'<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,rgba(255,255,255,.18),transparent 55%,rgba(0,0,0,.35))"></div></div>'
        f'<div class="vt" style="position:absolute;left:68px;top:{y + 70}px;transform:rotate(-90deg);font-size:12px;color:#F6B26B;letter-spacing:2px">{n}</div>'
        for y, s, n in ((34, P3, "12A"), (224, P1, "13"), (414, P2, "13A")))
    return f"""<div class="layer" style="background:#E9E2D6"></div><div class="grain"></div>
<div style="position:absolute;left:58px;width:244px;top:-10px;bottom:-10px;background:#16120F;transform:rotate(-3deg)">
 <svg width="244" height="660" viewBox="58 0 244 660" style="position:absolute;inset:0">{holes}</svg>{"".join([])}</div>
<div style="position:absolute;inset:0;transform:rotate(-3deg)">{frames}
 <div class="vt" style="position:absolute;left:272px;top:300px;transform:rotate(90deg);transform-origin:left top;font-size:13px;color:#F6B26B;letter-spacing:3px;white-space:nowrap">SAVE THE DATE 400 ▸ {DATE_DOT}</div></div>
<div class="mk" style="position:absolute;right:14px;top:520px;font-size:22px;color:{RED};transform:rotate(-8deg);text-align:right;line-height:1.05">6.12.27<br>don't<br>miss it!</div>"""


def a_final():
    doodles = (f'<path d="M48 120l6 12 13 2-10 9 3 13-12-7-12 7 3-13-10-9 13-2z" fill="none" stroke="{RED}" stroke-width="2"/>'
               f'<path d="M306 236c8-14 28-8 22 8-4 10-22 20-22 20s-18-10-22-20c-6-16 14-22 22-8z" fill="{RED}"/>'
               f'<path d="M290 520c-30 10-60 4-80-12" stroke="#2A2420" stroke-width="2" fill="none" stroke-linecap="round"/>')
    return f"""<div class="layer" style="background:{CREAM}"></div><div class="grain"></div>
{polaroid(40, 330, 140, P2, -8, "us ♥")}{polaroid(176, 352, 140, P3, 6, "6.12")}{tape(78, 322, 70, 4)}{tape(220, 344, 70, -8)}
{svg(doodles)}
<div class="abs mk" style="top:96px;font-size:58px;color:{RED};line-height:.95;transform:rotate(-3deg)">save<br>the date!!</div>
<div class="abs pf" style="top:236px;font-size:30px;font-style:italic">{NAMES}</div>
<div class="abs" style="top:278px;font-size:11px;letter-spacing:.34em;font-weight:700">{DATE_DOT} · BROOKLYN, NY</div>
<div class="abs hd" style="bottom:40px;font-size:22px;color:#6E635B">formal invite to follow ✉</div>"""


# ---------------------------------------------------------------- B: The Wedding Times

NEWS = "#F2ECDF"
INK = "#1E1A16"


def rule(y, double=False):
    return f'<div style="position:absolute;left:18px;right:18px;top:{y}px;border-top:{3 if double else 1}px {"double" if double else "solid"} {INK}"></div>'


def col_text(n=6):
    words = ("The couple, who met at a friend's rooftop party in 2021, will exchange vows before family and friends. Guests are asked to "
             "hold the date; travel notes, hotel blocks and the full schedule will follow with the formal invitation this spring.")
    return words[: 60 * n]


def b_front():
    return f"""<div class="layer" style="background:{NEWS}"></div><div class="grain" style="opacity:.45"></div>
<div class="abs bl" style="top:30px;font-size:40px;color:{INK}">The Wedding Times</div>
{rule(84, True)}
<div style="position:absolute;left:18px;right:18px;top:90px;display:flex;justify-content:space-between;font-size:7.5px;letter-spacing:.14em;font-weight:700;color:{INK}" class="os"><span>VOL. I · NO. 1</span><span>{DATE_LONG.upper()}</span><span>FREE TO ATTEND</span></div>
{rule(104)}
<div class="abs pf" style="top:116px;font-size:40px;font-weight:900;line-height:1;letter-spacing:-.01em;color:{INK};white-space:nowrap">EMMA &amp; JAMES<br>TO WED</div>
<div class="abs os" style="top:208px;font-size:12px;font-style:italic;color:#3A332D;padding:0 18px">Couple announces June nuptials in the Hudson Valley; guests urged to save the date</div>
<div style="position:absolute;left:18px;right:18px;top:254px;height:250px;overflow:hidden"><div class="ph halftone" style="inset:0;background-image:url({P1})"></div><div class="dots"></div></div>
<div class="os" style="position:absolute;left:18px;right:18px;top:508px;font-size:8px;font-style:italic;color:#4A423A">PICTURED: The happy couple, photographed shortly after the proposal.</div>
<div class="os" style="position:absolute;left:18px;right:18px;top:526px;columns:2;column-gap:14px;column-rule:1px solid #1E1A16;font-size:8.6px;line-height:1.35;text-align:justify;color:{INK}">
<b>HUDSON, N.Y.</b> — {col_text(5)}</div>"""


def b_calendar():
    grid, (cx, cy) = month_grid(30, 200, 43, INK, "#3A332D", "Old Standard TT", 19, head_font="Old Standard TT", rule=INK)
    return f"""<div class="layer" style="background:{NEWS}"></div><div class="grain" style="opacity:.45"></div>
<div class="abs os" style="top:34px;font-size:10px;letter-spacing:.3em;font-weight:700">SECTION B · SOCIETY</div>
{rule(54, True)}
<div class="abs pf" style="top:66px;font-size:34px;font-weight:900;letter-spacing:.02em">THE CALENDAR</div>
<div class="abs os" style="top:110px;font-size:13px;font-style:italic">Events of note this summer</div>
<div class="abs pf" style="top:140px;font-size:28px;font-style:italic">June 2027</div>{rule(180)}
{svg(grid + hand_circle(cx, cy, 21, RED, 3.8) + f'<path d="M{cx + 10} {cy + 24}C{cx + 30} {cy + 90} {cx + 10} {cy + 170} {cx - 50} {cy + 188}" stroke="{RED}" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + f'<text x="{cx - 170}" y="{cy + 200}" font-family="Permanent Marker" font-size="20" fill="{RED}" transform="rotate(-5 {cx - 100} {cy + 195})">the big day!</text>')}
{rule(470)}
<div style="position:absolute;left:18px;right:18px;top:482px;display:grid;grid-template-columns:1fr 1fr;gap:14px" class="os">
 <div style="border:1px solid {INK};padding:8px"><div style="font-size:8px;letter-spacing:.2em;font-weight:700">WEATHER</div><div class="pf" style="font-size:16px;font-weight:700;margin-top:4px">100% chance of love</div><div style="font-size:9px;font-style:italic;margin-top:3px">Warm, with a high of dancing</div></div>
 <div style="border:1px solid {INK};padding:8px"><div style="font-size:8px;letter-spacing:.2em;font-weight:700">FORECAST</div><div class="pf" style="font-size:16px;font-weight:700;margin-top:4px">Saturday, June 12</div><div style="font-size:9px;font-style:italic;margin-top:3px">Hudson Valley, New York</div></div></div>
<div class="abs os" style="bottom:30px;font-size:9px;font-style:italic">Continued on Page 3 →</div>"""


def b_details():
    def block(head, body):
        return f'<div style="padding:10px 0;border-bottom:1px solid {INK}"><div style="font-size:8.5px;letter-spacing:.24em;font-weight:700">{head}</div><div class="pf" style="font-size:19px;font-weight:700;margin-top:4px;line-height:1.15">{body}</div></div>'
    qr = "".join(f'<rect x="{(i % 9) * 6}" y="{(i // 9) * 6}" width="6" height="6" fill="{INK}"/>' for i in range(81) if (i * 7 + i // 9 * 3) % 5 < 2 or i in (0, 1, 2, 9, 11, 18, 19, 20, 6, 7, 8, 15, 17, 24, 25, 26, 54, 55, 56, 63, 65, 72, 73, 74))
    return f"""<div class="layer" style="background:{NEWS}"></div><div class="grain" style="opacity:.45"></div>
<div class="abs os" style="top:34px;font-size:10px;letter-spacing:.3em;font-weight:700">PAGE 3 · THE DETAILS</div>{rule(54, True)}
<div class="abs pf" style="top:64px;font-size:38px;font-weight:900;line-height:1">WHERE &amp;<br>WHEN</div>
<div style="position:absolute;left:18px;right:18px;top:160px;display:grid;grid-template-columns:1.25fr 1fr;gap:16px" class="os">
 <div>{block("THE DATE", "Saturday,<br>June 12, 2027")}{block("THE PLACE", "Wildflower Farm<br><span style='font-size:13px;font-weight:400;font-style:italic'>Hudson Valley, New York</span>")}{block("THE DRESS CODE", "Garden formal")}</div>
 <div style="position:relative"><div style="height:200px;overflow:hidden;position:relative"><div class="ph halftone" style="inset:0;background-image:url({P3})"></div><div class="dots"></div></div>
 <div style="font-size:8px;font-style:italic;margin-top:4px">The bride-to-be, in a rare interview: "Bring your dancing shoes."</div></div></div>
<div style="position:absolute;left:18px;right:18px;bottom:40px;border:2px solid {INK};padding:12px;display:flex;gap:14px;align-items:center" class="os">
 <svg width="54" height="54" viewBox="0 0 54 54">{qr}</svg>
 <div><div style="font-size:8.5px;letter-spacing:.24em;font-weight:700">TRAVEL, HOTELS &amp; RSVP</div><div class="pf" style="font-size:17px;font-weight:700;margin-top:3px">emmaandjames.com</div><div style="font-size:9px;font-style:italic">Formal invitation to follow</div></div></div>"""


def b_extra():
    return f"""<div class="layer" style="background:#1E1A16"></div>
<div style="position:absolute;left:24px;right:24px;top:100px;height:430px;background:{NEWS};transform:rotate(-4deg);box-shadow:0 20px 40px rgba(0,0,0,.5)">
 <div class="grain" style="opacity:.45"></div>
 <div class="abs bl" style="top:16px;font-size:26px">The Wedding Times</div>{rule(54, True).replace("left:18px;right:18px", "left:14px;right:14px")}
 <div class="abs pf" style="top:70px;font-size:64px;font-weight:900;line-height:.9;color:{RED}">EXTRA!<br>EXTRA!</div>
 <div class="abs pf" style="top:208px;font-size:30px;font-style:italic">{NAMES}</div>
 <div class="abs pf" style="top:250px;font-size:36px;font-weight:900;letter-spacing:.04em">06 · 12 · 2027</div>
 <div class="abs os" style="top:300px;font-size:11px;letter-spacing:.24em;font-weight:700">HUDSON VALLEY, NEW YORK</div>
 <div class="abs os" style="top:350px;font-size:14px;font-style:italic">Formal invitation to follow</div></div>
<div class="abs os" style="bottom:56px;font-size:10px;letter-spacing:.34em;font-weight:700;color:#F2ECDF">READ ALL ABOUT IT</div>"""


# ---------------------------------------------------------------- C: Euro Summer Postcard

BLUE = "#1F4E9C"
LEMON = "#F6CF3A"


def lemon(x, y, s, rot=0):
    return (f'<g transform="translate({x} {y}) rotate({rot}) scale({s})">'
            f'<path d="M-30 6C-38 -6-20-24 0-24C20-24 38-6 30 6C26 18 12 26 0 26C-12 26-26 18-30 6Z" fill="{LEMON}"/>'
            f'<path d="M-30 6C-34 4-38 0-40-2M30 6C34 4 38 0 40-2" stroke="#E2B21C" stroke-width="4" stroke-linecap="round"/>'
            f'<ellipse cx="-8" cy="-10" rx="10" ry="5" fill="#FFF0A6" opacity=".6"/>'
            f'<path d="M4-24C14-40 34-44 46-38C36-26 18-22 4-24Z" fill="#3E7B34"/><path d="M4-24C10-30 26-36 46-38" stroke="#2C5E25" stroke-width="1.4" fill="none"/></g>')


def tile_border(inset=0):
    t = 36
    tile = (f'<pattern id="tile" width="{t}" height="{t}" patternUnits="userSpaceOnUse"><rect width="{t}" height="{t}" fill="#FBF8F1"/>'
            f'<path d="M{t / 2} 3C{t * .8} {t * .2} {t * .8} {t * .8} {t / 2} {t - 3}C{t * .2} {t * .8} {t * .2} {t * .2} {t / 2} 3Z" fill="none" stroke="{BLUE}" stroke-width="2"/>'
            f'<circle cx="{t / 2}" cy="{t / 2}" r="4" fill="{BLUE}"/><path d="M0 0L6 6M{t} 0L{t - 6} 6M0 {t}L6 {t - 6}M{t} {t}L{t - 6} {t - 6}" stroke="{BLUE}" stroke-width="2.4"/></pattern>')
    return (f'<defs>{tile}</defs><rect width="{W}" height="{H}" fill="url(#tile)"/>')


def c_postcard():
    letters = ("font-family:'Abril Fatface',serif;line-height:.86;letter-spacing:-.01em;background-image:url(" + P1 + ");background-size:cover;"
               "background-position:50% 35%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:1.5px " + BLUE)
    return f"""{svg(tile_border())}
<div style="position:absolute;left:22px;right:22px;top:22px;bottom:22px;background:#FFFDF7;box-shadow:0 0 0 2px {BLUE} inset"></div>
{svg(lemon(56, 72, .9, -20) + lemon(306, 572, .9, 160) + lemon(300, 80, .6, 30) + lemon(64, 560, .6, -150))}
<div class="abs ps" style="top:110px;font-size:38px;color:{BLUE}">Greetings from</div>
<div class="abs" style="top:160px;font-size:112px;{letters}">SAVE<br>THE<br>DATE</div>
<div class="abs ps" style="top:470px;font-size:40px;color:#2A2A2A">{NAMES}</div>
<div class="abs" style="top:520px;font-size:10px;letter-spacing:.36em;font-weight:700;color:{BLUE}">POSITANO · ITALIA</div>"""


def c_calendar():
    grid, (cx, cy) = month_grid(46, 268, 38, "#1F2A44", "#5B6478", "Cormorant Garamond", 20, head_font="Inter")
    cloth = "repeating-linear-gradient(0deg,rgba(31,78,156,.85) 0 22px,transparent 22px 44px),repeating-linear-gradient(90deg,rgba(31,78,156,.85) 0 22px,transparent 22px 44px)"
    return f"""<div class="layer" style="background:#FBF8F1;background-image:{cloth}"></div>
<div style="position:absolute;left:28px;right:28px;top:120px;height:420px;background:#FFFDF7;box-shadow:0 18px 34px rgba(0,0,0,.25);transform:rotate(-2deg)"></div>
<div class="abs cg" style="top:146px;font-size:52px;font-style:italic;color:{BLUE}">Giugno</div>
<div class="abs" style="top:212px;font-size:10px;letter-spacing:.5em;font-weight:700;color:#5B6478">JUNE 2027</div>
{svg(grid + hand_circle(cx, cy, 20, "#E2A60F", 4) + lemon(cx + 34, cy - 30, .42, 20) + lemon(70, 610, 1.1, -10) + lemon(300, 96, .8, 25))}
<div class="hd" style="position:absolute;left:150px;top:470px;font-size:30px;color:{BLUE};transform:rotate(-4deg)">ci sposiamo!</div>"""


def c_photo():
    deckle = "".join(f'{x},{0 if i % 2 else 5} ' for i, x in enumerate(range(0, 281, 7)))
    return f"""<div class="layer" style="background:{BLUE}"></div>
{svg(lemon(40, 600, 1.2, -20) + lemon(320, 40, 1.1, 150))}
<div style="position:absolute;left:40px;top:70px;width:280px;height:400px;transform:rotate(2deg);filter:drop-shadow(0 18px 24px rgba(0,0,0,.35));
 background:radial-gradient(circle at 7px 7px,#FFFDF7 6.5px,transparent 7px) 0 0/14px 14px">
 <div style="position:absolute;inset:7px;background:#FFFDF7;padding:10px"><div class="ph" style="position:relative;width:100%;height:100%;background-image:url({P3});filter:saturate(1.15) sepia(.12)"></div></div></div>
<svg class="layer" viewBox="0 0 {W} {H}"><g transform="translate(250 92) rotate(-12)" fill="none" stroke="#B3202E" stroke-width="2" opacity=".85">
 <circle r="36"/><circle r="28"/><text y="-6" text-anchor="middle" font-family="Inter" font-size="8" font-weight="700" fill="#B3202E" stroke="none">POSITANO</text>
 <text y="8" text-anchor="middle" font-family="Inter" font-size="9" font-weight="800" fill="#B3202E" stroke="none">12 GIU 2027</text>
 <path d="M40-10C60-16 80-4 100-10M40 0C60-6 80 6 100 0M40 10C60 4 80 16 100 10"/></g></svg>
<div class="abs ps" style="top:500px;font-size:44px;color:#FFFDF7">{NAMES}</div>
<div class="abs" style="top:556px;font-size:10px;letter-spacing:.4em;font-weight:700;color:{LEMON}">{DATE_DOT} · POSITANO</div>"""


def c_back():
    return f"""<div class="layer" style="background:#E9E1D2"></div>
<div style="position:absolute;left:18px;right:18px;top:60px;bottom:60px;background:#FFFDF7;box-shadow:0 18px 34px rgba(0,0,0,.2)">
 <div style="position:absolute;left:170px;top:30px;bottom:30px;border-left:1px solid #9AA5BC"></div>
 <div style="position:absolute;right:20px;top:24px;width:66px;height:80px;border:3px dotted {BLUE};padding:5px"><div style="width:100%;height:100%;background:{LEMON};display:flex;align-items:center;justify-content:center">
  <svg width="50" height="50" viewBox="-50 -50 100 100">{lemon(0, 6, 1.1, 0)}</svg></div></div>
 <div class="hd" style="position:absolute;left:20px;top:40px;width:140px;font-size:21px;line-height:1.15;color:#1F2A44">Ciao friends!<br><br>We're getting married on the Amalfi Coast &amp; we want you there.<br><br>Save the date — a formal invitation will follow.<br><br>xo, Emma &amp; James</div>
 <div class="ps" style="position:absolute;left:184px;right:14px;top:226px;font-size:21px;line-height:1.1;color:{BLUE}">To our favourite people</div>
 <div class="hd" style="position:absolute;left:184px;right:16px;top:300px;font-size:19px;color:#1F2A44"><div style="border-bottom:1px solid #9AA5BC;padding:4px 0 2px;white-space:nowrap">Sat · June 12 · 2027</div><div style="border-bottom:1px solid #9AA5BC;padding:4px 0 2px;white-space:nowrap">Villa Treville</div><div style="border-bottom:1px solid #9AA5BC;padding:4px 0 2px;white-space:nowrap">Positano, Italy</div></div>
 <svg style="position:absolute;right:56px;top:70px;overflow:visible" width="10" height="10"><g transform="rotate(-14)" fill="none" stroke="#B3202E" stroke-width="2" opacity=".8"><circle r="30"/><text y="4" text-anchor="middle" font-family="Inter" font-size="8" font-weight="800" fill="#B3202E" stroke="none">12·06·27</text><path d="M-90 -8C-70 -14 -50 -2 -30 -8M-90 2C-70 -4 -50 8 -30 2"/></g></svg></div>
<div class="abs" style="bottom:28px;font-size:9.5px;letter-spacing:.4em;font-weight:700;color:{BLUE}">FORMAL INVITATION TO FOLLOW</div>"""


BOARDS = {
    "concept-a-flash-film": page(
        "Concept A · most on-trend (Gen Z / millennial)", "Flash &amp; Film",
        "Direct-flash, disposable-camera save-the-dates are everywhere on Instagram and TikTok. Keeps the circle — now in red Sharpie on a "
        "tear-off desk calendar with a taped Polaroid — then cuts to a flash photo with the orange date stamp, a film strip that scrolls on "
        "the beat, and a sticker-and-doodle sign-off.",
        ["#F6F1E7", "#D7262E", "#16120F", "#FF9A2E", "#F2D678"], "cream paper, Sharpie red, film black, date-stamp orange, washi yellow",
        [("1 · Circle the date", "Calendar page flips in, the marker circles 12 and draws an arrow; the Polaroid drops and gets taped.", a_calendar()),
         ("2 · Flash photo", "Camera flash pop on the beat (white frame), then the photo with '27 6 12 burnt in.", a_flash()),
         ("3 · Film strip", "Up to three photos scroll by like a contact sheet; frame numbers tick on each beat.", a_strip()),
         ("4 · Save the date!!", "Marker lettering writes on, Polaroids land, doodles pop. RSVP / website line optional.", a_final())]),
    "concept-b-wedding-times": page(
        "Concept B · most shareable (funny, editorial)", "The Wedding Times",
        "The newspaper save-the-date is a perennial US favourite. Front page with a blackletter masthead, the dateline as the date, a "
        "headline and halftone engagement photo; the calendar becomes the 'Society' column with the date circled in red; page 3 carries "
        "venue, dress code, website and QR; the finale is an EXTRA! EXTRA! front page spinning in.",
        ["#F2ECDF", "#1E1A16", "#D7262E", "#8F877C"], "newsprint, ink black, marker red, halftone grey",
        [("1 · Front page", "Masthead stamps in, headline types on, photo develops from halftone dots.", b_front()),
         ("2 · The calendar", "Calendar column with the circle and 'the big day!' — the template's signature moment.", b_calendar()),
         ("3 · Where &amp; when", "Details as a news page: date, venue, dress code, website + QR for travel and RSVP.", b_details()),
         ("4 · EXTRA! EXTRA!", "Classic spinning-newspaper reveal on the last bar with names and date.", b_extra())]),
    "concept-c-euro-summer": page(
        "Concept C · destination &amp; garden weddings", "Euro Summer Postcard",
        "'European summer' is the wedding trend of the moment — lemons, blue-and-white maiolica, postcards and postmarks. Opens on a "
        "vintage 'Greetings from' postcard whose big letters are filled with the couple's photo, circles the date in lemon yellow, "
        "shows a deckle-edged photo with a postmark, and ends on the handwritten back of the card.",
        ["#1F4E9C", "#FBF8F1", "#F6CF3A", "#3E7B34", "#B3202E"], "maiolica blue, linen, lemon, leaf green, postmark red",
        [("1 · Greetings from", "Tiles slide in, lemons drop on the beat, SAVE THE DATE letters fill with the photo.", c_postcard()),
         ("2 · Circle the date", "Calendar card on a gingham cloth; the circle draws in lemon yellow, 'ci sposiamo!' writes on.", c_calendar()),
         ("3 · Postcard photo", "Deckle-edged print with a postmark that stamps down on the beat.", c_photo()),
         ("4 · The back", "Handwritten note, stamp and address lines — date and venue — with 'formal invitation to follow'.", c_back())]),
}

for name, html in BOARDS.items():
    (OUT / f"{name}.html").write_text(html)
    print("wrote", name)
