"""Storyboard boards for three Royal Palace redesign directions.

    python3 build.py && ./render.sh

Each board shows six key frames (9:16) of a ~20-30 s video plus notes. All art
is CSS/SVG so it stays editable; photo slots are placeholders.
"""
from pathlib import Path
import math

OUT = Path(__file__).parent
W, H = 250, 444  # frame size (9:16)

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Allura&family=Inter:wght@400;500;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body{width:1800px;background:#F3EEE6;font-family:'Inter',sans-serif;color:#2A1A22;padding:44px 56px 40px}
.head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:28px}
.head .tag{font-size:13px;letter-spacing:.18em;text-transform:uppercase;font-weight:600;color:#9A6B1F}
.head h1{font-family:'Cormorant Garamond',serif;font-weight:600;font-size:54px;line-height:1;margin-top:6px}
.head p{font-size:18px;color:#6E5F67;margin-top:10px;max-width:820px;line-height:1.45}
.pills{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;max-width:520px}
.pill{background:#fff;border:1px solid #E5D9C8;border-radius:99px;padding:8px 16px;font-size:14px}
.pill b{color:#9A6B1F}
.row{display:flex;gap:30px;justify-content:center}
.col{width:250px}
.frame{width:250px;height:444px;border-radius:22px;overflow:hidden;position:relative;box-shadow:0 22px 50px rgba(40,20,10,.28)}
.cap{margin-top:14px;font-size:14px;line-height:1.4;color:#6E5F67}
.cap b{display:block;font-family:'Cormorant Garamond',serif;font-size:21px;color:#2A1A22;margin-bottom:2px}
.cap i{font-style:normal;font-size:12px;letter-spacing:.1em;color:#9A6B1F;font-weight:600}
.foot{margin-top:30px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.foot div{background:#fff;border:1px solid #E5D9C8;border-radius:18px;padding:18px 22px;font-size:15px;line-height:1.5;color:#4E4048}
.foot b{display:block;font-family:'Cormorant Garamond',serif;font-size:22px;color:#2A1A22;margin-bottom:4px}
.abs{position:absolute}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.script{font-family:'Allura',cursive}
.cinzel{font-family:'Cinzel',serif;letter-spacing:.18em;text-transform:uppercase}
.serif{font-family:'Cormorant Garamond',serif}
.foil{background:linear-gradient(100deg,#9C7428 0%,#F7E4A6 28%,#C9A04B 50%,#FFF1C4 62%,#A57B2E 85%);-webkit-background-clip:text;background-clip:text;color:transparent}
.play{position:absolute;right:12px;bottom:12px;font-size:10px;letter-spacing:.12em;color:#fff;background:rgba(0,0,0,.35);padding:4px 9px;border-radius:99px}
"""

GOLD = "#D8B25F"

def arch(w, h, x=0, y=0, stroke=GOLD, fill="none", sw=2, extra=""):
    """Mughal ogee/cusped arch outline as an SVG path."""
    d = (f"M{x} {y+h} L{x} {y+h*0.42} C{x} {y+h*0.2} {x+w*0.32} {y+h*0.12} {x+w*0.5} {y} "
         f"C{x+w*0.68} {y+h*0.12} {x+w} {y+h*0.2} {x+w} {y+h*0.42} L{x+w} {y+h} Z")
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'

def skyline(color, y=330, scale=1.0, opacity=1):
    """Palace silhouette: central onion dome, two minarets, side domes."""
    s = scale
    parts = [
        f'<rect x="{30*s}" y="{y-40*s}" width="{190*s}" height="{140*s}" fill="{color}"/>',
        f'<path d="M{85*s} {y-40*s} C{85*s} {y-95*s} {125*s} {y-110*s} {125*s} {y-138*s} C{125*s} {y-110*s} {165*s} {y-95*s} {165*s} {y-40*s} Z" fill="{color}"/>',
        f'<rect x="{123*s}" y="{y-152*s}" width="{4*s}" height="{16*s}" fill="{color}"/>',
        f'<path d="M{38*s} {y-40*s} C{38*s} {y-62*s} {58*s} {y-70*s} {58*s} {y-80*s} C{58*s} {y-70*s} {78*s} {y-62*s} {78*s} {y-40*s} Z" fill="{color}"/>',
        f'<path d="M{172*s} {y-40*s} C{172*s} {y-62*s} {192*s} {y-70*s} {192*s} {y-80*s} C{192*s} {y-70*s} {212*s} {y-62*s} {212*s} {y-40*s} Z" fill="{color}"/>',
        f'<rect x="{8*s}" y="{y-120*s}" width="{12*s}" height="{220*s}" fill="{color}"/>',
        f'<path d="M{4*s} {y-120*s} Q{14*s} {y-150*s} {24*s} {y-120*s} Z" fill="{color}"/>',
        f'<rect x="{230*s}" y="{y-120*s}" width="{12*s}" height="{220*s}" fill="{color}"/>',
        f'<path d="M{226*s} {y-120*s} Q{236*s} {y-150*s} {246*s} {y-120*s} Z" fill="{color}"/>',
    ]
    return f'<g opacity="{opacity}">' + "".join(parts) + '</g>'

def mandala(cx, cy, r, color=GOLD, petals=16, opacity=0.5):
    out = [f'<g opacity="{opacity}" fill="none" stroke="{color}" stroke-width="1">']
    for k in (1, 0.72, 0.45):
        out.append(f'<circle cx="{cx}" cy="{cy}" r="{r*k}"/>')
    for i in range(petals):
        a = 360 / petals * i
        out.append(f'<ellipse cx="{cx}" cy="{cy - r*0.72}" rx="{r*0.09}" ry="{r*0.26}" transform="rotate({a} {cx} {cy})"/>')
    out.append('</g>')
    return "".join(out)

def lattice(color="#EBCF8B", opacity=0.12):
    return f'<div class="abs" style="inset:0;opacity:{opacity};background-image:repeating-linear-gradient(45deg,transparent 0 14px,{color} 15px 15.6px),repeating-linear-gradient(-45deg,transparent 0 14px,{color} 15px 15.6px)"></div>'

def svg(inner, w=W, h=H, style=""):
    return f'<svg class="abs" style="left:0;top:0;{style}" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{inner}</svg>'

def sparkles(n, color="#FFE7A8", seed=1, area=(0, 0, W, H)):
    out = []
    for i in range(n):
        x = area[0] + (math.sin(i * 12.9898 + seed) * 43758.5453 % 1) * area[2]
        y = area[1] + (math.sin(i * 78.233 + seed * 3) * 12543.12 % 1) * area[3]
        r = 0.8 + (i % 3) * 0.7
        out.append(f'<circle cx="{abs(x)%W}" cy="{abs(y)%H}" r="{r}" fill="{color}" opacity="{0.35 + (i%4)*0.15}"/>')
    return "".join(out)

def fireworks(cx, cy, r, color, rays=18):
    out = []
    for i in range(rays):
        a = 2 * math.pi * i / rays
        x1, y1 = cx + math.cos(a) * r * 0.25, cy + math.sin(a) * r * 0.25
        x2, y2 = cx + math.cos(a) * r, cy + math.sin(a) * r
        out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>')
        out.append(f'<circle cx="{x2:.1f}" cy="{y2:.1f}" r="1.6" fill="{color}"/>')
    return "".join(out)

def photo(x, y, w, h, hue, clip=None):
    g = f"linear-gradient(160deg,hsl({hue},45%,72%),hsl({hue+30},40%,45%))"
    shape = f"clip-path:{clip};" if clip else "border-radius:6px;"
    return (f'<div class="abs" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{shape}background:{g}">'
            f'<div style="position:absolute;left:50%;top:30%;width:28%;height:22%;margin-left:-14%;border-radius:50%;background:rgba(255,255,255,.35)"></div>'
            f'<div style="position:absolute;left:28%;right:28%;bottom:0;height:40%;border-radius:40% 40% 0 0;background:rgba(255,255,255,.28)"></div></div>')

PORTRAIT_CLIP = "path('M0 230 L0 82 C0 42 52 20 80 0 C108 20 160 42 160 82 L160 230 Z')"
ARCH_CLIP = "path('M0 200 L0 70 C0 35 40 18 60 0 C80 18 120 35 120 70 L120 200 Z')"

def frame(inner, caption, time, desc):
    return f'<div class="col"><div class="frame">{inner}</div><div class="cap"><i>{time}</i><b>{caption}</b>{desc}</div></div>'

def board(name, tag, title, pitch, pills, frames, notes):
    p = "".join(f'<span class="pill">{x}</span>' for x in pills)
    f = "".join(frames)
    n = "".join(f'<div><b>{t}</b>{d}</div>' for t, d in notes)
    html = f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body><div class="head"><div><div class="tag">{tag}</div><h1>{title}</h1><p>{pitch}</p></div><div class="pills">{p}</div></div><div class="row">{f}</div><div class="foot">{n}</div></body>'
    (OUT / f"{name}.html").write_text(html)

# ─────────────────────────── A. Palace Doors ───────────────────────────
EM = "linear-gradient(180deg,#0B2A22 0%,#0E3A2E 55%,#06150F 100%)"
DUSK = "linear-gradient(180deg,#1B2A4A 0%,#7A4A6A 45%,#E8A86A 78%,#F6D89A 100%)"

def door_panel(x, w, angle=0, origin="left"):
    deco = (f'<div style="position:absolute;inset:10px;border:2px solid {GOLD};border-radius:60px 60px 4px 4px"></div>'
            f'<div style="position:absolute;left:18px;right:18px;top:60px;height:90px;border:1.5px solid {GOLD};border-radius:40px 40px 2px 2px;opacity:.8"></div>'
            f'<div style="position:absolute;left:18px;right:18px;top:170px;bottom:24px;opacity:.5;background-image:repeating-linear-gradient(45deg,transparent 0 9px,{GOLD} 10px 10.5px),repeating-linear-gradient(-45deg,transparent 0 9px,{GOLD} 10px 10.5px)"></div>'
            f'<div style="position:absolute;{"right" if origin=="left" else "left"}:10px;top:230px;width:8px;height:26px;border-radius:4px;background:{GOLD}"></div>')
    return (f'<div class="abs" style="left:{x}px;top:40px;width:{w}px;height:380px;background:linear-gradient(180deg,#123A2E,#0A241C);'
            f'border:2px solid #8C6A2A;transform-origin:{origin} center;transform:perspective(600px) rotateY({angle}deg);box-shadow:inset 0 0 30px rgba(0,0,0,.5)">{deco}</div>')

a1 = (f'<div class="abs" style="inset:0;background:{EM}"></div>{lattice()}'
      + door_panel(14, 111) + door_panel(125, 111, 0, "right")
      + f'<div class="abs" style="left:123px;top:40px;width:4px;height:380px;background:linear-gradient(180deg,transparent,#FFE7A8,transparent);box-shadow:0 0 18px 6px rgba(255,220,150,.55)"></div>'
      + f'<div class="abs cinzel" style="left:0;right:0;top:14px;text-align:center;font-size:9px;color:{GOLD}">A royal invitation</div>'
      + svg(sparkles(30, seed=2)))
a2 = (f'<div class="abs" style="inset:0;background:{DUSK}"></div>' + svg(skyline("#2A1830", y=360, opacity=.9) + sparkles(25, "#FFF3C9", seed=5))
      + f'<div class="abs" style="inset:0;background:radial-gradient(circle at 50% 55%,rgba(255,230,170,.75),transparent 55%)"></div>'
      + door_panel(14, 111, -62, "left") + door_panel(125, 111, 62, "right")
      + f'<div class="center"><div class="cinzel" style="font-size:9px;color:#FFF1C4;margin-top:40px">Bismillah · Shubh Vivah</div></div>')
a3 = (f'<div class="abs" style="inset:0;background:{DUSK}"></div>' + svg(skyline("#2A1830", y=400, opacity=.85) + mandala(125, 175, 95, "#FFF1C4", opacity=.35) + arch(206, 330, 22, 50, sw=2.5) + arch(186, 300, 32, 70, stroke="#FFF1C4", sw=1, extra='opacity=".6"'))
      + '<div class="center" style="padding-top:20px"><div class="cinzel" style="font-size:8px;color:#FFF1C4">Together with their families</div>'
      + '<div class="script foil" style="font-size:54px;line-height:1;margin-top:10px">Aisha</div><div class="serif" style="font-style:italic;color:#FFE7A8;font-size:18px">and</div><div class="script foil" style="font-size:54px;line-height:1">Rohan</div>'
      + '<div class="cinzel" style="font-size:9px;color:#fff;margin-top:14px">12 · 06 · 2027</div><div class="serif" style="font-size:12px;color:#FFE7A8;margin-top:4px">Umaid Bhawan, Jodhpur</div></div>')
a4 = (f'<div class="abs" style="inset:0;background:{EM}"></div>{lattice()}'
      + photo(65, 60, 120, 200, 20, ARCH_CLIP) + photo(10, 250, 110, 175, 330, "path('M0 175 L0 62 C0 30 36 16 55 0 C74 16 110 30 110 62 L110 175 Z')") + photo(130, 250, 110, 175, 200, "path('M0 175 L0 62 C0 30 36 16 55 0 C74 16 110 30 110 62 L110 175 Z')")
      + svg(arch(120, 200, 65, 60, sw=2.5) + arch(110, 175, 10, 250, sw=2) + arch(110, 175, 130, 250, sw=2))
      + f'<div class="abs cinzel" style="left:0;right:0;top:20px;text-align:center;font-size:9px;color:{GOLD}">Our story</div>')
def evt(x, y, icon, name, time):
    return (svg(arch(105, 150, x, y, sw=1.8, fill="rgba(6,24,19,.55)"))
            + f'<div class="abs" style="left:{x}px;top:{y+38}px;width:105px;text-align:center"><div style="font-size:22px">{icon}</div><div class="serif" style="color:#FFF4D6;font-size:17px;margin-top:4px">{name}</div><div class="cinzel" style="color:{GOLD};font-size:7px;margin-top:4px">{time}</div></div>')
a5 = (f'<div class="abs" style="inset:0;background:{EM}"></div>{lattice()}'
      + f'<div class="abs cinzel" style="left:0;right:0;top:22px;text-align:center;font-size:9px;color:{GOLD}">The festivities</div>'
      + evt(15, 60, "🌿", "Mehndi", "Fri · 4 PM") + evt(130, 60, "🎶", "Sangeet", "Fri · 8 PM") + evt(15, 240, "💍", "Wedding", "Sat · 11 AM") + evt(130, 240, "🥂", "Reception", "Sat · 8 PM"))
a6 = (f'<div class="abs" style="inset:0;background:linear-gradient(180deg,#0B1530 0%,#2A1B45 60%,#4B2A4A 100%)"></div>'
      + svg(fireworks(70, 90, 48, "#FFD98A") + fireworks(185, 70, 40, "#F4A6C0") + fireworks(130, 150, 34, "#BDE7FF") + skyline("#0A0F1F", y=400) + sparkles(30, seed=9))
      + '<div class="center" style="padding-bottom:80px"><div class="cinzel" style="font-size:8px;color:#FFF1C4;margin-top:120px">Save the date</div><div class="script foil" style="font-size:44px;margin-top:4px">Aisha &amp; Rohan</div><div class="cinzel" style="font-size:9px;color:#fff;margin-top:6px">12 June 2027</div></div>')

board("concept-a-palace-doors", "Royal Palace · Direction A", "Palace Doors",
      "A cinematic reveal. Carved emerald-and-gold doors open on the first bar of the music onto a palace courtyard at dusk. Every scene is framed by a jharokha arch, and the video ends with fireworks over the palace.",
      ["Mood: <b>grand, cinematic</b>", "Works <b>with or without</b> photos", "Build effort: <b>medium</b>"],
      [frame(a1, "Closed doors", "0:00", "Light glows through the seam; a gold caption fades in."),
       frame(a2, "Doors swing open", "0:02 · first bar", "3D door swing on the downbeat reveals the courtyard."),
       frame(a3, "Names in gold foil", "0:04", "Script names shimmer as foil catches the light; mandala turns slowly."),
       frame(a4, "Photos in palace windows", "0:09", "Up to 3 photos in arched windows, one per phrase. No photos → courtyard lamps."),
       frame(a5, "One arch per event", "0:15", "Mehndi, Sangeet, Wedding, Reception light up one per beat."),
       frame(a6, "Fireworks finale", "0:22", "Fireworks burst on the last bars over the palace skyline.")],
      [("What changes vs today", "Today it's a static arch with fades. This adds a real opening moment (the doors), a dusk palace world behind the text, and scenes that feel like walking through a palace."),
       ("Motion & music", "Door swing, foil shimmer and event reveals all land on beats from the new beat sync. Fireworks are timed to the final bars, and lamps flicker gently in between."),
       ("Fits", "Indian and Muslim weddings alike (the greeting line switches with culture: 'Shubh Vivah', 'Bismillah' or none). Keeps Royal Palace's emerald and gold, so existing users still recognise it.")])

# ─────────────────────────── B. Royal Scroll ───────────────────────────
VELVET = "radial-gradient(circle at 50% 40%,#7A1830 0%,#4A0C1C 60%,#2A0610 100%)"
PARCH = "linear-gradient(180deg,#F6E7C8 0%,#EED9AE 50%,#E4C995 100%)"
def scroll(top, height, inner=""):
    roll = f"linear-gradient(180deg,#C9A15B,#F2DDA0 40%,#9C7428)"
    return (f'<div class="abs" style="left:28px;right:28px;top:{top}px;height:{height}px;background:{PARCH};box-shadow:0 10px 30px rgba(0,0,0,.4)">'
            f'<div style="position:absolute;inset:8px;border:1.5px solid #B08A3E;border-radius:4px"></div>{inner}</div>'
            f'<div class="abs" style="left:18px;right:18px;top:{top-12}px;height:22px;border-radius:11px;background:{roll}"></div>'
            f'<div class="abs" style="left:18px;right:18px;top:{top+height-10}px;height:22px;border-radius:11px;background:{roll}"></div>')
def seal(cx, cy, r, text="A&amp;R", broken=False):
    crack = f'<line x1="{cx-r*0.6}" y1="{cy-r*0.8}" x2="{cx+r*0.2}" y2="{cy+r*0.9}" stroke="#3A0610" stroke-width="2.5"/>' if broken else ""
    return (svg(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#A3192F"/><circle cx="{cx}" cy="{cy}" r="{r*0.78}" fill="none" stroke="#5E0B18" stroke-width="2"/>{crack}')
            + f'<div class="abs serif" style="left:{cx-r}px;top:{cy-12}px;width:{2*r}px;text-align:center;color:#F4C9A8;font-size:{r*0.55}px;font-weight:600">{text}</div>')
vine = lambda: svg('<path d="M40 70 C60 50 80 90 100 70 S140 50 160 70 S200 90 210 70" fill="none" stroke="#7A5A1E" stroke-width="1.4"/>'
                    + "".join(f'<ellipse cx="{50+i*22}" cy="{66 + (6 if i%2 else -6)}" rx="5" ry="2.6" fill="#7A8A4A" transform="rotate({30 if i%2 else -30} {50+i*22} {66 + (6 if i%2 else -6)})"/>' for i in range(8)))
b1 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>' + svg(sparkles(20, "#F3C98B", seed=3))
      + f'<div class="abs" style="left:40px;right:40px;top:150px;height:120px;border-radius:12px;background:linear-gradient(180deg,#C9A15B,#F2DDA0 45%,#9C7428);box-shadow:0 18px 40px rgba(0,0,0,.5)"></div>'
      + seal(125, 210, 34) + f'<div class="abs cinzel" style="left:0;right:0;top:80px;text-align:center;font-size:9px;color:#F2DDA0">By royal invitation</div>')
b2 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>' + scroll(120, 150) + seal(125, 118, 26, broken=True)
      + svg(sparkles(18, "#FFE3B0", seed=11, area=(60, 60, 140, 120))))
b3 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>'
      + scroll(40, 370, '<div class="center" style="padding:40px 24px"><div class="serif" style="font-style:italic;font-size:13px;color:#6B4A1E">With the blessings of the Almighty and our families</div>'
        '<div class="cinzel" style="font-size:8px;color:#8C6A2A;margin-top:12px">We request the honour of your presence at the wedding of</div>'
        '<div class="script" style="font-size:44px;color:#5A1020;line-height:1;margin-top:12px">Aisha</div><div class="serif" style="font-style:italic;color:#8C6A2A">&amp;</div><div class="script" style="font-size:44px;color:#5A1020;line-height:1">Rohan</div></div>'))
b4 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>'
      + scroll(40, 370, vine() + svg('<g transform="translate(0 260)">' + '<path d="M40 70 C60 50 80 90 100 70 S140 50 160 70 S200 90 210 70" fill="none" stroke="#7A5A1E" stroke-width="1.4"/></g>', w=W-56, h=400) +
        '<div class="center" style="padding:30px"><div class="cinzel" style="font-size:8px;color:#8C6A2A">On the auspicious day of</div><div class="serif" style="font-size:34px;color:#5A1020;font-weight:600;margin-top:8px">Saturday</div><div class="cinzel" style="font-size:15px;color:#5A1020;letter-spacing:.3em">12 · VI · 2027</div><div class="serif" style="font-style:italic;font-size:14px;color:#6B4A1E;margin-top:10px">Umaid Bhawan Palace, Jodhpur</div></div>'))
def decree_row(name, time):
    return f'<div style="display:flex;justify-content:space-between;width:100%;border-bottom:1px dashed #B08A3E;padding:7px 0"><span class="serif" style="font-size:17px;color:#5A1020">✦ {name}</span><span class="cinzel" style="font-size:7px;color:#8C6A2A;align-self:center">{time}</span></div>'
b5 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>'
      + scroll(40, 370, '<div class="center" style="padding:40px 30px"><div class="cinzel" style="font-size:9px;color:#8C6A2A;margin-bottom:10px">The royal programme</div>'
        + decree_row("Mehndi", "Fri · 4 PM") + decree_row("Sangeet", "Fri · 8 PM") + decree_row("Nikah / Pheras", "Sat · 11 AM") + decree_row("Reception", "Sat · 8 PM") + '</div>'))
b6 = (f'<div class="abs" style="inset:0;background:{VELVET}"></div>'
      + f'<div class="abs" style="left:40px;right:40px;top:170px;height:100px;border-radius:12px;background:linear-gradient(180deg,#C9A15B,#F2DDA0 45%,#9C7428);box-shadow:0 18px 40px rgba(0,0,0,.5)"></div>'
      + seal(125, 220, 40, "SAVE<br>THE DATE").replace("font-size:22.0px", "font-size:9px")
      + '<div class="abs center" style="top:240px"><div class="script" style="font-size:36px;color:#F2DDA0">Aisha &amp; Rohan</div><div class="cinzel" style="font-size:9px;color:#F2DDA0;margin-top:4px">12 June 2027</div></div>')

board("concept-b-royal-scroll", "Royal Palace · Direction B", "Royal Scroll",
      "A royal proclamation, the Shahi Farmaan. A wax seal with the couple's initials breaks on the beat, the parchment unrolls, and the invitation is written out in calligraphy while gold vines draw themselves around it.",
      ["Mood: <b>heritage, ceremonial</b>", "Best <b>without</b> photos", "Build effort: <b>low–medium</b>"],
      [frame(b1, "The sealed scroll", "0:00", "Velvet backdrop; the scroll rests closed under a wax seal with the couple's initials."),
       frame(b2, "Seal breaks, scroll unrolls", "0:02 · first bar", "The seal cracks on the downbeat and the parchment rolls open."),
       frame(b3, "The proclamation", "0:05", "Blessing line, then names written in on the beat, like ink."),
       frame(b4, "Date & palace", "0:10", "Vines draw along the borders; the date appears in regal numerals."),
       frame(b5, "The royal programme", "0:15", "Each event is added to the decree, one per beat."),
       frame(b6, "Sealed with love", "0:22", "The scroll rolls shut and a new seal stamps 'Save the date'.")],
      [("What changes vs today", "A new, storytelling format instead of the emerald arch: tactile parchment, wax and ink read as 'royal invitation' instantly, especially for families who expect a formal card."),
       ("Motion & music", "Seal crack and stamp hit bar lines; calligraphy writes word by word on half-beats; vines draw continuously. Light, deterministic motion, so it renders quickly."),
       ("Fits", "Very strong for Nikah and traditional Indian weddings (the blessing line adapts). Photos are optional; if added, they appear as a small framed portrait pinned to the scroll.")])

# ─────────────────────────── C. Moonlit Mughal Garden ───────────────────────────
NIGHT = "linear-gradient(180deg,#081428 0%,#12284A 50%,#1E3A5C 72%,#0B1B30 100%)"
def pool(top=300):
    """Water below `top`, with the palace mirrored beneath the waterline."""
    reflection = (f'<defs><clipPath id="water{top}"><rect x="0" y="{top}" width="{W}" height="{H-top}"/></clipPath></defs>'
                  f'<g clip-path="url(#water{top})"><g transform="translate(0 {2*top}) scale(1 -1)">{skyline("#9FB4D0", y=top, opacity=.22)}</g></g>')
    ripples = "".join(f'<div class="abs" style="left:{20+i*30}px;top:{top+12+(i%3)*30}px;width:{40+i%3*10}px;height:1.5px;background:rgba(255,255,255,.22)"></div>' for i in range(7))
    return (f'<div class="abs" style="left:0;right:0;top:{top}px;bottom:0;background:linear-gradient(180deg,#0E2440,#081428)"></div>'
            + svg(reflection) + ripples)
def moon(cx, cy, r):
    return f'<div class="abs" style="left:{cx-r}px;top:{cy-r}px;width:{2*r}px;height:{2*r}px;border-radius:50%;background:radial-gradient(circle at 40% 40%,#FFFBEA,#F4E2A6);box-shadow:0 0 40px 12px rgba(255,240,190,.35)"></div>'
def diya(x, y, s=1):
    return (f'<div class="abs" style="left:{x}px;top:{y}px;width:{16*s}px;height:{6*s}px;border-radius:0 0 10px 10px;background:#C9873A"></div>'
            f'<div class="abs" style="left:{x+5*s}px;top:{y-9*s}px;width:{6*s}px;height:{10*s}px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#FFD27A;box-shadow:0 0 14px 6px rgba(255,190,90,.55)"></div>')
c1 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + svg(sparkles(40, "#FFFFFF", seed=4, area=(0, 0, W, 220))) + moon(125, 150, 34)
      + svg(skyline("#050B18", y=300)) + pool(300) + f'<div class="abs cinzel" style="left:0;right:0;top:30px;text-align:center;font-size:9px;color:#E8D7A8">Under the moonlight</div>')
c2 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + svg(sparkles(30, "#FFFFFF", seed=6, area=(0, 0, W, 200))) + moon(190, 80, 22)
      + svg(skyline("#050B18", y=260)) + pool(260)
      + '<div class="center" style="padding-bottom:120px"><div class="script" style="font-size:46px;color:#F4E2A6;text-shadow:0 0 18px rgba(255,220,150,.5)">Aisha &amp; Rohan</div></div>'
      + '<div class="abs script" style="left:0;right:0;top:268px;text-align:center;font-size:46px;color:#F4E2A6;opacity:.25;transform:scaleY(-1)">Aisha &amp; Rohan</div>'
      + diya(40, 360) + diya(110, 390, 1.2) + diya(180, 350) + diya(205, 410, .8))
def corridor():
    out = ""
    for i, s in enumerate([1, .78, .6, .46, .35]):
        w, h = 220 * s, 380 * s
        x, y = 125 - w / 2, 60 + (1 - s) * 210
        out += arch(w, h, x, y, stroke="#E8D7A8", sw=2.2 * s + .4, extra=f'opacity="{1 - i*0.15}"')
    return svg(out)
c3 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + corridor()
      + f'<div class="abs" style="left:95px;right:95px;top:250px;bottom:0;background:linear-gradient(180deg,rgba(120,170,220,.25),rgba(14,36,64,.9));clip-path:polygon(40% 0,60% 0,100% 100%,0 100%)"></div>'
      + "".join(svg(f'<path d="M{x} {300} q6 -40 0 -80 q-6 40 0 80" fill="#0D2A20"/>') for x in (30, 220))
      + '<div class="center" style="padding-bottom:40px"><div class="cinzel" style="font-size:8px;color:#E8D7A8">Together with their families</div><div class="serif" style="font-size:24px;color:#fff;margin-top:8px;font-style:italic">invite you to celebrate</div></div>')
c4 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + svg(sparkles(30, "#FFFFFF", seed=8, area=(0, 0, W, 120)))
      + photo(45, 50, 160, 230, 210, "path('M0 230 L0 82 C0 42 52 20 80 0 C108 20 160 42 160 82 L160 230 Z')")
      + svg(arch(160, 230, 45, 50, stroke="#E8D7A8", sw=2.5)) + pool(300)
      + '<div class="abs" style="left:45px;top:300px;width:160px;height:110px;opacity:.25;transform:scaleY(-1);transform-origin:top">' + photo(0, -230, 160, 230, 210, PORTRAIT_CLIP) + '</div>')
def lantern(x, y, label, time, lit=True):
    glow = "box-shadow:0 0 22px 8px rgba(255,200,110,.45);" if lit else ""
    return (f'<div class="abs" style="left:{x}px;top:{y}px;width:40px;height:54px;border-radius:12px 12px 16px 16px;background:{"#FFCF78" if lit else "#5A4A3A"};{glow}border:2px solid #C9A15B"></div>'
            f'<div class="abs" style="left:{x+52}px;top:{y+8}px;width:150px"><div class="serif" style="font-size:18px;color:{"#FFF4D6" if lit else "#7A8AA0"}">{label}</div><div class="cinzel" style="font-size:7px;color:#E8D7A8;opacity:{1 if lit else .4}">{time}</div></div>')
c5 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + svg(sparkles(30, "#FFFFFF", seed=12))
      + f'<div class="abs cinzel" style="left:0;right:0;top:26px;text-align:center;font-size:9px;color:#E8D7A8">The celebrations</div>'
      + lantern(30, 70, "Mehndi", "Fri · 4 PM") + lantern(30, 150, "Sangeet", "Fri · 8 PM") + lantern(30, 230, "Wedding", "Sat · 11 AM") + lantern(30, 310, "Walima · Reception", "Sun · 8 PM", lit=False))
c6 = (f'<div class="abs" style="inset:0;background:{NIGHT}"></div>' + moon(125, 120, 30)
      + "".join(f'<div class="abs" style="left:{x}px;top:{y}px;width:{12*s}px;height:{16*s}px;border-radius:5px 5px 7px 7px;background:#FFCF78;box-shadow:0 0 14px 5px rgba(255,190,90,.45);opacity:{o}"></div>'
                for x, y, s, o in [(40, 200, 1, .9), (80, 150, .8, .8), (160, 180, 1.1, .9), (200, 120, .7, .7), (120, 240, .9, .85), (60, 90, .6, .6), (190, 250, .8, .8)])
      + svg(skyline("#050B18", y=380)) + '<div class="center" style="padding-top:150px"><div class="cinzel" style="font-size:8px;color:#E8D7A8">Save the date</div><div class="script" style="font-size:40px;color:#F4E2A6">Aisha &amp; Rohan</div><div class="cinzel" style="font-size:9px;color:#fff">12 June 2027</div></div>')

board("concept-c-moonlit-garden", "Royal Palace · Direction C", "Moonlit Mughal Garden",
      "A night-time palace in the spirit of the Taj gardens. The moon rises over domes reflected in a still pool, diyas float past, the camera glides through a corridor of arches, and lanterns light up for each event.",
      ["Mood: <b>romantic, serene</b>", "Lovely <b>with</b> photos", "Build effort: <b>medium–high</b>"],
      [frame(c1, "Moonrise", "0:00", "Stars twinkle; the moon rises behind the domes and their reflection ripples."),
       frame(c2, "Names on the water", "0:03 · first bar", "Names glow in, mirrored in the pool; diyas drift across."),
       frame(c3, "Through the arches", "0:07", "A slow push through receding arches, with the invitation line in the light at the end."),
       frame(c4, "Portrait in the arch", "0:11", "Photos in a moonlit arch with a soft reflection. No photos → a lit jharokha."),
       frame(c5, "Lanterns for each event", "0:16", "Each event's lantern lights on a beat; the next waits dimly."),
       frame(c6, "Sky lanterns", "0:23", "Lanterns rise into the night as the names return for the finale.")],
      [("What changes vs today", "A complete mood shift from flat emerald to a living night scene with depth: reflections, parallax and a camera move. The most 'premium' feeling of the three."),
       ("Motion & music", "Moonrise and the arch push ride the music's swell; lanterns and diyas pulse on beats. More layers to animate, so expect slightly longer renders than today."),
       ("Fits", "Elegant for Nikah and Walima as well as Hindu weddings, and the calm pace suits slower romantic tracks. Strongest with 1–3 portrait photos.")])

print("wrote", *sorted(p.name for p in OUT.glob("concept-*.html")))
