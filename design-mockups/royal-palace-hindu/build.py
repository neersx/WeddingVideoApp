"""Royal Palace as a Hindu (Rajput) wedding template: two concepts, five 9:16 screens each.

    python3 build.py && ./render.sh

concept-a-rajmahal-dwar   Sindoor-and-gold haveli doors open onto a lake palace at dusk (Udaipur)
concept-b-hathi-pol       Pink City daylight: elephant gateway, Hawa Mahal windows, sheesh-mahal mirror work (Jaipur)

What changes from the current Royal Palace (which reads as Islamic):
  onion domes + minarets  -> chhatris (domed pavilions on pillars) and a lake palace
  emerald + gold          -> sindoor red, maroon, saffron, gold (A) / rose sandstone, ivory, gold (B)
  pointed ogee arches     -> cusped (multifoil) Rajput arches and jharokha windows
  hanging fanoos lanterns -> diyas, kalash, mango-leaf toran, rangoli
  plus an optional Devanagari blessing line (॥ श्री गणेशाय नमः ॥ / ॥ शुभ विवाह ॥)

Marigolds, toran, diyas and leaves are reused from the Marigold mockups' SVG
helpers so both templates share one visual vocabulary.
"""
import math
import random
from pathlib import Path

OUT = Path(__file__).parent
_helpers = (OUT.parent / "marigold-redesign" / "build.py").read_text()
exec(_helpers.split("# ---------------------------------------------------------------- page")[0])  # DEFS, mg, toran, swag, ...

PH = "../../render-service/preview-assets/photos/"
P1, P2, P3 = PH + "couple-1.jpg", PH + "couple-2.jpg", PH + "couple-3.jpg"
GOLD, MAROON, SINDOOR = "#D9A94E", "#5A0F1E", "#B3202E"

# ---------------------------------------------------------------- Rajput shapes


def cusped_arch(x, y, w, h, lobes=7, spring=0.42):
    """Multifoil Rajput arch: straight jambs, a crown of `lobes` scallops."""
    cx, sy = x + w / 2, y + h * spring
    rx, ry = w / 2, sy - y
    pts = [(cx - rx * math.cos(math.pi * i / lobes), sy - ry * math.sin(math.pi * i / lobes)) for i in range(lobes + 1)]
    d = [f"M{x:.1f} {y + h:.1f}", f"L{x:.1f} {sy:.1f}"]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        r = math.hypot(x1 - x0, y1 - y0) * 0.56
        d.append(f"A{r:.1f} {r:.1f} 0 0 1 {x1:.1f} {y1:.1f}")
    d.append(f"L{x + w:.1f} {y + h:.1f}Z")
    return "".join(d)


def chhatri(cx, base, s, fill, glow=None):
    """Domed pavilion on pillars with a kalash finial; s≈width."""
    p = []
    p.append(f'<rect x="{cx - s * .6:.1f}" y="{base - s * .12:.1f}" width="{s * 1.2:.1f}" height="{s * .12:.1f}"/>')
    for k in (-.42, -.14, .14, .42):
        p.append(f'<rect x="{cx + s * k - s * .045:.1f}" y="{base - s * .62:.1f}" width="{s * .09:.1f}" height="{s * .5:.1f}"/>')
    if glow:
        p.append(f'<rect x="{cx - s * .38:.1f}" y="{base - s * .58:.1f}" width="{s * .76:.1f}" height="{s * .44:.1f}" fill="{glow}" opacity=".55"/>')
    p.append(f'<path d="M{cx - s * .66:.1f} {base - s * .6:.1f}L{cx + s * .66:.1f} {base - s * .6:.1f}L{cx + s * .5:.1f} {base - s * .7:.1f}L{cx - s * .5:.1f} {base - s * .7:.1f}Z"/>')
    p.append(f'<path d="M{cx - s * .46:.1f} {base - s * .7:.1f}A{s * .46:.1f} {s * .42:.1f} 0 0 1 {cx + s * .46:.1f} {base - s * .7:.1f}Z"/>')
    p.append(f'<rect x="{cx - s * .02:.1f}" y="{base - s * 1.3:.1f}" width="{s * .04:.1f}" height="{s * .2:.1f}"/>'
             f'<circle cx="{cx}" cy="{base - s * 1.16:.1f}" r="{s * .05:.1f}"/>')
    return f'<g fill="{fill}">{"".join(p)}</g>'


def lake_palace(base, fill, lit="#FFC765", seed=1, reflect=True):
    """Udaipur-style palace on water: tiered white-stone block, lit jharokhas, chhatris."""
    rnd = random.Random(seed)
    body = [f'<rect x="-10" y="{base - 70}" width="{W + 20}" height="70"/>', f'<rect x="70" y="{base - 112}" width="220" height="44"/>',
            f'<rect x="128" y="{base - 150}" width="104" height="40"/>']
    wins = []
    for row, (y0, x0, x1) in enumerate(((base - 56, 6, W - 6), (base - 30, 6, W - 6), (base - 100, 80, 280), (base - 140, 136, 224))):
        x = x0
        while x < x1 - 10:
            if rnd.random() > .18:
                wins.append(f'<path d="{cusped_arch(x + 2, y0 + 3, 7, 11, lobes=3, spring=.5)}" fill="{lit}" opacity="{rnd.uniform(.45, .9):.2f}"/>')
            x += 14
    tops = chhatri(180, base - 150, 46, fill, lit) + chhatri(100, base - 112, 30, fill) + chhatri(260, base - 112, 30, fill) + \
        chhatri(30, base - 70, 26, fill) + chhatri(330, base - 70, 26, fill) + chhatri(140, base - 150, 20, fill) + chhatri(220, base - 150, 20, fill)
    g = f'<g fill="{fill}">{"".join(body)}</g>{tops}{"".join(wins)}'
    out = g
    if reflect:
        out += (f'<g transform="translate(0 {2 * base}) scale(1 -1)" opacity=".16" filter="url(#ripple)">{g}</g>'
                + "".join(f'<path d="M{rnd.uniform(0, W):.0f} {base + 8 + i * 9}h{rnd.uniform(20, 60):.0f}" stroke="#FFD58A" stroke-width="1" opacity=".35"/>' for i in range(14)))
    return out


def stars(n, seed, h=330):
    rnd = random.Random(seed)
    return "".join(f'<circle cx="{rnd.uniform(0, W):.0f}" cy="{rnd.uniform(0, h):.0f}" r="{rnd.uniform(.5, 1.4):.1f}" fill="#fff" opacity="{rnd.uniform(.3, .9):.2f}"/>' for _ in range(n))


def floating_diyas(y, n, seed, size=26):
    rnd = random.Random(seed)
    return "".join(f'<use href="#diya" x="{rnd.uniform(10, W - 40):.0f}" y="{y + rnd.uniform(0, 70):.0f}" width="{size}" height="{size}"/>' for _ in range(n))


def kalash(cx, cy, s, col=GOLD):
    """Pot with mango leaves and a coconut: the auspicious opening motif."""
    return (f'<g transform="translate({cx} {cy}) scale({s / 60})">'
            f'<path d="M-22 10C-30 30-18 48 0 48S30 30 22 10Z" fill="{col}"/><rect x="-16" y="2" width="32" height="9" rx="3" fill="{col}"/>'
            f'<path d="M-18 24H18" stroke="{MAROON}" stroke-width="2.4"/><circle cy="32" r="4" fill="{SINDOOR}"/>'
            + "".join(f'<path d="M0 2C{-6 + k * 4} -14 {-18 + k * 12} -20 {-26 + k * 17} -22C{-18 + k * 11} -10 {-8 + k * 5} -2 0 2Z" fill="#3F7A2A"/>' for k in range(4))
            + f'<ellipse cy="-14" rx="11" ry="13" fill="#9A5B2B"/><path d="M-10-20C-4-28 4-28 10-20" stroke="#C9962E" stroke-width="2" fill="none"/></g>')


def rangoli(cx, cy, r, cols=("#F07A12", "#B3202E", "#F6C54A", "#FFF4DA")):
    out = []
    for k, (rr, n, col) in enumerate(((r, 16, cols[0]), (r * .74, 12, cols[1]), (r * .5, 8, cols[2]), (r * .26, 6, cols[3]))):
        for i in range(n):
            out.append(f'<ellipse cx="{cx}" cy="{cy - rr * .68:.1f}" rx="{rr * .16:.1f}" ry="{rr * .34:.1f}" fill="{col}" transform="rotate({360 / n * i + k * 9} {cx} {cy})"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r * .12:.1f}" fill="{cols[1]}"/>')
    return f'<g transform="translate(0 {cy}) scale(1 .32) translate(0 {-cy})">{"".join(out)}</g>'


def elephant(x, y, s, fill, flip=False, trim=GOLD):
    """Caparisoned elephant facing right with a raised trunk, in a 100x80 box."""
    t = f"translate({x + (s if flip else 0)} {y}) scale({(-1 if flip else 1) * s / 100} {s / 100})"
    return (f'<g transform="{t}">'
            f'<g fill="{fill}"><ellipse cx="42" cy="44" rx="33" ry="22"/><rect x="14" y="48" width="12" height="30" rx="4"/>'
            f'<rect x="30" y="52" width="11" height="26" rx="4"/><rect x="56" y="50" width="12" height="28" rx="4"/>'
            f'<circle cx="72" cy="32" r="16"/><path d="M80 40C94 40 99 26 95 12C93 5 97 0 103 3" stroke="{fill}" stroke-width="8" fill="none" stroke-linecap="round"/>'
            f'<path d="M10 40C4 44 4 54 6 58" stroke="{fill}" stroke-width="2.5" fill="none"/></g>'
            f'<path d="M78 42C86 46 92 44 94 40" stroke="#FFF6E6" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
            f'<ellipse cx="64" cy="34" rx="9" ry="12" fill="{SINDOOR}" opacity=".85"/>'
            f'<path d="M22 26H60V52C52 60 30 60 22 52Z" fill="{SINDOOR}"/><path d="M22 26H60V52C52 60 30 60 22 52Z" fill="none" stroke="{trim}" stroke-width="2.4"/>'
            + "".join(f'<circle cx="{25 + i * 5}" cy="{56 + (2 if 2 < i < 5 else 0)}" r="1.6" fill="{trim}"/>' for i in range(8))
            + f'<path d="M64 18C68 14 78 14 82 20L76 26Z" fill="{trim}"/><circle cx="74" cy="28" r="1.8" fill="#2B0B10"/></g>')


def fireworks(cx, cy, r, col, n=20):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        out.append(f'<line x1="{cx + math.cos(a) * r * .35:.1f}" y1="{cy + math.sin(a) * r * .35:.1f}" x2="{cx + math.cos(a) * r:.1f}" y2="{cy + math.sin(a) * r:.1f}" stroke="{col}" stroke-width="1.4" stroke-linecap="round"/>'
                   f'<circle cx="{cx + math.cos(a) * r:.1f}" cy="{cy + math.sin(a) * r:.1f}" r="1.6" fill="#FFF6DA"/>')
    return "".join(out)


def svg(body, extra=""):
    return f'<svg class="layer" viewBox="0 0 {W} {H}" {extra}>{body}</svg>'


EXTRA_DEFS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
 <filter id="ripple"><feTurbulence type="fractalNoise" baseFrequency=".01 .2" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="8"/><feGaussianBlur stdDeviation=".6"/></filter>
 <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .15  0 0 0 0 .1  0 0 0 .12 0"/></filter>
 <pattern id="studs" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="2.6" fill="#E9C27A"/><circle cx="8" cy="8" r="1" fill="#FFF3C8"/></pattern>
 <pattern id="mirror" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M7 0L14 7L7 14L0 7Z" fill="#F4E9D8" stroke="#C9962E" stroke-width=".6"/><circle cx="7" cy="7" r="2" fill="#BFD6E6"/></pattern>
 <pattern id="jaali" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M8 0A8 8 0 0 0 16 8A8 8 0 0 0 8 16A8 8 0 0 0 0 8A8 8 0 0 0 8 0Z" fill="none" stroke="#E9C27A" stroke-width=".8"/></pattern>
</defs></svg>"""

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#EFE6DE;font-family:Montserrat,sans-serif;color:#2B1A22;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:28px}
.tag{font-size:12px;letter-spacing:.22em;text-transform:uppercase;font-weight:700;color:#A3192F}
h1{font-family:'Playfair Display',serif;font-size:38px;line-height:1.1;margin:6px 0 8px}
.idea{font-size:15px;line-height:1.55;color:#5c4650;max-width:1050px}
.sw{display:flex;gap:8px;align-items:center}
.sw i{width:34px;height:34px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.sw span{font-size:11px;color:#7c6670;margin-left:6px;max-width:150px;line-height:1.4}
.row{display:flex;gap:30px}
.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:26px;overflow:hidden;box-shadow:0 22px 50px rgba(60,25,20,.22),0 0 0 6px #1d1418}
.layer{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute;left:0;right:0;text-align:center}
.cap{margin-top:20px}
.cap b{display:block;font-size:14px;margin-bottom:4px}
.cap p{font-size:12.5px;line-height:1.5;color:#6b5560}
.pf{font-family:'Playfair Display',serif}
.cz{font-family:Cinzel,serif;letter-spacing:.24em;text-transform:uppercase}
.sc{font-family:'Great Vibes',cursive}
.dv{font-family:'Tiro Devanagari Hindi',serif}
.foil{background:linear-gradient(110deg,#9A6136 0%,#E9C27A 40%,#FFF1B5 50%,#D2A15E 62%,#A2683F 100%);-webkit-background-clip:text;color:transparent}
.ph{position:absolute;background-size:cover;background-position:center 30%}
"""


def page(tag, title, idea, swatches, swatch_note, screens):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    cells = "".join(f'<div class="cell"><div class="screen">{body}</div><div class="cap"><b>{name}</b><p>{note}</p></div></div>' for name, note, body in screens)
    return f"""<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Great+Vibes&family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Tiro+Devanagari+Hindi&display=block" rel="stylesheet">
<style>{CSS}</style></head><body>{DEFS}{EXTRA_DEFS}
<div class="top"><div><div class="tag">{tag}</div><h1>{title}</h1><p class="idea">{idea}</p></div>
<div class="sw">{sw}<span>{swatch_note}</span></div></div>
<div class="row">{cells}</div></body></html>"""


def arch_photo(x, y, w, h, src, frame=GOLD, lobes=7, stroke=4):
    d = cusped_arch(x, y, w, h, lobes)
    cid = f"c{abs(hash((x, y, w, h))) % 99999}"
    return (f'<svg class="layer" viewBox="0 0 {W} {H}"><defs><clipPath id="{cid}"><path d="{d}"/></clipPath></defs>'
            f'<image href="{src}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="xMidYMin slice" clip-path="url(#{cid})"/>'
            f'<path d="{d}" fill="none" stroke="{frame}" stroke-width="{stroke}"/>'
            f'<path d="{cusped_arch(x - 7, y - 7, w + 14, h + 7, lobes)}" fill="none" stroke="{frame}" stroke-width="1" opacity=".7"/></svg>')


def jharokha_top(x, w, y, fill):
    """Chhajja eave + bangaldar roof above a window."""
    return (f'<path d="M{x - 12} {y}L{x + w + 12} {y}L{x + w + 2} {y - 10}L{x - 2} {y - 10}Z" fill="{fill}"/>'
            f'<path d="M{x + 4} {y - 10}Q{x + w / 2} {y - 40} {x + w - 4} {y - 10}Z" fill="{fill}"/>'
            f'<circle cx="{x + w / 2}" cy="{y - 30}" r="3" fill="{fill}"/>')


# ---------------------------------------------------------------- A: Rajmahal Dwar (Udaipur, dusk)

DUSK = "linear-gradient(180deg,#1E1B44 0%,#5A2552 34%,#B4475A 60%,#EE9A5A 78%,#F7CC86 93%,#3A1C3A 93.2%,#24122C 100%)"
NIGHT = "linear-gradient(180deg,#0D0F2A 0%,#2A1640 55%,#5A2050 85%,#1A0E22 85.2%,#120A1A 100%)"


def a_doors():
    door = cusped_arch(40, 120, 280, 470, lobes=9, spring=.3)
    leaf = lambda x: (f'<rect x="{x}" y="140" width="128" height="450" fill="url(#doorG)"/>'
                      f'<rect x="{x + 12}" y="250" width="104" height="150" fill="none" stroke="{GOLD}" stroke-width="2.4"/>'
                      f'<rect x="{x + 12}" y="412" width="104" height="160" fill="url(#studs)" stroke="{GOLD}" stroke-width="2.4"/>'
                      f'<path d="{cusped_arch(x + 12, 160, 104, 80, 5, .55)}" fill="none" stroke="{GOLD}" stroke-width="2.4"/>')
    return f"""<div class="layer" style="background:linear-gradient(180deg,#7A2E26,#4A1A18)"></div>
<svg class="layer" viewBox="0 0 {W} {H}"><defs><clipPath id="door"><path d="{door}"/></clipPath>
<linearGradient id="doorG" x1="0" x2="1"><stop offset="0" stop-color="#5E0E1C"/><stop offset=".5" stop-color="#8C1C2C"/><stop offset="1" stop-color="#5E0E1C"/></linearGradient></defs>
<rect width="{W}" height="{H}" filter="url(#grain)"/>
<path d="{cusped_arch(22, 100, 316, 500, 9, .3)}" fill="#C98A5A"/><path d="{cusped_arch(22, 100, 316, 500, 9, .3)}" fill="url(#jaali)" opacity=".45"/>
<g clip-path="url(#door)"><rect x="40" y="100" width="280" height="500" fill="#3A0A12"/>{leaf(44)}{leaf(188)}
<rect x="177" y="100" width="6" height="500" fill="#FFE7A8"/><rect x="170" y="100" width="20" height="500" fill="#FFD27A" opacity=".35" filter="url(#ripple)"/>
<rect x="150" y="440" width="14" height="44" rx="7" fill="{GOLD}"/><rect x="196" y="440" width="14" height="44" rx="7" fill="{GOLD}"/></g>
<path d="{door}" fill="none" stroke="{GOLD}" stroke-width="5"/>
<g transform="translate(40 128)">{toran(280, 0, seed=8)}</g>
{kalash(180, 58, 46)}
{rangoli(180, 612, 90)}
<use href="#diya" x="2" y="560" width="46" height="46"/><use href="#diya" x="312" y="560" width="46" height="46"/></svg>
<div class="abs dv" style="top:16px;font-size:15px;color:#FFE2A8">॥ श्री गणेशाय नमः ॥</div>"""


def a_names():
    arch = cusped_arch(46, 40, 268, 360, 9, .34)
    return f"""<div class="layer" style="background:{DUSK}"></div>
{svg(stars(40, 3, 200) + lake_palace(596, "#2A1430", seed=2) + floating_diyas(600, 6, 4, 20) + f'<path d="{arch}" fill="rgba(30,10,30,.35)" stroke="{GOLD}" stroke-width="3"/>' + f'<path d="{cusped_arch(38, 32, 284, 372, 9, .34)}" fill="none" stroke="{GOLD}" stroke-width="1" opacity=".7"/>')}
<div class="abs" style="top:90px"><div class="dv" style="font-size:19px;color:#FFD98A">॥ शुभ विवाह ॥</div>
<div class="cz" style="font-size:8.5px;color:#FFE9C4;margin-top:12px">Together with their families</div></div>
<div class="abs sc foil" style="top:150px;font-size:66px;line-height:1">Richa</div>
<div class="abs pf" style="top:220px;font-size:20px;font-style:italic;color:#FFD98A">weds</div>
<div class="abs sc foil" style="top:246px;font-size:66px;line-height:1">Neeraj</div>
<div class="abs cz" style="top:334px;font-size:11px;color:#fff">12 · June · 2027</div>
<div class="abs pf" style="top:356px;font-size:13px;font-style:italic;color:#FFD98A">Jag Mandir, Udaipur</div>"""


def a_photos():
    wall = "linear-gradient(180deg,#E7B48C 0%,#D99A74 100%)"
    wins = [(110, 92, 140, 230, P1), (30, 368, 140, 200, P2), (190, 368, 140, 200, P3)]
    body = "".join(jharokha_top(x, w, y - 4, "#9C5A3C") for x, y, w, h, _ in wins)
    return f"""<div class="layer" style="background:{wall}"></div>
{svg('<rect width="360" height="640" filter="url(#grain)"/>' + '<rect width="360" height="640" fill="url(#jaali)" opacity=".18"/>' + body
     + '<rect x="0" y="600" width="360" height="40" fill="#9C5A3C"/>' + "".join(f'<rect x="{x}" y="590" width="14" height="10" fill="#9C5A3C"/>' for x in range(0, 360, 24)))}
{"".join(arch_photo(x, y, w, h, s, frame="#FFF3D6", stroke=5) for x, y, w, h, s in wins)}
{svg("".join(f'<rect x="{x - 4}" y="{y + h}" width="{w + 8}" height="8" fill="#9C5A3C"/>' for x, y, w, h, _ in wins) + swag(30, 330, 336, 18, 12, seed=31))}
<div class="abs cz" style="top:22px;font-size:10px;color:{MAROON};font-weight:700">Our story</div>"""


def a_events():
    items = [("Haldi", "Fri · 10 AM", "haldi"), ("Mehndi", "Fri · 4 PM", "mehndi"), ("Sangeet", "Fri · 8 PM", "sangeet"), ("Phere", "Sat · 7 PM", "phere")]
    icon = {
        "haldi": '<circle r="7" fill="#F6C54A"/>' + "".join(f'<ellipse cy="-13" rx="4" ry="7" fill="#F6A91B" transform="rotate({i * 45})"/>' for i in range(8)),
        "mehndi": '<path d="M-6 14V-2C-6-6-12-8-12-12M-6-2V-16M0-2V-18M6-2V-16M12 0V-12M-6 14H10C14 8 14 2 12 0" stroke="#9BD06A" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
        "sangeet": '<ellipse rx="16" ry="10" fill="none" stroke="#FFD98A" stroke-width="2.4"/><path d="M-16 0V10A16 10 0 0 0 16 10V0" fill="none" stroke="#FFD98A" stroke-width="2.4"/><path d="M-10-5L10 15M10-5L-10 15" stroke="#FFD98A" stroke-width="1.2"/>',
        "phere": '<path d="M-16 14H16L12 4H-12Z" fill="#C9962E"/><path d="M0-18C8-8 10 0 0 4C-10 0-8-8 0-18Z" fill="#FF8A2A"/><path d="M0-8C4-3 4 1 0 3C-4 1-4-3 0-8Z" fill="#FFE7A8"/>',
    }
    cells = []
    for i, (name, time, key) in enumerate(items):
        x, y = (22 if i % 2 == 0 else 190), (118 if i < 2 else 352)
        cells.append(f'<path d="{cusped_arch(x, y, 148, 214, 7, .38)}" fill="rgba(255,214,140,.07)" stroke="{GOLD}" stroke-width="2"/>'
                     f'<g transform="translate({x + 74} {y + 104})">{icon[key]}</g>'
                     f'<text x="{x + 74}" y="{y + 156}" text-anchor="middle" font-family="Playfair Display" font-size="22" fill="#FFF1DC">{name}</text>'
                     f'<text x="{x + 74}" y="{y + 180}" text-anchor="middle" font-family="Cinzel" font-size="9.5" letter-spacing="2" fill="{GOLD}">{time.upper()}</text>')
    sprig = "".join(f'<ellipse cy="-6" rx="3" ry="7" fill="{GOLD}" transform="rotate({a})"/>' for a in (-40, 0, 40))
    border = "".join(f'<g transform="translate({x} 612)">{sprig}</g>' for x in range(18, 360, 36))
    return f"""<div class="layer" style="background:radial-gradient(ellipse at 50% 30%,#7A1426 0%,#4A0A16 70%,#2E0610 100%)"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".12"/>' + toran(W, 0, seed=12) + "".join(cells) + border + '<path d="M0 590H360" stroke="#D9A94E" stroke-width="1" opacity=".6"/>')}
<div class="abs cz" style="top:72px;font-size:11px;color:#FFD98A">The festivities</div>"""


def a_finale():
    return f"""<div class="layer" style="background:{NIGHT}"></div>
{svg(stars(80, 9, 420) + fireworks(80, 120, 54, "#FFD98A") + fireworks(290, 90, 64, "#F4A6C0") + fireworks(200, 210, 40, "#FFB46A")
     + lake_palace(545, "#120A1E", seed=5) + floating_diyas(552, 8, 6, 22))}
<div class="abs cz" style="top:236px;font-size:8.5px;color:#FFE9C4">We can't wait to celebrate with you</div>
<div class="abs sc foil" style="top:258px;font-size:50px;line-height:1">Richa &amp; Neeraj</div>
<div class="abs cz" style="top:320px;font-size:10.5px;color:#fff">12 · June · 2027</div>
<div class="abs pf" style="top:608px;font-size:12px;font-style:italic;color:#FFD98A">With blessings of the Sharma &amp; Verma families</div>"""


# ---------------------------------------------------------------- B: Hathi Pol (Jaipur, daylight)

PINK = "linear-gradient(180deg,#F4C2AE 0%,#E39880 55%,#D07A66 100%)"


def b_gate():
    arch = cusped_arch(74, 214, 212, 330, 9, .36)
    return f"""<div class="layer" style="background:{PINK}"></div>
{svg('<rect width="360" height="640" filter="url(#grain)"/>'
     + f'<path d="M30 640V200H330V640Z" fill="#F7E6D2"/><path d="M30 200H330" stroke="{GOLD}" stroke-width="3"/>'
     + f'<path d="M30 640V200H330V640Z" fill="url(#mirror)" opacity=".28"/>'
     + chhatri(70, 202, 52, "#C96A56") + chhatri(290, 202, 52, "#C96A56") + chhatri(180, 202, 70, "#C96A56")
     + f'<path d="{arch}" fill="#FFF8EC" stroke="{SINDOOR}" stroke-width="5"/><path d="{cusped_arch(64, 204, 232, 340, 9, .36)}" fill="none" stroke="{GOLD}" stroke-width="2"/>'
     + swag(96, 264, 262, 22, 13, seed=41)
     + elephant(-8, 478, 130, "#8E3B32") + elephant(238, 478, 130, "#8E3B32", flip=True)
     + '<rect x="0" y="606" width="360" height="34" fill="#B5584A"/>' + falling_petals(14, 42, colours=("#F07A12", "#B3202E", "#F6A91B"), top=0, bottom=420))}
<div class="abs dv" style="top:30px;font-size:17px;color:{MAROON}">॥ श्री गणेशाय नमः ॥</div>
<div class="abs cz" style="top:58px;font-size:8.5px;color:#7A2A20">A royal invitation</div>
<div class="abs cz" style="top:310px;font-size:7.5px;color:#8C4A2A">Together with their families</div>
<div class="abs sc" style="top:330px;font-size:48px;line-height:.95;color:{SINDOOR}">Richa<br><span class="pf" style="font-size:18px;font-style:italic;color:#B87A2A">weds</span><br>Neeraj</div>
<div class="abs cz" style="top:510px;font-size:9.5px;color:#5A2A20">12 · 06 · 2027</div>"""


def b_photo():
    return f"""<div class="layer" style="background:#F7EDE0"></div>
{svg('<rect width="360" height="640" fill="url(#mirror)" opacity=".55"/>' + f'<path d="{cusped_arch(34, 66, 292, 450, 9, .34)}" fill="#FFF8EC" stroke="{GOLD}" stroke-width="3"/>' + toran(W, 0, seed=44))}
{arch_photo(52, 84, 256, 420, P3, frame=SINDOOR, lobes=9, stroke=5)}
{svg(swag(52, 308, 120, 26, 14, seed=45) + "".join(f'<circle cx="{180 + 150 * math.cos(a):.0f}" cy="{290 + 240 * math.sin(a):.0f}" r="2.4" fill="#FFF" opacity=".9"/>' for a in (0.4, 1.9, 2.8, 4.4, 5.3)))}
<div class="abs pf" style="top:530px;font-size:24px;font-style:italic;color:{MAROON}">The day we said yes</div>
<div class="abs cz" style="top:570px;font-size:9px;color:{SINDOOR}">Roka · February 2026</div>"""


def b_hawa():
    rnd = random.Random(7)
    small = []
    for row in range(12):
        y = 40 + row * 50
        for col in range(9):
            x = 8 + col * 39
            small.append(f'<path d="{cusped_arch(x, y, 28, 40, 5, .45)}" fill="#F7E6D2" stroke="#FFFFFF" stroke-width="1.4"/>'
                         f'<path d="{cusped_arch(x + 5, y + 8, 18, 30, 3, .45)}" fill="{["#7A3A3A", "#9B4A40", "#5A2830"][rnd.randrange(3)]}" opacity=".55"/>'
                         + jharokha_top(x, 28, y, "#D9806A"))
    wins = [(96, 88, 168, 236, P1), (30, 380, 140, 200, P2), (190, 380, 140, 200, P3)]
    plates = "".join(f'<path d="{cusped_arch(x - 14, y - 14, w + 28, h + 28, 7, .42)}" fill="#E39880"/>' + jharokha_top(x - 14, w + 28, y - 14, "#C96A56") for x, y, w, h, _ in wins)
    return f"""<div class="layer" style="background:#E39880"></div>
{svg("".join(small) + plates)}
{"".join(arch_photo(x, y, w, h, s, frame="#FFF8EC", stroke=5) for x, y, w, h, s in wins)}
<div class="abs" style="top:10px"><span class="cz" style="font-size:9.5px;color:#fff;background:{SINDOOR};padding:5px 12px;border-radius:999px">Our story</span></div>"""


def b_events():
    items = [("Haldi", "Friday · 10 AM", "Courtyard"), ("Mehndi", "Friday · 4 PM", "Rose garden"), ("Sangeet", "Friday · 8 PM", "Durbar hall"),
             ("Phere", "Saturday · 7 PM", "Lakeside mandap"), ("Reception", "Saturday · 9 PM", "Sheesh Mahal")]
    rows = "".join(
        f'<div style="display:flex;align-items:center;gap:12px;padding:11px 14px;margin-bottom:9px;background:#FFF8EC;border:1.5px solid {GOLD};border-radius:60px 60px 10px 10px">'
        f'<svg width="30" height="30" viewBox="-15 -15 30 30"><g transform="scale(.42)">{kalash(0, -6, 60, SINDOOR if i % 2 else GOLD)}</g></svg>'
        f'<div style="flex:1;text-align:left"><div class="pf" style="font-size:19px;font-weight:700;color:{MAROON}">{n}</div><div style="font-size:10px;color:#8C5A4A">{v}</div></div>'
        f'<div class="cz" style="font-size:8.5px;color:{SINDOOR};letter-spacing:.12em;text-align:right">{t}</div></div>' for i, (n, t, v) in enumerate(items))
    return f"""<div class="layer" style="background:{PINK}"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".25"/>' + elephant(10, 30, 70, "#8E3B32") + elephant(280, 30, 70, "#8E3B32", flip=True))}
<div class="abs dv" style="top:44px;font-size:16px;color:{MAROON}">मंगल उत्सव</div>
<div class="abs cz" style="top:72px;font-size:10px;color:#fff">The celebrations</div>
<div style="position:absolute;left:24px;right:24px;top:122px">{rows}</div>"""


def b_finale():
    diyas = "".join(f'<use href="#diya" x="{x - 22}" y="560" width="44" height="44"/>' for x in (50, 115, 180, 245, 310))
    return f"""<div class="layer" style="background:radial-gradient(ellipse at 50% 35%,#FFF8EC 0%,#F7E3C8 60%,#EBC9A6 100%)"></div>
{svg('<rect width="360" height="640" fill="url(#mirror)" opacity=".22"/>' + rangoli(180, 520, 120, ("#F6C54A", "#E39880", "#F07A12", "#FFF4DA")) + toran(W, 0, seed=51)
     + falling_petals(24, 52, colours=("#F07A12", "#B3202E", "#F6A91B", "#E39880"), top=40, bottom=540) + diyas)}
<div class="abs cz" style="top:96px;font-size:9px;color:#8C4A2A">Save the date</div>
<div class="abs pf foil" style="top:118px;font-size:120px;font-weight:700;line-height:1">12</div>
<div class="abs cz" style="top:248px;font-size:16px;color:{MAROON}">June 2027</div>
<div class="abs" style="top:290px"><div class="sc" style="font-size:40px;color:{SINDOOR}">Richa &amp; Neeraj</div>
<div style="font-size:12px;font-weight:600;color:#5A2A20;margin-top:8px">Phere at 7:00 PM · City Palace, Jaipur</div>
<div class="pf" style="font-size:13px;font-style:italic;color:#8C4A2A;margin-top:18px">With blessings of the Sharma &amp; Verma families</div></div>"""


BOARDS = {
    "concept-a-rajmahal-dwar": page(
        "Concept A · closest to today's Royal Palace", "Rajmahal Dwar — Udaipur at dusk",
        "Keeps the template's story (doors open on the beat → names → photos in palace windows → one arch per event → fireworks) but "
        "swaps every Islamic cue for a Rajput one: carved sindoor haveli doors with brass studs, a kalash and mango-leaf toran over the "
        "doorway, a lake palace with chhatris instead of domes and minarets, cusped arches instead of ogee arches, and floating diyas.",
        ["#5A0F1E", "#B3202E", "#D9A94E", "#F07A12", "#1E1B44", "#FFF1DC"], "maroon, sindoor, gold, marigold, dusk indigo, ivory",
        [("1 · The doors", "Sindoor doors with brass studs; ॥ श्री गणेशाय नमः ॥ and a kalash above, toran, rangoli and two diyas. Light seam, then they swing open on the first bar.", a_doors()),
         ("2 · Names", "Cusped Rajput arch over a lake palace at dusk. ॥ शुभ विवाह ॥, foil names with 'weds', date and venue. Diyas drift on the water.", a_names()),
         ("3 · Photos in jharokhas", "Rose-sandstone wall, up to three photos in cusped jharokha windows with chhajja roofs; a marigold swag links them.", a_photos()),
         ("4 · Festivities", "Haldi, Mehndi, Sangeet, Phere — each arch draws in on the beat with its own icon (turmeric flower, henna hand, dholak, sacred fire).", a_events()),
         ("5 · Finale", "Fireworks over the lake palace, floating diyas, family blessing line. Replaces the mosque-like skyline.", a_finale())]),
    "concept-b-hathi-pol": page(
        "Concept B · brighter, more festive", "Hathi Pol — Jaipur Pink City",
        "Daylight version for families who want colour rather than night luxe. Two caparisoned elephants with raised trunks flank a "
        "cusped palace gate, Hawa Mahal's honeycomb of jharokhas holds the photos, sheesh-mahal mirror-work frames the single photo, "
        "and the save-the-date sits on a rangoli with a row of diyas.",
        ["#E39880", "#F7E6D2", "#B3202E", "#5A0F1E", "#D9A94E", "#F07A12"], "pink-city sandstone, ivory, sindoor, maroon, gold, marigold",
        [("1 · Elephant gate", "Elephants walk in from both sides and raise their trunks on the beat; garland drops across the gate; names in sindoor script.", b_gate()),
         ("2 · Sheesh Mahal photo", "One photo in a cusped arch on mirror-work; glints travel round the mosaic. Per-photo caption.", b_photo()),
         ("3 · Hawa Mahal", "Photos open in the big windows of the pink honeycomb façade, the small jharokhas flicker as if curtains move.", b_hawa()),
         ("4 · Celebrations", "Palace-arch cards with a kalash per event; up to five events with venue lines. Heading in Hindi (मंगल उत्सव).", b_events()),
         ("5 · Save the date", "Foil date over a rangoli, rose and marigold petals shower, five diyas light in turn, family blessing.", b_finale())]),
}

for name, html in BOARDS.items():
    (OUT / f"{name}.html").write_text(html)
    print("wrote", name)
