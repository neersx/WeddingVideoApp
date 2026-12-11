"""Admin Dashboard concept boards, rendered to PNG with headless Chrome.

    python3 build.py      # writes concept-*.html next to this file
    ./render.sh           # screenshots them to PNG

A  Daily Pulse        - one screen: today's KPIs, daily chart, revenue, countries, errors, credits
B  Growth Analytics   - sign-up funnel, country treemap, revenue trend, retention cohorts
C  Daily Report       - calendar heatmap + day-by-day table + selected-day drawer

Reuses the shared admin chrome (sidebar, top bar, fonts) from the portal mockups.
All numbers are illustrative.
"""
import math
import sys
from pathlib import Path

OUT = Path(__file__).parent
sys.path.insert(0, str(OUT.parent / "admin-portal-redesign"))
from build import CSS, browser, foot, head, ic, phone, sidebar, topbar  # noqa: E402

DAYS30 = [92, 104, 88, 120, 131, 98, 86, 112, 125, 140, 118, 109, 97, 134, 151, 162, 128, 117, 143, 158, 170, 149, 132, 166, 181, 175, 158, 169, 192, 186]
USERS30 = [31, 36, 28, 40, 44, 33, 29, 38, 41, 47, 39, 35, 32, 45, 50, 54, 42, 39, 48, 52, 57, 50, 44, 55, 60, 58, 53, 56, 66, 64]
COUNTRIES = [  # flag, name, users, videos, revenue (INR k)
    ("🇮🇳", "India", 2184, 6120, "₹2.41L"),
    ("🇺🇸", "United States", 612, 1480, "$3,120"),
    ("🇬🇧", "United Kingdom", 248, 590, "$1,040"),
    ("🇦🇪", "UAE", 196, 470, "$860"),
    ("🇨🇦", "Canada", 141, 330, "$610"),
    ("🇵🇰", "Pakistan", 118, 260, "₹18k"),
    ("🇦🇺", "Australia", 87, 190, "$390"),
]
ERRORS = [  # category, count 24h, trend, colour
    ("Rendering", 4, [3, 5, 2, 6, 4, 3, 4], "#C2263B"),
    ("Login", 2, [1, 0, 2, 1, 3, 1, 2], "#B45309"),
    ("Payment", 1, [0, 1, 0, 0, 2, 0, 1], "#C80A76"),
    ("Download", 0, [1, 0, 0, 1, 0, 0, 0], "#7A6478"),
]


def spark(points, color="#C80A76", w=90, h=30, fill=True):
    mx, mn = max(points), min(points)
    step = w / (len(points) - 1)
    pts = [(i * step, h - 3 - (p - mn) / ((mx - mn) or 1) * (h - 6)) for i, p in enumerate(points)]
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    area = f'<path d="{d} L{w},{h} L0,{h} Z" fill="{color}" opacity=".12"/>' if fill else ""
    return f'<svg viewBox="0 0 {w} {h}" style="width:{w}px;height:{h}px;display:block">{area}<path d="{d}" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def stacked_chart(width, height, days, users):
    """Stacked bars (paid / free watermarked / AI) with a new-users line on top."""
    n = len(days)
    gap = 4
    bw = (width - gap * (n - 1)) / n
    top = max(days) * 1.1
    out = [f'<svg viewBox="0 0 {width} {height + 20}" style="width:{width}px;height:{height + 20}px;display:block">']
    for g in range(4):
        y = height - g * height / 4
        out.append(f'<line x1="0" x2="{width}" y1="{y:.1f}" y2="{y:.1f}" stroke="#F3E6EE"/>')
        out.append(f'<text x="{width}" y="{y - 3:.1f}" text-anchor="end" font-size="9" fill="#B39BAE" font-family="IBM Plex Sans,Arial,sans-serif">{int(top * g / 4)}</text>')
    for i, v in enumerate(days):
        x = i * (bw + gap)
        parts = [(v * 0.58, "#C80A76"), (v * 0.27, "#F6B3D3"), (v * 0.15, "#6012A8")]
        y = height
        for val, col in parts:
            h = val / top * height
            y -= h
            out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{h:.1f}" fill="{col}" rx="1.5"/>')
        if i % 5 == 0 or i == n - 1:
            out.append(f'<text x="{x + bw / 2:.1f}" y="{height + 14}" text-anchor="middle" font-size="9.5" fill="#9C8499" font-family="IBM Plex Sans,Arial,sans-serif">{"Dec " + str(i + 1) if i % 10 == 0 else i + 1}</text>')
    umax = max(users) * 1.25
    pts = " ".join(f"{i * (bw + gap) + bw / 2:.1f},{height - u / umax * height:.1f}" for i, u in enumerate(users))
    out.append(f'<polyline points="{pts}" fill="none" stroke="#E66B24" stroke-width="2.2" stroke-linejoin="round"/>')
    lx, ly = (n - 1) * (bw + gap) + bw / 2, height - users[-1] / umax * height
    out.append(f'<circle cx="{lx:.1f}" cy="{ly:.1f}" r="4" fill="#fff" stroke="#E66B24" stroke-width="2.2"/>')
    out.append("</svg>")
    return "".join(out)


def donut(parts, size=120, stroke=16):
    r = (size - stroke) / 2
    c = 2 * math.pi * r
    total = sum(v for v, _ in parts)
    off = 0
    segs = []
    for v, col in parts:
        ln = v / total * c
        segs.append(f'<circle cx="{size / 2}" cy="{size / 2}" r="{r}" fill="none" stroke="{col}" stroke-width="{stroke}" stroke-dasharray="{ln:.1f} {c - ln:.1f}" stroke-dashoffset="{-off:.1f}" transform="rotate(-90 {size / 2} {size / 2})"/>')
        off += ln
    return f'<svg viewBox="0 0 {size} {size}" style="width:{size}px;height:{size}px">{"".join(segs)}</svg>'


def page(title, css, body):
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{SHARED}{css}</style></head><body>{body}</body></html>'


SHARED = """
.dash{flex:1;padding:16px 20px;display:flex;flex-direction:column;gap:12px;min-height:0;overflow:hidden}
.bar{display:flex;align-items:center;gap:8px}
.bar h2{font-size:24px;margin-right:8px}
.seg{display:inline-flex;background:#fff;border:1px solid var(--line);border-radius:10px;padding:3px}
.seg span{padding:5px 11px;font-size:12px;font-weight:600;color:var(--mute);border-radius:7px}
.seg span.on{background:var(--ink);color:#fff}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.kpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:13px 16px;position:relative;overflow:hidden}
.kpi .lbl{display:flex;align-items:center;gap:6px}
.kpi b{display:block;font-family:'Cabinet Grotesk';font-size:30px;line-height:1.1;margin-top:6px}
.kpi small{font-size:11.5px;font-weight:600}
.kpi .sp{position:absolute;right:12px;bottom:12px}
.kpi .ico{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;color:#fff}
.up{color:var(--ok)}.dn{color:var(--bad)}.mu{color:var(--mute);font-weight:500}
.leg{display:flex;gap:12px;font-size:11px;color:var(--mute);flex-wrap:wrap}
.leg i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.row{display:flex;align-items:center;gap:10px;padding:6.5px 0;border-bottom:1px solid #F7EEF3;font-size:12.5px}
.row:last-child{border:0}
.flag{font-size:17px;width:22px;text-align:center}
.meter{height:6px;border-radius:99px;background:#F5EAF0;overflow:hidden;flex:1}
.meter i{display:block;height:100%;border-radius:99px;background:var(--grad)}
.num{font-variant-numeric:tabular-nums;font-weight:600}
.cardh{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.link{font-size:11.5px;font-weight:600;color:var(--mag);white-space:nowrap}
.note{font-size:10.5px;color:var(--mute);background:#FBF4F8;border-radius:8px;padding:5px 8px;margin-top:8px}
"""

# ---------------------------------------------------------------- Concept A
CSS_A = """
.g3{display:grid;grid-template-columns:2fr 1fr;gap:12px}
.g4{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:12px;flex:1;min-height:0}
.rev b.big{font-family:'Cabinet Grotesk';font-size:26px;display:block}
.pk{display:flex;align-items:center;gap:8px;font-size:12px;margin-top:8px}
.pk .meter{height:8px}
.econ{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.econ div{background:#FBF4F8;border-radius:12px;padding:9px 11px;font-size:11px;color:var(--mute)}
.econ b{display:block;font-family:'Cabinet Grotesk';font-size:20px;color:var(--ink)}
.mk{padding:4px 16px 0;display:flex;flex-direction:column;gap:8px}
.mk .kpis{grid-template-columns:1fr 1fr;gap:8px}
.mk .kpi{padding:10px 12px;border-radius:14px}
.mk .kpi b{font-size:22px}
.mtitle{display:flex;align-items:center;gap:10px;padding:4px 16px 8px}
.mtitle h2{font-size:20px}
"""


def concept_a():
    kp = [
        ("film", "#C80A76", "Videos created · today", "186", "▲ 12% vs yesterday", "up", DAYS30[-14:]),
        ("users", "#6012A8", "Users onboarded · today", "64", "▲ 8 · 100 credits each", "up", USERS30[-14:]),
        ("wallet", "#E66B24", "Purchased · today", "₹18,400", "+ $260 · 23 orders", "up", [8, 9, 7, 11, 10, 12, 9, 13, 12, 14, 13, 15, 16, 18]),
        ("alert", "#C2263B", "Errors · 24h", "7", "▼ from 12", "up", [12, 9, 11, 8, 10, 7, 9, 8, 6, 9, 8, 7, 8, 7]),
    ]
    kpis = "".join(
        f'<div class="kpi"><div class="lbl"><span class="ico" style="background:{c}">{ic(i, 14)}</span>{l}</div><b>{v}</b><small class="{cl}">{d}</small><span class="sp">{spark(p, c, 84, 28)}</span></div>'
        for i, c, l, v, d, cl, p in kp
    )
    filters = f'''<div class="bar"><h2>Dashboard</h2><span class="seg"><span>Today</span><span>7 days</span><span class="on">30 days</span><span>Custom</span></span>
<span class="chip">{ic("globe", 13)}All countries {ic("down", 12)}</span><span class="chip">Compare to previous 30 days <span class="tog on" style="transform:scale(.8)"></span></span>
<span style="margin-left:auto" class="btn">{ic("upload", 14)}Export CSV</span></div>'''
    chart = f'''<div class="card"><div class="cardh"><div><h3>Videos created per day</h3><div class="sub">4,371 videos in December · peak 192 on Dec 29</div></div>
<div class="leg"><span><i style="background:#C80A76"></i>Paid</span><span><i style="background:#F6B3D3"></i>Free (watermark)</span><span><i style="background:#6012A8"></i>AI</span><span><i style="background:#E66B24;height:3px;width:12px"></i>New users</span></div></div>
<div style="margin-top:10px">{stacked_chart(640, 150, DAYS30, USERS30)}</div></div>'''
    packs = "".join(f'<div class="pk"><span style="width:62px">{n}</span><span class="meter"><i style="width:{w}%"></i></span><b class="num" style="width:62px;text-align:right">{v}</b></div>' for n, w, v in [("Starter", 34, "₹1.1L"), ("Value", 62, "₹2.0L"), ("Pro", 88, "₹2.9L")])
    rev = f'''<div class="card rev"><div class="cardh"><div><h3>Amount purchased</h3><div class="sub">December · 482 orders</div></div><span class="link">Orders →</span></div>
<div style="display:flex;gap:22px;margin-top:10px"><div><span class="lbl">India · INR</span><b class="big">₹6.02L</b><small class="up" style="font-size:11px;font-weight:600">▲ 21%</small></div><div><span class="lbl">Abroad · USD</span><b class="big">$6,020</b><small class="up" style="font-size:11px;font-weight:600">▲ 34%</small></div></div>
<div class="lbl" style="margin-top:12px">By pack</div>{packs}
<div class="note">Avg order ₹1,250 · 31% of new users buy within 7 days</div></div>'''
    rows = "".join(f'<div class="row"><span class="flag">{f}</span><span style="width:96px">{n}</span><span class="meter" style="min-width:40px"><i style="width:{max(4, u / 21.84):.0f}%"></i></span><span class="num" style="width:44px;text-align:right">{u:,}</span><span class="num mu" style="width:46px;text-align:right">{v:,}</span><span class="num" style="width:54px;text-align:right">{r}</span></div>' for f, n, u, v, r in COUNTRIES[:5])
    countries = f'''<div class="card"><div class="cardh"><div><h3>Users by country</h3><div class="sub">3,586 users · 42 countries</div></div><span class="link">All →</span></div>
<div class="row" style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);font-weight:600"><span style="width:136px">Country</span><span style="flex:1"></span><span style="width:44px;text-align:right">Users</span><span style="width:46px;text-align:right">Videos</span><span style="width:54px;text-align:right">Paid</span></div>{rows}</div>'''
    errs = "".join(f'<div class="row"><span class="st" style="width:8px;height:8px;border-radius:50%;background:{c}"></span><span style="flex:1;font-weight:500">{n}</span>{spark(t, c, 60, 20, False)}<b class="num" style="width:22px;text-align:right">{k}</b></div>' for n, k, t, c in ERRORS)
    errors = f'''<div class="card"><div class="cardh"><div><h3>Errors · 24h</h3><div class="sub">96.8% of renders succeeded</div></div><span class="link">Error logs →</span></div>{errs}
<div class="al" style="margin-top:8px;display:flex;gap:8px;align-items:flex-start;background:var(--badbg);border-radius:10px;padding:8px 10px;font-size:11.5px;color:#7A1D2B">{ic("alert", 14)}<div><b>3 of 4 render errors on Emerald Nikah 30s</b> · Chromium timed out</div></div></div>'''
    econ = f'''<div class="card"><div class="cardh"><div><h3>Credits &amp; free videos</h3><div class="sub">How the credit model is working</div></div></div>
<div class="econ"><div><b>1,912</b>welcome credits given (100 each)</div><div><b>48.2k</b>credits bought</div><div><b>41.6k</b>credits spent on videos</div><div><b>612</b>free watermarked videos</div></div>
<div class="pk" style="margin-top:10px"><span style="width:118px">Free → unlocked</span><span class="meter"><i style="width:27%"></i></span><b class="num">27%</b></div>
<div class="pk"><span style="width:118px">Welcome → bought</span><span class="meter"><i style="width:31%"></i></span><b class="num">31%</b></div></div>'''
    main = f'<div class="main">{topbar(["Overview", "Dashboard"])}<div class="dash">{filters}<div class="kpis">{kpis}</div><div class="g3">{chart}{rev}</div><div class="g4">{countries}{errors}{econ}</div></div></div>'
    desk = browser("invitavideos.com/admin", sidebar("Dashboard") + main)

    mk = "".join(f'<div class="kpi"><div class="lbl" style="font-size:9.5px">{l.split(" ·")[0]}</div><b>{v}</b><small class="{cl}" style="font-size:10px">{d.split(" ·")[0]}</small></div>' for _, _, l, v, d, cl, _ in kp)
    mbars = "".join(f'<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:64px"><i style="display:block;height:{v / 4:.0f}px;border-radius:3px;background:linear-gradient(#C80A76,#E66B24)"></i></div>' for v in DAYS30[-14:])
    mcountry = "".join(f'<div class="row" style="font-size:12px;padding:5px 0"><span class="flag" style="font-size:15px">{f}</span><span style="flex:1">{n}</span><b class="num">{u:,}</b></div>' for f, n, u, _, _ in COUNTRIES[:4])
    m = f'''<div class="mtitle">{ic("menu", 22)}<h2>Today</h2><span class="seg" style="margin-left:auto;transform:scale(.85);transform-origin:right"><span class="on">Today</span><span>7d</span><span>30d</span></span></div>
<div class="mk"><div class="kpis">{mk}</div>
<div class="card" style="padding:12px 14px"><div class="cardh"><h3 style="font-size:14px">Videos per day</h3><span style="font-size:10.5px;color:var(--mute)">14 days</span></div><div style="display:flex;gap:3px;margin-top:8px">{mbars}</div></div>
<div class="card" style="padding:10px 14px"><h3 style="font-size:14px">Top countries</h3>{mcountry}</div></div>
<div class="tabbar"><div class="on">{ic("home")}Home</div><div>{ic("layers")}Templates</div><div>{ic("tag")}Pricing</div><div>{ic("film")}Renders</div><div>{ic("menu")}More</div></div>'''
    body = head("Concept A · Daily Pulse", "Everything that happened today, on one screen",
                "Daily videos, sign-ups and purchases at the top; the trend, revenue in ₹ and $, countries, errors and how the credit model is doing underneath. Pick Today, 7 days, 30 days or a custom range and every card follows.",
                ["One page, no scrolling", "<b>₹ and $</b> side by side", "Credit model health"])
    body += f'<div class="stage">{desk}<div class="col">{phone(m)}<div class="cap"><b>Mobile: today at a glance</b>Four numbers, the 14-day trend and top countries. Tap a number to open its detail.</div></div></div>'
    body += foot([
        ("Daily numbers", "Videos created (paid, free with watermark, AI), users onboarded and amount purchased, each with a 14-day sparkline and change vs yesterday."),
        ("Countries need one addition", "User country isn't stored yet. It can be saved at sign-up from the server's country header or the browser's time zone."),
        ("Errors link to the fix", "Error counts by category for 24 hours, with the most common cause called out and a link into Error logs."),
    ])
    return page("Dashboard concept A", CSS_A, body)


# ---------------------------------------------------------------- Concept B
CSS_B = """
.tabsb{display:flex;gap:4px;border-bottom:1px solid var(--line2);background:#fff;padding:0 20px}
.tabsb span{padding:11px 12px;font-size:13px;font-weight:500;color:var(--mute);border-bottom:2px solid transparent}
.tabsb span.on{color:var(--ink);font-weight:600;border-color:var(--mag)}
.big4{display:grid;grid-template-columns:repeat(4,1fr);background:#fff;border:1px solid var(--line);border-radius:16px}
.big4 div{padding:12px 18px;border-right:1px solid var(--line2)}
.big4 div:last-child{border:0}
.big4 b{display:block;font-family:'Cabinet Grotesk';font-size:28px;line-height:1.15}
.gb{display:grid;grid-template-columns:1.1fr 1fr;gap:12px}
.fun{display:flex;flex-direction:column;gap:7px;margin-top:10px}
.fun .st{display:flex;align-items:center;gap:10px;font-size:12px}
.fun .bx{height:30px;border-radius:9px;background:var(--grad);color:#fff;display:flex;align-items:center;padding:0 10px;font-weight:700;font-size:12.5px}
.fun .pc{font-size:11px;color:var(--mute);width:66px;text-align:right}
.tm{display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:repeat(3,minmax(0,1fr));gap:5px;height:236px;margin-top:10px}
.tm div{border-radius:10px;padding:8px 10px;overflow:hidden;min-height:0;color:#fff;display:flex;flex-direction:column;justify-content:space-between;font-size:11px}
.tm b{font-family:'Cabinet Grotesk';font-size:17px}
.tm .f{font-size:18px}
.coh{display:grid;grid-template-columns:70px repeat(6,1fr);gap:3px;margin-top:10px;font-size:10.5px}
.coh span{height:23px;border-radius:5px;display:grid;place-items:center;font-weight:600}
.coh .h{color:var(--mute);font-weight:600;background:none}
"""


def concept_b():
    tabs = '<div class="tabsb"><span class="on">Overview</span><span>Users</span><span>Revenue</span><span>Videos</span><span>Errors</span><span>Countries</span></div>'
    big = '''<div class="big4"><div><span class="lbl">Users onboarded</span><b>1,912</b><small class="up" style="font-size:11px;font-weight:600">▲ 24% · 30 days</small></div>
<div><span class="lbl">Videos created</span><b>4,371</b><small class="up" style="font-size:11px;font-weight:600">▲ 17%</small></div>
<div><span class="lbl">Amount purchased</span><b>₹6.02L <span style="font-size:17px;color:var(--mute)">+ $6,020</span></b><small class="up" style="font-size:11px;font-weight:600">▲ 26%</small></div>
<div><span class="lbl">Paying users</span><b>31%</b><small class="mu" style="font-size:11px">of new users buy within 7 days</small></div></div>'''
    steps = [("Visited Create", 6240, "100%"), ("Signed up · got 100 credits", 1912, "31%"), ("Made first video", 1604, "84%"), ("Ran out of credits", 812, "51%"), ("Bought credits", 593, "73%"), ("Bought again", 178, "30%")]
    fun = "".join(f'<div class="st"><span style="width:168px">{n}</span><span style="flex:1"><span class="bx" style="width:{max(14, v / 62.4):.0f}%;opacity:{1 - i * .1:.2f}">{v:,}</span></span><span class="pc">{p}</span></div>' for i, (n, v, p) in enumerate(steps))
    funnel = f'<div class="card"><div class="cardh"><div><h3>Sign-up to purchase</h3><div class="sub">Last 30 days · each % is from the step above</div></div><span class="chip mag">Biggest drop: visit → sign-up</span></div><div class="fun">{fun}</div></div>'
    colours = ["#C80A76", "#6012A8", "#E66B24", "#8D1B63", "#B0407A", "#3B2A63", "#D9774B"]
    tiles = "".join(
        f'<div style="background:{colours[i]};{"grid-row:1/4" if i == 0 else ""}"><span class="f">{f}</span><span>{n}<b style="display:block">{u:,}</b>{f"{v:,} videos · {r}" if i == 0 else ""}</span></div>'
        for i, (f, n, u, v, r) in enumerate(COUNTRIES[:7])
    )
    tm = f'<div class="card"><div class="cardh"><div><h3>Users by country</h3><div class="sub">Size = users · 42 countries</div></div><span class="seg" style="transform:scale(.85);transform-origin:right"><span class="on">Users</span><span>Revenue</span><span>Videos</span></span></div><div class="tm">{tiles}</div></div>'
    # revenue trend
    inr = [8, 9, 11, 10, 12, 14, 13, 15, 16, 18, 17, 19, 21, 22, 24]
    usd = [3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 9, 10, 11]
    w, h = 470, 120

    def line(vals, col, mx):
        pts = " ".join(f"{i * w / (len(vals) - 1):.1f},{h - v / mx * h:.1f}" for i, v in enumerate(vals))
        return f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2.4" stroke-linejoin="round"/><polygon points="0,{h} {pts} {w},{h}" fill="{col}" opacity=".08"/>'
    grid = "".join(f'<line x1="0" x2="{w}" y1="{h - k * h / 3:.0f}" y2="{h - k * h / 3:.0f}" stroke="#F3E6EE"/>' for k in range(4))
    trend = f'''<div class="card"><div class="cardh"><div><h3>Amount purchased · weekly</h3><div class="sub">INR and USD orders, last 15 weeks</div></div><div class="leg"><span><i style="background:#C80A76"></i>₹ India</span><span><i style="background:#6012A8"></i>$ abroad</span></div></div>
<svg viewBox="0 0 {w} {h}" style="width:100%;height:{h}px;margin-top:10px">{grid}{line(inr, "#C80A76", 26)}{line(usd, "#6012A8", 26)}</svg>
<div class="leg" style="justify-content:space-between;margin-top:4px"><span>Sep 1</span><span>Oct 1</span><span>Nov 1</span><span>Dec 1</span></div></div>'''
    rows = [("Nov 3", [100, 46, 38, 31, 29, 27]), ("Nov 10", [100, 49, 40, 34, 30, 0]), ("Nov 17", [100, 52, 41, 35, 0, 0]), ("Nov 24", [100, 55, 44, 0, 0, 0]), ("Dec 1", [100, 58, 0, 0, 0, 0])]
    cells = '<span class="h">Week of</span>' + "".join(f'<span class="h">W{k}</span>' for k in range(6))
    for lbl, vals in rows:
        cells += f'<span class="h" style="justify-content:start">{lbl}</span>'
        cells += "".join(f'<span style="background:rgba(200,10,118,{v / 110:.2f});color:{"#fff" if v > 45 else "#8D1B63"}">{v}%</span>' if v else '<span style="background:#FBF4F8"></span>' for v in vals)
    cohort = f'<div class="card"><div class="cardh"><div><h3>Users who come back</h3><div class="sub">% of each week\'s new users who made another video</div></div></div><div class="coh">{cells}</div></div>'
    main = f'<div class="main">{topbar(["Overview", "Analytics"])}{tabs}<div class="dash"><div class="bar"><h2>Growth</h2><span class="seg"><span>7 days</span><span class="on">30 days</span><span>90 days</span><span>Custom</span></span><span class="btn" style="margin-left:auto">{ic("upload", 14)}Export</span></div>{big}<div class="gb">{funnel}{tm}</div><div class="gb">{trend}{cohort}</div></div></div>'
    desk = browser("invitavideos.com/admin/analytics", sidebar("Dashboard") + main)
    mt = "".join(f'<div style="background:{colours[i]};{"grid-row:1/3" if i == 0 else ""}"><span class="f" style="font-size:15px">{f}</span><span>{n}<b style="display:block;font-size:15px">{u:,}</b></span></div>' for i, (f, n, u, _, _) in enumerate(COUNTRIES[:5]))
    mfun = "".join(f'<div class="st"><span style="flex:1"><span class="bx" style="width:{max(22, v / 62.4):.0f}%;height:24px;font-size:11px;opacity:{1 - i * .1:.2f}">{v:,}</span></span><span style="font-size:10.5px;width:96px;color:var(--mute)">{n.split(" ·")[0]}</span></div>' for i, (n, v, _) in enumerate(steps[:5]))
    m = f'''<div style="display:flex;align-items:center;gap:10px;padding:4px 16px 6px">{ic("menu", 22)}<h2 style="font-size:20px">Growth</h2><span class="chip" style="margin-left:auto">30 days {ic("down", 12)}</span></div>
<div style="padding:0 16px;display:flex;flex-direction:column;gap:8px"><div class="card" style="padding:10px 14px"><h3 style="font-size:14px">Sign-up to purchase</h3><div class="fun" style="gap:5px">{mfun}</div></div>
<div class="card" style="padding:10px 14px"><h3 style="font-size:14px">Users by country</h3><div class="tm" style="height:150px;grid-template-columns:1.6fr 1fr 1fr;grid-template-rows:1fr 1fr">{mt}</div></div></div>
<div class="tabbar"><div class="on">{ic("home")}Home</div><div>{ic("layers")}Templates</div><div>{ic("tag")}Pricing</div><div>{ic("film")}Renders</div><div>{ic("menu")}More</div></div>'''
    body = head("Concept B · Growth Analytics", "Where users come from, and where they drop off",
                "An analytics page beside the daily dashboard: the path from first visit to repeat purchase, a country map sized by users, revenue trends in ₹ and $, and how many users come back each week.",
                ["Funnel with drop-offs", "Country treemap", "Weekly retention"])
    body += f'<div class="stage">{desk}<div class="col">{phone(m)}<div class="cap"><b>Mobile: funnel and countries</b>The two charts that answer "is it growing, and where?"</div></div></div>'
    body += foot([
        ("Funnel shows where to work", "From visiting Create to a repeat purchase, with the welcome credits and running out of credits as their own steps."),
        ("Countries at a glance", "Treemap sized by users, switchable to revenue or videos. Tap a country to filter the whole page."),
        ("Needs visit tracking", "The first funnel step uses page visits (e.g. from Google Analytics); every later step is already in the database."),
    ])
    return page("Dashboard concept B", CSS_B, body)


# ---------------------------------------------------------------- Concept C
CSS_C = """
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:10px}
.cal span{height:30px;border-radius:7px;display:flex;align-items:flex-end;justify-content:flex-end;padding:3px 6px;font-size:10px;font-weight:600}
.cal .wd{height:auto;background:none;color:var(--mute);justify-content:center}
.cal .sel{outline:2px solid var(--ink);outline-offset:1px}
.split{display:flex;gap:12px;flex:1;min-height:0}
.left{flex:1;display:flex;flex-direction:column;gap:12px;min-width:0}
table.days{width:100%;border-collapse:collapse;font-size:12.5px}
table.days th{text-align:right;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);font-weight:600;padding:0 10px 7px;border-bottom:1px solid var(--line2)}
table.days th:first-child,table.days td:first-child{text-align:left}
table.days td{padding:7px 10px;border-bottom:1px solid #F7EEF3;text-align:right;font-variant-numeric:tabular-nums}
table.days tr.sel td{background:#FFF0F7}
table.days tr.sel td:first-child{box-shadow:inset 3px 0 0 var(--mag)}
.drawer2{width:330px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;flex:none;box-shadow:0 18px 40px rgba(50,17,58,.1)}
.drawer2 h3{font-size:20px}
.mini{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.mini div{background:#FBF4F8;border-radius:11px;padding:8px 10px;font-size:10.5px;color:var(--mute)}
.mini b{display:block;font-family:'Cabinet Grotesk';font-size:19px;color:var(--ink)}
.hours{display:flex;gap:2px;align-items:flex-end;height:54px}
.hours i{flex:1;border-radius:2px 2px 0 0;background:#E9C3D7}
.hours i.pk{background:var(--mag)}
.er{display:flex;gap:8px;align-items:flex-start;font-size:11.5px;padding:6px 0;border-bottom:1px solid #F7EEF3}
.er:last-child{border:0}
.er code{font-family:'IBM Plex Mono',Menlo,monospace;font-size:10.5px;color:var(--mute)}
"""


def heat(v):
    return f"rgba(200,10,118,{0.12 + (v - 80) / 120 * 0.85:.2f})"


def concept_c():
    cal = "".join(f'<span class="wd">{d}</span>' for d in "MTWTFSS")
    cal += '<span style="background:none"></span>'  # Dec 1 2026 is a Tuesday
    for i, v in enumerate(DAYS30 + [0]):
        day = i + 1
        if day > 31:
            break
        if day > 30:
            cal += f'<span style="background:#F7EEF3;color:#B39BAE">{day}</span>'
            continue
        cls = ' class="sel"' if day == 29 else ""
        cal += f'<span{cls} style="background:{heat(v)};color:{"#fff" if v > 140 else "#8D1B63"}">{day}</span>'
    calendar = f'''<div class="card" style="width:330px;flex:none"><div class="cardh"><div><h3>December 2026</h3><div class="sub">Videos created per day</div></div><span class="chip">{ic("chev", 12)}</span></div><div class="cal">{cal}</div>
<div class="leg" style="margin-top:8px;align-items:center">Fewer <span style="display:flex;gap:3px">{"".join(f'<i style="background:{heat(v)};width:14px;height:10px;margin:0"></i>' for v in (80, 110, 140, 170, 195))}</span> More</div></div>'''
    rev = [14.2, 16.8, 15.1, 18.9, 21.4, 19.7, 18.4]
    rows = ""
    for k, d in enumerate(range(30, 23, -1)):
        v, u = DAYS30[d - 1], USERS30[d - 1]
        e = [7, 9, 5, 12, 6, 8, 4][k]
        sel = ' class="sel"' if d == 29 else ""
        rows += f'<tr{sel}><td><b>Dec {d}</b> <span style="color:var(--mute)">{["Wed", "Tue", "Mon", "Sun", "Sat", "Fri", "Thu"][k]}</span></td><td><b>{v}</b></td><td>{int(v * .27)}</td><td>{u}</td><td>₹{rev[k]:.1f}k <span style="color:var(--mute)">+ ${180 + k * 17}</span></td><td><span class="chip {"bad" if e > 8 else "warn" if e > 5 else "ok"}" style="padding:1px 8px">{e}</span></td><td>{spark([3, 5, 4, 6, 8, 7, 9, 6, 5, 7][k:] + [4, 6, 5][:k], "#C80A76", 70, 20, False)}</td></tr>'
    table = f'''<div class="card" style="flex:1;min-height:0"><div class="cardh"><div><h3>Day by day</h3><div class="sub">Click a day for the full breakdown</div></div><span class="btn">{ic("upload", 14)}Export CSV</span></div>
<table class="days" style="margin-top:8px"><tr><th>Date</th><th>Videos</th><th>Free</th><th>New users</th><th>Purchased</th><th>Errors</th><th>Videos by hour</th></tr>{rows}</table></div>'''
    totals = f'''<div class="card" style="flex:1"><div class="cardh"><div><h3>This month so far</h3><div class="sub">Dec 1 – Dec 30</div></div></div>
<div class="mini" style="grid-template-columns:repeat(2,1fr);margin-top:10px"><div><b>4,371</b>videos created</div><div><b>1,912</b>users onboarded</div><div><b>₹6.02L</b>purchased in India</div><div><b>$6,020</b>purchased abroad</div><div><b>612</b>free watermarked</div><div><b>186</b>errors · 96.8% ok</div></div></div>'''
    hours = "".join(f'<i class="{"pk" if 19 <= h <= 22 else ""}" style="height:{max(6, int(50 * math.sin(math.pi * (h - 6) / 18) ** 2)) if 6 <= h <= 23 else 4}px"></i>' for h in range(24))
    ctry = "".join(f'<div class="row" style="padding:4px 0;font-size:12px"><span class="flag" style="font-size:15px">{f}</span><span style="flex:1">{n}</span><span class="num">{u}</span></div>' for f, n, u in [("🇮🇳", "India", 121), ("🇺🇸", "United States", 31), ("🇬🇧", "United Kingdom", 14), ("🇦🇪", "UAE", 11)])
    drawer = f'''<div class="drawer2"><div class="cardh"><div><span class="lbl">Selected day</span><h3>Tuesday, Dec 29</h3></div><span class="iconbtn">{ic("x", 14)}</span></div>
<div class="mini"><div><b>192</b>videos · ▲ 14%</div><div><b>66</b>users onboarded</div><div><b>₹16.8k</b>+ $197 · 21 orders</div><div><b>9</b>errors</div></div>
<div><span class="lbl">Videos by hour (IST)</span><div class="hours" style="margin-top:6px">{hours}</div><div class="leg" style="justify-content:space-between;margin-top:3px"><span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>11p</span></div></div>
<div><span class="lbl">Countries</span>{ctry}</div>
<div><div class="cardh"><span class="lbl">Errors</span><span class="link">Open logs →</span></div>
<div class="er"><span class="chip bad" style="padding:1px 7px">5</span><div><b>Rendering</b> · Emerald Nikah 30s<br><code>Chromium timed out after 120s</code></div></div>
<div class="er"><span class="chip warn" style="padding:1px 7px">3</span><div><b>Login</b> · Google<br><code>Wrong recipient (audience)</code></div></div>
<div class="er"><span class="chip mag" style="padding:1px 7px">1</span><div><b>Payment</b> · Razorpay<br><code>Signature mismatch on verify</code></div></div></div></div>'''
    main = f'''<div class="main">{topbar(["Overview", "Daily report"])}<div class="dash"><div class="bar"><h2>Daily report</h2><span class="chip">{ic("globe", 13)}All countries {ic("down", 12)}</span><span class="chip">Videos {ic("down", 12)}</span></div>
<div class="split"><div class="left"><div style="display:flex;gap:12px">{calendar}{totals}</div>{table}</div>{drawer}</div></div></div>'''
    desk = browser("invitavideos.com/admin/report", sidebar("Dashboard") + main)
    mdays = "".join(f'<div class="row" style="padding:8px 0"><div style="flex:1"><b>Dec {d}</b><div style="font-size:10.5px;color:var(--mute)">{DAYS30[d - 1]} videos · {USERS30[d - 1]} users · ₹{rev[30 - d]:.1f}k</div></div><span class="chip {"bad" if e > 8 else "warn" if e > 5 else "ok"}" style="padding:1px 8px">{e}</span>{ic("chev", 14)}</div>' for d, e in zip(range(30, 24, -1), [7, 9, 5, 12, 6, 8]))
    mcal = "".join(f'<span style="height:20px;border-radius:5px;background:{heat(v)}"></span>' for v in DAYS30[-28:])
    m = f'''<div style="display:flex;align-items:center;gap:10px;padding:4px 16px 6px">{ic("menu", 22)}<h2 style="font-size:20px">Daily report</h2></div>
<div style="padding:0 16px;display:flex;flex-direction:column;gap:8px"><div class="card" style="padding:10px 12px"><div class="cardh"><h3 style="font-size:14px">Last 4 weeks</h3><span style="font-size:10.5px;color:var(--mute)">videos / day</span></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:8px">{mcal}</div></div>
<div class="card" style="padding:4px 14px">{mdays}</div></div>
<div class="tabbar"><div class="on">{ic("home")}Home</div><div>{ic("layers")}Templates</div><div>{ic("tag")}Pricing</div><div>{ic("film")}Renders</div><div>{ic("menu")}More</div></div>'''
    body = head("Concept C · Daily Report", "A calendar you can read like a ledger",
                "Each day is a row: videos created, free videos, users onboarded, amount purchased and errors. The calendar shows busy days at a glance; pick one to see it by hour, by country and with its errors.",
                ["Calendar heatmap", "Day-by-day table", "<b>Drill into any day</b>"])
    body += f'<div class="stage">{desk}<div class="col">{phone(m)}<div class="cap"><b>Mobile: one row per day</b>Tap a day for the same breakdown as the desktop panel.</div></div></div>'
    body += foot([
        ("Built for a daily check", "Opens on yesterday and today, with the same columns every day so changes stand out."),
        ("Drill down without leaving", "The side panel shows a day by hour, country and error type, with a link into the matching error logs."),
        ("Export for accounts", "Day-by-day CSV with videos, users and purchases in ₹ and $, ready for bookkeeping."),
    ])
    return page("Dashboard concept C", CSS_C, body)


if __name__ == "__main__":
    for name, fn in [("concept-a-daily-pulse", concept_a), ("concept-b-growth-analytics", concept_b), ("concept-c-daily-report", concept_c)]:
        (OUT / f"{name}.html").write_text(fn(), encoding="utf-8")
        print("wrote", name + ".html")
