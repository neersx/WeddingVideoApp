"""Poster: three redesign directions, four 9:16 screens each.

    python3 build.py && ./render.sh

concept-a-now-showing   The couple as a film one-sheet: billing block, starring cards, showtimes, red curtain
concept-b-two-circles   Swiss modernist: two circles overlap and the couple appear where they meet
concept-c-gig-print     Two-ink screen-printed gig poster: duotone photos, groovy lettering, festival line-up

Every screen uses only what the create form collects: names, date, venue, city,
message, photos and events. Photos are the ai-story-samples placeholders.
"""
from math import cos, pi, sin
from pathlib import Path

OUT = Path(__file__).parent
PH = "../../render-service/public/ai-story-samples/"
COUPLE, BRIDE, GROOM = PH + "couple-english-garden.webp", PH + "bride-garden.webp", PH + "groom-suit.webp"
FACES = "87% 50%"  # keeps both faces in a tall crop of the wide couple photo
EVENTS = [("Ceremony", "4:30", "The Meadow"), ("Cocktails", "5:30", "The Orchard"), ("Reception", "6:30", "The Barn")]

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#ECEAE6;font-family:Inter,sans-serif;color:#1d1b1a;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:30px}
h1{font-size:38px;letter-spacing:-.03em;line-height:1.1;margin-bottom:10px}
.idea{font-size:15.5px;line-height:1.55;color:#55504c;max-width:940px}
.sw{display:flex;gap:8px}.sw i{width:36px;height:36px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)}
.row{display:flex;gap:34px}.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:22px;overflow:hidden;box-shadow:0 20px 44px rgba(30,20,20,.22)}
.cap{margin-top:18px}.cap b{display:block;font-size:15px;margin-bottom:4px}.cap p{font-size:13px;line-height:1.5;color:#625c57}
.a{position:absolute}.full{position:absolute;inset:0;width:100%;height:100%}.c{left:0;right:0;text-align:center}
.is{font-family:'Instrument Serif',serif}.six{font-family:'Six Caps',sans-serif}.it{font-family:'Inter Tight',sans-serif}.sh{font-family:Shrikhand,serif}.dm{font-family:'DM Sans',sans-serif}
"""
FONTS = ("https://fonts.googleapis.com/css2?family=DM+Sans:wght@500;700;800&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;600;700;800"
         "&family=Inter+Tight:wght@500;600;700;800&family=Shrikhand&family=Six+Caps&display=block")


def page(slug, title, idea, swatches, screens):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    cells = "".join(f'<div class="cell"><div class="screen">{b}</div><div class="cap"><b>{n}</b><p>{p}</p></div></div>' for n, p, b in screens)
    (OUT / f"{slug}.html").write_text(
        f'<!doctype html><html><head><meta charset="utf-8"><link href="{FONTS}" rel="stylesheet"><style>{CSS}</style></head><body>'
        f'<div class="top"><div><h1>{title}</h1><p class="idea">{idea}</p></div><div class="sw">{sw}</div></div><div class="row">{cells}</div></body></html>')


def box(x, y, w, h, style="", body="", cls=""):
    return f'<div class="a {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{style}">{body}</div>'


def photo(x, y, w, h, src, pos="50% 20%", style="", size="cover"):
    return box(x, y, w, h, f"background:url({src}) {pos}/{size} no-repeat;{style}")


def text(y, size, body, style="", cls="", x=0, w=360):
    return f'<div class="a {cls}" style="left:{x}px;width:{w}px;top:{y}px;font-size:{size}px;{style}">{body}</div>'


def svg(body):
    return f'<svg class="full" viewBox="0 0 360 640">{body}</svg>'


# ---------------------------------------------------------------- A: Now Showing
IVORY, CRIMSON, NIGHT = "#F6EBD8", "#B3202A", "#15130F"


def billing(y, colour):
    s = lambda t: f'<span style="font-size:.62em;vertical-align:.32em;margin:0 3px 0 6px">{t}</span>'
    return text(y, 25, f'{s("THE FAMILIES OF")}EMMA &amp; JAMES {s("PRESENT")}A WEDDING<br>{s("ON LOCATION AT")}WILDFLOWER FARM {s("IN")}HUDSON VALLEY',
                f"color:{colour};text-align:center;line-height:1.16;letter-spacing:.07em;white-space:nowrap", "six")


def ticket(y, name, time, place):
    hole = lambda x: f'<div class="a" style="left:{x}px;top:50%;width:22px;height:22px;margin-top:-11px;border-radius:50%;background:{CRIMSON}"></div>'
    return box(26, y, 308, 118, f"background:{IVORY};color:{NIGHT}",
               hole(-11) + hole(297) + f'<div class="a" style="left:204px;top:12px;bottom:12px;border-left:2px dashed rgba(21,19,15,.35)"></div>'
               + text(21, 38, name, "line-height:1", "is", 26, 176) + text(69, 14, place, "font-weight:600;color:#5d5243", "", 27, 170)
               + text(27, 41, time, f"line-height:1;text-align:center;color:{CRIMSON}", "is", 206, 90) + text(72, 13, "PM", "text-align:center;font-weight:700;letter-spacing:.08em", "", 206, 90))


CURTAIN = ("background:radial-gradient(ellipse 85% 60% at 50% 42%,rgba(255,170,120,.28),transparent 70%),linear-gradient(180deg,rgba(20,0,0,.55),transparent 25%,transparent 70%,rgba(20,0,0,.65)),"
           "repeating-linear-gradient(90deg,#6d0d16 0,#a51c27 13px,#c22c35 20px,#96161f 30px,#5d0a12 40px)")
film = [
    ("1. The one-sheet", "The photo pushes in slowly, the title fades up and the credits settle underneath.",
     photo(0, 0, 360, 640, COUPLE, FACES) + box(0, 0, 360, 640, "background:linear-gradient(180deg,rgba(15,15,10,.55),transparent 20%,transparent 42%,rgba(15,15,10,.82) 68%,#12110d 88%)")
     + text(22, 20, "This June, two families become one", f"color:{IVORY};text-align:center;font-style:italic", "is")
     + text(352, 92, "Emma<br>&amp; James", f"color:{IVORY};text-align:center;line-height:.82;letter-spacing:-.03em", "is")
     + billing(530, "#D9CDB8") + text(602, 13, "JUNE 12, 2027", "color:#FF6B5E;text-align:center;font-weight:700;letter-spacing:.12em")),
    ("2. Starring", "Each partner gets a title card, cut on the beat. Extra photos play as more stills.",
     photo(0, 0, 360, 318, BRIDE, "50% 12%") + photo(0, 322, 360, 318, GROOM, "50% 14%")
     + box(0, 0, 360, 318, "background:linear-gradient(0deg,rgba(15,12,8,.8),transparent 52%)") + box(0, 322, 360, 318, "background:linear-gradient(0deg,rgba(15,12,8,.85),transparent 52%)")
     + box(0, 318, 360, 4, f"background:{NIGHT}")
     + text(210, 17, "Starring", f"color:{IVORY};font-style:italic", "is", 24) + text(224, 80, "Emma", f"color:{IVORY};line-height:1;letter-spacing:-.03em", "is", 22)
     + text(532, 17, "and", f"color:{IVORY};font-style:italic", "is", 24) + text(546, 80, "James", f"color:{IVORY};line-height:1;letter-spacing:-.03em", "is", 22)),
    ("3. Showtimes", "Events drop in as tickets. Skipped when there are none; long lists run over two screens.",
     box(0, 0, 360, 640, f"background:{CRIMSON}") + text(44, 72, "Showtimes", f"color:{IVORY};text-align:center;line-height:1;letter-spacing:-.03em", "is")
     + text(124, 15, "Saturday, June 12", f"color:{IVORY};text-align:center;font-weight:600")
     + "".join(ticket(172 + i * 136, *e) for i, e in enumerate(EVENTS)) + text(592, 18, "Wildflower Farm, Hudson Valley", f"color:{IVORY};text-align:center;font-style:italic", "is")),
    ("4. One day only", "The curtain closes on the date, the venue and the couple's message.",
     f'<div class="full" style="{CURTAIN}"></div>' + text(78, 26, "One day only", f"color:{IVORY};text-align:center;font-style:italic", "is")
     + text(122, 132, "June<br>12", f"color:{IVORY};text-align:center;line-height:.8;letter-spacing:-.04em;text-shadow:0 6px 24px rgba(40,0,0,.5)", "is")
     + text(348, 15, "Saturday, 2027", f"color:{IVORY};text-align:center;font-weight:600")
     + text(396, 35, "Wildflower Farm", f"color:{IVORY};text-align:center;line-height:1", "is") + text(438, 15, "Hudson Valley, New York", f"color:{IVORY};text-align:center;font-weight:500")
     + text(500, 20, "We can't wait to celebrate<br>with you.", f"color:{IVORY};text-align:center;font-style:italic;line-height:1.2", "is")
     + text(574, 24, "Emma &amp; James", f"color:{IVORY};text-align:center", "is")),
]
page("concept-a-now-showing", "A. Now Showing", "Your wedding as a film poster. The couple's photo fills the frame, with their names as the title and the venue in the credits. Events become showtimes, and a red curtain closes on the date.",
     [NIGHT, CRIMSON, IVORY, "#FF6B5E"], film)

# ---------------------------------------------------------------- B: Two Circles
RED, INK, PAPER = "#E4312B", "#111111", "#F5F4F0"
BW = "filter:grayscale(1) contrast(1.12)"
tight = "letter-spacing:-.05em;line-height:.88;font-weight:700"


def arow(y, name, time, place):
    return (box(24, y, 312, 2, "background:#fff") + text(y + 13, 94, time, f"color:#fff;{tight};letter-spacing:-.065em", "it", 18, 220)
            + text(y + 16, 19, name, "color:#fff;font-weight:700;letter-spacing:-.01em", "it", 224, 120) + text(y + 41, 14.5, place, "color:#fff;font-weight:500;line-height:1.25", "it", 224, 112))


swiss = [
    ("1. Two become one", "A red and a black circle roll in from each side. The photo appears where they overlap.",
     box(0, 0, 360, 640, f"background:{PAPER}")
     + svg(f'<defs><clipPath id="l"><circle cx="126" cy="262" r="158"/></clipPath><clipPath id="r"><circle cx="234" cy="262" r="158"/></clipPath></defs>'
           f'<circle cx="126" cy="262" r="158" fill="{RED}"/><circle cx="234" cy="262" r="158" fill="{INK}"/>'
           f'<g clip-path="url(#l)"><g clip-path="url(#r)"><image href="{COUPLE}" x="-353" y="112" width="711" height="400" style="{BW}"/></g></g>')
     + text(30, 14.5, "Saturday<br>June 12, 2027", "font-weight:600;line-height:1.25", "it", 24, 150) + text(30, 14.5, "Wildflower Farm<br>Hudson Valley", "font-weight:600;line-height:1.25;text-align:right", "it", 186, 150)
     + text(464, 88, "Emma<br>&amp; James", tight, "it", 20)),
    ("2. The photos", "Quarter circles turn to reveal each photo. The grid adapts from one photo to six.",
     box(0, 0, 360, 640, f"background:{PAPER}")
     + photo(0, 0, 180, 213, BRIDE, "45% 8%", f"{BW};border-radius:0 0 180px 0", "235px") + box(180, 0, 180, 213, f"background:{RED}") + box(180, 33, 180, 180, f"background:{PAPER};border-radius:180px 0 0 0")
     + box(0, 213, 180, 213, f"background:{INK}") + box(0, 213, 180, 180, f"background:{RED};border-radius:0 0 180px 0") + photo(180, 213, 180, 213, GROOM, "48% 10%", f"{BW};border-radius:180px 0 0 0", "235px")
     + photo(0, 426, 360, 214, COUPLE, "100% 22%", f"{BW};border-radius:0 0 0 0", "620px")),
    ("3. The times", "Times count up like a departures board. Big enough to read on any phone.",
     box(0, 0, 360, 640, f"background:{RED}") + text(32, 66, "The day", f"color:#fff;{tight}", "it", 21)
     + "".join(arow(150 + i * 136, *e) for i, e in enumerate(EVENTS)) + box(24, 558, 312, 2, "background:#fff")
     + text(574, 14.5, "All times PM", "color:#fff;font-weight:600", "it", 24) + text(574, 14.5, "June 12, 2027", "color:#fff;font-weight:600;text-align:right", "it", 186, 150)),
    ("4. The date", "The day lands full size as the red circle returns behind it.",
     box(0, 0, 360, 640, f"background:{PAPER}") + box(88, 74, 330, 330, f"background:{RED};border-radius:50%")
     + text(26, 66, "June", tight, "it", 21) + text(86, 372, "12", "font-weight:800;letter-spacing:-.09em;line-height:.86;white-space:nowrap", "it", -8, 420)
     + text(436, 30, "Wildflower Farm", "font-weight:700;letter-spacing:-.035em", "it", 22, 320) + text(476, 15, "Hudson Valley, New York", "font-weight:600", "it", 24)
     + box(24, 516, 312, 2, f"background:{INK}") + text(532, 15, "Together with their families, Emma and James invite you to celebrate with them.", "font-weight:500;line-height:1.35", "it", 24, 200)
     + text(532, 15, "Saturday<br>2027", "font-weight:700;line-height:1.35;text-align:right", "it", 236, 100)),
]
page("concept-b-two-circles", "B. Two Circles", "Swiss modernist, and the closest to today's Poster. One idea runs through it: two circles meet, and the couple appear where they overlap. Black-and-white photos, huge type and one strong red.",
     [PAPER, INK, RED], swiss)

# ---------------------------------------------------------------- C: Gig Print
BLUE, PINK, YEL, CREAM = "#2B3A9E", "#FF6F7D", "#FFC93C", "#F8F0DF"
DUO = ('<svg width="0" height="0" style="position:absolute"><filter id="duo{0}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .5 .17 0 0 .33 .5 .17 0 0 .33 .5 .17 0 0 0 0 0 1 0"/>'
       '<feComponentTransfer><feFuncR type="table" tableValues=".13 .55 {1}"/><feFuncG type="table" tableValues=".17 .33 {2}"/><feFuncB type="table" tableValues=".52 .62 {3}"/></feComponentTransfer></filter></svg>')
DOTS = f"background-image:radial-gradient({BLUE} 27%,transparent 30%);background-size:5px 5px;opacity:.16"


def flower(cx, cy, r, fill, n=8, centre=None):
    petals = "".join(f'<circle cx="{cx + r * .66 * cos(2 * pi * i / n):.1f}" cy="{cy + r * .66 * sin(2 * pi * i / n):.1f}" r="{r * .34:.1f}"/>' for i in range(n))
    mid = f'<circle cx="{cx}" cy="{cy}" r="{r * .26:.1f}" fill="{centre}"/>' if centre else ""
    return f'<g fill="{fill}"><circle cx="{cx}" cy="{cy}" r="{r * .72:.1f}"/>{petals}</g>{mid}'


def rays(cx, cy, colour, n=16, r=760):
    out = []
    for i in range(n):
        a, b = 2 * pi * i / n, 2 * pi * (i + .5) / n
        out.append(f"M{cx} {cy}L{cx + r * cos(a):.0f} {cy + r * sin(a):.0f}L{cx + r * cos(b):.0f} {cy + r * sin(b):.0f}Z")
    return f'<path d="{"".join(out)}" fill="{colour}"/>'


def waves(y, colours, step=24):
    return "".join(f'<path d="M0 {y + i * step} C70 {y - 46 + i * step} 120 {y - 46 + i * step} 180 {y + i * step} S290 {y + 46 + i * step} 360 {y + i * step} V640 H0Z" fill="{c}"/>' for i, c in enumerate(colours))


def petal_clip(cx, cy, r, n=8):
    return f'<circle cx="{cx}" cy="{cy}" r="{r * .72:.1f}"/>' + "".join(f'<circle cx="{cx + r * .66 * cos(2 * pi * i / n):.1f}" cy="{cy + r * .66 * sin(2 * pi * i / n):.1f}" r="{r * .34:.1f}"/>' for i in range(n))


off = f"text-shadow:3px 3px 0 {PINK}"
gig = [
    ("1. The headliners", "Sun rays turn slowly, the flower opens on the photo and the names print in one ink at a time.",
     DUO.format("a", ".99", ".93", ".84") + box(0, 0, 360, 640, f"background:{CREAM}")
     + svg(rays(180, 262, YEL) + flower(186, 268, 172, PINK) + f'<defs><clipPath id="fl">{petal_clip(180, 262, 162)}</clipPath></defs>'
           f'<g clip-path="url(#fl)"><image href="{COUPLE}" x="-386" y="96" width="755" height="425" filter="url(#duoa)"/></g>')
     + text(30, 25, "Live and in love", f"color:{BLUE};text-align:center", "sh")
     + box(0, 448, 360, 192, f"background:{BLUE}") + text(462, 66, "Emma<br>&amp; James", f"color:{CREAM};text-align:center;line-height:.95;{off}", "sh")
     + text(598, 15.5, "Saturday, June 12, 2027", f"color:{YEL};text-align:center;font-weight:700", "dm")),
    ("2. The photos", "Full-screen prints, each in a new pair of inks. The message sits on the last one.",
     DUO.format("b", "1", ".82", ".78") + photo(0, 0, 360, 640, BRIDE, "50% 0%", "filter:url(#duob)") + box(0, 0, 360, 640, DOTS)
     + svg(flower(322, 62, 66, YEL, centre=PINK) + flower(26, 372, 50, PINK, centre=YEL) + waves(462, [YEL, PINK, BLUE], 20))
     + text(552, 25, "Come dance with us<br>under the stars", f"color:{CREAM};text-align:center;line-height:1.15", "sh")),
    ("3. The line-up", "Events set like a festival bill, each bouncing in on the beat.",
     box(0, 0, 360, 640, f"background:{YEL}") + svg(waves(508, [PINK, CREAM, BLUE], 26) + flower(338, 300, 56, PINK, centre=CREAM))
     + text(38, 46, "The line-up", f"color:{BLUE};line-height:1", "sh", 26)
     + "".join(text(124 + i * 116, 50, n, f"color:{BLUE};line-height:1", "sh", 26) + text(181 + i * 116, 17, f"{t} PM, {p}", f"color:{BLUE};font-weight:700", "dm", 28) for i, (n, t, p) in enumerate(EVENTS))
     + text(597, 15.5, "Wildflower Farm, Hudson Valley", f"color:{CREAM};text-align:center;font-weight:700", "dm")),
    ("4. The date", "The flower blooms to fill the screen and the date stamps on top.",
     box(0, 0, 360, 640, f"background:{PINK}") + svg(rays(180, 250, "#FF8A8F") + flower(180, 250, 208, YEL) + flower(180, 250, 158, CREAM))
     + text(152, 66, "June", f"color:{BLUE};text-align:center;line-height:1", "sh") + text(206, 148, "12", f"color:{BLUE};text-align:center;line-height:1;text-shadow:4px 4px 0 {PINK}", "sh")
     + box(0, 474, 360, 166, f"background:{BLUE}") + text(494, 35, "Wildflower Farm", f"color:{CREAM};text-align:center;line-height:1.1", "sh")
     + text(541, 16, "Hudson Valley, New York", f"color:{CREAM};text-align:center;font-weight:700", "dm") + text(587, 20, "Emma &amp; James", f"color:{YEL};text-align:center", "sh")),
]
page("concept-c-gig-print", "C. Gig Print", "A screen-printed concert poster with the couple as headliners. Photos print in two inks, so even mismatched phone pictures look like one set. Groovy lettering, flowers and a festival line-up.",
     [BLUE, PINK, YEL, CREAM], gig)
