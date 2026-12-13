"""Royal Palace (Hathi Pol) — the celebrations screen when there are few events.

    python3 build.py && ./render.sh

Each concept shows two states of the same screen:
  · no events added  → the main wedding fills the screen: date in bold, time and venue
  · one extra event  → the screen splits for two: the extra event, then the wedding (chronological)
Three or more events keep the current list of kalash cards.

concept-a-grand-arch   one big palace arch; splits into two stacked arches
concept-b-patrika      a printed kumkum patrika card; splits into two panels with a garland between
concept-c-mandap       a wedding mandap under a bold date; splits into twin jharokha windows
"""
from pathlib import Path

HERE = Path(__file__).parent
_src = (HERE.parent / "royal-palace-hindu" / "build.py").read_text()
exec(_src.split("# ---------------------------------------------------------------- A: Rajmahal")[0].replace("Path(__file__).parent", f"Path({str(HERE.parent / 'royal-palace-hindu')!r})"))
OUT = HERE

PINK = "linear-gradient(180deg,#F4C2AE 0%,#E39880 55%,#D07A66 100%)"
IVORY_BG = "#FFF8EC"
COUPLE = "Richa &amp; Neeraj"
MAIN = {"name": "Shubh Vivah", "en": "The Wedding", "dow": "Saturday", "day": "12", "month": "June", "year": "2027", "time": "7:00 PM", "venue": "City Palace, Jaipur"}
EXTRA = {"name": "Sangeet", "dow": "Friday", "day": "11", "month": "June", "time": "8:00 PM", "venue": "Durbar Hall, Rambagh"}


def fire(cx, cy, s=1):
    return (f'<g transform="translate({cx} {cy}) scale({s})"><path d="M-16 14H16L12 4H-12Z" fill="{GOLD}"/>'
            f'<path d="M0-18C8-8 10 0 0 4C-10 0-8-8 0-18Z" fill="#FF8A2A"/><path d="M0-8C4-3 4 1 0 3C-4 1-4-3 0-8Z" fill="#FFE7A8"/></g>')


def dholak(cx, cy, s=1, col=SINDOOR):
    return (f'<g transform="translate({cx} {cy}) scale({s})" fill="none" stroke="{col}" stroke-width="2.4">'
            f'<ellipse rx="16" ry="10"/><path d="M-16 0V10A16 10 0 0 0 16 10V0"/><path d="M-10-5L10 15M10-5L-10 15" stroke-width="1.2"/></g>')


def heading(top, colour="#fff"):
    return (f'<div class="abs dv" style="top:{top}px;font-size:17px;color:{MAROON}">मंगल उत्सव</div>'
            f'<div class="abs cz" style="top:{top + 26}px;font-size:9.5px;color:{colour}">The celebrations</div>')


# ---------------------------------------------------------------- A: Grand Arch

def a_single():
    arch = cusped_arch(34, 120, 292, 440, 9, .32)
    return f"""<div class="layer" style="background:{PINK}"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".22"/>' + chhatri(70, 126, 44, "#C96A56") + chhatri(290, 126, 44, "#C96A56")
     + f'<path d="{arch}" fill="{IVORY_BG}" stroke="{SINDOOR}" stroke-width="5"/><path d="{cusped_arch(24, 110, 312, 452, 9, .32)}" fill="none" stroke="{GOLD}" stroke-width="2"/>'
     + kalash(180, 168, 40) + f'<path d="M110 432H156M204 432H250" stroke="{GOLD}" stroke-width="1.4"/>' + mg(180, 432, 14, "O")
     + elephant(-14, 520, 104, "#8E3B32") + elephant(270, 520, 104, "#8E3B32", flip=True) + '<rect x="0" y="606" width="360" height="34" fill="#B5584A"/>')}
{heading(40)}
<div class="abs dv" style="top:206px;font-size:22px;color:{SINDOOR}">शुभ विवाह</div>
<div class="abs cz" style="top:238px;font-size:9px;color:#8C4A2A">The wedding of {COUPLE}</div>
<div class="abs pf" style="top:256px;font-size:112px;font-weight:700;line-height:1;color:{SINDOOR}">{MAIN['day']}</div>
<div class="abs cz" style="top:372px;font-size:19px;font-weight:700;color:{MAROON};letter-spacing:.2em">{MAIN['month']} {MAIN['year']}</div>
<div class="abs cz" style="top:402px;font-size:10px;font-weight:700;color:#8C4A2A">{MAIN['dow']}</div>
<div class="abs" style="top:448px;font-size:13px;font-weight:700;color:{MAROON}">Phere at {MAIN['time']}</div>
<div class="abs pf" style="top:470px;font-size:15px;font-style:italic;color:#8C4A2A">{MAIN['venue']}</div>"""


def a_double():
    top = cusped_arch(40, 104, 280, 178, 9, .5)
    main = cusped_arch(30, 300, 300, 292, 9, .36)
    return f"""<div class="layer" style="background:{PINK}"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".22"/>'
     + f'<path d="{top}" fill="{IVORY_BG}" stroke="{GOLD}" stroke-width="3"/>' + dholak(180, 160, .8)
     + f'<path d="{main}" fill="{SINDOOR}" stroke="{GOLD}" stroke-width="4"/><path d="{cusped_arch(22, 292, 316, 300, 9, .36)}" fill="none" stroke="{GOLD}" stroke-width="1.4"/>'
     + fire(180, 362, 1.1) + elephant(-10, 560, 70, "#8E3B32") + elephant(300, 560, 70, "#8E3B32", flip=True) + '<rect x="0" y="616" width="360" height="24" fill="#B5584A"/>')}
{heading(36)}
<div class="abs pf" style="top:178px;font-size:24px;font-weight:700;color:{MAROON}">{EXTRA['name']}</div>
<div class="abs cz" style="top:212px;font-size:11px;font-weight:700;color:{SINDOOR};letter-spacing:.16em">{EXTRA['dow'][:3]} · {EXTRA['day']} {EXTRA['month']} · {EXTRA['time']}</div>
<div class="abs" style="top:234px;font-size:11px;color:#8C5A4A">{EXTRA['venue']}</div>
<div class="abs dv" style="top:392px;font-size:18px;color:#FFE2A8">शुभ विवाह</div>
<div class="abs cz" style="top:418px;font-size:9px;color:#FFE9C4">The wedding</div>
<div class="abs pf foil" style="top:432px;font-size:70px;font-weight:700;line-height:1">{MAIN['day']} {MAIN['month']}</div>
<div class="abs cz" style="top:510px;font-size:11px;font-weight:700;color:#fff;letter-spacing:.18em">{MAIN['dow'][:3]} · {MAIN['year']} · {MAIN['time']}</div>
<div class="abs pf" style="top:532px;font-size:14px;font-style:italic;color:#FFE2A8">{MAIN['venue']}</div>"""


# ---------------------------------------------------------------- B: Kumkum Patrika

CARD = f"position:absolute;left:24px;right:24px;background:{IVORY_BG};border:2px solid {GOLD};box-shadow:0 0 0 5px {IVORY_BG},0 0 0 6.5px {SINDOOR},0 18px 40px rgba(60,10,20,.35)"


def corners(x0, y0, x1, y1):
    out = ""
    for x, y, r in ((x0, y0, 45), (x1, y0, 135), (x1, y1, 225), (x0, y1, 315)):
        out += (f'<g transform="translate({x} {y}) rotate({r})"><path d="M0 0C14 0 22 6 22 18C14 14 6 14 0 22C-2 12 0 6 0 0Z" fill="{GOLD}" opacity=".85"/>'
                f'<circle cx="7" cy="7" r="2.4" fill="{SINDOOR}"/></g>')
    return out


def date_badge(cx, cy, r, day, colour=SINDOOR):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r + 7}" fill="none" stroke="{GOLD}" stroke-width="1.4" stroke-dasharray="2 3"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{colour}"/>'
            f'<text x="{cx}" y="{cy + r * .36:.0f}" text-anchor="middle" font-family="Playfair Display" font-weight="700" font-size="{r * 1.05:.0f}" fill="#FFF1C4">{day}</text>')


def b_single():
    return f"""<div class="layer" style="background:radial-gradient(ellipse at 50% 30%,#8C1C2C,#4A0A16)"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".14"/>' + toran(W, 0, seed=61))}
<div style="{CARD};top:70px;height:546px"></div>
{svg(corners(34, 80, 326, 606) + elephant(46, 96, 52, "#8E3B32") + elephant(262, 96, 52, "#8E3B32", flip=True)
     + date_badge(180, 330, 62, MAIN['day']) + swag(60, 300, 552, 18, 12, seed=62))}
<div class="abs dv" style="top:100px;font-size:15px;color:{MAROON}">॥ श्री गणेशाय नमः ॥</div>
<div class="abs dv" style="top:158px;font-size:26px;color:{SINDOOR}">शुभ विवाह</div>
<div class="abs sc" style="top:196px;font-size:34px;color:{MAROON}">{COUPLE}</div>
<div style="position:absolute;top:322px;left:34px;width:66px;text-align:right" class="cz"><div style="font-size:9px;color:#8C4A2A">{MAIN['dow']}</div></div>
<div style="position:absolute;top:314px;right:34px;width:66px;text-align:left" class="cz"><div style="font-size:13px;font-weight:700;color:{MAROON}">{MAIN['month']}</div><div style="font-size:11px;color:#8C4A2A;margin-top:2px">{MAIN['year']}</div></div>
<div class="abs" style="top:418px;font-size:15px;font-weight:700;color:{MAROON};letter-spacing:.04em">Phere at {MAIN['time']}</div>
<div class="abs pf" style="top:444px;font-size:16px;font-style:italic;color:#8C4A2A">{MAIN['venue']}</div>
<div class="abs pf" style="top:484px;font-size:12px;font-style:italic;color:#8C4A2A">With blessings of the Sharma &amp; Verma families</div>"""


def b_double():
    def panel(top, ev, main):
        bg = SINDOOR if main else IVORY_BG
        ink, sub = ("#FFF1C4", "#FFE2A8") if main else (MAROON, "#8C5A4A")
        badge = date_badge(86, top + 92, 40, ev['day'], GOLD if main else SINDOOR)
        title = (f'<div class="dv" style="font-size:16px;color:{sub}">शुभ विवाह</div><div class="pf" style="font-size:25px;font-weight:700;color:{ink};line-height:1.1;white-space:nowrap">The Wedding</div>'
                 if main else f'<div class="pf" style="font-size:30px;font-weight:700;color:{ink};line-height:1.1">{ev["name"]}</div>')
        return (f'<div style="{CARD};top:{top}px;height:186px;background:{bg}"></div>{svg(badge + corners(34, top + 10, 326, top + 176))}'
                f'<div style="position:absolute;left:146px;right:36px;top:{top + (30 if main else 42)}px">{title}'
                f'<div class="cz" style="font-size:10.5px;font-weight:700;color:{ink};margin-top:8px;letter-spacing:.14em">{ev["dow"]} · {ev["month"]}</div>'
                f'<div style="font-size:13px;font-weight:700;color:{ink};margin-top:6px">{ev["time"]}</div>'
                f'<div class="pf" style="font-size:13px;font-style:italic;color:{sub};margin-top:3px">{ev["venue"]}</div></div>')
    return f"""<div class="layer" style="background:radial-gradient(ellipse at 50% 30%,#8C1C2C,#4A0A16)"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".14"/>' + toran(W, 0, seed=63))}
<div class="abs dv" style="top:72px;font-size:17px;color:#FFD98A">मंगल उत्सव</div>
<div class="abs cz" style="top:98px;font-size:9.5px;color:#FFE9C4">The celebrations</div>
{panel(136, EXTRA, False)}
{svg(swag(40, 320, 338, 14, 13, seed=64) + mg(40, 338, 20, "R") + mg(320, 338, 20, "R"))}
{panel(368, MAIN, True)}"""


# ---------------------------------------------------------------- C: Mandap

def mandap(cx, base, s):
    """Wedding mandap: platform, four pillars, scalloped canopy, kalash on the corners, sacred fire."""
    w, h = 220 * s, 180 * s
    x0, x1, top = cx - w / 2, cx + w / 2, base - h
    fringe = "".join(f'<path d="M{x0 + i * w / 11:.1f} {top + 18 * s:.1f}a{w / 22:.1f} {10 * s:.1f} 0 0 0 {w / 11:.1f} 0" fill="{SINDOOR}"/>' for i in range(11))
    strings = "".join(garland_string(x0 + w * k, top + 24 * s, 60 * s, 10 * s, seed=70 + i, tassel=False) for i, k in enumerate((.18, .82)))
    return (f'<rect x="{x0 - 14 * s:.1f}" y="{base:.1f}" width="{w + 28 * s:.1f}" height="{14 * s:.1f}" fill="#C96A56"/>'
            f'<rect x="{x0 - 4 * s:.1f}" y="{base - 8 * s:.1f}" width="{w + 8 * s:.1f}" height="{10 * s:.1f}" fill="#E39880"/>'
            + "".join(f'<rect x="{x - 6 * s:.1f}" y="{top + 16 * s:.1f}" width="{12 * s:.1f}" height="{h - 24 * s:.1f}" fill="{GOLD}"/>'
                      f'<rect x="{x - 9 * s:.1f}" y="{top + 16 * s:.1f}" width="{18 * s:.1f}" height="{8 * s:.1f}" fill="#B88A3A"/>' for x in (x0 + 8 * s, x1 - 8 * s))
            + f'<path d="M{x0 - 16 * s:.1f} {top + 18 * s:.1f}L{cx:.1f} {top - 40 * s:.1f}L{x1 + 16 * s:.1f} {top + 18 * s:.1f}Z" fill="{MAROON}"/>'
            + f'<path d="M{x0 - 16 * s:.1f} {top + 18 * s:.1f}L{cx:.1f} {top - 40 * s:.1f}L{x1 + 16 * s:.1f} {top + 18 * s:.1f}" fill="none" stroke="{GOLD}" stroke-width="{2 * s:.1f}"/>'
            + fringe + strings + kalash(cx, top - 52 * s, 30 * s)
            + f'<rect x="{cx - 26 * s:.1f}" y="{base - 26 * s:.1f}" width="{52 * s:.1f}" height="{20 * s:.1f}" fill="#B88A3A"/>' + fire(cx, base - 40 * s, 1.3 * s))


def c_single():
    return f"""<div class="layer" style="background:linear-gradient(180deg,{IVORY_BG} 0%,#F7E3C8 55%,#EBC1A4 100%)"></div>
{svg('<rect width="360" height="640" fill="url(#mirror)" opacity=".2"/>' + toran(W, 0, seed=81) + mandap(180, 590, .85)
     + "".join(f'<use href="#diya" x="{x - 18}" y="596" width="36" height="36"/>' for x in (30, 80, 280, 330)))}
<div class="abs dv" style="top:58px;font-size:24px;color:{SINDOOR}">शुभ विवाह</div>
<div class="abs cz" style="top:92px;font-size:9.5px;color:#8C4A2A">The wedding of {COUPLE}</div>
<div class="abs cz" style="top:120px;font-size:12px;font-weight:700;color:{MAROON};letter-spacing:.3em">{MAIN['dow']}</div>
<div class="abs pf" style="top:134px;font-size:150px;font-weight:800;line-height:1;color:{SINDOOR};letter-spacing:-.02em">{MAIN['day']}</div>
<div class="abs cz" style="top:288px;font-size:22px;font-weight:700;color:{MAROON};letter-spacing:.22em">{MAIN['month']} {MAIN['year']}</div>
<div class="abs" style="top:320px"><span style="display:inline-block;background:{SINDOOR};color:#FFF1C4;font-size:13px;font-weight:700;padding:7px 16px;border-radius:999px;letter-spacing:.06em">Phere · {MAIN['time']}</span></div>
<div class="abs pf" style="top:356px;font-size:15px;font-style:italic;color:#8C4A2A">{MAIN['venue']}</div>"""


def c_double():
    def window(x, ev, main):
        w, y, h = 148, 150, 400
        fill, ink, sub = (SINDOOR, "#FFF1C4", "#FFE2A8") if main else (IVORY_BG, MAROON, "#8C5A4A")
        icon = fire(x + w / 2, y + 100, 1.1) if main else dholak(x + w / 2, y + 100, 1)
        body = (svg(f'<path d="{cusped_arch(x, y, w, h, 7, .3)}" fill="{fill}" stroke="{GOLD}" stroke-width="3"/>'
                    f'<path d="{cusped_arch(x - 7, y - 7, w + 14, h + 7, 7, .3)}" fill="none" stroke="{GOLD}" stroke-width="1"/>'
                    + jharokha_top(x - 6, w + 12, y - 2, "#C96A56") + icon)
                + f'<div style="position:absolute;left:{x}px;width:{w}px;top:{y + 132}px;text-align:center">'
                + (f'<div class="dv" style="font-size:15px;color:{sub}">शुभ विवाह</div>' if main else '<div style="height:22px"></div>')
                + f'<div class="pf" style="font-size:{22 if main else 22}px;font-weight:700;color:{ink}">{"The Wedding" if main else ev["name"]}</div>'
                + f'<div class="pf" style="font-size:64px;font-weight:800;line-height:1;color:{ink};margin-top:12px">{ev["day"]}</div>'
                + f'<div class="cz" style="font-size:11px;font-weight:700;color:{ink};letter-spacing:.2em;margin-top:4px">{ev["month"]}</div>'
                + f'<div class="cz" style="font-size:8.5px;color:{sub};margin-top:4px">{ev["dow"]}</div>'
                + f'<div style="font-size:12.5px;font-weight:700;color:{ink};margin-top:14px">{ev["time"]}</div>'
                + f'<div class="pf" style="font-size:12px;font-style:italic;color:{sub};margin-top:4px;padding:0 10px">{ev["venue"]}</div></div>')
        return body
    return f"""<div class="layer" style="background:{PINK}"></div>
{svg('<rect width="360" height="640" fill="url(#jaali)" opacity=".22"/>' + toran(W, 0, seed=91)
     + '<rect x="0" y="590" width="360" height="50" fill="#B5584A"/>' + "".join(f'<use href="#diya" x="{x - 17}" y="568" width="34" height="34"/>' for x in (60, 180, 300)))}
{heading(64)}
{window(22, EXTRA, False)}
{window(190, MAIN, True)}"""


def page2(tag, title, idea, screens):
    return page(tag, title, idea, ["#E39880", "#FFF8EC", "#B3202E", "#5A0F1E", "#D9A94E"], "same Hathi Pol palette", screens)


BOARDS = {
    "concept-a-grand-arch": page2(
        "Concept A · Grand Arch", "One arch, then two",
        "No events: the whole screen is one palace arch with the wedding inside — शुभ विवाह, the day as a huge bold numeral, month and year, weekday, "
        "phere time and venue — flanked by the elephants. With one extra event the arch splits: a smaller ivory arch for the earlier event on top, "
        "and the wedding below in a sindoor arch with the bold foil date, so the main ceremony still dominates.",
        [("No events · main wedding full screen", "Kalash crowns the arch; '12' is the hero. The time and venue lines hide if not given.", a_single()),
         ("+1 event · two arches", "Chronological: Sangeet first, the wedding last and largest (≈60% of the height) in sindoor.", a_double())]),
    "concept-b-patrika": page2(
        "Concept B · Kumkum Patrika", "The printed wedding card",
        "Feels like the paper kumkum patrika families post: ivory card, double gold-and-sindoor border, paisley corners. No events: a single card with "
        "the Ganesh line, names, and the date as a red kumkum circle flanked by the weekday and month — then phere time and venue in bold. With one "
        "extra event the card becomes two panels tied by a marigold garland; the wedding panel turns sindoor with a gold date seal.",
        [("No events · main wedding full screen", "The kumkum date seal is the focal point; family blessing line at the foot.", b_single()),
         ("+1 event · two panels", "Equal panels for easy reading; the wedding is the filled (sindoor) one, events in date order.", b_double())]),
    "concept-c-mandap": page2(
        "Concept C · Mandap", "Bold date over the mandap",
        "No events: the boldest option — the day as a 150 px numeral over a drawn wedding mandap with the sacred fire, marigold strings and diyas, "
        "plus a sindoor pill for the phere time. With one extra event the screen becomes twin jharokha windows side by side, each with its own icon "
        "(dholak, sacred fire), a big day number, month, weekday, time and venue; the wedding window is filled in sindoor.",
        [("No events · main wedding full screen", "Mandap draws in, the fire lights on the beat, then the date drops in.", c_single()),
         ("+1 event · twin jharokhas", "Side by side reads like two invitations; works best with short event names.", c_double())]),
}

for name, html in BOARDS.items():
    (OUT / f"{name}.html").write_text(html)
    print("wrote", name)
