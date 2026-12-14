"""Confetti Pop (birthday) — three redesign directions + a no-photo backdrop library.

    python3 build.py && ./render.sh

Rules every concept follows:
  * Max ONE photo. It's the hero of the opening, never a slideshow.
  * No photo -> the template picks an illustrated backdrop from the library (board D),
    and the AGE NUMBER becomes the hero instead of the photo.
  * Optional `age` drives the motion pack: Kid (1-12) vs Grown-up (13+), with
    milestone flourishes (1, 16, 18, 21, 30, 40, 50, 60+).

concept-a-balloon-pop    Evolves today's look: balloons, bunting, cake | gold disco & champagne
concept-b-big-number     The age IS the design: photo-filled sticker number | neon sign
concept-c-surprise-box   A gift box opens on the beat: photo on a spring | emerald & gold keepsake box
board-d-backdrops        The 8 no-photo backdrops + the kid/grown-up motion rules
Photos are the render-service preview couples (placeholders only).
"""
import math
import random
from pathlib import Path

OUT = Path(__file__).parent
PH = "../../render-service/preview-assets/photos/"
P1, P2, P3 = PH + "couple-1.jpg", PH + "couple-2.jpg", PH + "couple-3.jpg"
W, H = 360, 640
CANDY = ["#FF5A7A", "#FFD447", "#42C6D7", "#7454D8", "#FF8E3C", "#5ED68A"]
GOLD = ["#F5DFA8", "#E8C27A", "#C9973F", "#FFF1C1"]
NEON = ["#FF4FD8", "#3DF2FF", "#FFE45C", "#8B5CFF"]

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#F1ECF4;font-family:Inter,sans-serif;color:#221C2E;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:22px}
.tag{font-size:12px;letter-spacing:.22em;text-transform:uppercase;font-weight:700;color:#E2416A}
h1{font-family:Fredoka,sans-serif;font-weight:700;font-size:40px;line-height:1.1;margin:6px 0 8px}
.idea{font-size:15px;line-height:1.55;color:#5a5068;max-width:980px}
.sw{display:flex;gap:8px;align-items:center}
.sw i{width:30px;height:30px;border-radius:9px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.sw span{font-size:11px;color:#7c7088;margin-left:6px;max-width:190px;line-height:1.4}
.rowlab{display:flex;align-items:center;gap:12px;margin:26px 0 14px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.rowlab em{font-style:normal;font-weight:500;letter-spacing:0;text-transform:none;color:#6b6078;font-size:13px}
.rowlab b{padding:5px 12px;border-radius:99px;color:#fff}
.row{display:flex;gap:34px}
.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:26px;overflow:hidden;box-shadow:0 22px 50px rgba(40,25,60,.22),0 0 0 6px #1b1424}
.layer{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute;left:0;right:0;text-align:center}
.cap{margin-top:16px}.cap b{display:block;font-size:14px;margin-bottom:4px}.cap p{font-size:12.5px;line-height:1.5;color:#655a72}
.chip{position:absolute;top:14px;right:14px;z-index:5;font:700 9px Inter;letter-spacing:.12em;padding:4px 8px;border-radius:99px;background:rgba(20,14,30,.72);color:#fff}
.fr{font-family:Fredoka,sans-serif;font-weight:700}.pf{font-family:'Playfair Display',serif}.ab{font-family:'Abril Fatface',serif}
.ps{font-family:'Pinyon Script',cursive}.mo{font-family:Monoton,cursive}.nd{font-family:Neonderthaw,cursive}
.ci{font-family:Cinzel,serif}.cg{font-family:'Cormorant Garamond',serif}
.goldtx{background:linear-gradient(180deg,#FFF3C9 0%,#E8C27A 40%,#B8862F 62%,#F8E3A3 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.neon-p{color:#FFE6FA;text-shadow:0 0 4px #fff,0 0 10px #FF4FD8,0 0 22px #FF4FD8,0 0 40px #FF4FD8}
.neon-c{color:#E6FFFF;text-shadow:0 0 4px #fff,0 0 10px #3DF2FF,0 0 22px #3DF2FF,0 0 40px #3DF2FF}
.neon-y{color:#FFFBE0;text-shadow:0 0 4px #fff,0 0 10px #FFE45C,0 0 22px #FFB800}
.lib{display:grid;grid-template-columns:repeat(4,300px);gap:30px}
.lib .screen{width:300px;height:533px}
table.rules{border-collapse:collapse;margin-top:34px;width:1290px;font-size:13px}
.rules th,.rules td{border-bottom:1px solid #ddd3e4;padding:11px 12px;text-align:left;vertical-align:top;line-height:1.45}
.rules th{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#7c7088}
.rules td:first-child{font-weight:700;width:170px}
"""

FONTS = ("https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Cinzel:wght@500;700;900&family=Cormorant+Garamond:ital,wght@0,500;1,500"
         "&family=Fredoka:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=Monoton&family=Neonderthaw"
         "&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700&display=block")


# ---------------------------------------------------------------- page scaffolding
def page(tag, title, idea, swatches, note, rows, extra=""):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    body = ""
    for (lab, colour, sub, screens) in rows:
        cells = "".join(f'<div class="cell"><div class="screen">{b}</div><div class="cap"><b>{n}</b><p>{p}</p></div></div>' for n, p, b in screens)
        body += f'<div class="rowlab"><b style="background:{colour}">{lab}</b><em>{sub}</em></div><div class="row">{cells}</div>'
    return (f'<!doctype html><html><head><meta charset="utf-8"><link href="{FONTS}" rel="stylesheet"><style>{CSS}</style></head><body>'
            f'<div class="top"><div><div class="tag">{tag}</div><h1>{title}</h1><p class="idea">{idea}</p></div><div class="sw">{sw}<span>{note}</span></div></div>'
            f'{body}{extra}</body></html>')


def svg(body, defs=""):
    return f'<svg class="layer" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice"><defs>{COMMON_DEFS}{defs}</defs>{body}</svg>'


def t(top, html, style="", cls=""):
    return f'<div class="abs {cls}" style="top:{top}px;{style}">{html}</div>'


def chip(text):
    return f'<div class="chip">{text}</div>'


COMMON_DEFS = (
    '<radialGradient id="shade" cx=".35" cy=".3" r=".8"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>'
    '<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset=".42" stop-color="#E2B866"/><stop offset=".62" stop-color="#B8862F"/><stop offset="1" stop-color="#F8E3A3"/></linearGradient>'
    '<linearGradient id="goldh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset=".5" stop-color="#D4A445"/><stop offset="1" stop-color="#8E6220"/></linearGradient>'
    '<filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter><filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>'
    '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
    '<filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#2b1840" flood-opacity=".28"/></filter>'
)


# ---------------------------------------------------------------- drawing kit
def rng(seed):
    return random.Random(seed)


def confetti(seed, n, colours, box=(0, 0, W, H), smin=4, smax=10, op=1.0):
    r, out = rng(seed), []
    x0, y0, x1, y1 = box
    for _ in range(n):
        x, y, s, c, a, k = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(smin, smax), r.choice(colours), r.uniform(0, 180), r.random()
        if k < .5:
            out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{s:.1f}" height="{s * .45:.1f}" rx="1" fill="{c}" opacity="{op}" transform="rotate({a:.0f} {x:.1f} {y:.1f})"/>')
        elif k < .78:
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s * .3:.1f}" fill="{c}" opacity="{op}"/>')
        else:
            out.append(f'<path d="M{x:.1f} {y:.1f}q{s / 2:.1f} {-s / 2:.1f} {s:.1f} 0t{s:.1f} 0" stroke="{c}" stroke-width="2" fill="none" stroke-linecap="round" opacity="{op}" transform="rotate({a:.0f} {x:.1f} {y:.1f})"/>')
    return "".join(out)


def burst(cx, cy, seed, colours, n=26, r0=40, r1=120):
    """Confetti flying outward from a point — the 'pop' frame."""
    r, out = rng(seed), []
    for i in range(n):
        a = i / n * math.tau + r.uniform(-.15, .15)
        d = r.uniform(r0, r1)
        x, y, c, s = cx + math.cos(a) * d, cy + math.sin(a) * d, r.choice(colours), r.uniform(5, 10)
        out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{s:.1f}" height="{s * .42:.1f}" rx="1" fill="{c}" transform="rotate({math.degrees(a):.0f} {x:.1f} {y:.1f})"/>')
        if i % 3 == 0:
            x2, y2 = cx + math.cos(a) * (d - 22), cy + math.sin(a) * (d - 22)
            out.append(f'<path d="M{x2:.1f} {y2:.1f}L{x2 + math.cos(a) * 12:.1f} {y2 + math.sin(a) * 12:.1f}" stroke="{c}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>')
    return "".join(out)


def balloon(x, y, r, colour, string=70, fill=None, shine=True, sway=8):
    ry = r * 1.18
    body = f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{ry:.1f}" fill="{fill or colour}"/>'
    knot = f'<path d="M{x - 6} {y + ry + 7:.1f}L{x} {y + ry - 2:.1f}L{x + 6} {y + ry + 7:.1f}Z" fill="{colour}"/>'
    st = f'<path d="M{x} {y + ry + 7:.1f}q{sway} {string / 3:.1f} 0 {string * 2 / 3:.1f}t0 {string / 3:.1f}" stroke="rgba(60,50,80,.45)" stroke-width="1.3" fill="none"/>' if string else ""
    hi = (f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{ry:.1f}" fill="url(#shade)"/>'
          f'<ellipse cx="{x - r * .38:.1f}" cy="{y - ry * .42:.1f}" rx="{r * .16:.1f}" ry="{r * .3:.1f}" fill="#fff" opacity=".55" transform="rotate(-28 {x - r * .38:.1f} {y - ry * .42:.1f})"/>') if shine else ""
    return st + body + hi + knot


def cloud(x, y, s=1.0, op=.95, fill="#fff"):
    parts = [(0, 0, 26), (24, -12, 30), (52, 0, 24), (26, 8, 26), (-20, 8, 18), (72, 8, 16)]
    return "".join(f'<circle cx="{x + dx * s:.1f}" cy="{y + dy * s:.1f}" r="{rr * s:.1f}" fill="{fill}" opacity="{op}"/>' for dx, dy, rr in parts)


def bunting(y, sag, colours, n=11, x0=-12, x1=372, size=24):
    def p(tt):
        cx, cy = (x0 + x1) / 2, y + sag * 2
        return ((1 - tt) ** 2 * x0 + 2 * (1 - tt) * tt * cx + tt * tt * x1, (1 - tt) ** 2 * y + 2 * (1 - tt) * tt * cy + tt * tt * y)
    out = [f'<path d="M{x0} {y}Q{(x0 + x1) / 2} {y + sag * 2} {x1} {y}" stroke="#6b5a7a" stroke-width="1.4" fill="none"/>']
    for i in range(n):
        a, b = p((i + .1) / n), p((i + .9) / n)
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + size
        out.append(f'<path d="M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}L{mx:.1f} {my:.1f}Z" fill="{colours[i % len(colours)]}"/>')
    return "".join(out)


def sparkle(x, y, s, c, op=1.0):
    return f'<path d="M{x} {y - s}Q{x} {y} {x + s} {y}Q{x} {y} {x} {y + s}Q{x} {y} {x - s} {y}Q{x} {y} {x} {y - s}Z" fill="{c}" opacity="{op}"/>'


def star(x, y, r, c, stroke="#fff", sw=4, rot=0):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * .45
        a = math.radians(-90 + i * 36 + rot)
        pts.append(f"{x + math.cos(a) * rr:.1f},{y + math.sin(a) * rr:.1f}")
    return f'<polygon points="{" ".join(pts)}" fill="{c}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'


def heart(x, y, s, c, stroke="#fff", sw=4, rot=0):
    return (f'<path transform="rotate({rot} {x} {y})" d="M{x} {y + s * .9}C{x - s * 1.4} {y}, {x - s * .9} {y - s * .9}, {x} {y - s * .35}'
            f'C{x + s * .9} {y - s * .9}, {x + s * 1.4} {y}, {x} {y + s * .9}Z" fill="{c}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>')


def flame(x, y, s=1.0):
    return (f'<circle cx="{x}" cy="{y - 6 * s}" r="{11 * s}" fill="#FFD447" opacity=".35" filter="url(#blur3)"/>'
            f'<path d="M{x} {y - 15 * s}C{x + 6 * s} {y - 7 * s} {x + 5 * s} {y} {x} {y}C{x - 5 * s} {y} {x - 6 * s} {y - 7 * s} {x} {y - 15 * s}Z" fill="#FF9E2C"/>'
            f'<path d="M{x} {y - 9 * s}C{x + 3 * s} {y - 4 * s} {x + 2.5 * s} {y} {x} {y}C{x - 2.5 * s} {y} {x - 3 * s} {y - 4 * s} {x} {y - 9 * s}Z" fill="#FFF3A0"/>')


def drip(x, y, w, colour, seed):
    r = rng(seed)
    d = f"M{x} {y}H{x + w}V{y + 10}"
    steps = 7
    for i in range(steps, 0, -1):
        xa = x + w * i / steps
        xb = x + w * (i - 1) / steps
        dep = r.choice([8, 14, 20, 10])
        d += f"Q{xa - w / steps * .25:.1f} {y + 10 + dep} {(xa + xb) / 2:.1f} {y + 10 + dep * .6:.1f}Q{xb + w / steps * .25:.1f} {y + 6} {xb:.1f} {y + 10}"
    return f'<path d="{d}Z" fill="{colour}"/>'


def cake(cx, base, w, candles, cols=("#FF8FB1", "#FFF4F7", "#7454D8"), lit=True, numeral=None):
    w2, h1, h2 = w * .68, 74, 58
    out = [f'<ellipse cx="{cx}" cy="{base + 6}" rx="{w * .68:.1f}" ry="14" fill="#fff" opacity=".9"/>',
           f'<rect x="{cx - w / 2}" y="{base - h1}" width="{w}" height="{h1}" rx="10" fill="{cols[0]}"/>',
           drip(cx - w / 2, base - h1, w, cols[1], "d1"),
           f'<rect x="{cx - w2 / 2}" y="{base - h1 - h2}" width="{w2}" height="{h2}" rx="10" fill="{cols[2]}"/>',
           drip(cx - w2 / 2, base - h1 - h2, w2, cols[1], "d2")]
    r = rng("sprk")
    for _ in range(26):
        sx, sy = r.uniform(cx - w / 2 + 8, cx + w / 2 - 8), r.uniform(base - h1 + 30, base - 8)
        out.append(f'<rect x="{sx:.1f}" y="{sy:.1f}" width="7" height="2.6" rx="1.3" fill="{r.choice(CANDY)}" transform="rotate({r.uniform(0, 180):.0f} {sx:.1f} {sy:.1f})"/>')
    top = base - h1 - h2
    if numeral:
        out.append(f'<text x="{cx}" y="{top - 4}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="74" fill="#FFD447" stroke="#fff" stroke-width="5" paint-order="stroke">{numeral}</text>')
        if lit:
            out.append(flame(cx, top - 78, 1.2))
    else:
        for i in range(candles):
            x = cx - w2 / 2 + 16 + i * (w2 - 32) / max(1, candles - 1)
            c = CANDY[i % len(CANDY)]
            out.append(f'<rect x="{x - 3.5:.1f}" y="{top - 34}" width="7" height="34" rx="2" fill="#fff"/><path d="M{x - 3.5:.1f} {top - 26}l7 -6M{x - 3.5:.1f} {top - 14}l7 -6" stroke="{c}" stroke-width="3"/>')
            if lit:
                out.append(flame(x, top - 36))
    return "".join(out)


def disco(cx, cy, r, pid):
    rr, out = rng(pid), [f'<path d="M{cx} 0V{cy - r}" stroke="#bbb" stroke-width="1.4"/>',
                         f'<clipPath id="{pid}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#{pid})">']
    s = r / 5.2
    y = cy - r
    while y < cy + r:
        x = cx - r - (s / 2 if int((y - cy) / s) % 2 else 0)
        while x < cx + r:
            c = rr.choice(["#E9E6F5", "#B9B3CF", "#8C86A8", "#F7F4FF", "#D9C7F7", "#FFE9B8", "#6E6890"])
            out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{s - 1.2:.1f}" height="{s - 1.2:.1f}" fill="{c}"/>')
            x += s
        y += s
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#shade)"/></g>')
    out.append(sparkle(cx - r * .45, cy - r * .4, r * .32, "#fff"))
    return "".join(out)


def flute(x, y, rot=0, s=1.0):
    """Champagne flute; (x, y) is the base centre."""
    return (f'<g transform="rotate({rot} {x} {y})">'
            f'<ellipse cx="{x}" cy="{y}" rx="{22 * s}" ry="{5 * s}" fill="#F5DFA8" opacity=".9"/>'
            f'<path d="M{x} {y}V{y - 70 * s}" stroke="#F5DFA8" stroke-width="{2.4 * s}"/>'
            f'<path d="M{x - 18 * s} {y - 190 * s}L{x + 18 * s} {y - 190 * s}L{x + 14 * s} {y - 96 * s}Q{x} {y - 68 * s} {x - 14 * s} {y - 96 * s}Z" fill="rgba(255,255,255,.14)" stroke="#F5DFA8" stroke-width="{1.6 * s}"/>'
            f'<path d="M{x - 16 * s} {y - 158 * s}L{x + 16 * s} {y - 158 * s}L{x + 14 * s} {y - 96 * s}Q{x} {y - 70 * s} {x - 14 * s} {y - 96 * s}Z" fill="url(#gold)" opacity=".9"/>'
            + "".join(f'<circle cx="{x + dx * s}" cy="{y - dy * s}" r="{1.8 * s}" fill="#fff" opacity=".8"/>' for dx, dy in [(-5, 110), (4, 124), (-2, 140), (6, 150), (0, 98)])
            + '</g>')


def gift(x, y, w, h, body, ribbon, lid=True, lid_dx=0, lid_dy=0, lid_rot=0, bow=True):
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{body}"/>',
           f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="url(#shade)" opacity=".5"/>',
           f'<rect x="{x + w / 2 - w * .07:.1f}" y="{y}" width="{w * .14:.1f}" height="{h}" fill="{ribbon}"/>']
    if lid:
        lx, ly, lw = x - 10 + lid_dx, y - 30 + lid_dy, w + 20
        cx, cy = lx + lw / 2, ly + 15
        g = [f'<rect x="{lx}" y="{ly}" width="{lw}" height="30" rx="6" fill="{body}"/>',
             f'<rect x="{lx}" y="{ly}" width="{lw}" height="30" rx="6" fill="#000" opacity=".08"/>',
             f'<rect x="{cx - w * .07:.1f}" y="{ly}" width="{w * .14:.1f}" height="30" fill="{ribbon}"/>']
        if bow:
            g.append(f'<path d="M{cx} {ly}C{cx - 50} {ly - 46} {cx - 64} {ly - 4} {cx} {ly}Z M{cx} {ly}C{cx + 50} {ly - 46} {cx + 64} {ly - 4} {cx} {ly}Z" fill="{ribbon}"/>'
                     f'<circle cx="{cx}" cy="{ly - 2}" r="8" fill="{ribbon}"/>')
        out.append(f'<g transform="rotate({lid_rot} {cx} {cy})">{"".join(g)}</g>')
    return "".join(out)


def photo_clip(pid, shape, src, x, y, w, h, pos="xMidYMid slice"):
    return (f'<clipPath id="{pid}">{shape}</clipPath>'
            f'<image href="{src}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="{pos}" clip-path="url(#{pid})"/>')


# ---------------------------------------------------------------- backdrop library (used when no photo)
def bg_balloon_sky(seed="sky", balloons=True, flags=True):
    out = [f'<linearGradient id="sky{seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5BB8FF"/><stop offset=".6" stop-color="#BFE6FF"/><stop offset="1" stop-color="#FFF1D6"/></linearGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#sky{seed})"/>',
           f'<circle cx="300" cy="90" r="120" fill="#fff" opacity=".18"/>',
           cloud(30, 210, .9, .85), cloud(250, 300, 1.1, .9), cloud(-10, 520, 1.3, .95), cloud(260, 590, 1.2, .95), cloud(120, 610, 1.4, 1)]
    if balloons:
        r = rng(seed)
        for i in range(5):
            out.append(balloon(r.uniform(20, 340), r.uniform(330, 470), r.uniform(9, 14), CANDY[i], string=26, sway=3))
    if flags:
        out.append(bunting(-4, 34, CANDY))
    out.append(confetti(seed + "c", 30, CANDY, op=.85))
    return "".join(out)


def bg_candy(seed="candy"):
    r = rng(seed)
    out = [f'<rect width="{W}" height="{H}" fill="#FFD9E8"/>']
    for _ in range(220):
        x, y = r.uniform(0, W), r.uniform(0, H)
        out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="9" height="3.4" rx="1.7" fill="{r.choice(CANDY)}" opacity=".75" transform="rotate({r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>')
    for (x, y, s, c) in [(44, 560, 36, "#FF5A7A"), (318, 120, 30, "#42C6D7"), (330, 520, 26, "#7454D8")]:
        out.append(f'<path d="M{x} {y}V{y + 140}" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'
                   f'<circle cx="{x}" cy="{y}" r="{s}" fill="{c}" stroke="#fff" stroke-width="5"/>'
                   f'<path d="M{x} {y}m-{s * .6:.0f} 0a{s * .6:.0f} {s * .6:.0f} 0 1 1 {s * 1.2:.0f} 0a{s * .4:.0f} {s * .4:.0f} 0 1 1 -{s * .8:.0f} 0" stroke="#fff" stroke-width="4" fill="none"/>')
    return "".join(out)


def bg_space(seed="space"):
    r = rng(seed)
    out = ['<linearGradient id="spc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140F3D"/><stop offset="1" stop-color="#3B1F7A"/></linearGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#spc)"/>']
    for _ in range(90):
        out.append(f'<circle cx="{r.uniform(0, W):.0f}" cy="{r.uniform(0, H):.0f}" r="{r.uniform(.6, 1.8):.1f}" fill="#fff" opacity="{r.uniform(.4, 1):.2f}"/>')
    out += [f'<circle cx="300" cy="110" r="46" fill="#FF8E3C"/><circle cx="300" cy="110" r="46" fill="url(#shade)"/>',
            '<ellipse cx="300" cy="110" rx="76" ry="14" fill="none" stroke="#FFD447" stroke-width="5" transform="rotate(-18 300 110)"/>',
            '<circle cx="50" cy="560" r="70" fill="#42C6D7"/><circle cx="50" cy="560" r="70" fill="url(#shade)"/><circle cx="30" cy="540" r="10" fill="#2EA3B3"/><circle cx="70" cy="590" r="14" fill="#2EA3B3"/>',
            '<g transform="rotate(35 280 520)"><path d="M280 470c18 20 18 60 10 80h-20c-8-20-8-60 10-80z" fill="#fff"/><circle cx="280" cy="505" r="7" fill="#42C6D7"/>'
            '<path d="M270 540l-12 16h14zM290 540l12 16h-14z" fill="#FF5A7A"/><path d="M274 552q6 24 12 0" fill="#FFD447"/></g>',
            sparkle(60, 120, 10, "#FFD447"), sparkle(200, 300, 7, "#fff"), sparkle(320, 380, 8, "#FFD447")]
    return "".join(out)


def bg_sticker(seed="stk", rainbow=True):
    r = rng(seed)
    out = [f'<rect width="{W}" height="{H}" fill="#D6F3E6"/>',
           '<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1.6" fill="#9FD9C0"/></pattern>',
           f'<rect width="{W}" height="{H}" fill="url(#dots)"/>',
           f'<g filter="url(#drop)">{star(46, 96, 26, "#FFD447", rot=-12)}{heart(316, 70, 22, "#FF5A7A", rot=14)}{star(326, 600, 22, "#7454D8", rot=10)}'
           f'{heart(40, 600, 18, "#42C6D7", rot=-18)}'
           + ('<g transform="translate(250 520) rotate(-10)"><path d="M-46 0a46 46 0 0 1 92 0" stroke="#fff" stroke-width="30" fill="none"/>'
           '<path d="M-46 0a46 46 0 0 1 92 0" stroke="#FF5A7A" stroke-width="7" fill="none"/><path d="M-39 0a39 39 0 0 1 78 0" stroke="#FFD447" stroke-width="7" fill="none"/>'
           '<path d="M-32 0a32 32 0 0 1 64 0" stroke="#5ED68A" stroke-width="7" fill="none"/><path d="M-25 0a25 25 0 0 1 50 0" stroke="#42C6D7" stroke-width="7" fill="none"/></g>' if rainbow else '') + '</g>',
           confetti(seed, 18, CANDY, op=.8)]
    return "".join(out)


def bg_disco(seed="disco", ball=True, dim=0.0):
    r = rng(seed)
    out = ['<radialGradient id="dsc" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#3A2A6E"/><stop offset=".55" stop-color="#17112E"/><stop offset="1" stop-color="#08060F"/></radialGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#dsc)"/>']
    for a in (-38, -18, 4, 22, 40):
        out.append(f'<path d="M180 120L{180 + math.tan(math.radians(a - 5)) * 640:.0f} 760L{180 + math.tan(math.radians(a + 5)) * 640:.0f} 760Z" fill="#fff" opacity=".045"/>')
    for _ in range(14):
        out.append(f'<circle cx="{r.uniform(0, W):.0f}" cy="{r.uniform(0, H):.0f}" r="{r.uniform(10, 28):.0f}" fill="{r.choice(["#E8C27A", "#B48CFF", "#FF8FB1"])}" opacity=".22" filter="url(#blur6)"/>')
    if ball:
        out.append(disco(180, 110, 54, "db" + seed))
    out.append(confetti(seed + "c", 60, GOLD + ["#fff"], smin=3, smax=8, op=.9))
    for _ in range(10):
        out.append(sparkle(round(r.uniform(10, 350)), round(r.uniform(160, 620)), r.uniform(3, 7), "#FFF1C1", .9))
    if dim:
        out.append(f'<rect width="{W}" height="{H}" fill="#000" opacity="{dim}"/>')
    return "".join(out)


def bg_blush(seed="blush"):
    out = ['<linearGradient id="bl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDF0EB"/><stop offset="1" stop-color="#F2C9BE"/></linearGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#bl)"/>',
           balloon(40, 80, 34, "#D4A445", 0, fill="url(#goldh)"), balloon(88, 40, 28, "#E7A9A0", 0), balloon(14, 150, 24, "#F7E7DF", 0),
           balloon(330, 560, 36, "#D4A445", 0, fill="url(#goldh)"), balloon(282, 600, 28, "#E7A9A0", 0), balloon(344, 480, 22, "#fff", 0),
           confetti(seed, 40, ["#D4A445", "#E8C27A", "#E7A9A0", "#fff"], smin=3, smax=7, op=.9)]
    r = rng(seed)
    out += [sparkle(round(r.uniform(20, 340)), round(r.uniform(20, 620)), r.uniform(3, 6), "#C9973F", .8) for _ in range(10)]
    return "".join(out)


def bg_neon(seed="neon"):
    out = ['<pattern id="brick" width="60" height="30" patternUnits="userSpaceOnUse"><rect width="60" height="30" fill="#140B17"/>'
           '<rect x="1" y="1" width="58" height="13" rx="1" fill="#2A1620"/><rect x="-29" y="16" width="58" height="13" rx="1" fill="#26131C"/><rect x="31" y="16" width="58" height="13" rx="1" fill="#2E1823"/></pattern>',
           '<radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>',
           '<radialGradient id="nglow" cx=".5" cy=".4" r=".5"><stop offset="0" stop-color="#FF4FD8" stop-opacity=".28"/><stop offset="1" stop-color="#FF4FD8" stop-opacity="0"/></radialGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#brick)"/><rect width="{W}" height="{H}" fill="url(#nglow)"/><rect width="{W}" height="{H}" fill="url(#vig)"/>']
    return "".join(out)


def bg_emerald(seed="em"):
    out = ['<radialGradient id="emg" cx=".5" cy=".4" r=".85"><stop offset="0" stop-color="#155E48"/><stop offset=".7" stop-color="#0B3A2C"/><stop offset="1" stop-color="#05231A"/></radialGradient>',
           f'<rect width="{W}" height="{H}" fill="url(#emg)"/>']
    for cy, flip in ((0, 1), (H, -1)):
        for i in range(11):
            a = math.radians(180 / 10 * i)
            out.append(f'<path d="M180 {cy}L{180 + math.cos(a) * 240:.0f} {cy + flip * math.sin(a) * 120:.0f}" stroke="#C9973F" stroke-width=".8" opacity=".55"/>')
        for rr in (70, 110):
            out.append(f'<path d="M{180 - rr} {cy}A{rr} {rr * .5} 0 0 {0 if flip == 1 else 1} {180 + rr} {cy}" stroke="#C9973F" stroke-width="1.2" fill="none" opacity=".7"/>')
    out.append(f'<rect x="14" y="14" width="{W - 28}" height="{H - 28}" fill="none" stroke="#C9973F" stroke-width="1" opacity=".6"/>')
    out.append(confetti(seed, 40, GOLD, smin=2, smax=5, op=.7))
    return "".join(out)


def bg_sunny(seed="sun"):
    out = [f'<rect width="{W}" height="{H}" fill="#FFE27A"/>']
    for i in range(16):
        a = math.radians(i * 22.5)
        out.append(f'<path d="M180 300L{180 + math.cos(a) * 700:.0f} {300 + math.sin(a) * 700:.0f}L{180 + math.cos(a + .2) * 700:.0f} {300 + math.sin(a + .2) * 700:.0f}Z" fill="#FFD447" opacity=".8"/>')
    r = rng(seed)
    for i in range(7):
        x, c = 20 + i * 52, CANDY[i % len(CANDY)]
        out.append(f'<path d="M{x} -5c{r.uniform(-20, 20):.0f} 40 {r.uniform(20, 40):.0f} 50 0 90s-26 50 6 {r.uniform(80, 130):.0f}" stroke="{c}" stroke-width="5" fill="none" stroke-linecap="round"/>')
    out.append(confetti(seed, 30, CANDY, op=.9))
    return "".join(out)


# ---------------------------------------------------------------- shared HTML bits
def kid_title(text, size=54, colour="#fff", shadow="#FF5A7A", extra=""):
    return f'<div class="fr" style="font-size:{size}px;line-height:1;color:{colour};text-shadow:3px 4px 0 {shadow},0 0 1px {shadow};{extra}">{text}</div>'


def pill(text, bg="#fff", fg="#7454D8"):
    return f'<span class="fr" style="display:inline-block;background:{bg};color:{fg};font-size:14px;letter-spacing:.12em;padding:7px 16px;border-radius:99px;box-shadow:0 4px 0 rgba(0,0,0,.12)">{text}</span>'


def ticket(label, value, bg, fg="#fff", rot=0):
    return (f'<div style="position:relative;margin:0 30px 16px;padding:16px 20px 16px 70px;border-radius:20px;background:{bg};color:{fg};text-align:left;'
            f'transform:rotate({rot}deg);box-shadow:0 6px 0 rgba(40,20,60,.15)">'
            f'<span style="position:absolute;left:16px;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.3);'
            f'display:flex;align-items:center;justify-content:center;font:700 11px Fredoka;letter-spacing:.06em">{label}</span>'
            f'<span class="fr" style="font-size:19px;line-height:1.25;display:block">{value}</span></div>')


# ================================================================ CONCEPT A — Balloon Pop
def a1():
    b = svg(bg_balloon_sky("a1") +
            balloon(52, 130, 30, "#FF5A7A") + balloon(312, 150, 34, "#FFD447") + balloon(300, 392, 24, "#7454D8") + balloon(52, 380, 26, "#42C6D7") +
            photo_clip("a1p", '<ellipse cx="180" cy="250" rx="112" ry="132"/>', P2, 68, 118, 224, 264) +
            '<ellipse cx="180" cy="250" rx="112" ry="132" fill="none" stroke="#FF5A7A" stroke-width="9"/>'
            '<ellipse cx="180" cy="250" rx="112" ry="132" fill="url(#shade)" opacity=".6"/>'
            '<ellipse cx="96" cy="196" rx="7" ry="22" fill="#fff" opacity=".7" transform="rotate(-24 96 196)"/>'
            '<path d="M172 391L180 380L188 391Z" fill="#FF5A7A"/><path d="M180 391q10 30 0 50t0 40" stroke="rgba(60,50,80,.5)" stroke-width="1.5" fill="none"/>'
            + burst(180, 250, "a1b", CANDY, 20, 150, 175))
    return (b + chip("1 PHOTO") + t(46, pill("YOU'RE INVITED!")) +
            t(452, kid_title("Aarav", 62)) +
            t(526, '<span class="fr" style="font-size:24px;color:#3B2A6B">is turning </span>'
                   '<span class="fr" style="display:inline-block;width:78px;height:78px;line-height:78px;border-radius:50%;background:#FFD447;color:#FF5A7A;font-size:58px;'
                   'box-shadow:0 5px 0 #E3A800;vertical-align:middle;transform:rotate(-8deg)">5</span>'))


def a2():
    b = svg(bg_balloon_sky("a2", balloons=False) +
            '<linearGradient id="n5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset="1" stop-color="#FF8E3C"/></linearGradient>'
            '<text x="180" y="455" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="360" fill="#E06A1A" opacity=".35" transform="translate(8 10)">5</text>'
            '<text x="180" y="455" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="360" fill="url(#n5)" stroke="#fff" stroke-width="7" paint-order="stroke">5</text>'
            '<ellipse cx="130" cy="230" rx="11" ry="40" fill="#fff" opacity=".6" transform="rotate(20 130 230)"/>'
            '<ellipse cx="236" cy="350" rx="8" ry="26" fill="#fff" opacity=".45" transform="rotate(-30 236 350)"/>'
            '<path d="M180 470q12 40 0 70t0 60" stroke="rgba(60,50,80,.5)" stroke-width="1.6" fill="none"/>'
            + balloon(48, 470, 26, "#FF5A7A", 60) + balloon(312, 500, 28, "#42C6D7", 60) + balloon(320, 200, 22, "#7454D8", 50))
    return (b + chip("NO PHOTO · BALLOON SKY") + t(64, kid_title("AARAV", 50, "#fff", "#7454D8")) +
            t(118, '<span class="fr" style="font-size:22px;color:#3B2A6B;letter-spacing:.2em">TURNS</span>') +
            t(540, '<span class="fr" style="display:inline-block;background:#FF5A7A;color:#fff;font-size:26px;padding:10px 26px;border-radius:14px;transform:rotate(-3deg);box-shadow:0 6px 0 #C23656">Let\'s Party!</span>'))


def a3():
    hat = ('<g transform="translate(286 92) rotate(16)"><path d="M0 -44L28 20H-28Z" fill="#7454D8"/><path d="M-14 -12L14 -12M-21 4L21 4" stroke="#FFD447" stroke-width="5"/>'
           '<circle cx="0" cy="-46" r="8" fill="#FF5A7A"/></g>')
    b = svg(bg_balloon_sky("a3", balloons=False, flags=False) + hat + cake(180, 610, 150, 5, lit=False))
    rows = (ticket("WHEN", "Sat, 16 Jan · 4 PM", "#FF5A7A", rot=-2) + ticket("WHERE", "The Play Barn, Pune", "#42C6D7", rot=1.5) +
            ticket("FUN", "Magic show · games · cake", "#7454D8", rot=-1))
    return b + t(82, kid_title("Party Plan", 46, "#fff", "#7454D8")) + t(168, rows)


def a4():
    b = svg(bg_balloon_sky("a4", balloons=False) + burst(180, 360, "a4b", CANDY, 34, 70, 170) +
            cake(180, 560, 190, 5) + balloon(50, 300, 30, "#FF5A7A", 80) + balloon(316, 270, 32, "#FFD447", 80))
    return (b + t(92, kid_title("Make a wish!", 46, "#fff", "#FF5A7A")) +
            t(156, '<span class="fr" style="font-size:20px;color:#3B2A6B">See you there, superstar friends!</span>'))


def a5():
    arch = '<path d="M72 440V230A108 108 0 0 1 288 230V440Z"/>'
    b = svg(bg_blush("a5") + photo_clip("a5p", arch, P1, 72, 122, 216, 318) +
            '<path d="M72 440V230A108 108 0 0 1 288 230V440Z" fill="none" stroke="url(#goldh)" stroke-width="5"/>'
            '<path d="M60 452V230A120 120 0 0 1 300 230V452" fill="none" stroke="#C9973F" stroke-width="1"/>'
            + sparkle(300, 140, 12, "#C9973F") + sparkle(62, 300, 8, "#C9973F"))
    return (b + chip("1 PHOTO") + t(462, '<div class="ps" style="font-size:62px;color:#7A4A3A;line-height:1">Priya</div>') +
            t(530, '<span class="cg" style="font-size:20px;font-style:italic;color:#7A4A3A">turns </span><span class="ab goldtx" style="font-size:58px;vertical-align:middle">30</span>') +
            t(94, '<span style="font:600 10px Inter;letter-spacing:.24em;color:#9B6B58;margin-left:64px">YOU\'RE INVITED TO CELEBRATE</span>'))


def a6():
    b = svg(bg_disco("a6"))
    return (b + chip("NO PHOTO · MIDNIGHT DISCO") + t(212, '<div class="ps" style="font-size:68px;color:#F5DFA8;line-height:1">Priya</div>') +
            t(270, '<div class="ab goldtx" style="font-size:200px;line-height:1">30</div>') +
            t(488, '<span style="font:600 12px Inter;letter-spacing:.42em;color:#F5DFA8">LET\'S CELEBRATE</span>') +
            t(516, '<span class="pf" style="font-style:italic;font-size:16px;color:#d8cde8">Saturday · 16 January · 8 PM</span>'))


def a7():
    b = svg(bg_disco("a7", ball=False, dim=.25) + flute(300, 610, 8, .9))
    row = lambda k, v: (f'<div style="margin:0 0 18px"><div style="font:700 10px Inter;letter-spacing:.3em;color:#E8C27A">{k}</div>'
                        f'<div class="pf" style="font-size:22px;color:#fff;margin-top:4px">{v}</div></div>')
    card = ('<div style="margin:0 34px;padding:30px 24px;border:1px solid rgba(232,194,122,.7);border-radius:6px;background:rgba(10,8,20,.55);backdrop-filter:blur(3px)">'
            '<div class="pf" style="font-style:italic;font-size:30px;color:#F5DFA8;margin-bottom:22px">The Details</div>'
            + row("WHEN", "Saturday, 16 January") + row("TIME", "8 PM till late") + row("WHERE", "Skyline Rooftop, Mumbai") + row("DRESS CODE", "All that glitters") + '</div>')
    return b + t(96, card)


def a8():
    b = svg(bg_disco("a8", ball=False) + flute(150, 580, -14, 1.25) + flute(212, 580, 14, 1.25) + sparkle(181, 338, 22, "#FFF1C1") + burst(181, 338, "a8b", GOLD, 22, 30, 80))
    return (b + t(70, '<div class="ps" style="font-size:58px;color:#F5DFA8;line-height:1">Cheers to</div>') +
            t(128, '<div class="ab goldtx" style="font-size:86px;line-height:1">30!</div>') +
            t(600, '<span style="font:600 11px Inter;letter-spacing:.3em;color:#F5DFA8">SKYLINE ROOFTOP · MUMBAI</span>'))


# ================================================================ CONCEPT B — Big Number
def number_sticker(pid, digit, fill_svg, x=180, y=480, size=420):
    txt = lambda extra: f'<text x="{x}" y="{y}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="{size}" {extra}>{digit}</text>'
    return (f'<clipPath id="{pid}">{txt("")}</clipPath>'
            + txt('fill="#1d4d3c" opacity=".18" transform="translate(6 12)"')
            + txt('fill="#fff" stroke="#fff" stroke-width="26" stroke-linejoin="round"')
            + f'<g clip-path="url(#{pid})">{fill_svg}</g>'
            + txt('fill="none" stroke="#FF5A7A" stroke-width="3"'))


def b1():
    fill = f'<image href="{P3}" x="40" y="90" width="300" height="420" preserveAspectRatio="xMidYMid slice"/>'
    b = svg(bg_sticker("b1") + number_sticker("b1n", "7", fill))
    return (b + chip("1 PHOTO") + t(48, kid_title("MYRA IS", 46, "#FF5A7A", "#fff", "-webkit-text-stroke:0")) +
            t(512, '<span class="fr" style="display:inline-block;background:#7454D8;color:#fff;font-size:28px;padding:10px 24px;border-radius:16px;border:5px solid #fff;transform:rotate(-4deg);box-shadow:0 8px 14px rgba(0,0,0,.18)">YEARS OLD!</span>'))


def b2():
    stripes = ('<pattern id="cs" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="34" height="34" fill="#FF8FB1"/>'
               '<rect width="12" height="34" fill="#fff"/><rect x="12" width="5" height="34" fill="#FFD447"/></pattern>')
    b = svg(bg_sticker("b2") + stripes + number_sticker("b2n", "7", f'<rect width="{W}" height="{H}" fill="url(#cs)"/>') +
            '<g filter="url(#drop)">' + star(282, 190, 20, "#FFD447", rot=8) + heart(86, 440, 16, "#FF5A7A", rot=-12) + '</g>')
    return (b + chip("NO PHOTO · STICKER BOOK") + t(44, kid_title("Myra's", 44, "#7454D8", "#fff")) +
            t(512, '<span class="fr" style="display:inline-block;background:#FFD447;color:#3B2A6B;font-size:26px;padding:10px 24px;border-radius:16px;border:5px solid #fff;transform:rotate(3deg);box-shadow:0 8px 14px rgba(0,0,0,.18)">Birthday Bash!</span>'))


def b3():
    lab = lambda k, v, bg, rot, fg="#fff": (f'<div style="margin:0 34px 22px;padding:16px 20px;border-radius:18px;background:{bg};color:{fg};border:5px solid #fff;'
                                            f'transform:rotate({rot}deg);box-shadow:0 8px 14px rgba(0,0,0,.15);text-align:left">'
                                            f'<div style="font:700 11px Inter;letter-spacing:.2em;opacity:.85">{k}</div><div class="fr" style="font-size:22px;margin-top:2px">{v}</div></div>')
    b = svg(bg_sticker("b3"))
    return (b + t(70, kid_title("Save these!", 44, "#FF5A7A", "#fff")) +
            t(170, lab("WHEN", "Sun, 24 Jan · 11 AM", "#FF5A7A", -3) + lab("WHERE", "Jumpin' Jungle, Bengaluru", "#42C6D7", 2) +
               lab("BRING", "Your silliest hat!", "#FFD447", -1.5, "#3B2A6B")))


def b4():
    rainbow = "".join(f'<path d="M{40 + i * 14} 400a{140 - i * 14} {140 - i * 14} 0 0 1 {280 - i * 28} 0" stroke="{c}" stroke-width="15" fill="none"/>'
                      for i, c in enumerate(["#FF5A7A", "#FF8E3C", "#FFD447", "#5ED68A", "#42C6D7", "#7454D8"]))
    b = svg(bg_sticker("b4", rainbow=False) + '<g filter="url(#drop)">' + rainbow + cloud(20, 400, .9) + cloud(268, 400, .9) + '</g>' + burst(180, 300, "b4b", CANDY, 26, 90, 160))
    return (b + t(120, kid_title("See you at", 34, "#3B2A6B", "#fff")) + t(168, kid_title("Myra's party!", 46, "#FF5A7A", "#fff")) +
            t(470, '<span class="fr" style="font-size:20px;color:#3B2A6B">RSVP to Neha · 98xxx xxxxx</span>'))


def b5():
    b = svg(bg_neon("b5") +
            photo_clip("b5p", '<rect x="62" y="196" width="236" height="300" rx="22"/>', P1, 62, 196, 236, 300) +
            '<rect x="62" y="196" width="236" height="300" rx="22" fill="none" stroke="#FF4FD8" stroke-width="4" filter="url(#glow)"/>'
            '<rect x="50" y="184" width="260" height="324" rx="30" fill="none" stroke="#3DF2FF" stroke-width="2" filter="url(#glow)" opacity=".8"/>')
    return (b + chip("1 PHOTO") + t(54, '<div class="mo neon-c" style="font-size:96px;line-height:1">40</div>') +
            t(524, '<div class="nd neon-p" style="font-size:64px;line-height:1">Rohan</div>'))


def b6():
    b = svg(bg_neon("b6") + '<path d="M300 92l-14 26h12l-10 24" stroke="#FFE45C" stroke-width="3" fill="none" filter="url(#glow)" stroke-linejoin="round"/>'
            '<path d="M60 560h240" stroke="#8B5CFF" stroke-width="2.5" filter="url(#glow)"/>')
    return (b + chip("NO PHOTO · NEON NIGHT") + t(118, '<div class="nd neon-p" style="font-size:78px;line-height:1">Rohan</div>') +
            t(228, '<div class="mo neon-c" style="font-size:168px;line-height:1">40</div>') +
            t(470, '<span class="neon-y" style="font:800 18px Inter;letter-spacing:.28em">FORTY &amp; FABULOUS</span>'))


def b7():
    line = lambda c: f'<div style="height:2px;margin:18px 70px;background:{c};box-shadow:0 0 8px {c},0 0 16px {c}"></div>'
    b = svg(bg_neon("b7"))
    return (b + t(96, '<div class="nd neon-p" style="font-size:58px">The Plan</div>') +
            t(214, '<div class="neon-c" style="font:800 30px Inter;letter-spacing:.08em">SAT · 23 JAN</div>' + line("#8B5CFF") +
               '<div class="neon-y" style="font:800 26px Inter;letter-spacing:.12em">9 PM — LATE</div>' + line("#8B5CFF") +
               '<div class="neon-p" style="font:700 22px Inter;letter-spacing:.06em">The Barrel Room</div><div class="neon-p" style="font:600 16px Inter;margin-top:6px">Indiranagar, Bengaluru</div>'))


def b8():
    glass = ('<g filter="url(#glow)" stroke="#3DF2FF" stroke-width="3.5" fill="none" stroke-linejoin="round"><path d="M128 330h104l-52 62z"/><path d="M180 392v74M146 470h68"/></g>'
             '<circle cx="214" cy="322" r="10" stroke="#5ED68A" stroke-width="3" fill="none" filter="url(#glow)"/><path d="M200 300l30 50" stroke="#FFE45C" stroke-width="3" filter="url(#glow)"/>')
    b = svg(bg_neon("b8") + glass)
    return (b + t(110, '<div class="mo neon-p" style="font-size:54px;line-height:1.05">LET\'S<br>PARTY</div>') +
            t(510, '<div class="nd neon-y" style="font-size:44px">Rohan\'s 40th</div>'))


# ================================================================ CONCEPT C — Surprise Box
def spring_path(x, y0, y1, turns=9, w=26):
    pts = [f"{x},{y0}"]
    for i in range(1, turns * 2):
        pts.append(f"{x + (w if i % 2 else -w)},{y0 + (y1 - y0) * i / (turns * 2):.1f}")
    pts.append(f"{x},{y1}")
    return f'<polyline points="{" ".join(pts)}" stroke="#7a7a8c" stroke-width="5" fill="none" stroke-linejoin="round"/>'


def c1():
    b = svg(bg_sunny("c1") + gift(92, 472, 176, 128, "#FF5A7A", "#FFD447", lid_dx=160, lid_dy=-250, lid_rot=28) + spring_path(180, 470, 350) + burst(180, 250, "c1b", CANDY, 30, 110, 160) +
            photo_clip("c1p", '<circle cx="180" cy="250" r="96"/>', P2, 84, 154, 192, 192) +
            '<circle cx="180" cy="250" r="96" fill="none" stroke="#fff" stroke-width="10"/><circle cx="180" cy="250" r="106" fill="none" stroke="#FF5A7A" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>'
            + gift(92, 472, 176, 128, "#FF5A7A", "#FFD447", lid=False))
    return (b + chip("1 PHOTO") + t(40, kid_title("Surprise!", 48, "#fff", "#FF5A7A")) +
            t(98, '<span class="fr" style="font-size:20px;color:#3B2A6B">Kabir turns <b style="color:#FF5A7A">ONE</b></span>'))


def c2():
    b = svg(bg_sunny("c2") + gift(92, 472, 176, 128, "#7454D8", "#FFD447", lid_dx=-150, lid_dy=-260, lid_rot=-30) + spring_path(180, 470, 380, 7) +
            '<text x="180" y="390" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="300" fill="#42C6D7" stroke="#fff" stroke-width="8" paint-order="stroke">1</text>'
            '<ellipse cx="160" cy="210" rx="8" ry="30" fill="#fff" opacity=".6" transform="rotate(18 160 210)"/>'
            + burst(180, 260, "c2b", CANDY, 34, 120, 175) + balloon(60, 250, 26, "#FF5A7A", 60) + balloon(304, 230, 28, "#7454D8", 60)
            + gift(92, 472, 176, 128, "#7454D8", "#FFD447", lid=False))
    return b + chip("NO PHOTO · SUNSHINE STREAMERS") + t(40, kid_title("Kabir's First", 40, "#fff", "#7454D8")) + t(86, kid_title("Birthday!", 40, "#fff", "#FF5A7A"))


def c3():
    tag = lambda k, v, bg, rot: (f'<div style="position:relative;margin:0 40px 20px 60px;padding:14px 18px 14px 46px;background:{bg};text-align:left;color:#3B2A6B;'
                                 f'clip-path:polygon(28px 0,100% 0,100% 100%,28px 100%,0 50%);transform:rotate({rot}deg)">'
                                 f'<span style="position:absolute;left:18px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#FFE27A"></span>'
                                 f'<div style="font:700 10px Inter;letter-spacing:.22em;opacity:.7">{k}</div><div class="fr" style="font-size:21px">{v}</div></div>')
    b = svg(bg_sunny("c3") + gift(30, 540, 90, 70, "#42C6D7", "#FF5A7A") + gift(250, 520, 84, 90, "#FF5A7A", "#FFD447"))
    return (b + t(70, kid_title("Party Details", 42, "#fff", "#FF5A7A")) +
            t(160, tag("WHEN", "Sun, 31 Jan · 5 PM", "#fff", -2) + tag("WHERE", "Little Wonders Café, Delhi", "#fff", 1.5) + tag("THEME", "Teddy-bear picnic", "#fff", -1)))


def c4():
    b = svg(bg_sunny("c4") + burst(180, 300, "c4b", CANDY, 40, 60, 175) +
            gift(110, 520, 140, 90, "#7454D8", "#FFD447", bow=False) + gift(130, 445, 100, 75, "#42C6D7", "#FF5A7A", bow=False) + gift(150, 385, 60, 60, "#FF5A7A", "#FFD447"))
    return b + t(120, kid_title("Come play", 46, "#fff", "#7454D8")) + t(176, kid_title("with Kabir!", 46, "#fff", "#FF5A7A"))


def c5():
    card = ('<rect x="78" y="118" width="204" height="330" rx="4" fill="#FBF6EA" filter="url(#drop)"/>'
            '<rect x="88" y="128" width="184" height="310" fill="none" stroke="#C9973F" stroke-width="1"/>')
    b = svg(bg_emerald("c5") + card +
            photo_clip("c5p", '<path d="M104 330V206A76 76 0 0 1 256 206V330Z"/>', P3, 104, 130, 152, 200) +
            '<path d="M104 330V206A76 76 0 0 1 256 206V330Z" fill="none" stroke="#C9973F" stroke-width="2"/>'
            + gift(60, 448, 240, 162, "#1B7258", "url(#goldh)", lid=False) +
            '<path d="M56 448h248" stroke="url(#goldh)" stroke-width="5"/>'
            '<path d="M180 470C150 446 122 456 134 482M180 470C210 446 238 456 226 482" stroke="url(#goldh)" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="180" cy="470" r="7" fill="#E2B866"/>')
    return (b + chip("1 PHOTO") + t(344, '<div class="ci" style="font-size:11px;letter-spacing:.3em;color:#8E6220">CELEBRATING</div>') +
            t(360, '<div class="pf" style="font-style:italic;font-size:26px;color:#0B3A2C">Rajesh Sharma</div>') +
            t(396, '<div class="ci" style="font-size:20px;font-weight:700;letter-spacing:.2em;color:#8E6220">60 YEARS</div>') +
            t(36, '<span class="ci" style="font-size:12px;letter-spacing:.34em;color:#E8C27A">A SHASHTIPOORTHI CELEBRATION</span>'))


def c6():
    b = svg(bg_emerald("c6"))
    return (b + chip("NO PHOTO · EMERALD DECO") + t(150, '<div class="ci" style="font-size:12px;letter-spacing:.38em;color:#E8C27A">SIXTY YEARS OF GRACE</div>') +
            t(176, '<div class="ci goldtx" style="font-size:190px;font-weight:900;line-height:1">60</div>') +
            t(392, '<div class="pf" style="font-style:italic;font-size:32px;color:#FBF6EA">Rajesh Sharma</div>') +
            t(446, '<div style="width:60px;height:1px;margin:0 auto;background:#C9973F"></div>') +
            t(466, '<div class="cg" style="font-size:18px;font-style:italic;color:#d6e6dd">with love from Meera, Arjun &amp; Isha</div>'))


def c7():
    b = svg(bg_emerald("c7"))
    row = lambda k, v: (f'<div style="margin-top:16px"><div class="ci" style="font-size:10px;letter-spacing:.3em;color:#8E6220">{k}</div>'
                        f'<div class="pf" style="font-size:19px;color:#0B3A2C;margin-top:3px">{v}</div></div>')
    card = ('<div style="margin:0 40px;padding:28px 22px 30px;background:#FBF6EA;outline:1px solid #C9973F;outline-offset:-9px;box-shadow:0 18px 40px rgba(0,0,0,.4)">'
            '<div class="ci" style="font-size:20px;font-weight:700;letter-spacing:.16em;color:#0B3A2C">Join Us</div>'
            '<div style="width:40px;height:1px;background:#C9973F;margin:12px auto 4px"></div>'
            + row("DATE", "Sunday, 17 January 2027") + row("TIME", "7 PM · Dinner &amp; music") + row("VENUE", "The Grand Ballroom, New Delhi") + '</div>')
    return b + t(112, card)


def c8():
    b = svg(bg_emerald("c8") + burst(180, 380, "c8b", GOLD, 30, 90, 170) + gift(100, 400, 160, 150, "#FBF6EA", "url(#goldh)"))
    return (b + t(120, '<div class="pf" style="font-style:italic;font-size:34px;color:#FBF6EA;line-height:1.2">Your presence<br>is the gift</div>') +
            t(580, '<span class="ci" style="font-size:12px;letter-spacing:.3em;color:#E8C27A">RSVP · MEERA SHARMA</span>'))


# ================================================================ BOARD D — backdrops + rules
LIB = [("Balloon Sky", "kid", lambda: bg_balloon_sky("L1")), ("Candy Sprinkles", "kid", lambda: bg_candy("L2")),
       ("Space Adventure", "kid", lambda: bg_space("L3")), ("Sunshine Streamers", "kid", lambda: bg_sunny("L4")),
       ("Midnight Disco", "grown-up", lambda: bg_disco("L5")), ("Champagne Blush", "grown-up", lambda: bg_blush("L6")),
       ("Neon Night", "grown-up", lambda: bg_neon("L7")), ("Emerald Deco", "grown-up / milestone", lambda: bg_emerald("L8"))]

RULES = [
    ("Who it's for", "Age 1–12 (or 'Kid' toggle)", "Age 13+ (or 'Grown-up' toggle) — default when age is blank"),
    ("Entrances", "Springs with overshoot (damping 6–8): squash &amp; stretch, bounce, drop-in, jelly wobble", "Ease-out / ease-in-out (no overshoot): fade-up, slow push-in, mask wipes, light sweeps"),
    ("Confetti", "Big bursts on every scene change; candy colours, mixed shapes, fast gravity", "One cork-pop shower on the title, then slow gold drift + glints; 2–3 metallic tones"),
    ("Type", "Rounded (Fredoka), letters hop in one by one on beats, sticker shadows", "Script + serif or neon; words fade/track in, tighten letter-spacing on the downbeat"),
    ("The age number", "Balloon / sticker / pops out of a box, bounces on each beat", "Gold foil shimmer, neon flicker-on, embossed deco; holds still, glows"),
    ("The 1 photo", "Balloon, sticker number or spring — wobbles to the beat, then POP", "Arch, neon frame or keepsake card — slow 1.04× Ken Burns, no wobble"),
    ("Milestones", "1st: extra 'ONE' cake candle + baby-pastel variant", "16 / 18 / 21 / 30 / 40 / 50 / 60+: foil number reveal, longer title hold; 50+ offers Emerald Deco"),
    ("No photo", "Kid backdrop from the library, age number becomes the hero", "Grown-up backdrop from the library, age number becomes the hero"),
]


def board_d():
    tiles = "".join(f'<div><div class="screen"><svg class="layer" viewBox="0 0 {W} {H}"><defs>{COMMON_DEFS}</defs>{fn()}</svg></div>'
                    f'<div class="cap"><b>{name}</b><p>{who}</p></div></div>' for name, who, fn in LIB)
    rows = "".join(f'<tr><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for a, b, c in RULES)
    return (f'<!doctype html><html><head><meta charset="utf-8"><link href="{FONTS}" rel="stylesheet"><style>{CSS}</style></head><body>'
            '<div class="top"><div><div class="tag">Confetti Pop · shared by all three concepts</div><h1>No photo? A backdrop library — and age-aware motion</h1>'
            '<p class="idea">When the user uploads no photo, the template picks one of eight illustrated backdrops (auto by age, user can swap), '
            'and the age number takes the photo\'s place as the hero. Age is optional: it chooses the motion pack below, and milestone ages add a flourish.</p></div></div>'
            f'<div class="lib">{tiles}</div>'
            f'<table class="rules"><tr><th></th><th>Kid pack</th><th>Grown-up pack</th></tr>{rows}</table></body></html>')


# ================================================================ assemble
BOARDS = {
    "concept-a-balloon-pop": page(
        "Confetti Pop · Concept A", "Balloon Pop — today's template, grown up two ways",
        "Keeps Confetti Pop's balloons and bursts. For kids, the single photo rides inside a giant balloon that pops into confetti to reveal the name. "
        "For grown-ups the same beats turn into a midnight disco and champagne pop: gold, slower and more polished.",
        ["#5BB8FF", "#FF5A7A", "#FFD447", "#7454D8", "#17112E", "#E8C27A", "#F2C9BE"], "Candy sky (kid) · midnight gold &amp; blush (grown-up)",
        [("Kid", "#FF5A7A", "Aarav turns 5 · bouncy springs, big bursts", [
            ("Opening — with 1 photo", "Photo floats up inside a giant balloon and wobbles on the beat. On the drop it POPS into confetti and the name bounces in.", a1()),
            ("Opening — no photo", "Balloon Sky backdrop. The age inflates as a balloon number with squash &amp; stretch while clouds drift and bunting sways.", a2()),
            ("Party plan", "Ticket rows drop in one per beat like bouncing balls, the party hat wiggles and the cake slides up from below.", a3()),
            ("Finale", "Candles light one by one on the beats. On the last beat, whoosh: flames out and the confetti cannon fires.", a4())]),
         ("Grown-up", "#B8862F", "Priya turns 30 · eased motion, gold drift", [
            ("Opening — with 1 photo", "Photo eases in behind a gold arch with a slow 1.04× push-in. Blush backdrop, gold confetti drifts down instead of bursting.", a5()),
            ("Opening — no photo", "Midnight Disco backdrop: the ball spins and light glints sweep across the foil 30. The cork pops on beat 1 and gold showers.", a6()),
            ("The details", "Glass card fades up. Each row's tracking tightens on its beat while the champagne flute fills.", a7()),
            ("Finale", "Two flutes clink on the downbeat with a sparkle flash at the contact point, then bubbles rise and gold glitter fades.", a8())])]),
    "concept-b-big-number": page(
        "Confetti Pop · Concept B", "Big Number — the age is the design",
        "The age number is the hero. One photo is cut into the number itself. With no photo, the number is filled with a pattern. "
        "Kids get a sticker-book number slapped on with a peel and bounce; grown-ups get a neon sign that flickers on over a brick wall.",
        ["#D6F3E6", "#FF5A7A", "#FFD447", "#7454D8", "#140B17", "#FF4FD8", "#3DF2FF"], "Sticker mint (kid) · neon on brick (grown-up)",
        [("Kid", "#42C6D7", "Myra turns 7 · stickers slap on and bounce", [
            ("Opening — with 1 photo", "The photo fills a giant 7 that slaps on like a sticker: it overshoots, settles, and the corner peel flaps once.", b1()),
            ("Opening — no photo", "Sticker Book backdrop. The 7 is filled with candy stripes that scroll slowly, and the stickers pop on one per beat.", b2()),
            ("Save these!", "Sticker labels peel off a sheet and land at alternating angles, each with a tiny bounce.", b3()),
            ("Finale", "The rainbow draws itself band by band, then the clouds puff and confetti bursts from the arch.", b4())]),
         ("Grown-up", "#FF4FD8", "Rohan turns 40 · neon flicker-on, steady glow", [
            ("Opening — with 1 photo", "Neon tubes buzz and flicker on over 2 beats, then the photo frame's glow fades up. The bass pulses the glow, not the size.", b5()),
            ("Opening — no photo", "Neon Night backdrop: the name writes on like a neon tube being drawn, 40 flickers, and the lightning bolt strikes on the drop.", b6()),
            ("The plan", "Each line switches on like a sign with a short flicker, and the divider tubes light left to right.", b7()),
            ("Finale", "The martini glass lights up stroke by stroke and LET'S PARTY blinks twice on the beat.", b8())])]),
    "concept-c-surprise-box": page(
        "Confetti Pop · Concept C", "Surprise Box — the invite is a present",
        "A gift box shakes and opens on the beat. For kids it's a jack-in-the-box: the photo springs out on a coil. "
        "For grown-ups and milestone birthdays it's a keepsake box: the ribbon unties and an invitation card with the photo rises out.",
        ["#FFE27A", "#FF5A7A", "#42C6D7", "#7454D8", "#0B3A2C", "#C9973F", "#FBF6EA"], "Sunshine streamers (kid) · emerald &amp; gold (milestone)",
        [("Kid", "#7454D8", "Kabir's 1st birthday · shake, pop, spring", [
            ("Opening — with 1 photo", "The box shakes on 3 beats, the lid flies off, and the photo springs out on a coil with an overshoot wobble before the confetti ring.", c1()),
            ("Opening — no photo", "Sunshine Streamers backdrop. A giant 1 springs out of the box instead, with balloons trailing behind it.", c2()),
            ("Party details", "Gift tags swing in from the left and settle like pendulums, one per beat.", c3()),
            ("Finale", "Presents stack up, each one thumping on a beat. The top bow springs open as the confetti fires.", c4())]),
         ("Grown-up", "#0E4A38", "Rajesh turns 60 · ribbon unties, card rises", [
            ("Opening — with 1 photo", "The gold ribbon unties and the card glides up out of the box. The photo sits in a gilded arch with a slow push-in.", c5()),
            ("Opening — no photo", "Emerald Deco backdrop: the fan lines draw outward and the 60 is revealed by a foil light sweep. Calm, with a long hold.", c6()),
            ("Join us", "The ivory card slides up. Its lines fade in one at a time and the gold rule draws between them.", c7()),
            ("Finale", "The ivory box closes, the bow ties itself, and a single gold confetti shower falls.", c8())])]),
    "board-d-backdrops": board_d(),
}

if __name__ == "__main__":
    for name, html in BOARDS.items():
        (OUT / f"{name}.html").write_text(html)
        print("wrote", name)
