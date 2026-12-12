"""Marigold template redesign: three concepts, four 9:16 screens each.

    python3 build.py && ./render.sh

concept-a-genda-toran     Ivory paper, mango-leaf toran, marigold garland strings, arch photo frame
concept-b-haldi-sunburst  Saffron-to-rust gradient, turning sunburst, scalloped jharokha frames
concept-c-sangeet-night   Plum night, ceiling of marigold strings, gold foil type, diyas

Backgrounds are drawn in SVG (marigold heads, leaves, diyas, rays), so the
same shapes can be rebuilt as Remotion components with no image downloads.
Photos are the render-service preview couples.
"""
import math
import random
from pathlib import Path

OUT = Path(__file__).parent
PH = "../../render-service/preview-assets/photos/"
P1, P2, P3 = PH + "couple-1.jpg", PH + "couple-2.jpg", PH + "couple-3.jpg"
W, H = 360, 640  # one screen, a 1080x1920 frame at 1/3 scale

# ---------------------------------------------------------------- shapes

def marigold_symbol(sym_id, outer, mid, inner, edge):
    """A marigold head: four rings of ruffled petals around a dense centre."""
    parts = []
    rings = [(46, 20, 15, 9, outer), (36, 16, 13, 8, mid), (25, 12, 10, 7, inner), (14, 9, 7, 5, mid)]
    for k, (dist, n, ry, rx, colour) in enumerate(rings):
        for i in range(n):
            a = 360 / n * i + k * 7
            parts.append(
                f'<ellipse cx="0" cy="-{dist - ry}" rx="{rx}" ry="{ry}" fill="{colour}" '
                f'stroke="{edge}" stroke-width="1.1" transform="rotate({a:.1f})"/>'
            )
    parts.append(f'<circle r="7" fill="{edge}" opacity=".55"/>')
    return f'<symbol id="{sym_id}" viewBox="-50 -50 100 100">{"".join(parts)}</symbol>'


def scallop_path(n=24, depth=0.035):
    pts = []
    for i in range(n * 8 + 1):
        t = i / (n * 8) * 2 * math.pi
        r = 0.5 - depth * abs(math.sin(n * t / 2))
        pts.append(f"{0.5 + r * math.cos(t):.4f} {0.5 + r * math.sin(t):.4f}")
    return "M" + "L".join(pts) + "Z"


DEFS = f"""
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
 <defs>
  {marigold_symbol("mgO", "#F07A12", "#F59222", "#FFAE3B", "#B9470A")}
  {marigold_symbol("mgY", "#F6A91B", "#FBC02D", "#FFD65A", "#C67C06")}
  {marigold_symbol("mgR", "#D8461B", "#E85F1F", "#F57E2A", "#8E2A0B")}
  <linearGradient id="leafG" x1="0" x2="1"><stop offset="0" stop-color="#2F6B26"/><stop offset="1" stop-color="#5E9B3A"/></linearGradient>
  <symbol id="leaf" viewBox="0 0 20 60"><path d="M10 0C21 16 18 42 10 60C2 42-1 16 10 0Z" fill="url(#leafG)"/><path d="M10 3V57" stroke="#2A5420" stroke-width="1"/></symbol>
  <symbol id="jasmine" viewBox="-10 -10 20 20">{"".join(f'<ellipse cy="-5" rx="3" ry="5" fill="#FFFDF4" stroke="#E7DCC0" stroke-width=".6" transform="rotate({i * 72})"/>' for i in range(5))}<circle r="2" fill="#F2D27A"/></symbol>
  <radialGradient id="flame" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#FFF8D6"/><stop offset=".45" stop-color="#FFC93C"/><stop offset="1" stop-color="#F06A10"/></radialGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#FFC24A" stop-opacity=".85"/><stop offset="1" stop-color="#FF8A00" stop-opacity="0"/></radialGradient>
  <linearGradient id="clay" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#C8642A"/><stop offset="1" stop-color="#7A3112"/></linearGradient>
  <symbol id="diya" viewBox="-40 -60 80 80" overflow="visible">
   <circle cy="-26" r="34" fill="url(#glow)"/>
   <path d="M-30-6C-22 14 22 14 30-6Z" fill="url(#clay)"/><path d="M-30-6H30" stroke="#E7B65A" stroke-width="2.4"/>
   <path d="M18-8C26-10 30-14 32-18" stroke="#7A3112" stroke-width="3" fill="none"/>
   <path d="M0-44C7-32 8-20 0-12C-8-20-7-32 0-44Z" fill="url(#flame)"/>
  </symbol>
  <symbol id="petal" viewBox="0 0 10 16"><path d="M5 0C10 5 9 12 5 16C1 12 0 5 5 0Z"/></symbol>
  <clipPath id="arch" clipPathUnits="objectBoundingBox"><path d="M0 1V.3Q0 .13 .2 .09Q.4 .06 .5 0Q.6 .06 .8 .09Q1 .13 1 .3V1Z"/></clipPath>
  <clipPath id="scallop" clipPathUnits="objectBoundingBox"><path d="{scallop_path()}"/></clipPath>
  <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .15  0 0 0 .09 0"/></filter>
  <linearGradient id="foil" x1="0" x2="1" y1="0" y2=".3"><stop offset="0" stop-color="#9A6136"/><stop offset=".4" stop-color="#E9C27A"/><stop offset=".5" stop-color="#FFF1B5"/><stop offset=".62" stop-color="#D2A15E"/><stop offset="1" stop-color="#A2683F"/></linearGradient>
 </defs>
</svg>"""


def mg(x, y, size, tone="O", rot=0, op=1):
    return (f'<use href="#mg{tone}" x="{x - size / 2:.1f}" y="{y - size / 2:.1f}" width="{size:.1f}" height="{size:.1f}" '
            f'opacity="{op}" transform="rotate({rot} {x:.1f} {y:.1f})"/>')


def leaf(x, y, h, rot):
    w = h / 3
    return f'<use href="#leaf" x="{x - w / 2:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" transform="rotate({rot} {x:.1f} {y:.1f})"/>'


def garland_string(x, y0, length, size=17, seed=1, tassel=True):
    """A vertical genda lad: marigolds with a jasmine bead between every few."""
    rnd = random.Random(seed)
    out = [f'<path d="M{x} {y0}V{y0 + length}" stroke="#7A4A1E" stroke-width="1"/>']
    y, i = y0 + size / 2, 0
    while y < y0 + length:
        if i % 5 == 4:
            out.append(f'<use href="#jasmine" x="{x - 6}" y="{y - 6}" width="12" height="12"/>')
            y += size * .62
        else:
            out.append(mg(x + rnd.uniform(-1.2, 1.2), y, size * rnd.uniform(.92, 1.06), "OYO"[i % 3], rnd.uniform(0, 90)))
            y += size * .74
        i += 1
    if tassel:
        out.append(f'<path d="M{x - 4} {y}L{x} {y + 14}L{x + 4} {y}Z" fill="#C9962E"/><circle cx="{x}" cy="{y + 16}" r="2.6" fill="#E9C27A"/>')
    return "".join(out)


def toran(width, y=0, seed=3):
    """Mango leaves on a cord with marigolds between them."""
    rnd = random.Random(seed)
    out = [f'<path d="M0 {y + 6}H{width}" stroke="#7A4A1E" stroke-width="2"/>']
    x = 6
    while x < width:
        out.append(leaf(x, y + 4, 44 + rnd.uniform(-4, 6), rnd.uniform(-8, 8)))
        x += 15
    x = 0
    while x < width + 10:
        out.append(mg(x, y + 8, 20, "OY"[int(x / 22) % 2], rnd.uniform(0, 90)))
        x += 22
    return "".join(out)


def swag(x0, x1, y, sag, size=15, tone_cycle="OYOR", seed=5):
    """Marigold garland hung between two points (a catenary-ish parabola)."""
    rnd = random.Random(seed)
    n = int(abs(x1 - x0) / (size * .7))
    out = []
    for i in range(n + 1):
        t = i / n
        px = x0 + (x1 - x0) * t
        py = y + sag * 4 * t * (1 - t)
        out.append(mg(px, py, size * rnd.uniform(.9, 1.08), tone_cycle[i % len(tone_cycle)], rnd.uniform(0, 90)))
    return "".join(out)


def falling_petals(n, seed, colours=("#F07A12", "#F6A91B", "#D8461B"), op=.85, top=0, bottom=H):
    rnd = random.Random(seed)
    out = []
    for _ in range(n):
        x, y = rnd.uniform(0, W), rnd.uniform(top, bottom)
        s = rnd.uniform(5, 9)
        out.append(f'<use href="#petal" x="{x:.0f}" y="{y:.0f}" width="{s * .62:.1f}" height="{s:.1f}" fill="{rnd.choice(colours)}" '
                   f'opacity="{op * rnd.uniform(.55, 1):.2f}" transform="rotate({rnd.uniform(0, 360):.0f} {x:.0f} {y:.0f})"/>')
    return "".join(out)


def rays(cx, cy, n=36, length=900, colour="#FFE7A8", op=.14):
    out = []
    for i in range(n):
        a0 = 2 * math.pi * i / n
        a1 = a0 + math.pi / n
        out.append(f'<path d="M{cx} {cy}L{cx + length * math.cos(a0):.0f} {cy + length * math.sin(a0):.0f}'
                   f'L{cx + length * math.cos(a1):.0f} {cy + length * math.sin(a1):.0f}Z" fill="{colour}" opacity="{op}"/>')
    return "".join(out)


def mandala(cx, cy, r, colour="#FFE7A8", op=.5):
    out = []
    for k, (rr, n) in enumerate([(r, 32), (r * .78, 24), (r * .56, 16)]):
        for i in range(n):
            a = 360 / n * i + k * 4
            out.append(f'<ellipse cx="{cx}" cy="{cy - rr * .82:.1f}" rx="{rr * .07:.1f}" ry="{rr * .18:.1f}" fill="none" '
                       f'stroke="{colour}" stroke-width="1.1" transform="rotate({a} {cx} {cy})"/>')
        out.append(f'<circle cx="{cx}" cy="{cy}" r="{rr:.1f}" fill="none" stroke="{colour}" stroke-width=".8"/>')
    return f'<g opacity="{op}">{"".join(out)}</g>'


def bokeh(n, seed, colours=("#FFC24A", "#FF9A3C", "#FFE3A0"), top=0, bottom=H):
    rnd = random.Random(seed)
    return "".join(
        f'<circle cx="{rnd.uniform(0, W):.0f}" cy="{rnd.uniform(top, bottom):.0f}" r="{rnd.uniform(3, 14):.1f}" '
        f'fill="{rnd.choice(colours)}" opacity="{rnd.uniform(.12, .45):.2f}" filter="blur(2px)"/>' for _ in range(n))


def svg(body, extra=""):
    return f'<svg class="layer" viewBox="0 0 {W} {H}" {extra}>{body}</svg>'


def paper():
    return f'<svg class="layer" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" filter="url(#paper)"/></svg>'


# ---------------------------------------------------------------- page

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#EFE8E0;font-family:Montserrat,sans-serif;color:#2B1A22;padding:46px 56px}
.top{display:flex;align-items:flex-end;justify-content:space-between;gap:40px;margin-bottom:28px}
.tag{font-size:12px;letter-spacing:.22em;text-transform:uppercase;font-weight:700;color:#B4521F}
h1{font-family:'Playfair Display',serif;font-size:38px;line-height:1.1;margin:6px 0 8px}
.idea{font-size:15px;line-height:1.55;color:#5c4650;max-width:820px}
.sw{display:flex;gap:8px;align-items:center}
.sw i{width:34px;height:34px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.sw span{font-size:11px;color:#7c6670;margin-left:6px;max-width:150px;line-height:1.4}
.row{display:flex;gap:34px}
.cell{width:360px}
.screen{position:relative;width:360px;height:640px;border-radius:26px;overflow:hidden;box-shadow:0 22px 50px rgba(60,25,20,.22),0 0 0 6px #1d1418}
.layer{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute;left:0;right:0;text-align:center}
.cap{margin-top:20px}
.cap b{display:block;font-size:14px;margin-bottom:4px}
.cap p{font-size:12.5px;line-height:1.5;color:#6b5560}
.pf{font-family:'Playfair Display',serif}
.dv{font-family:'Tiro Devanagari Hindi',serif}
.foil{background:linear-gradient(110deg,#9A6136 0%,#E9C27A 40%,#FFF1B5 50%,#D2A15E 62%,#A2683F 100%);-webkit-background-clip:text;color:transparent}
.ph{position:absolute;background-size:cover;background-position:center}
"""


def page(tag, title, idea, swatches, swatch_note, screens):
    sw = "".join(f'<i style="background:{c}"></i>' for c in swatches)
    cells = "".join(
        f'<div class="cell"><div class="screen">{body}</div><div class="cap"><b>{name}</b><p>{note}</p></div></div>'
        for name, note, body in screens)
    return f"""<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Tiro+Devanagari+Hindi&display=block" rel="stylesheet">
<style>{CSS}</style></head><body>{DEFS}
<div class="top"><div><div class="tag">{tag}</div><h1>{title}</h1><p class="idea">{idea}</p></div>
<div class="sw">{sw}<span>{swatch_note}</span></div></div>
<div class="row">{cells}</div></body></html>"""


# ---------------------------------------------------------------- A: Genda Toran

IVORY = "radial-gradient(ellipse at 50% 30%, #FFF9EE 0%, #FBEFD9 60%, #F3DFBE 100%)"


def a_opening():
    side = garland_string(18, 30, 330, seed=11) + garland_string(342, 30, 300, seed=12) + \
        garland_string(40, 30, 190, size=14, seed=13) + garland_string(320, 30, 210, size=14, seed=14)
    return f"""<div class="layer" style="background:{IVORY}"></div>{paper()}
{svg(side + toran(W, 0) + falling_petals(10, 2, top=380))}
<div class="abs" style="top:150px"><div class="dv" style="font-size:20px;color:#B4521F">॥ शुभ विवाह ॥</div>
<div style="font-size:9.5px;letter-spacing:.28em;text-transform:uppercase;font-weight:600;color:#8C4A2A;margin-top:16px">Together with their families</div></div>
<div class="abs pf" style="top:246px;color:#4A2545;line-height:1.02">
<div style="font-size:52px;font-weight:700">Richa</div>
<div style="font-size:34px;font-style:italic;color:#D9681B;margin:4px 0">&amp;</div>
<div style="font-size:52px;font-weight:700">Neeraj</div></div>
<div class="abs" style="top:460px"><svg width="120" height="18" viewBox="0 0 120 18"><path d="M0 9H46M74 9H120" stroke="#C9962E"/>{mg(60, 9, 16, "O")}</svg>
<div style="font-size:12px;letter-spacing:.24em;font-weight:600;color:#8C4A2A;margin-top:10px">12 · 06 · 2027</div>
<div style="font-size:11px;color:#8C6A55;margin-top:6px">Udaipur</div></div>"""


def a_photo():
    garland = swag(58, 302, 96, 46, size=16, seed=21)
    return f"""<div class="layer" style="background:{IVORY}"></div>{paper()}
{svg(toran(W, 0, seed=4))}
<div style="position:absolute;left:58px;top:80px;width:244px;height:360px;background:#C9962E;clip-path:url(#arch)"></div>
<div class="ph" style="left:63px;top:86px;width:234px;height:350px;clip-path:url(#arch);background-image:url({P3})"></div>
{svg(garland + mg(58, 96, 22, "R") + mg(302, 96, 22, "R") + garland_string(58, 104, 60, 14, 22) + garland_string(302, 104, 60, 14, 23))}
<div class="abs pf" style="top:466px;font-size:28px;font-style:italic;color:#4A2545">The day we said yes</div>
<div class="abs" style="top:510px;font-size:10px;letter-spacing:.26em;text-transform:uppercase;font-weight:600;color:#B4521F">Roka · February 2026</div>
{svg(falling_petals(8, 5, top=540))}"""


def a_events():
    events = [("Haldi", "Fri 11 Jun", "10:00 AM"), ("Mehndi", "Fri 11 Jun", "4:00 PM"), ("Sangeet", "Fri 11 Jun", "8:00 PM"),
              ("Phere", "Sat 12 Jun", "11:00 AM"), ("Reception", "Sat 12 Jun", "8:00 PM")]
    rows = "".join(
        f'<div style="display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px dashed #D9A77A">'
        f'<svg width="22" height="22" viewBox="0 0 22 22">{mg(11, 11, 20, "OYROY"[i])}</svg>'
        f'<div style="flex:1;text-align:left"><div class="pf" style="font-size:21px;font-weight:600;color:#4A2545">{n}</div>'
        f'<div style="font-size:10px;letter-spacing:.12em;color:#9A6A50;text-transform:uppercase;margin-top:2px">{d}</div></div>'
        f'<div style="font-size:12px;font-weight:600;color:#C4561C">{t}</div></div>' for i, (n, d, t) in enumerate(events))
    return f"""<div class="layer" style="background:{IVORY}"></div>{paper()}
{svg(toran(W, 0, seed=6) + garland_string(14, 30, 600, 13, 31, False) + garland_string(346, 30, 600, 13, 32, False))}
<div class="abs" style="top:86px"><div style="font-size:10px;letter-spacing:.3em;text-transform:uppercase;font-weight:700;color:#B4521F">The celebrations</div>
<div class="pf" style="font-size:30px;font-style:italic;color:#4A2545;margin-top:6px">Two days of joy</div></div>
<div style="position:absolute;left:46px;right:46px;top:168px">{rows}</div>
<div class="abs" style="top:560px;font-size:10.5px;color:#8C6A55">Dress code for Haldi: yellow ✦</div>"""


def a_date():
    diyas = "".join(f'<use href="#diya" x="{x - 26}" y="{548}" width="52" height="52"/>' for x in (60, 120, 180, 240, 300))
    return f"""<div class="layer" style="background:{IVORY}"></div>{paper()}
{svg(toran(W, 0, seed=8) + falling_petals(26, 9, top=40, bottom=520))}
<div class="abs" style="top:110px;font-size:10px;letter-spacing:.32em;text-transform:uppercase;font-weight:700;color:#B4521F">Save the date</div>
<div class="abs pf" style="top:140px;font-size:34px;font-style:italic;color:#4A2545">June</div>
<div class="abs pf" style="top:168px;font-size:150px;font-weight:700;line-height:1;color:#C4561C">12</div>
<div class="abs pf" style="top:322px;font-size:26px;letter-spacing:.3em;color:#4A2545">2027</div>
<div class="abs" style="top:378px"><div style="font-size:12px;font-weight:600;color:#4A2545">Phere at 11:00 AM</div>
<div style="font-size:12px;color:#8C4A2A;margin-top:5px">The Leela Palace, Udaipur</div>
<div style="display:inline-block;margin-top:16px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:#fff;background:#C4561C;border-radius:99px;padding:8px 14px">RSVP · Sharma family</div></div>
{svg(f'<rect y="560" width="{W}" height="80" fill="#F3DFBE" opacity=".6"/>' + diyas)}"""


# ---------------------------------------------------------------- B: Haldi Sunburst

SAFFRON = "linear-gradient(180deg,#FFB627 0%,#F07A12 42%,#C4401A 74%,#7E1D2B 100%)"


def corners(seed):
    rnd = random.Random(seed)
    out = []
    for cx, cy in ((0, 0), (W, 0), (0, H), (W, H)):
        for _ in range(6):
            out.append(mg(cx + rnd.uniform(-30, 30) * (1 if cx == 0 else -1) + (14 if cx == 0 else -14),
                          cy + rnd.uniform(-10, 40) * (1 if cy == 0 else -1),
                          rnd.uniform(28, 46), rnd.choice("OYR"), rnd.uniform(0, 90)))
        out.append(leaf(cx + (40 if cx == 0 else -40), cy + (10 if cy == 0 else -60), 50, 120 if cx == 0 else -120))
    return "".join(out)


def b_opening():
    return f"""<div class="layer" style="background:{SAFFRON}"></div>
{svg(rays(180, 230, 40, 700, "#FFF2C2", .16) + mandala(180, 230, 150, "#FFF2C2", .45) + corners(41) + falling_petals(14, 42, ("#FFE08A", "#FFC24A", "#FFF2C2"), .7))}
<div style="position:absolute;left:78px;top:128px;width:204px;height:204px;background:#FFE7A8;clip-path:url(#scallop)"></div>
<div class="ph" style="left:86px;top:136px;width:188px;height:188px;clip-path:url(#scallop);background-image:url({P1});background-position:40% 40%"></div>
<div class="abs dv" style="top:368px;font-size:17px;color:#FFE7A8">शुभ विवाह</div>
<div class="abs pf" style="top:396px;font-size:44px;font-weight:700;line-height:1.05;color:#FFF8EC;text-shadow:0 3px 14px rgba(110,20,20,.35)">Richa<br><span style="font-style:italic;font-weight:400;font-size:30px;color:#FFD66B">&amp;</span> Neeraj</div>
<div class="abs" style="top:520px;font-size:11px;letter-spacing:.3em;font-weight:600;color:#FFE7A8">12 · 06 · 2027</div>"""


def b_message():
    return f"""<div class="layer" style="background:{SAFFRON}"></div>
{svg(rays(180, 320, 44, 700, "#FFF2C2", .12) + corners(51))}
<div style="position:absolute;left:30px;top:150px;width:300px;height:300px;background:#FFF4DA;clip-path:url(#scallop);box-shadow:0 0 0 10px #FFD66B"></div>
{svg(mandala(180, 300, 145, "#E3A23C", .35))}
<div class="abs" style="top:208px;padding:0 70px"><div style="font-size:9.5px;letter-spacing:.3em;text-transform:uppercase;font-weight:700;color:#C4401A">With the blessings of our elders</div>
<div class="pf" style="font-size:23px;line-height:1.3;font-weight:600;color:#6B1E2A;margin-top:14px">Together with our families, we invite you to celebrate our wedding.</div>
<svg width="90" height="16" viewBox="0 0 90 16" style="margin-top:14px"><path d="M0 8H34M56 8H90" stroke="#C4401A"/>{mg(45, 8, 14, "R")}</svg></div>
{svg(falling_petals(18, 52, ("#FFE08A", "#FFC24A", "#FFF2C2"), .7, top=470))}"""


def b_photos():
    def ring(x, y, s, src, pos="center"):
        return (f'<div style="position:absolute;left:{x - 5}px;top:{y - 5}px;width:{s + 10}px;height:{s + 10}px;background:#FFE7A8;clip-path:url(#scallop)"></div>'
                f'<div class="ph" style="left:{x}px;top:{y}px;width:{s}px;height:{s}px;clip-path:url(#scallop);background-image:url({src});background-position:{pos}"></div>')
    link = swag(120, 250, 210, 70, 13, "OYR", 61) + swag(110, 240, 400, 60, 13, "YOR", 62)
    return f"""<div class="layer" style="background:{SAFFRON}"></div>
{svg(rays(180, 320, 40, 700, "#FFF2C2", .1) + link)}
{ring(28, 70, 170, P1, "40% 35%")}{ring(170, 230, 160, P3, "50% 25%")}{ring(40, 390, 150, P2, "45% 30%")}
{svg(corners(63))}
<div class="abs pf" style="top:560px;font-size:24px;font-style:italic;color:#FFF4DA">Our story so far</div>"""


def b_date():
    return f"""<div class="layer" style="background:{SAFFRON}"></div>
{svg(rays(180, 290, 48, 700, "#FFF2C2", .16) + mandala(180, 290, 172, "#FFF2C2", .5) + corners(71))}
<div style="position:absolute;left:60px;top:170px;width:240px;height:240px;background:#FFF4DA;clip-path:url(#scallop);box-shadow:0 0 0 8px #FFD66B"></div>
{svg(mandala(180, 290, 112, "#E3A23C", .3))}
<div class="abs" style="top:208px;font-size:10px;letter-spacing:.32em;text-transform:uppercase;font-weight:700;color:#C4401A">Save the date</div>
<div class="abs pf" style="top:228px;font-size:100px;font-weight:700;line-height:1;color:#7E1D2B">12</div>
<div class="abs pf" style="top:338px;font-size:18px;letter-spacing:.34em;color:#C4401A">JUNE 2027</div>
<div class="abs" style="top:470px"><div style="font-size:12.5px;font-weight:600;color:#FFF4DA">Phere at 11:00 AM</div>
<div style="font-size:12px;color:#FFD9A8;margin-top:5px">The Leela Palace, Udaipur</div></div>
{svg(falling_petals(20, 72, ("#FFE08A", "#FFC24A", "#FFF2C2"), .8))}"""


# ---------------------------------------------------------------- C: Sangeet Night

PLUM = "radial-gradient(ellipse at 50% 0%, #6A2E55 0%, #3E1838 45%, #21091F 100%)"


def ceiling(seed, depth=(140, 260), count=13, size=15):
    rnd = random.Random(seed)
    out = []
    for i in range(count):
        x = 12 + i * (W - 24) / (count - 1)
        out.append(garland_string(x, -6, rnd.uniform(*depth), size, seed * 10 + i))
    return "".join(out) + swag(-10, W + 10, 0, 40, 17, "RO", seed)


def c_opening():
    return f"""<div class="layer" style="background:{PLUM}"></div>
{svg(bokeh(30, 81, top=200) + ceiling(8))}
<div class="abs" style="top:318px"><div class="dv" style="font-size:18px;color:#E9C27A">॥ शुभ विवाह ॥</div></div>
<div class="abs pf foil" style="top:350px;font-size:50px;font-weight:700;line-height:1.05">Richa<br><span style="font-style:italic;font-weight:400;font-size:32px">&amp;</span> Neeraj</div>
<div class="abs" style="top:486px;font-size:10px;letter-spacing:.32em;text-transform:uppercase;font-weight:600;color:#E9C27A">invite you to their wedding</div>
{svg(''.join(f'<use href="#diya" x="{x - 22}" y="556" width="44" height="44"/>' for x in (110, 180, 250)))}"""


def c_photo():
    return f"""<div class="layer" style="background:{PLUM}"></div>
<div class="ph" style="inset:0;background-image:url({P1});filter:blur(22px) brightness(.55);transform:scale(1.2)"></div>
<div class="layer" style="background:linear-gradient(180deg,rgba(33,9,31,.85) 0%,rgba(33,9,31,.15) 24%,rgba(33,9,31,.15) 66%,rgba(33,9,31,.95) 84%)"></div>
<div class="ph" style="left:26px;right:26px;top:150px;height:300px;background-image:url({P1});background-size:contain;background-repeat:no-repeat;filter:drop-shadow(0 12px 30px rgba(0,0,0,.45))"></div>
{svg(ceiling(9, (60, 110), 15, 13) + f'<rect x="18" y="142" width="324" height="316" fill="none" stroke="url(#foil)" stroke-width="1.6"/>')}
<div class="abs pf foil" style="top:486px;font-size:30px;font-style:italic">Richa &amp; Neeraj</div>
<div class="abs" style="top:532px;font-size:10px;letter-spacing:.28em;text-transform:uppercase;color:#E9C27A">Engagement · February 2026</div>"""


def c_events():
    events = [("Mehndi", "Fri · 4 PM", "Poolside lawns"), ("Sangeet", "Fri · 8 PM", "Durbar Hall"),
              ("Phere", "Sat · 11 AM", "Lakeside mandap"), ("Reception", "Sat · 8 PM", "Grand ballroom")]
    cards = "".join(
        f'<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;padding:12px 14px;border:1px solid rgba(233,194,122,.45);border-radius:14px;background:rgba(255,236,200,.06)">'
        f'<svg width="26" height="26" viewBox="0 0 26 26">{mg(13, 13, 24, "OYRO"[i])}</svg>'
        f'<div style="flex:1;text-align:left"><div class="pf foil" style="font-size:21px;font-weight:700">{n}</div>'
        f'<div style="font-size:10.5px;color:#D9C0D2;margin-top:2px">{v}</div></div>'
        f'<div style="font-size:11.5px;font-weight:600;color:#F3D48E">{t}</div></div>' for i, (n, t, v) in enumerate(events))
    return f"""<div class="layer" style="background:{PLUM}"></div>
{svg(bokeh(22, 91) + ceiling(10, (40, 90), 15, 12))}
<div class="abs" style="top:130px"><div style="font-size:10px;letter-spacing:.32em;text-transform:uppercase;font-weight:700;color:#E9C27A">The celebrations</div></div>
<div style="position:absolute;left:30px;right:30px;top:166px">{cards}</div>"""


def c_date():
    diyas = "".join(f'<use href="#diya" x="{x - 24}" y="{y}" width="48" height="48"/>' for x, y in ((60, 520), (120, 540), (180, 548), (240, 540), (300, 520)))
    return f"""<div class="layer" style="background:{PLUM}"></div>
{svg(bokeh(34, 101) + ceiling(11, (50, 110), 15, 12) + mandala(180, 290, 150, "#E9C27A", .25))}
<div class="abs" style="top:150px;font-size:10px;letter-spacing:.32em;text-transform:uppercase;font-weight:700;color:#E9C27A">Save the date</div>
<div class="abs pf foil" style="top:176px;font-size:120px;font-weight:700;line-height:1">12</div>
<div class="abs pf" style="top:304px;font-size:22px;letter-spacing:.34em;color:#F3D48E">JUNE 2027</div>
<div class="abs" style="top:356px"><div style="font-size:12px;font-weight:600;color:#FFF1DC">Phere at 11:00 AM</div>
<div style="font-size:12px;color:#D9C0D2;margin-top:5px">The Leela Palace, Udaipur</div>
<div class="pf" style="font-size:15px;font-style:italic;color:#E9C27A;margin-top:22px">With love, the Sharma &amp; Verma families</div></div>
{svg(diyas)}"""


# ---------------------------------------------------------------- write

BOARDS = {
    "concept-a-genda-toran": page(
        "Concept A · closest to the brief", "Genda Toran",
        "Daylight, haldi-morning warmth. A mango-leaf toran and genda phool strings frame ivory paper, so the template finally "
        "looks like its name. Photos sit in a temple arch under a hung garland; events become a printed card with a marigold per row.",
        ["#FBEFD9", "#F07A12", "#F6A91B", "#C4561C", "#4A2545", "#2F6B26"], "ivory paper, marigold orange and yellow, rust, plum ink, leaf green",
        [("1 · Names", "Toran drops in, garland strings unroll down the sides, names rise. Optional Hindi line (॥ शुभ विवाह ॥).", a_opening()),
         ("2 · Photo in a temple arch", "Cover-cropped, never letterboxed. The garland swings gently; per-photo caption.", a_photo()),
         ("3 · Celebrations", "Haldi to Reception as one card. A marigold blooms beside each row as it appears.", a_events()),
         ("4 · Save the date", "Petals fall, diyas light one by one, RSVP line with the family name.", a_date())]),
    "concept-b-haldi-sunburst": page(
        "Concept B · boldest on Instagram", "Haldi Sunburst",
        "Saffron melting into rust, with a slowly turning sunburst and rangoli. Photos sit in scalloped jharokha frames; marigold "
        "clusters anchor the corners. High contrast and saturated, so it reads instantly on a small WhatsApp or Reels screen.",
        ["#FFB627", "#F07A12", "#C4401A", "#7E1D2B", "#FFF4DA", "#FFD66B"], "saffron, marigold, rust, maroon, cream, haldi yellow",
        [("1 · Names", "Rays rotate behind a scalloped portrait; the mandala draws itself ring by ring.", b_opening()),
         ("2 · Message", "Cream medallion with the invitation text; heading can carry the blessing line.", b_message()),
         ("3 · Photo trio", "Up to three photos linked by swinging garlands, each popping in on the beat.", b_photos()),
         ("4 · Save the date", "Big date at the centre of a double rangoli, petals rain on the final beat.", b_date())]),
    "concept-c-sangeet-night": page(
        "Concept C · evening luxe", "Sangeet Night",
        "A deep plum mandap ceiling hung with marigold strings, warm bokeh and gold-foil type. Keeps the template's plum ink but "
        "takes it to night: right for sangeet, reception and evening phere invites.",
        ["#21091F", "#3E1838", "#6A2E55", "#F07A12", "#E9C27A", "#FFF1DC"], "night plum, marigold, foil gold, warm white",
        [("1 · Names", "Strings sway in from the top, foil sheen sweeps across the names, three diyas flicker.", c_opening()),
         ("2 · Photo", "Landscape photos stay whole: a blurred copy fills the frame instead of beige bars.", c_photo()),
         ("3 · Celebrations", "Glass cards with venue lines; each card lights up gold as it lands.", c_events()),
         ("4 · Save the date", "Foil date over a faint rangoli, family sign-off, a row of diyas.", c_date())]),
}

for name, html in BOARDS.items():
    (OUT / f"{name}.html").write_text(html)
    print("wrote", name)
