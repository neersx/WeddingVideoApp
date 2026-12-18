"""Showcase: three redesign directions, four 9:16 screens each.

    python3 build.py && ./render.sh

concept-a-the-gallery   The couple as an exhibition: framed photos on painted museum walls, a programme, velvet rope
concept-b-paper-suite   A luxury invitation suite on linen: envelope, wax seal, photo prints, event cards
concept-c-pop-up-book   A layered paper pop-up book: photos in balloons, a building per event, a moonlit date

All three replace the wedding-website promo (fake buttons and countdown, no events).
Every detail shown comes from the create form. Photos are the ai-story-samples placeholders.
"""
from math import cos, pi, sin
from pathlib import Path

OUT = Path(__file__).parent
PH = "../../render-service/public/ai-story-samples/"
COUPLE, BRIDE, GROOM = PH + "couple-english-garden.webp", PH + "bride-garden.webp", PH + "groom-suit.webp"
FACES = "87% 50%"
EVENTS = [("Ceremony", "4:30 PM", "The Meadow"), ("Cocktails", "5:30 PM", "The Orchard"), ("Reception", "6:30 PM", "The Barn")]

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#E9EAEC;font-family:Inter,sans-serif;color:#1b1c1f;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:30px}
h1{font-size:38px;letter-spacing:-.03em;line-height:1.1;margin-bottom:10px}
.idea{font-size:15.5px;line-height:1.55;color:#50535a;max-width:940px}
.sw{display:flex;gap:8px}.sw i{width:36px;height:36px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}
.row{display:flex;gap:34px}.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:22px;overflow:hidden;box-shadow:0 20px 44px rgba(20,24,36,.22)}
.cap{margin-top:18px}.cap b{display:block;font-size:15px;margin-bottom:4px}.cap p{font-size:13px;line-height:1.5;color:#5b5e66}
.a{position:absolute}.full{position:absolute;inset:0;width:100%;height:100%}
.gl{font-family:Gloock,serif}.hk{font-family:'Hanken Grotesk',sans-serif}.im{font-family:'Imperial Script',cursive}.bo{font-family:'Bodoni Moda',serif}.ys{font-family:'Young Serif',serif}.nu{font-family:Nunito,sans-serif}
"""
FONTS = ("https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Gloock&family=Hanken+Grotesk:wght@500;600;700"
         "&family=Imperial+Script&family=Inter:wght@400;600;700;800&family=Nunito:wght@700;800&family=Young+Serif&display=block")


def page(slug, title, idea, swatches, screens):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    cells = "".join(f'<div class="cell"><div class="screen">{b}</div><div class="cap"><b>{n}</b><p>{p}</p></div></div>' for n, p, b in screens)
    (OUT / f"{slug}.html").write_text(
        f'<!doctype html><html><head><meta charset="utf-8"><link href="{FONTS}" rel="stylesheet"><style>{CSS}</style></head><body>'
        f'<div class="top"><div><h1>{title}</h1><p class="idea">{idea}</p></div><div class="sw">{sw}</div></div><div class="row">{cells}</div></body></html>')


def box(x, y, w, h, style="", body="", cls=""):
    return f'<div class="a {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{style}">{body}</div>'


def text(y, size, body, style="", cls="", x=0, w=360):
    return f'<div class="a {cls}" style="left:{x}px;width:{w}px;top:{y}px;font-size:{size}px;{style}">{body}</div>'


def svg(body):
    return f'<svg class="full" viewBox="0 0 360 640">{body}</svg>'


# ---------------------------------------------------------------- A: The Gallery
GOLD = "linear-gradient(135deg,#F3DC9E,#B98A3A 28%,#E9C97F 50%,#8F6526 74%,#DDB866)"
TEAL, ROSE, OCHRE, WINE, WHITE = "#1E4D4F", "#C98F86", "#B9822F", "#5A1F33", "#F7F4EC"


def room(wall, floor="#7A5436", floor_y=548):
    """A painted museum wall with picture light, skirting board and wood floor."""
    boards = "".join(f'<path d="M{180 + (i - 6) * 46} {floor_y + 14}L{180 + (i - 6) * 96} 640" stroke="rgba(0,0,0,.22)" stroke-width="1"/>' for i in range(13))
    return (box(0, 0, 360, 640, f"background:radial-gradient(ellipse 78% 58% at 50% 34%,rgba(255,240,205,.34),transparent 72%),linear-gradient(180deg,rgba(0,0,0,.28),transparent 22%),{wall}")
            + box(0, floor_y + 14, 360, 640 - floor_y, f"background:linear-gradient(180deg,rgba(0,0,0,.35),transparent 40%),{floor}") + svg(boards)
            + box(0, floor_y, 360, 14, f"background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(0,0,0,.18)),{wall}"))


def frame(x, y, w, h, src, pos="50% 15%", edge=13, mat=10, radius="0"):
    inner = (f'<div style="width:100%;height:100%;background:{WHITE};padding:{mat}px;border-radius:{radius};box-shadow:inset 0 3px 8px rgba(0,0,0,.4)">'
             f'<div style="width:100%;height:100%;border-radius:{radius};background:url({src}) {pos}/cover;box-shadow:inset 0 0 0 1px rgba(0,0,0,.2)"></div></div>')
    return box(x, y, w, h, f"background:{GOLD};padding:{edge}px;border-radius:{radius};box-shadow:0 16px 26px rgba(0,0,0,.42),0 3px 5px rgba(0,0,0,.35),inset 0 0 0 2px rgba(255,244,205,.65),inset 0 0 0 {edge - 3}px rgba(120,80,25,.18)", inner)


def label(x, y, w, h, body):
    return box(x, y, w, h, f"background:{WHITE};color:#22201c;box-shadow:0 3px 6px rgba(0,0,0,.3);padding:9px 12px;font-size:13px;line-height:1.35", body, "hk")


def event_plaque(y, name, time, place):
    wires = svg(f'<path d="M74 {y - 22}V{y}M286 {y - 22}V{y}" stroke="rgba(255,240,205,.7)" stroke-width="1.5"/>')
    return wires + box(36, y, 288, 112, f"background:{GOLD};padding:7px;box-shadow:0 12px 20px rgba(0,0,0,.35)",
                       f'<div style="height:100%;background:{WHITE};color:#22201c;box-shadow:inset 0 2px 6px rgba(0,0,0,.3);position:relative">'
                       + text(15, 32, name, "line-height:1.1", "gl", 18, 240) + text(59, 16, f"<b>{time}</b>, {place}", "font-weight:500", "hk", 19, 240) + "</div>")


post = lambda x: (f'<g><ellipse cx="{x}" cy="622" rx="21" ry="6" fill="#8F6526"/><ellipse cx="{x}" cy="619" rx="19" ry="5" fill="#E2BD6C"/>'
                  f'<rect x="{x - 4}" y="506" width="8" height="112" fill="url(#brass)"/><circle cx="{x}" cy="500" r="10" fill="url(#brass)"/></g>')
gallery = [
    ("1. The opening piece", "The lights come up on the couple's portrait and the camera drifts towards it.",
     room(TEAL) + frame(54, 52, 252, 322, COUPLE, FACES, 16, 12)
     + text(398, 50, "Emily &amp; Jack", f"color:{WHITE};text-align:center;line-height:1", "gl")
     + label(74, 466, 212, 58, "<b>Two families, one love story</b><br>June 12, 2027").replace("padding:9px 12px", "padding:11px 8px;text-align:center").replace("font-size:13px", "font-size:12px")),
    ("2. The collection", "The camera walks along a wall of framed photos. It re-hangs itself for one photo or six.",
     room(ROSE) + frame(26, 40, 178, 214, BRIDE, "50% 5%", 12, 8) + frame(222, 80, 114, 146, COUPLE, "84% 30%", 9, 0, "50%")
     + label(26, 264, 178, 32, "<b>Emily</b>, the bride").replace("padding:9px 12px", "padding:8px 10px").replace("font-size:13px", "font-size:12px")
     + frame(156, 310, 178, 190, GROOM, "50% 8%", 12, 8) + frame(26, 336, 112, 138, COUPLE, "100% 40%", 9, 6)
     + label(156, 509, 178, 32, "<b>Jack</b>, the groom").replace("padding:9px 12px", "padding:8px 10px").replace("font-size:13px", "font-size:12px")),
    ("3. The programme", "Each event lowers into place on wires as its own plaque.",
     room(OCHRE) + box(0, 124, 360, 5, "background:rgba(255,240,205,.55);box-shadow:0 2px 4px rgba(0,0,0,.3)")
     + text(36, 58, "On view", f"color:{WHITE};text-align:center;line-height:1.1", "gl")
     + "".join(event_plaque(150 + i * 132, *e) for i, e in enumerate(EVENTS))),
    ("4. Opening night", "The date goes up as giant wall lettering while the velvet rope swings into place.",
     room(WINE, "#6B452C") + text(46, 20, "You're invited", f"color:{WHITE};text-align:center;font-weight:600", "hk")
     + text(82, 92, "June", f"color:{WHITE};text-align:center;line-height:1;text-shadow:0 3px 5px rgba(0,0,0,.35)", "gl") + text(160, 186, "12", f"color:#F0CF87;text-align:center;line-height:1;text-shadow:0 4px 7px rgba(0,0,0,.4)", "gl")
     + text(366, 33, "The Stone Barn", f"color:{WHITE};text-align:center;line-height:1.1", "gl") + text(409, 16.5, "Dorset", f"color:{WHITE};text-align:center;font-weight:600", "hk")
     + text(446, 16.5, "Come and celebrate with us", f"color:{WHITE};text-align:center;font-weight:500", "hk")
     + svg('<defs><linearGradient id="brass"><stop stop-color="#8F6526"/><stop offset=".45" stop-color="#F6E0A4"/><stop offset="1" stop-color="#9A6E2B"/></linearGradient></defs>'
           '<path d="M-40 520Q12 596 64 520M64 520Q180 622 296 520M296 520Q348 596 400 520" fill="none" stroke="#7E0F22" stroke-width="13" stroke-linecap="round"/><path d="M-40 517Q12 592 64 517M64 517Q180 618 296 517M296 517Q348 592 400 517" fill="none" stroke="#C6324A" stroke-width="4" stroke-linecap="round"/>' + post(64) + post(296))),
]
page("concept-a-the-gallery", "A. The Gallery", "The couple as an exhibition. Their photos hang in gold frames on painted museum walls, and the camera walks from room to room: portrait, collection, programme, then the date in giant lettering behind a velvet rope.",
     [TEAL, ROSE, OCHRE, WINE, "#E9C97F"], gallery)

# ---------------------------------------------------------------- B: The Paper Suite
LINEN, BLUE, WAX, PAPER, INK = "#B7C3B4", "#6F8CA8", "#8E2438", "#FDFCF8", "#26303A"
CARD = f"background:{PAPER};color:{INK};box-shadow:0 14px 24px rgba(35,45,40,.28),0 2px 4px rgba(35,45,40,.25)"


def leafy_shadow():
    leaves = "".join(f'<ellipse cx="{x}" cy="{y}" rx="46" ry="12" transform="rotate({r} {x} {y})"/>' for x, y, r in
                     [(40, 40, 30), (90, 86, 52), (18, 110, 8), (150, 40, 70), (300, 560, 30), (340, 500, 60), (250, 610, 10), (330, 600, 80)])
    return svg(f'<filter id="bl"><feGaussianBlur stdDeviation="9"/></filter><g fill="#33443a" opacity=".2" filter="url(#bl)">{leaves}</g>')


TABLE = (box(0, 0, 360, 640, f"background:repeating-linear-gradient(0deg,rgba(255,255,255,.10) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(40,60,45,.07) 0 1px,transparent 1px 3px),linear-gradient(150deg,#C8D2C4,{LINEN} 55%,#A3B1A1)") + leafy_shadow())


def seal(cx, cy, r, letters):
    edge = " ".join(f"{cx + (r + (2.6 if i % 2 else -.8) + 1.6 * sin(i * 1.7)) * cos(2 * pi * i / 22):.1f},{cy + (r + (2.6 if i % 2 else -.8) + 1.6 * sin(i * 1.7)) * sin(2 * pi * i / 22):.1f}" for i in range(22))
    return svg(f'<defs><radialGradient id="wax" cx=".35" cy=".3"><stop stop-color="#C24A5E"/><stop offset=".55" stop-color="{WAX}"/><stop offset="1" stop-color="#5F1221"/></radialGradient></defs>'
               f'<g style="filter:drop-shadow(0 4px 4px rgba(40,10,15,.45))"><polygon points="{edge}" fill="url(#wax)" stroke="url(#wax)" stroke-width="7" stroke-linejoin="round"/></g>'
               f'<circle cx="{cx}" cy="{cy}" r="{r * .74:.1f}" fill="none" stroke="rgba(60,5,15,.5)" stroke-width="2"/><circle cx="{cx}" cy="{cy + 1}" r="{r * .74:.1f}" fill="none" stroke="rgba(255,190,200,.35)" stroke-width="1"/>'
               f'<text x="{cx}" y="{cy + r * .24:.1f}" text-anchor="middle" font-family="Bodoni Moda" font-size="{r * .66:.0f}" fill="#F3C9CF">{letters}</text>')


def sprig(x, y, rot, scale=1.0):
    leaves = "".join(f'<path d="M0 {-i * 17} q{s * 15} -13 {s * 31} -8 q{-s * 9} 15 {-s * 31} 8Z" fill="{c}"/>' for i, (s, c) in enumerate([(1, "#5E7D62"), (-1, "#7C9A7C"), (1, "#6C8B6D"), (-1, "#547259"), (1, "#86A283"), (-1, "#6C8B6D"), (1, "#7C9A7C")], 1))
    return svg(f'<g transform="translate({x} {y}) rotate({rot}) scale({scale})" style="filter:drop-shadow(0 4px 4px rgba(35,45,40,.35))"><path d="M0 6Q4 -70 0 -138" stroke="#4B664F" stroke-width="2.4" fill="none"/>{leaves}<circle cx="0" cy="-143" r="5" fill="#F4F1E4"/><circle cx="9" cy="-133" r="4" fill="#F4F1E4"/></g>')


def printed(x, y, w, h, src, pos, rot):
    return box(x, y, w, h, f"background:#fff;padding:9px;transform:rotate({rot}deg);box-shadow:0 12px 20px rgba(35,45,40,.32),0 2px 3px rgba(35,45,40,.25)", f'<div style="width:100%;height:100%;background:url({src}) {pos}/cover"></div>')


def suite_card(y, rot, bg, fg, name, time, place):
    return box(30, y, 300, 140, f"background:{bg};color:{fg};transform:rotate({rot}deg);box-shadow:0 12px 20px rgba(35,45,40,.28),0 2px 3px rgba(35,45,40,.2)",
               box(8, 8, 284, 124, f"border:1px solid {fg};opacity:.45") + text(16, 50, name, "text-align:center;line-height:1.1", "im", 0, 300)
               + text(78, 19, time, "text-align:center;font-weight:500", "bo", 0, 300) + text(104, 15, place, "text-align:center", "bo", 0, 300))


damask = "".join(f'<g transform="translate({x} {y})"><circle r="5" fill="#F0D9A6"/>' + "".join(f'<ellipse cx="0" cy="-10" rx="4" ry="7" fill="#F4F1E8" transform="rotate({a})"/>' for a in range(0, 360, 60)) + "</g>" for y in range(310, 400, 34) for x in range(20 + (y // 34 % 2) * 20, 350, 40))
suite = [
    ("1. The envelope", "The wax seal cracks and the card slides out, names first.",
     TABLE + svg(f'<defs><clipPath id="lin"><path d="M24 420L180 286L336 420Z"/></clipPath></defs><g style="filter:drop-shadow(0 10px 14px rgba(35,45,40,.3))"><path d="M20 420L180 278L340 420V590H20Z" fill="#557490"/></g><g clip-path="url(#lin)"><rect x="0" y="270" width="360" height="160" fill="#49647D"/>{damask}</g>')
     + box(44, 54, 272, 400, CARD, box(10, 10, 252, 380, f"border:1px solid {BLUE}") + text(44, 15, "Together with their families", "text-align:center;font-style:italic", "bo", 0, 272)
           + text(84, 84, "Emily", "text-align:center;line-height:1", "im", 0, 272) + text(158, 34, "&amp;", f"text-align:center;line-height:1;color:{BLUE}", "bo", 0, 272) + text(188, 84, "Jack", "text-align:center;line-height:1", "im", 0, 272)
           + text(286, 18, "June 12, 2027", "text-align:center;font-weight:500", "bo", 0, 272))
     + svg(f'<g style="filter:drop-shadow(0 12px 16px rgba(35,45,40,.35))"><path d="M20 396L180 500L340 396V598H20Z" fill="{BLUE}"/></g><path d="M20 598L160 487M340 598L200 487" stroke="rgba(20,40,60,.3)" stroke-width="1.5"/><path d="M20 396L180 500L340 396" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>')
     + seal(180, 506, 37, "E&amp;J")),
    ("2. The prints", "Photo prints land one by one on the linen. Works with any mix of photo shapes.",
     TABLE + sprig(62, 330, -28, 1.25) + printed(84, 36, 240, 312, COUPLE, FACES, 3) + printed(26, 318, 172, 226, BRIDE, "50% 5%", -6) + printed(176, 366, 162, 214, GROOM, "50% 8%", 5) + sprig(318, 628, 24, .8)),
    ("3. The day", "Event cards fan out of the stack in order, each on its own paper.",
     TABLE + text(34, 60, "The day", f"color:{INK};text-align:center;line-height:1", "im") + suite_card(116, -2, PAPER, INK, *EVENTS[0]) + suite_card(278, 1.6, BLUE, "#FFFFFF", *EVENTS[1]) + suite_card(440, -1.2, WAX, "#FBEDEA", *EVENTS[2]) + sprig(334, 636, 14, .62)),
    ("4. The invitation", "The full invitation settles, ready to pause and screenshot.",
     TABLE + sprig(44, 178, -32, 1.1) + box(30, 48, 300, 540, CARD, box(11, 11, 278, 518, f"border:1px solid {BLUE}") + text(48, 17, "Please join us to celebrate<br>the wedding of", "text-align:center;line-height:1.4;font-style:italic", "bo", 0, 300)
           + text(120, 54, "Emily &amp; Jack", "text-align:center;line-height:1;white-space:nowrap", "im", 0, 300) + text(206, 19, "Saturday", "text-align:center", "bo", 0, 300)
           + text(230, 62, "June 12", f"text-align:center;line-height:1.1;color:{WAX};letter-spacing:-.02em", "bo", 0, 300) + text(302, 19, "2027", "text-align:center", "bo", 0, 300)
           + text(356, 27, "The Stone Barn", "text-align:center;font-weight:500", "bo", 0, 300) + text(392, 17, "Dorset", "text-align:center", "bo", 0, 300))
     + seal(180, 530, 29, "E&amp;J") + sprig(330, 628, 28, .9)),
]
page("concept-b-paper-suite", "B. The Paper Suite", "A luxury stationery set, filmed from above. A wax-sealed envelope opens, photo prints land on sage linen, each event has its own card, and it ends on an invitation worth a screenshot.",
     [LINEN, BLUE, WAX, PAPER], suite)

# ---------------------------------------------------------------- C: The Pop-up Book
NIGHT, CORAL, SUN, PINE, CREAM = "#1D2B57", "#F0745A", "#FFC857", "#1F6B5C", "#FFF6E6"
LAYER = 'style="filter:drop-shadow(0 -3px 4px rgba(20,25,50,.28)) drop-shadow(0 2px 2px rgba(20,25,50,.2))"'
CUT = 'style="filter:drop-shadow(0 5px 5px rgba(20,25,50,.35))"'


def hill(y, amp, colour, shift=0):
    return f'<path {LAYER} d="M-10 {y + shift}C70 {y - amp} 130 {y - amp} 190 {y}S310 {y + amp} 370 {y - shift}V660H-10Z" fill="{colour}"/>'


def tree(x, y, s, c="#2E8B74", c2="#1F6B5C"):
    return f'<g {CUT} transform="translate({x} {y}) scale({s})"><rect x="-4" y="-18" width="8" height="26" fill="#7A4A33"/><path d="M0 -104L32 -14H-32Z" fill="{c}"/><path d="M0 -104V-14H-32Z" fill="{c2}"/></g>'


def cloud(x, y, s, c="#fff"):
    return f'<path {CUT} transform="translate({x} {y}) scale({s})" d="M-44 14a17 17 0 0 1 8-31a25 25 0 0 1 46-9a20 20 0 0 1 32 16a13 13 0 0 1 2 24Z" fill="{c}"/>'


def balloon(cx, cy, r, ring, src, iw, ih, ix, iy, i):
    return (f'<defs><clipPath id="b{i}"><circle cx="{cx}" cy="{cy}" r="{r - 9}"/></clipPath></defs><g {CUT}><path d="M{cx - r * .42:.0f} {cy + r * .88:.0f}L{cx - 13} {cy + r + 30}H{cx + 13}L{cx + r * .42:.0f} {cy + r * .88:.0f}Z" fill="none" stroke="{NIGHT}" stroke-width="2"/>'
            f'<rect x="{cx - 15}" y="{cy + r + 28}" width="30" height="22" rx="5" fill="#A8643C"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="{ring}"/></g><image href="{src}" x="{ix}" y="{iy}" width="{iw}" height="{ih}" clip-path="url(#b{i})" preserveAspectRatio="none"/>')


def place(x, y, kind):
    roof = {"chapel": f'<path d="M-30 -52L0 -88L30 -52Z" fill="{CORAL}"/><path d="M0 -92C-15 -103 -10 -114 0 -106C10 -114 15 -103 0 -92Z" fill="{CORAL}"/>',
            "tent": f'<path d="M-46 -38Q-12 -50 0 -92Q12 -50 46 -38Z" fill="{SUN}"/><path d="M0 -92V-108L18 -101L0 -95" fill="{CORAL}" stroke="{CORAL}" stroke-width="2"/>',
            "barn": f'<path d="M-46 -44L-30 -74L0 -90L30 -74L46 -44Z" fill="{SUN}"/>'}[kind]
    wall = {"chapel": f'<rect x="-28" y="-54" width="56" height="58" fill="{CREAM}"/>', "tent": f'<rect x="-40" y="-39" width="80" height="43" fill="{CREAM}"/><path d="M-20 -39V4M20 -39V4" stroke="#E9D6B5" stroke-width="6"/>',
            "barn": f'<rect x="-40" y="-46" width="80" height="50" fill="#C8452F"/><path d="M-16 4V-30H16V4M-16 -30L16 4M16 -30L-16 4" fill="none" stroke="{CREAM}" stroke-width="3"/>'}[kind]
    door = "" if kind == "barn" else f'<path d="M-10 4V-18a10 10 0 0 1 20 0V4Z" fill="{NIGHT}"/>'
    return f'<g {CUT} transform="translate({x} {y}) scale(1.12)">{wall}{roof}{door}</g>'


stars = "".join(f'<circle cx="{(i * 83 + 21) % 352 + 4}" cy="{(i * 57 + 13) % 350 + 8}" r="{1.4 + i % 3 * .8}" fill="{CREAM}"/>' for i in range(38))
lantern = lambda x, y, s: f'<g {CUT} transform="translate({x} {y}) scale({s})"><path d="M-15 -18H15L19 14Q0 26 -19 14Z" fill="{SUN}"/><path d="M-15 -18H0V20Q-12 20 -19 14Z" fill="#FFDD8F"/></g>'
book = [
    ("1. The book opens", "The page lifts and the paper garden stands up, with the couple in the middle.",
     svg(f'<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#FFD9A8"/><stop offset="1" stop-color="#FFA98C"/></linearGradient><clipPath id="arch"><path d="M96 444V262a84 84 0 0 1 168 0V444Z"/></clipPath></defs><rect width="360" height="640" fill="url(#sky)"/>'
         f'<circle {CUT} cx="180" cy="262" r="150" fill="{SUN}"/>' + cloud(64, 206, .9) + cloud(312, 176, 1.0) + hill(388, 44, "#7CC3A2", 6) + tree(38, 452, 1.25) + tree(326, 450, 1.35) + hill(438, 30, "#3F9C80", -6)
         + f'<path {CUT} d="M84 456V262a96 96 0 0 1 192 0V456Z" fill="{CREAM}"/><g clip-path="url(#arch)"><image href="{COUPLE}" x="-222" y="174" width="520" height="292"/></g>'
         + hill(466, 22, PINE, 4) + tree(70, 520, .8, "#57B08F", "#3F9C80") + tree(296, 522, .85, "#57B08F", "#3F9C80") + f'<path {LAYER} d="M-10 520Q180 496 370 520V660H-10Z" fill="{NIGHT}"/>')
     + text(36, 21, "Once upon a June", f"color:{NIGHT};text-align:center", "ys") + text(530, 46, "Emily &amp; Jack", f"color:{CREAM};text-align:center;line-height:1", "ys") + text(591, 17, "June 12, 2027", f"color:{SUN};text-align:center;font-weight:800", "nu")),
    ("2. Up they go", "Each photo floats up in its own balloon, and paper clouds slide past.",
     svg('<defs><linearGradient id="day" x2="0" y2="1"><stop stop-color="#6FC3DF"/><stop offset="1" stop-color="#CDEBEA"/></linearGradient></defs><rect width="360" height="640" fill="url(#day)"/>'
         + cloud(52, 70, 1.0) + cloud(316, 322, 1.0) + balloon(116, 152, 98, CORAL, BRIDE, 236, 354, -10, 42, 1) + balloon(258, 300, 84, SUN, GROOM, 196, 294, 156, 218, 2) + balloon(96, 424, 72, PINE, COUPLE, 300, 169, -129, 352, 3)
         + cloud(300, 84, .8) + cloud(206, 492, 1.15) + hill(580, 28, "#3F9C80", 4) + tree(312, 602, .7, "#57B08F", "#3F9C80") + hill(612, 16, PINE, -4))),
    ("3. The village", "The hills roll down the page, and a building pops up for every event.",
     svg(f'<rect width="360" height="640" fill="#FFC9A3"/><circle {CUT} cx="300" cy="66" r="42" fill="{SUN}"/>' + hill(176, 26, "#9BD3AE", 8) + place(82, 232, "chapel") + tree(26, 244, .7) + hill(322, -26, "#5DB592", 8) + place(278, 392, "tent") + tree(336, 402, .7, "#1F6B5C", "#17544A")
         + hill(482, 26, PINE, 8) + place(82, 552, "barn") + tree(22, 572, .75, "#57B08F", "#3F9C80"))
     + text(40, 46, "The day", f"color:{NIGHT};line-height:1", "ys", 28)
     + "".join(text(y, 33, n, f"color:{c};line-height:1.05;text-align:{al}", "ys", x, 200) + text(y + 41, 17, f"{t}<br>{p}", f"color:{c};line-height:1.3;font-weight:800;text-align:{al}", "nu", x, 200)
               for (n, t, p), y, x, al, c in zip(EVENTS, (186, 340, 506), (146, 26, 146), ("left", "left", "left"), (NIGHT, NIGHT, CREAM)))),
    ("4. The moon", "The last page turns to night. The moon rises with the date and lanterns drift up.",
     svg(f'<rect width="360" height="640" fill="{NIGHT}"/>{stars}<circle {CUT} cx="180" cy="196" r="146" fill="#FFE7AE"/><circle cx="180" cy="196" r="132" fill="{CREAM}"/>' + cloud(44, 318, 1.1, "#4A5C98") + cloud(322, 296, 1.0, "#4A5C98")
         + lantern(40, 108, 1.0) + lantern(326, 130, 1.2) + lantern(326, 456, .8) + lantern(34, 440, .9) + hill(512, 32, "#34477F", 6) + place(180, 520, "barn") + tree(106, 530, .7, "#3F6F87", "#305872") + tree(262, 530, .75, "#3F6F87", "#305872") + hill(548, 20, "#141E40", -4))
     + text(92, 56, "June", f"color:{NIGHT};text-align:center;line-height:1", "ys") + text(138, 136, "12", f"color:{CORAL};text-align:center;line-height:1", "ys") + text(278, 17, "Saturday, 2027", f"color:{NIGHT};text-align:center;font-weight:800", "nu")
     + text(358, 32, "The Stone Barn", f"color:{CREAM};text-align:center;line-height:1.1", "ys") + text(399, 17, "Dorset", f"color:{CREAM};text-align:center;font-weight:800", "nu") + text(584, 23, "Emily &amp; Jack", f"color:{SUN};text-align:center", "ys")),
]
page("concept-c-pop-up-book", "C. The Pop-up Book", "A storybook made of cut paper. Each page turn stands up a new layered scene: the couple in a paper garden, photos in hot-air balloons, a building for every event, and the date on a rising moon.",
     ["#FFA98C", SUN, PINE, "#6FC3DF", NIGHT], book)
