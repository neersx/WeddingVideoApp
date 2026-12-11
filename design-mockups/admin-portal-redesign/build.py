"""Generates the three Admin Portal concept boards as HTML (rendered to PNG with headless Chrome).

    python3 build.py            # writes concept-*.html next to this file
    ./render.sh                 # screenshots them to PNG

A  Template Studio   - one screen per template (limits, prices, music, assets, audiences)
B  Pricing Hub       - credit packs, template credit prices and AI prices together, in INR and USD
C  Command Center    - dark dashboard with a command palette (Cmd+K)

All three share one menu: the 14 admin tabs grouped into 5 sections, a sidebar
on desktop and a drawer / bottom bar on mobile. Data shown is illustrative.
"""
from pathlib import Path

OUT = Path(__file__).parent

FONTS = """
@font-face{font-family:'Cabinet Grotesk';src:url('https://cdn.fontshare.com/wf/CKQBK2QBTCDREE7L3MXZ3PPW7LDNJCWU/OTOY7FQFSFOJVZKJWKO2EHUJLOGBDN4Q/4CO2ETY7NITKLUDKMYJ75RHJSPHOJ7XT.woff2') format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'Cabinet Grotesk';src:url('https://cdn.fontshare.com/wf/XMXWOHABYLQDJ42L65EFRYNVRY37HQCB/B2O4O6V3JMFM2WDCYQI3A47L5U4THDUL/WN5274VQ3AUBDFP74GB4EC4XYJ3EKVNE.woff2') format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:'Cabinet Grotesk';src:url('https://cdn.fontshare.com/wf/ZX6AQLSFYVDPN2URWO2MQFGTYYOHIS64/TPYPKOYWFQVNJHLLRXD4KFYX4LUOUW4Z/6QH2ALVTTK7IRVO5MYOQQ3OZNXW5SSS3.woff2') format('woff2');font-weight:800;font-display:swap}
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500&family=Cormorant+Garamond:ital,wght@0,600;1,500&display=swap');
"""

CSS = FONTS + """
:root{--ink:#32113A;--ink2:#1E0B24;--mag:#C80A76;--vio:#6012A8;--ora:#E66B24;--gold:#F4B93E;--bg:#FFFDF9;--tint:#FFF6FB;--line:#ECD5E2;--line2:#F3E6EE;--mute:#7A6478;--ok:#12805C;--okbg:#E5F5EE;--warn:#B45309;--warnbg:#FEF3E2;--bad:#C2263B;--badbg:#FDECEE;--grad:linear-gradient(90deg,#6012A8,#C80A76 55%,#E66B24)}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1800px;background:#F6EEF3;font-family:'IBM Plex Sans',sans-serif;color:var(--ink);padding:44px 56px 44px;-webkit-font-smoothing:antialiased}
h1,h2,h3,h4,.hd{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;letter-spacing:-.02em}
.mono{font-family:'IBM Plex Mono',monospace}
svg.i{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
/* board */
.board-head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:30px}
.board-head .tag{font-size:13px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:var(--mag)}
.board-head h1{font-size:46px;line-height:1.05;margin-top:6px}
.board-head p{font-size:18px;color:var(--mute);margin-top:8px;max-width:820px;line-height:1.45}
.pills{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;max-width:560px}
.pill{background:#fff;border:1px solid var(--line);border-radius:99px;padding:8px 16px;font-size:14px;font-weight:500}
.pill b{color:var(--mag)}
.stage{display:flex;gap:42px;align-items:flex-start;justify-content:center}
.foot{margin-top:34px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.foot div{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 22px;font-size:15px;line-height:1.5;color:#4d3a4c}
.foot b{display:block;font-family:'Cabinet Grotesk',sans-serif;font-size:18px;color:var(--ink);margin-bottom:4px}
.cap{margin-top:16px;text-align:center;font-size:14px;line-height:1.4;color:var(--mute);max-width:330px}
.cap b{display:block;font-family:'Cabinet Grotesk',sans-serif;font-size:18px;color:var(--ink);margin-bottom:2px}
.col{display:flex;flex-direction:column;align-items:center}
/* browser */
.browser{width:1300px;height:860px;border-radius:18px;background:#fff;box-shadow:0 40px 80px rgba(50,17,58,.18);overflow:hidden;display:flex;flex-direction:column;border:1px solid #E3CFDB;position:relative}
.chrome{height:38px;background:#F3EAF0;display:flex;align-items:center;gap:8px;padding:0 16px;flex:none}
.chrome i{width:11px;height:11px;border-radius:50%}
.chrome .url{margin-left:18px;width:520px;background:#fff;border-radius:8px;height:24px;font-size:12px;color:var(--mute);display:flex;align-items:center;gap:6px;padding:0 12px}
.app{flex:1;display:flex;min-height:0;position:relative}
.main{flex:1;display:flex;flex-direction:column;min-width:0;background:#FBF7F9}
/* sidebar (dark) */
.side{width:232px;background:var(--ink2);color:#E9DCEB;padding:16px 12px;display:flex;flex-direction:column;gap:1px;flex:none}
.brand{display:flex;align-items:center;gap:10px;padding:4px 8px 14px;font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:17px;color:#fff}
.brand .mk{width:30px;height:30px;border-radius:9px;background:var(--grad);display:grid;place-items:center;color:#fff}
.brand small{display:block;font-family:'IBM Plex Sans';font-weight:500;font-size:10.5px;color:#A890AB;letter-spacing:.04em}
.grp{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#8F7793;padding:11px 10px 4px;font-weight:600}
.nav{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:10px;font-size:13px;font-weight:500;color:#D5C3D8}
.nav.on{background:linear-gradient(90deg,rgba(200,10,118,.42),rgba(96,18,168,.18));color:#fff;box-shadow:inset 2px 0 0 #F25DAE}
.nav .bd{margin-left:auto;font-size:10.5px;font-weight:600;background:rgba(255,255,255,.1);border-radius:99px;padding:1px 8px}
.nav .bd.hot{background:#C80A76;color:#fff}
.nav .bd.live{background:rgba(18,128,92,.25);color:#7FE0B6}
.me{margin-top:auto;display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:rgba(255,255,255,.06);font-size:12px}
.av{width:30px;height:30px;border-radius:50%;background:var(--grad);display:grid;place-items:center;color:#fff;font-weight:700;font-size:11px;flex:none}
.me b{display:block;color:#fff;font-size:12.5px}.me span{color:#A890AB;font-size:11px}
/* sidebar (light) */
.side.light{background:#fff;border-right:1px solid var(--line);color:var(--ink)}
.side.light .brand{color:var(--ink)}.side.light .brand small{color:var(--mute)}
.side.light .grp{color:#A9919F}
.side.light .nav{color:#5B4559}
.side.light .nav.on{background:#FFF0F7;color:#8D1B63;box-shadow:inset 3px 0 0 var(--mag);font-weight:600}
.side.light .nav .bd{background:#F5EAF0;color:#7A6478}
.side.light .nav .bd.hot{background:var(--mag);color:#fff}
.side.light .nav .bd.live{background:var(--okbg);color:var(--ok)}
.side.light .me{background:#FBF4F8}.side.light .me b{color:var(--ink)}.side.light .me span{color:var(--mute)}
/* topbar */
.top{height:56px;display:flex;align-items:center;gap:14px;padding:0 22px;border-bottom:1px solid var(--line2);background:#fff;flex:none}
.crumb{font-size:13px;color:var(--mute);display:flex;align-items:center;gap:6px}
.crumb b{color:var(--ink);font-weight:600}
.search{margin-left:auto;width:330px;height:34px;border:1px solid var(--line);border-radius:10px;display:flex;align-items:center;gap:8px;padding:0 10px;font-size:12.5px;color:#A48FA2;background:#FDFAFC}
.kbd{margin-left:auto;font-size:10.5px;font-weight:600;border:1px solid var(--line);border-radius:6px;padding:1px 6px;color:var(--mute);background:#fff}
.env{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--ok);background:var(--okbg);border-radius:99px;padding:4px 10px}
.env:before{content:"";width:7px;height:7px;border-radius:50%;background:#18A06F}
.iconbtn{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);display:grid;place-items:center;color:var(--mute);position:relative;background:#fff}
.iconbtn .dot{position:absolute;top:7px;right:8px;width:7px;height:7px;border-radius:50%;background:var(--mag);border:1.5px solid #fff}
/* common bits */
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px}
.card h3{font-size:17px}
.card .sub{font-size:12px;color:var(--mute);margin-top:2px;line-height:1.4}
.chip{display:inline-flex;align-items:center;gap:5px;border-radius:99px;border:1px solid var(--line);background:#fff;padding:4px 10px;font-size:11.5px;font-weight:500;color:#5B4559;white-space:nowrap}
.chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.chip.mag{background:#FFF0F7;border-color:#F4C6DE;color:#8D1B63;font-weight:600}
.chip.ok{background:var(--okbg);border-color:#BFE6D3;color:var(--ok);font-weight:600}
.chip.warn{background:var(--warnbg);border-color:#F6D8A8;color:var(--warn);font-weight:600}
.chip.bad{background:var(--badbg);border-color:#F6C3CA;color:var(--bad);font-weight:600}
.btn{display:inline-flex;align-items:center;gap:6px;border-radius:10px;padding:8px 14px;font-size:12.5px;font-weight:600;border:1px solid var(--line);background:#fff;color:var(--ink);white-space:nowrap}
.btn.pri{background:var(--grad);border-color:transparent;color:#fff;box-shadow:0 8px 18px rgba(200,10,118,.25)}
.btn.dark{background:var(--ink);border-color:var(--ink);color:#fff}
.tog{display:inline-block;vertical-align:middle;width:32px;height:18px;border-radius:99px;background:#DCCAD5;position:relative;flex:none}
.tog:after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.tog.on{background:var(--mag)}.tog.on:after{left:16px}
.inp{border:1px solid var(--line);border-radius:9px;padding:6px 10px;font-size:12.5px;background:#fff;color:var(--ink);font-weight:500}
.inp.focus{border-color:var(--mag);box-shadow:0 0 0 3px rgba(200,10,118,.12)}
.lbl{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;font-weight:600;color:var(--mute)}
.th{border-radius:8px;flex:none;position:relative;overflow:hidden;display:grid;place-items:center;font-family:'Cormorant Garamond',serif;font-weight:600;text-align:center;line-height:1}
.th:after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 70% 20%,rgba(255,255,255,.35),transparent 55%)}
.dirty{position:relative}
.dirty:before{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:var(--ora);border:1.5px solid #fff}
/* phone */
.phone{width:330px;height:690px;border-radius:46px;background:#1d1020;padding:9px;box-shadow:0 30px 60px rgba(50,17,58,.22);flex:none}
.screen{width:100%;height:100%;border-radius:38px;background:var(--bg);overflow:hidden;display:flex;flex-direction:column;position:relative}
.status{display:flex;justify-content:space-between;padding:14px 26px 4px;font-size:12px;font-weight:600;flex:none}
.tabbar{margin-top:auto;display:flex;justify-content:space-around;border-top:1px solid var(--line2);background:#fff;padding:8px 6px 22px;flex:none}
.tabbar div{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10px;font-weight:600;color:#A48FA2}
.tabbar div.on{color:var(--mag)}
.tabbar svg.i{width:20px;height:20px}
"""

ICONS = {
    "home": '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    "layers": '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    "music": '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    "image": '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    "form": '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    "target": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    "spark": '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    "tag": '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    "film": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    "alert": '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    "users": '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a4 4 0 0 1 0 8M22 21a6 6 0 0 0-4-5.6"/>',
    "key": '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
    "gear": '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    "bell": '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "check": '<path d="m5 12 5 5 9-10"/>',
    "chev": '<path d="m9 6 6 6-6 6"/>',
    "down": '<path d="m6 9 6 6 6-6"/>',
    "x": '<path d="M6 6l12 12M18 6 6 18"/>',
    "grip": '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    "play": '<path d="M8 5v14l11-7z" fill="currentColor"/>',
    "eye": '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    "copy": '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    "dots": '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    "lock": '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    "up": '<path d="m7 14 5-5 5 5"/>',
    "wallet": '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    "bolt": '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "upload": '<path d="M12 16V4M6 10l6-6 6 6"/><path d="M4 20h16"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "moon": '<path d="M20 15A8 8 0 1 1 9 4a6.5 6.5 0 0 0 11 11z"/>',
}


def ic(name, size=16, style=""):
    return f'<svg class="i" viewBox="0 0 24 24" style="width:{size}px;height:{size}px;{style}">{ICONS[name]}</svg>'


# name, category, gradient, text colour, initials
TPL = {
    "Marigold": ("Wedding", "linear-gradient(150deg,#F8C55B,#E2562A)", "#fff", "A&amp;R"),
    "Midnight": ("Wedding", "linear-gradient(160deg,#141B38,#3B2A63)", "#F4CF7A", "S&amp;K"),
    "Emerald Nikah": ("Wedding", "linear-gradient(160deg,#0C4A38,#1F7A5A)", "#F1DDA0", "Z&amp;A"),
    "Engagement Glow": ("Engagement", "linear-gradient(160deg,#2A1238,#B0407A)", "#FFE3F1", "N&amp;V"),
    "Golden Hour": ("Wedding", "linear-gradient(160deg,#F7CD7E,#D9774B)", "#fff", "P&amp;M"),
    "Ivory Chapel": ("Wedding", "linear-gradient(160deg,#F7F1E6,#D9C8AE)", "#5C4630", "E&amp;J"),
    "Moonlit Garden": ("Engagement", "linear-gradient(160deg,#18283A,#4A6681)", "#E8F0F8", "R&amp;T"),
    "Confetti Pop": ("Birthday", "linear-gradient(150deg,#FF6FA5,#FFB443)", "#fff", "18"),
    "Boarding Pass": ("Birthday", "linear-gradient(150deg,#2D6CDF,#7DB7FF)", "#fff", "30"),
    "Haldi": ("Wedding", "linear-gradient(150deg,#FFD84A,#F2931C)", "#7A3A00", "H"),
}


def th(name, w=40, h=52, fs=None):
    _, g, c, ini = TPL[name]
    fs = fs or max(11, round(w * 0.3))
    return f'<div class="th" style="width:{w}px;height:{h}px;background:{g};color:{c};font-size:{fs}px">{ini}</div>'


MENU = [
    ("Overview", [("home", "Dashboard", "")]),
    ("Catalog", [("layers", "Templates", "48"), ("music", "Music", "36"), ("image", "Asset library", ""), ("form", "Category forms", ""), ("target", "Audiences", "")]),
    ("Revenue", [("tag", "Pricing &amp; credits", ""), ("spark", "AI videos", "")]),
    ("Operations", [("film", "Renders", "live:3 live"), ("alert", "Error logs", "hot:12"), ("users", "Users", ""), ("key", "API clients", "")]),
    ("System", [("gear", "Settings", "")]),
]


def badge(b):
    if not b:
        return ""
    kind, _, text = b.rpartition(":")
    return f'<span class="bd {kind}">{text}</span>'


def sidebar(active, light=False, me=True):
    out = [f'<aside class="side{" light" if light else ""}"><div class="brand"><div class="mk">{ic("play", 14)}</div><div>Invita Admin<small>invitavideos.com</small></div></div>']
    for grp, items in MENU:
        out.append(f'<div class="grp">{grp}</div>')
        for icon, label, b in items:
            out.append(f'<div class="nav{" on" if label.startswith(active) else ""}">{ic(icon)}{label}{badge(b)}</div>')
    if me:
        out.append('<div class="me"><div class="av">IV</div><div><b>Admin</b><span>Production · owner</span></div></div>')
    out.append("</aside>")
    return "".join(out)


def topbar(crumbs, extra=""):
    parts = " ".join(f'<span>{c}</span>{ic("chev", 12)}' for c in crumbs[:-1])
    return f'''<div class="top"><div class="crumb">{parts}<b>{crumbs[-1]}</b></div>{extra}
<div class="search">{ic("search", 14)}Search templates, users, settings…<span class="kbd">⌘K</span></div>
<span class="env">Production</span><div class="iconbtn">{ic("bell")}<span class="dot"></span></div><div class="av">IV</div></div>'''


def browser(url, inner):
    return f'''<div class="browser"><div class="chrome"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><div class="url">{ic("lock", 11)}{url}</div></div><div class="app">{inner}</div></div>'''


def phone(inner, time="9:41", dark=False):
    st = ' style="color:#fff"' if dark else ""
    sc = ' style="background:#120818"' if dark else ""
    return f'<div class="phone"><div class="screen"{sc}><div class="status"{st}><span>{time}</span><span>●●● ▮</span></div>{inner}</div></div>'


def head(tag, title, pitch, pills):
    p = "".join(f'<span class="pill">{x}</span>' for x in pills)
    return f'<div class="board-head"><div><div class="tag">{tag}</div><h1>{title}</h1><p>{pitch}</p></div><div class="pills">{p}</div></div>'


def foot(items):
    return '<div class="foot">' + "".join(f"<div><b>{t}</b>{d}</div>" for t, d in items) + "</div>"


def page(title, css, body):
    return f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{css}</style></head><body>{body}</body></html>'


# ---------------------------------------------------------------- Concept A
CSS_A = """
.split{flex:1;display:flex;min-height:0}
.list{width:286px;border-right:1px solid var(--line2);background:#fff;display:flex;flex-direction:column;flex:none}
.list .lh{padding:16px 16px 10px}
.list .lh h2{font-size:20px;display:flex;align-items:center;justify-content:space-between}
.list .lh h2 .btn{padding:5px 9px;font-size:11.5px}
.list .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.tl{display:flex;gap:10px;align-items:center;padding:9px 16px;border-top:1px solid #F7EEF3}
.tl.on{background:linear-gradient(90deg,#FFF0F7,#fff);box-shadow:inset 3px 0 0 var(--mag)}
.tl b{display:block;font-size:13px;font-weight:600}
.tl small{display:block;font-size:11px;color:var(--mute);margin-top:1px}
.tl .r{margin-left:auto;text-align:right;font-size:10.5px;font-weight:600}
.st{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;font-weight:600}
.st:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.det{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}
.dh{display:flex;gap:16px;align-items:center;padding:18px 24px 0;background:#fff}
.dh h2{font-size:28px;line-height:1}
.dh .meta{font-size:12px;color:var(--mute);margin-top:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.dh .acts{margin-left:auto;display:flex;gap:8px;align-items:center}
.stat{display:flex;gap:22px;margin-top:10px}
.stat div{font-size:11px;color:var(--mute)}.stat b{display:block;font-family:'Cabinet Grotesk';font-size:18px;color:var(--ink)}
.tabs{display:flex;gap:4px;padding:14px 24px 0;background:#fff;border-bottom:1px solid var(--line2)}
.tabs span{padding:9px 12px;font-size:13px;font-weight:500;color:var(--mute);border-bottom:2px solid transparent;display:flex;gap:6px;align-items:center}
.tabs span.on{color:var(--ink);font-weight:600;border-color:var(--mag)}
.tabs em{font-style:normal;font-size:10.5px;background:#F5EAF0;border-radius:99px;padding:0 7px;color:var(--mute)}
.body{padding:18px 24px 90px;display:grid;grid-template-columns:1fr 1fr;gap:14px;overflow:hidden}
.full{grid-column:1/-1}
table.dur{width:100%;border-collapse:collapse;margin-top:12px;font-size:12.5px}
table.dur th{text-align:left;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:600;padding:0 10px 8px;border-bottom:1px solid var(--line2)}
table.dur td{padding:8px 10px;border-bottom:1px solid #F7EEF3;vertical-align:middle}
table.dur tr.off td{opacity:.45}
.sec{display:inline-flex;align-items:center;justify-content:center;width:46px;height:28px;border-radius:8px;background:#F7EEF3;font-weight:700;font-size:12.5px}
.num{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:9px;overflow:hidden;font-weight:600;font-size:12.5px;background:#fff}
.num span{padding:4px 9px}.num i{font-style:normal;padding:4px 7px;color:var(--mute);background:#FBF5F8}
.pay{font-weight:600}.pay small{display:block;font-weight:400;color:var(--mute);font-size:11px}
.free{color:var(--ok);font-weight:700}
.add{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--mag);margin-top:10px}
.rule{display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid #F7EEF3;font-size:13px}
.rule:last-child{border:0}
.rule small{display:block;color:var(--mute);font-size:11px}
.track{display:flex;align-items:center;gap:12px;margin-top:12px;padding:10px;border-radius:12px;background:#FBF4F8}
.pbtn{width:34px;height:34px;border-radius:50%;background:var(--grad);display:grid;place-items:center;color:#fff;flex:none}
.wave{display:flex;align-items:center;gap:2px;height:26px;flex:1}
.wave i{width:3px;border-radius:2px;background:#E2B8CF}
.wave i.p{background:var(--mag)}
.saveb{position:absolute;left:24px;right:24px;bottom:16px;background:var(--ink2);color:#fff;border-radius:14px;padding:11px 12px 11px 18px;display:flex;align-items:center;gap:12px;box-shadow:0 18px 40px rgba(30,11,36,.35);font-size:13px}
.saveb .o{width:8px;height:8px;border-radius:50%;background:var(--ora);flex:none}
.saveb small{color:#BFA9C3;font-size:12px}
.saveb .btn{border-color:rgba(255,255,255,.2);background:transparent;color:#fff}
.saveb .btn.pri{background:var(--grad)}
.ast{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.ast div{aspect-ratio:1;border-radius:10px}
.ast .up{border:1.5px dashed #D9A9C6;display:grid;place-items:center;color:var(--mag);background:var(--tint)}
/* phone A */
.dim{position:absolute;inset:0;background:rgba(20,6,26,.45)}
.drawer{position:absolute;left:0;top:0;bottom:0;width:270px;background:var(--ink2);color:#E9DCEB;padding:40px 14px 16px;display:flex;flex-direction:column;gap:1px;box-shadow:20px 0 40px rgba(0,0,0,.3)}
.drawer .brand{padding-bottom:10px}
.drawer .x{margin-left:auto;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.08);display:grid;place-items:center;color:#fff}
.drawer .search{margin:0 0 4px;width:auto;background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.1);color:#A890AB;height:34px}
.drawer .search .kbd{display:none}
.drawer .nav{font-size:13px;padding:6px 10px}
.drawer .me{display:none}
.drawer .grp{padding-top:7px}
.under{padding:6px 18px;display:flex;flex-direction:column;gap:10px}
.mhead{display:flex;align-items:center;gap:10px;padding:6px 18px 10px}
.mhead h2{font-size:20px}
"""


def concept_a():
    side = sidebar("Templates")
    tlist = ["Marigold", "Midnight", "Emerald Nikah", "Engagement Glow", "Golden Hour", "Ivory Chapel", "Moonlit Garden", "Confetti Pop", "Haldi"]
    renders = {"Marigold": "1,284", "Midnight": "962", "Emerald Nikah": "611", "Engagement Glow": "540", "Golden Hour": "488", "Ivory Chapel": "301", "Moonlit Garden": "276", "Confetti Pop": "254", "Haldi": "130"}
    status = {"Ivory Chapel": ("Draft", "#B45309"), "Haldi": ("Hidden", "#9A8698")}
    price = {"Marigold": "from 2 cr", "Midnight": "from 2 cr", "Emerald Nikah": "from 3 cr", "Engagement Glow": "Free", "Golden Hour": "from 2 cr", "Ivory Chapel": "from 3 cr", "Moonlit Garden": "from 2 cr", "Confetti Pop": "Free", "Haldi": "from 1 cr"}
    rows = []
    for n in tlist:
        s, c = status.get(n, ("Live", "#12805C"))
        pr = price[n]
        pc = "color:var(--ok)" if pr == "Free" else "color:#8D1B63"
        rows.append(f'<div class="tl{" on" if n == "Marigold" else ""}">{th(n, 36, 46)}<div><b>{n}</b><small>{TPL[n][0]} · {renders[n]} renders</small></div><div class="r"><span class="st" style="color:{c}">{s}</span><div style="{pc};margin-top:3px">{pr}</div></div></div>')
    tl = f'''<div class="list"><div class="lh"><h2>Templates <span class="btn dark">{ic("plus", 13)}New</span></h2>
<div class="inp" style="margin-top:10px;display:flex;gap:6px;align-items:center;color:#A48FA2">{ic("search", 13)}Filter 48 templates</div>
<div class="chips"><span class="chip on">All 48</span><span class="chip">Wedding 26</span><span class="chip">Engagement 9</span><span class="chip">Birthday 13</span></div></div>{"".join(rows)}</div>'''

    wave = "".join(f'<i class="{"p" if k < 17 else ""}" style="height:{h}px"></i>' for k, h in enumerate([8, 14, 20, 12, 24, 18, 10, 22, 26, 16, 12, 20, 24, 14, 8, 18, 22, 12, 16, 24, 20, 10, 14, 22, 18, 12, 8, 16, 20, 14, 10, 18, 24, 12, 16, 8, 14, 20, 10, 6]))
    det = f'''<div class="det">
<div class="dh">{th("Marigold", 62, 80, 20)}<div><div style="display:flex;gap:8px;align-items:center"><h2>Marigold</h2><span class="chip ok">● Live</span></div>
<div class="meta"><span class="chip">Wedding</span><span class="chip">Hindu</span><span class="chip">Haldi · Sangeet · Wedding</span><span>· edited 2h ago</span></div>
<div class="stat"><div><b>1,284</b>renders</div><div><b>₹84.2k</b>revenue · 30d</div><div><b>96.8%</b>render success</div></div></div>
<div class="acts"><span class="btn">{ic("eye", 14)}Preview</span><span class="btn">{ic("copy", 14)}Duplicate</span><span class="iconbtn">{ic("dots")}</span></div></div>
<div class="tabs"><span>Overview</span><span class="on">Limits &amp; pricing</span><span>Music</span><span>Assets <em>12</em></span><span>Audiences</span><span>Form fields</span><span>Advanced JSON</span></div>
<div class="body">
<div class="card full"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h3>Durations &amp; pricing</h3><div class="sub">What users can pick, and what each length costs. Money shown at the Popular pack rate (₹27.70 · $0.39 per credit).</div></div><span class="chip mag">{ic("tag", 12)}Edit in Pricing hub</span></div>
<table class="dur"><tr><th>Length</th><th>On</th><th>Max photos</th><th>Slides</th><th>Credits</th><th>User pays</th><th></th></tr>
<tr><td><span class="sec">10s</span></td><td><span class="tog on"></span></td><td><span class="num"><i>−</i><span>6</span><i>+</i></span></td><td><span class="num"><i>−</i><span>6</span><i>+</i></span></td><td><span class="inp" style="color:var(--ok);font-weight:700">Free</span></td><td><span class="free">Free</span><small style="display:block;color:var(--mute);font-size:11px">watermark</small></td><td style="color:var(--mute)">{ic("grip", 14)}</td></tr>
<tr><td><span class="sec">20s</span></td><td><span class="tog on"></span></td><td><span class="num"><i>−</i><span>10</span><i>+</i></span></td><td><span class="num"><i>−</i><span>10</span><i>+</i></span></td><td><span class="inp">2 credits</span></td><td class="pay">₹55 · $0.78<small>most chosen · 46%</small></td><td style="color:var(--mute)">{ic("grip", 14)}</td></tr>
<tr><td><span class="sec">30s</span></td><td><span class="tog on"></span></td><td><span class="num dirty"><i>−</i><span>14</span><i>+</i></span></td><td><span class="num"><i>−</i><span>14</span><i>+</i></span></td><td><span class="inp focus dirty">3 credits</span></td><td class="pay">₹83 · $1.17<small>was 4 credits</small></td><td style="color:var(--mute)">{ic("grip", 14)}</td></tr>
<tr class="off"><td><span class="sec">60s</span></td><td><span class="tog"></span></td><td><span class="num"><i>−</i><span>24</span><i>+</i></span></td><td><span class="num"><i>−</i><span>20</span><i>+</i></span></td><td><span class="inp">5 credits</span></td><td class="pay">₹139 · $1.95<small>hidden from users</small></td><td style="color:var(--mute)">{ic("grip", 14)}</td></tr>
</table><div class="add">{ic("plus", 14)}Add a length</div></div>
<div class="card"><h3>Media rules</h3><div class="sub">Applies to every length above.</div>
<div style="margin-top:8px"><div class="rule"><div>Caption on each photo<small>Users type a line per photo</small></div><span class="tog on dirty"></span></div>
<div class="rule"><div>Require at least one photo<small>Blocks render until added</small></div><span class="tog on"></span></div>
<div class="rule"><div>Allow user's own music<small>Falls back to the track on the right</small></div><span class="tog on"></span></div></div></div>
<div class="card"><h3>Music</h3><div class="sub">Default track and fallback when a user's link fails.</div>
<div class="track"><div class="pbtn">{ic("play", 14)}</div><div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:600">Shehnai Dawn <span style="color:var(--mute);font-weight:400">· 0:42</span></div><div class="wave">{wave}</div></div><span class="btn" style="padding:5px 9px;font-size:11.5px">Change</span></div>
<div class="lbl" style="margin-top:12px">Fallback URL</div><div class="inp" style="margin-top:5px;color:var(--mute)">https://cdn.invitavideos.com/music/shehnai.mp3</div></div>
</div>
<div class="saveb"><span class="o"></span><div><b>3 unsaved changes</b> <small>· 30s credits 4 → 3 · 30s max photos 12 → 14 · photo captions on</small></div><span class="btn" style="margin-left:auto">Discard</span><span class="btn pri">{ic("check", 14)}Save changes</span></div>
</div>'''

    desk = browser("invitavideos.com/admin/templates/marigold", side + f'<div class="main">{topbar(["Catalog", "Templates", "Marigold"])}<div class="split">{tl}{det}</div></div>')

    # phone: drawer menu over the template page
    dr = ['<div class="drawer"><div class="brand"><div class="mk">' + ic("play", 14) + '</div><div>Invita Admin<small>Production</small></div><span class="x">' + ic("x", 14) + "</span></div>"]
    dr.append(f'<div class="search">{ic("search", 14)}Search…</div>')
    for grp, items in MENU:
        dr.append(f'<div class="grp">{grp}</div>')
        for icon, label, b in items:
            dr.append(f'<div class="nav{" on" if label == "Templates" else ""}">{ic(icon)}{label}{badge(b)}</div>')
    dr.append('<div class="me"><div class="av">IV</div><div><b>Admin</b><span>Sign out</span></div></div></div>')
    under = f'''<div class="mhead">{ic("menu", 22)}<h2>Marigold</h2><span class="chip ok" style="margin-left:auto">Live</span></div>
<div class="under"><div class="card" style="padding:12px 14px"><h3 style="font-size:15px">Durations &amp; pricing</h3>
<div class="rule"><span>10s</span><span class="free">Free</span></div><div class="rule"><span>20s</span><b>2 cr · ₹55</b></div><div class="rule"><span>30s</span><b>3 cr · ₹83</b></div></div>
<div class="card" style="padding:12px 14px"><h3 style="font-size:15px">Media rules</h3><div class="rule"><span>Photo captions</span><span class="tog on"></span></div></div></div>'''
    ph = phone(under + '<div class="dim"></div>' + "".join(dr))

    body = head(
        "Concept A · Template Studio",
        "Everything about a template, on one screen",
        "Pick a template on the left and edit its lengths, prices, photo limits, music, assets and audiences in tabs. No more jumping between the Templates, Template settings, Template assets and Music tabs.",
        ["<b>5</b> menu groups instead of <b>14</b> tabs", "Dark sidebar · mobile drawer", "One save bar for the page"],
    )
    body += f'<div class="stage">{desk}<div class="col">{ph}<div class="cap"><b>Mobile: slide-out menu</b>Same 5 groups, with live badges for renders and errors.</div></div></div>'
    body += foot([
        ("One home per template", "Settings, assets, music, audience defaults and form fields become tabs on the template, so Marigold is edited in one place."),
        ("Prices in real money", "Next to each credit price you see what the user pays in ₹ and $, and which length people choose most."),
        ("Safe saving", "Changed fields get an orange dot. One save bar lists every change before you save, and warns if you leave without saving."),
    ])
    return page("Admin concept A", CSS_A, body)


# ---------------------------------------------------------------- Concept B
CSS_B = """
.pg{flex:1;padding:20px 24px;display:flex;flex-direction:column;gap:14px;overflow:hidden}
.ph{display:flex;align-items:flex-end;gap:14px}
.ph h2{font-size:28px;line-height:1}
.ph p{font-size:13px;color:var(--mute);margin-top:5px}
.seg{display:inline-flex;background:#F3E8EF;border-radius:10px;padding:3px;gap:2px}
.seg span{padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600;color:var(--mute)}
.seg span.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(50,17,58,.12)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;position:relative;overflow:hidden}
.kpi .lbl{font-size:10px}
.kpi b{display:block;font-family:'Cabinet Grotesk';font-size:24px;margin-top:4px;letter-spacing:-.02em}
.kpi small{font-size:11px;color:var(--ok);font-weight:600}
.kpi svg.sp{position:absolute;right:12px;bottom:12px;width:90px;height:32px}
.cols{display:grid;grid-template-columns:1fr 290px;gap:14px;min-height:0}
.packs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px}
.pk{border:1px solid var(--line);border-radius:14px;padding:12px;position:relative;background:#fff}
.pk.best{border:1.5px solid var(--mag);box-shadow:0 10px 24px rgba(200,10,118,.12)}
.pk .rib{position:absolute;top:-9px;left:12px;background:var(--grad);color:#fff;font-size:10px;font-weight:700;border-radius:99px;padding:2px 8px;letter-spacing:.04em}
.pk h4{font-size:15px;display:flex;justify-content:space-between;align-items:center}
.pk .cr{font-family:'Cabinet Grotesk';font-weight:800;font-size:22px;margin-top:6px}
.pk .cr span{font-size:12px;color:var(--ok);font-family:'IBM Plex Sans';font-weight:600}
.pk .pr{display:flex;gap:6px;margin-top:8px}
.pk .pr div{flex:1;border:1px solid var(--line);border-radius:8px;padding:5px 7px;font-size:12.5px;font-weight:600}
.pk .pr div small{display:block;font-size:9.5px;color:var(--mute);font-weight:600;letter-spacing:.08em}
.pk .per{font-size:11px;color:var(--mute);margin-top:7px;display:flex;justify-content:space-between;align-items:center}
.pk.new{border:1.5px dashed #D9A9C6;background:var(--tint);display:grid;place-items:center;color:var(--mag);font-weight:600;font-size:13px;text-align:center}
table.mx{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:10px}
table.mx th{text-align:left;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:600;padding:0 8px 7px;border-bottom:1px solid var(--line2)}
table.mx td{padding:6px 8px;border-bottom:1px solid #F7EEF3}
table.mx tr.sel td{background:#FFF6FB}
.nm{display:flex;align-items:center;gap:9px;font-weight:600}
.cb{width:15px;height:15px;border-radius:4px;border:1.5px solid #D5BFCC;display:grid;place-items:center;flex:none}
.cb.on{background:var(--mag);border-color:var(--mag);color:#fff}
.cell{display:inline-block;min-width:54px;text-align:center;border:1px solid var(--line);border-radius:8px;padding:4px 6px;font-weight:600;background:#fff}
.cell.f{color:var(--ok);background:var(--okbg);border-color:#BFE6D3}
.cell.n{color:#C8B6C2;border-style:dashed}
.cell.e{border-color:var(--mag);box-shadow:0 0 0 3px rgba(200,10,118,.12)}
.bulk{display:flex;align-items:center;gap:10px;background:var(--ink2);color:#fff;border-radius:11px;padding:7px 8px 7px 14px;font-size:12.5px;margin-top:10px}
.bulk .inp{padding:3px 8px;font-size:12px}
.bulk .btn{padding:5px 10px;font-size:11.5px}
.gv{display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #F7EEF3;font-size:12.5px}
.gv:last-child{border:0}
.gv .cell{min-width:44px}
.meter{height:8px;border-radius:99px;background:#F3E6EE;overflow:hidden;margin-top:8px}
.meter i{display:block;height:100%;background:var(--grad);border-radius:99px}
.prev{border-radius:14px;background:linear-gradient(160deg,#2A0F33,#4B1650);color:#fff;padding:14px}
.prev .lbl{color:#D7B9DA}
.prev .box{background:#fff;color:var(--ink);border-radius:12px;padding:12px;margin-top:8px}
/* phone B */
.mtop{display:flex;align-items:center;gap:10px;padding:8px 18px 4px}
.mtop h2{font-size:24px}
.mscroll{padding:8px 16px;display:flex;flex-direction:column;gap:10px;overflow:hidden;flex:1}
.mrow b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.mrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #F7EEF3;font-size:12.5px}
.mrow:last-child{border:0}
.mini{display:flex;gap:4px;margin-left:auto}
.mini span{white-space:nowrap;font-size:10.5px;font-weight:600;border-radius:6px;padding:2px 6px;background:#F7EEF3}
.mini span.f{background:var(--okbg);color:var(--ok)}
"""


def spark(points, color="#C80A76", fill=True):
    w, h = 90, 32
    mx, mn = max(points), min(points)
    step = w / (len(points) - 1)
    pts = [(i * step, h - 3 - (p - mn) / ((mx - mn) or 1) * (h - 6)) for i, p in enumerate(points)]
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    area = f'<path d="{d} L{w},{h} L0,{h} Z" fill="{color}" opacity=".1"/>' if fill else ""
    return f'<svg class="sp" viewBox="0 0 {w} {h}">{area}<path d="{d}" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def concept_b():
    side = sidebar("Pricing", light=True)
    kpis = [
        ("Revenue · 30d", "₹1,82,400", "▲ 12% vs last month", [4, 6, 5, 8, 7, 9, 8, 11, 10, 13]),
        ("Credits sold", "6,240", "▲ 9%", [5, 5, 7, 6, 8, 7, 9, 9, 10, 11]),
        ("Average order", "₹412 · $5.80", "▲ ₹18", [6, 7, 6, 7, 8, 7, 8, 8, 9, 9]),
        ("Paid in USD", "18%", "USD checkout on", [2, 3, 3, 4, 4, 5, 6, 6, 7, 8]),
    ]
    k = "".join(f'<div class="kpi"><div class="lbl">{a}</div><b>{b}</b><small>{c}</small>{spark(p)}</div>' for a, b, c, p in kpis)

    packs = f'''<div class="packs">
<div class="pk"><h4>Starter <span class="tog on"></span></h4><div class="cr">5 <span>credits</span></div><div class="pr"><div><small>INR</small>₹199</div><div><small>USD</small>$2.99</div></div><div class="per"><span>₹39.80 / credit</span>{ic("grip", 13)}</div></div>
<div class="pk best"><span class="rib">MOST BOUGHT</span><h4>Popular <span class="tog on"></span></h4><div class="cr">15 <span>+3 bonus</span></div><div class="pr"><div><small>INR</small>₹499</div><div><small>USD</small>$6.99</div></div><div class="per"><span>₹27.70 / credit</span>{ic("grip", 13)}</div></div>
<div class="pk"><h4>Studio <span class="tog on"></span></h4><div class="cr">40 <span>+10 bonus</span></div><div class="pr"><div><small>INR</small>₹1,199</div><div><small>USD</small>$15.99</div></div><div class="per"><span>₹24.00 / credit</span>{ic("grip", 13)}</div></div>
<div class="pk new"><div>{ic("plus", 20)}<br>Add pack</div></div></div>'''

    rows = [
        ("Marigold", True, ["Free", "2", "3", "5"], "1,284"),
        ("Midnight", True, ["Free", "2", "3", "5"], "962"),
        ("Emerald Nikah", False, ["Free", "2", "4", "6"], "611"),
        ("Engagement Glow", False, ["Free", "Free", "2", "—"], "540"),
        ("Golden Hour", False, ["Free", "2", "3", "—"], "488"),
        ("Confetti Pop", False, ["Free", "1", "2", "—"], "254"),
    ]
    trs = []
    for n, sel, cells, r in rows[:4]:
        tds = []
        for i, c in enumerate(cells):
            cls = "f" if c == "Free" else "n" if c == "—" else ""
            if sel and i == 2:
                cls += " e"
            tds.append(f'<td><span class="cell {cls}">{c}</span></td>')
        trs.append(f'<tr class="{"sel" if sel else ""}"><td><div class="nm"><span class="cb{" on" if sel else ""}">{ic("check", 11) if sel else ""}</span>{th(n, 24, 30, 9)}{n}</div></td><td style="color:var(--mute)">{TPL[n][0]}</td>{"".join(tds)}<td style="color:var(--mute);text-align:right">{r}</td></tr>')
    matrix = f'''<table class="mx"><tr><th>Template</th><th>Category</th><th>10s</th><th>20s</th><th>30s</th><th>60s</th><th style="text-align:right">Renders · 30d</th></tr>{"".join(trs)}</table>
<div class="bulk"><b>2 selected</b><span style="color:#BFA9C3">Set</span><span class="inp">30s</span><span style="color:#BFA9C3">to</span><span class="inp">3 credits</span><span style="color:#BFA9C3">= ₹83 · $1.17</span><span class="btn pri" style="margin-left:auto">Apply to 2</span></div>'''

    left = f'''<div style="display:flex;flex-direction:column;gap:14px;min-width:0">
<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><h3>Credit packs</h3><div class="sub">What users buy with real money through Razorpay. Drag to reorder.</div></div><span class="chip ok">{ic("globe", 12)}USD checkout on</span></div>{packs}</div>
<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><h3>Template prices <span style="font-family:'IBM Plex Sans';font-weight:500;font-size:12px;color:var(--mute)">· credits per video length</span></h3></div><div style="display:flex;gap:6px"><span class="chip on">All 48</span><span class="chip">Wedding</span><span class="chip">Engagement</span><span class="chip">Birthday</span></div></div>{matrix}</div></div>'''

    right = f'''<div style="display:flex;flex-direction:column;gap:14px">
<div class="card"><h3>AI video prices</h3><div class="sub">Charged in credits. Changes apply to the next video.</div>
<div style="margin-top:6px"><div class="gv"><span>Free quick videos / user</span><span class="cell">2</span></div><div class="gv"><span>Quick video after that</span><span class="cell">1 cr</span></div><div class="gv"><span>Unlock quick video</span><span class="cell">1 cr</span></div><div class="gv"><span>Full AI video</span><span class="cell">4 cr</span></div></div>
<div class="lbl" style="margin-top:10px;display:flex;justify-content:space-between"><span>AI budget · December</span><span style="color:var(--ink)">$41 / $100</span></div><div class="meter"><i style="width:41%"></i></div></div>
<div class="prev"><div class="lbl">{ic("eye", 12)} What users see at checkout</div><div class="box"><div style="display:flex;gap:10px;align-items:center">{th("Marigold", 34, 44, 11)}<div><b style="font-size:13px">Marigold · 30 seconds</b><div style="font-size:12px;color:var(--mute)">3 credits · you have 1</div></div></div>
<div style="margin-top:10px;border-radius:10px;padding:9px 12px;background:var(--grad);color:#fff;font-size:12.5px;font-weight:600;display:flex;justify-content:space-between"><span>Buy Popular · 18 credits</span><span>₹499</span></div></div></div></div>'''

    pg = f'''<div class="pg"><div class="ph"><div><h2>Pricing &amp; credits</h2><p>Every price a user can see: packs, template lengths and AI videos.</p></div>
<div style="margin-left:auto;display:flex;gap:8px;align-items:center"><span class="seg"><span>₹ INR</span><span>$ USD</span><span class="on">Both</span></span><span class="btn">{ic("clock", 14)}Change history</span></div></div>
<div class="kpis">{k}</div><div class="cols">{left}{right}</div></div>'''
    desk = browser("invitavideos.com/admin/pricing", side + f'<div class="main">{topbar(["Revenue", "Pricing &amp; credits"])}{pg}</div>')

    tab = lambda icon, label, on=False: f'<div class="{"on" if on else ""}">{ic(icon)}{label}</div>'
    mrows = "".join(f'<div class="mrow">{th(n, 30, 38, 10)}<b>{n}</b><div class="mini"><span>20s {c[1]}</span><span>30s {c[2]}</span></div></div>' for n, _, c, _ in rows[:4])
    m = f'''<div class="mtop"><h2>Pricing</h2><span class="seg" style="margin-left:auto"><span class="on">₹</span><span>$</span></span></div>
<div class="mscroll"><div class="lbl">Credit packs</div>
<div class="pk"><h4>Starter <span class="tog on"></span></h4><div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px"><div class="cr" style="margin:0">5 <span>credits</span></div><b>₹199</b></div></div>
<div class="pk best"><span class="rib">MOST BOUGHT</span><h4>Popular <span class="tog on"></span></h4><div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px"><div class="cr" style="margin:0">15 <span>+3 bonus</span></div><b>₹499</b></div></div>
<div class="lbl" style="margin-top:4px;display:flex;justify-content:space-between"><span>Template prices</span><span style="color:var(--mag)">Edit all</span></div>
<div class="card" style="padding:2px 12px">{mrows}</div></div>
<div class="tabbar">{tab("home", "Home")}{tab("layers", "Templates")}{tab("tag", "Pricing", True)}{tab("film", "Renders")}{tab("menu", "More")}</div>'''
    ph = phone(m)

    body = head(
        "Concept B · Pricing Hub",
        "Every price in one place, in ₹ and $",
        "Credit packs, per-template credit prices and AI video prices sit on one page today split across Template settings, Credit packs and AI videos. Each credit price shows what the user actually pays.",
        ["Light sidebar · mobile bottom bar", "<b>Bulk edit</b> template prices", "Checkout preview"],
    )
    body += f'<div class="stage">{desk}<div class="col">{ph}<div class="cap"><b>Mobile: bottom tab bar</b>The 4 most-used sections stay one tap away; the rest live under More.</div></div></div>'
    body += foot([
        ("All prices together", "Packs, template lengths and AI videos on one page, with revenue and USD share at the top so you see the effect of a change."),
        ("A price grid you can edit", "Every template × length in one table. Select several rows and set a price at once, instead of opening each template."),
        ("See it like a user", "A live checkout preview shows the exact price, credits and pack suggestion a user will get before you save."),
    ])
    return page("Admin concept B", CSS_B, body)


# ---------------------------------------------------------------- Concept C
CSS_C = """
.browser.dk{background:#120818;border-color:#2A1430}
.browser.dk .chrome{background:#1C0E22}
.browser.dk .chrome .url{background:#2A1530;color:#A890AB}
.dkmain{flex:1;display:flex;flex-direction:column;min-width:0;background:radial-gradient(900px 420px at 85% -10%,rgba(200,10,118,.28),transparent 60%),radial-gradient(700px 400px at 10% 110%,rgba(96,18,168,.30),transparent 60%),#120818;color:#F3E8F5;position:relative}
.side.dk{background:rgba(255,255,255,.03);border-right:1px solid rgba(255,255,255,.07)}
.top.dk{background:transparent;border-color:rgba(255,255,255,.07)}
.top.dk .crumb{color:#A890AB}.top.dk .crumb b{color:#fff}
.top.dk .search{background:rgba(255,255,255,.06);border-color:rgba(242,93,174,.6);color:#fff;box-shadow:0 0 0 3px rgba(200,10,118,.2)}
.top.dk .kbd{background:transparent;border-color:rgba(255,255,255,.15);color:#A890AB}
.top.dk .iconbtn{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1);color:#D5C3D8}
.top.dk .iconbtn .dot{border-color:#120818}
.top.dk .env{background:rgba(18,160,111,.15);color:#7FE0B6}
.g{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px 16px;backdrop-filter:blur(10px)}
.g h3{font-size:16px;color:#fff}
.g .sub{font-size:11.5px;color:#A890AB;margin-top:2px}
.dash{flex:1;padding:18px 22px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:auto auto 1fr;gap:12px;overflow:hidden}
.k .lbl{color:#A890AB;font-size:10px}
.k b{display:block;font-family:'Cabinet Grotesk';font-size:26px;margin-top:4px;color:#fff;letter-spacing:-.02em}
.k small{font-size:11px;font-weight:600}
.k{position:relative;overflow:hidden}
.k svg.sp{position:absolute;right:12px;bottom:12px;width:90px;height:32px}
.up2{color:#6EE7B7}.dn{color:#FDA4AF}
.bars{display:flex;align-items:flex-end;gap:7px;height:150px;margin-top:14px;padding-bottom:4px;border-bottom:1px solid rgba(255,255,255,.08)}
.bars div{flex:1;display:flex;flex-direction:column-reverse;gap:2px}
.bars i{display:block;border-radius:4px 4px 2px 2px;background:linear-gradient(180deg,#F25DAE,#7A2BC2)}
.bars i.f{background:#FB7185;border-radius:2px}
.xl{display:flex;gap:7px;margin-top:6px}.xl span{flex:1;text-align:center;font-size:9.5px;color:#8F7793}
.leg{display:flex;gap:14px;font-size:11px;color:#A890AB}
.leg i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}
.ring{width:120px;height:120px;border-radius:50%;background:conic-gradient(#F25DAE 0 82%,#A855F7 82% 93%,#FB7185 93% 96.4%,rgba(255,255,255,.1) 96.4%);display:grid;place-items:center;margin:14px auto 8px}
.ring div{width:88px;height:88px;border-radius:50%;background:#1B0D22;display:grid;place-items:center;text-align:center}
.ring b{font-family:'Cabinet Grotesk';font-size:22px;color:#fff;display:block;line-height:1}
.ring small{font-size:10px;color:#A890AB}
.lr{display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#D5C3D8}
.q{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:12px}
.q:last-child{border:0}
.q b{color:#fff;font-weight:600;display:block;font-size:12.5px}
.q small{color:#8F7793;font-size:11px}
.pb{height:5px;border-radius:99px;background:rgba(255,255,255,.08);margin-top:5px;overflow:hidden}
.pb i{display:block;height:100%;background:linear-gradient(90deg,#A855F7,#F25DAE)}
.al{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border-radius:12px;font-size:12px;margin-top:8px;line-height:1.35}
.al b{display:block;color:#fff;font-size:12.5px}
.al span.a{margin-left:auto;font-weight:600;white-space:nowrap;color:#F9A8D4;font-size:11.5px;align-self:center}
.al.w{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.25);color:#FCD34D}
.al.r{background:rgba(251,113,133,.1);border:1px solid rgba(251,113,133,.25);color:#FDA4AF}
.al.o{background:rgba(110,231,183,.08);border:1px solid rgba(110,231,183,.2);color:#6EE7B7}
/* palette */
.pal{position:absolute;top:50px;left:514px;width:470px;background:#1E1026;border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 30px 70px rgba(0,0,0,.55);z-index:5;overflow:hidden;color:#E9DCEB}
.pal .qy{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px;color:#fff}
.pal .qy em{font-style:normal;width:1.5px;height:16px;background:#F25DAE;display:inline-block;margin-left:-8px}
.pal .gh{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#8F7793;font-weight:600;padding:10px 14px 4px}
.pal .it{display:flex;align-items:center;gap:10px;padding:8px 14px;font-size:13px}
.pal .it small{color:#8F7793;font-size:11.5px}
.pal .it.on{background:rgba(200,10,118,.22);box-shadow:inset 2px 0 0 #F25DAE}
.pal .it .k2{margin-left:auto;font-size:10.5px;color:#A890AB;border:1px solid rgba(255,255,255,.14);border-radius:5px;padding:0 5px}
.pal .ico{width:26px;height:26px;border-radius:8px;background:rgba(255,255,255,.07);display:grid;place-items:center;color:#F9A8D4;flex:none}
.pal .ft{display:flex;gap:14px;padding:8px 14px;border-top:1px solid rgba(255,255,255,.08);font-size:11px;color:#8F7793}
/* phone C */
.dkp{flex:1;display:flex;flex-direction:column;color:#F3E8F5;background:radial-gradient(400px 260px at 90% 0%,rgba(200,10,118,.35),transparent 60%),radial-gradient(300px 300px at 0% 100%,rgba(96,18,168,.35),transparent 60%);min-height:0}
.dkp .mtop{display:flex;align-items:center;gap:10px;padding:8px 18px 6px;color:#fff}
.dkp h2{font-size:22px;color:#fff}
.dkp .kg{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:6px 16px}
.dkp .g{padding:10px 12px;border-radius:14px}
.dkp .k b{font-size:21px}
.dkp .tabbar{background:rgba(18,8,24,.85);border-color:rgba(255,255,255,.08)}
.dkp .tabbar div{color:#8F7793}.dkp .tabbar div.on{color:#F25DAE}
.fab{width:48px;height:48px;border-radius:50%;background:var(--grad);display:grid;place-items:center;color:#fff;margin-top:-26px;box-shadow:0 10px 24px rgba(200,10,118,.45)}
"""


def concept_c():
    side = sidebar("Dashboard").replace('class="side"', 'class="side dk"')
    kp = [
        ("Videos made · today", "1,148", "▲ 18% vs yesterday", "up2", [5, 6, 5, 7, 8, 7, 9, 10, 9, 12]),
        ("Revenue · today", "₹14,860", "▲ ₹2.1k", "up2", [4, 5, 7, 6, 6, 8, 7, 9, 10, 11]),
        ("New users · today", "312", "▲ 6%", "up2", [6, 5, 6, 7, 6, 8, 7, 8, 8, 9]),
        ("Failed renders · 24h", "4", "▼ from 11", "dn", [9, 11, 8, 10, 7, 6, 7, 5, 6, 4]),
    ]
    k = "".join(f'<div class="g k"><div class="lbl">{a}</div><b>{b}</b><small class="{cl}">{c}</small>{spark(p, "#F25DAE")}</div>' for a, b, c, cl, p in kp)

    data = [(62, 2), (70, 3), (58, 1), (80, 4), (92, 2), (110, 3), (96, 1), (84, 2), (102, 5), (118, 2), (124, 3), (108, 1), (132, 2), (140, 1)]
    bars = "".join(f'<div><i style="height:{d * 0.9}px"></i><i class="f" style="height:{f * 1.6}px"></i></div>' for d, f in data)
    days = "".join(f"<span>{d}</span>" for d in ["21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "1", "2", "3", "4"])
    chart = f'''<div class="g" style="grid-column:1/3"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h3>Videos made</h3><div class="sub">Last 14 days · 13,920 videos</div></div><div class="leg"><span><i style="background:#F25DAE"></i>Done</span><span><i style="background:#FB7185"></i>Failed</span></div></div><div class="bars">{bars}</div><div class="xl">{days}</div></div>'''
    health = f'''<div class="g"><h3>Render health</h3><div class="sub">Last 24 hours</div><div class="ring"><div><span><b>96.4%</b><small>success</small></span></div></div>
<div class="lr"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:#F25DAE;margin-right:6px"></i>Done</span><b>1,104</b></div><div class="lr"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:#A855F7;margin-right:6px"></i>Queued / rendering</span><b>40</b></div><div class="lr"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:#FB7185;margin-right:6px"></i>Failed</span><b>4</b></div></div>'''
    queue = f'''<div class="g"><div style="display:flex;justify-content:space-between"><h3>Live queue</h3><span class="chip" style="background:rgba(110,231,183,.12);border-color:rgba(110,231,183,.3);color:#6EE7B7">● 3 rendering</span></div>
<div class="q">{th("Marigold", 28, 36, 10)}<div style="flex:1"><b>Marigold · 30s</b><small>user 8f21… · 0:41 left</small><div class="pb"><i style="width:72%"></i></div></div></div>
<div class="q">{th("Midnight", 28, 36, 10)}<div style="flex:1"><b>Midnight · 20s</b><small>user c09a… · 1:05 left</small><div class="pb"><i style="width:48%"></i></div></div></div>
<div class="q">{th("Confetti Pop", 28, 36, 10)}<div style="flex:1"><b>Confetti Pop · 10s</b><small>user 77de… · 1:30 left</small><div class="pb"><i style="width:18%"></i></div></div></div></div>'''
    top = "".join(f'<div class="q">{th(n, 28, 36, 10)}<div style="flex:1"><b>{n}</b><small>{r} renders</small></div><b style="display:inline">{v}</b></div>' for n, r, v in [("Marigold", "212", "₹18.4k"), ("Midnight", "164", "₹13.1k"), ("Emerald Nikah", "98", "₹9.6k"), ("Engagement Glow", "121", "₹7.2k"), ("Golden Hour", "77", "₹5.9k")])
    topc = f'<div class="g" style="grid-column:1/3"><div style="display:flex;justify-content:space-between"><div><h3>Top templates</h3><div class="sub">By revenue · last 7 days</div></div><span style="font-size:12px;color:#F9A8D4;font-weight:600">All templates →</span></div>{top}</div>'
    alerts = f'''<div class="g" style="grid-column:3/5"><h3>Needs attention</h3><div class="sub">Each alert links straight to the fix.</div>
<div class="al w">{ic("spark", 16)}<div><b>AI budget at 82%</b>$82 of $100 used, 17 days left in December.</div><span class="a">Raise budget →</span></div>
<div class="al r">{ic("alert", 16)}<div><b>4 renders failed in 24h</b>All on Emerald Nikah 30s: Chromium timed out.</div><span class="a">Open logs →</span></div>
<div class="al o">{ic("check", 16)}<div><b>Payments healthy</b>Razorpay webhook OK · last payment 3 min ago.</div><span class="a">Pricing →</span></div></div>'''

    pal = f'''<div class="pal">
<div class="gh">Pages</div>
<div class="it on"><span class="ico">{ic("tag", 14)}</span><div>Pricing &amp; credits<br><small>Revenue · packs, template prices, AI prices</small></div><span class="k2">↵</span></div>
<div class="it"><span class="ico">{ic("layers", 14)}</span><div>Marigold → Limits &amp; pricing<br><small>Template · Wedding</small></div></div>
<div class="gh">Actions</div>
<div class="it"><span class="ico">{ic("globe", 14)}</span><div>Turn USD checkout off<br><small>Currently on · affects all packs</small></div></div>
<div class="it"><span class="ico">{ic("plus", 14)}</span><div>Add a credit pack</div><span class="k2">⌘N</span></div>
<div class="ft"><span>↑↓ move</span><span>↵ open</span><span>Tab: search users &amp; renders</span></div></div>'''

    topb = topbar(["Overview", "Dashboard"]).replace('class="top"', 'class="top dk"').replace("Search templates, users, settings…", '<span style="color:#fff">pric</span><i style="width:1.5px;height:15px;background:#F25DAE;margin-left:-6px"></i>').replace(">⌘K<", ">esc<")
    main = f'''<div class="dkmain">{topb}<div class="dash">{k}{chart}{health}{queue}{topc}{alerts}</div>{pal}</div>'''
    desk = browser("invitavideos.com/admin", side + main).replace('class="browser"', 'class="browser dk"')

    tab = lambda icon, label, on=False: f'<div class="{"on" if on else ""}">{ic(icon)}{label}</div>'
    m = f'''<div class="dkp"><div class="mtop">{ic("menu", 22)}<h2>Today</h2><span style="margin-left:auto" class="av">IV</span></div>
<div class="kg">{"".join(f'<div class="g k"><div class="lbl">{a.split(" ·")[0]}</div><b>{b}</b><small class="{cl}">{c}</small></div>' for a, b, c, cl, _ in kp)}</div>
<div style="padding:4px 16px"><div class="g"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="font-size:14px">Videos made</h3><span style="font-size:10.5px;color:#A890AB">14 days</span></div><div class="bars" style="height:70px;gap:4px">{"".join(f'<div><i style="height:{d * 0.42}px"></i></div>' for d, _ in data)}</div></div></div>
<div style="padding:8px 16px 0"><div class="al w" style="margin:0">{ic("spark", 15)}<div><b>AI budget at 82%</b>17 days left.</div><span class="a">Fix →</span></div>
<div class="al r" style="margin-top:6px">{ic("alert", 15)}<div><b>4 failed renders</b>Emerald Nikah 30s</div><span class="a">Logs →</span></div></div>
<div class="tabbar">{tab("home", "Home", True)}{tab("layers", "Templates")}<div><span class="fab">{ic("search", 20)}</span></div>{tab("film", "Renders")}{tab("menu", "More")}</div></div>'''
    ph = phone(m, dark=True)

    body = head(
        "Concept C · Command Center",
        "A dark dashboard you can search with ⌘K",
        "Open the portal to today's numbers, render health and the things that need you. Press ⌘K (or the search button on mobile) to jump to any template, price or setting, or run an action directly.",
        ["Dark mode · glass cards", "<b>⌘K</b> search &amp; actions", "Alerts that link to the fix"],
    )
    body += f'<div class="stage">{desk}<div class="col">{ph}<div class="cap"><b>Mobile: today at a glance</b>The centre button opens the same search, so nothing is more than two taps away.</div></div></div>'
    body += foot([
        ("Find anything fast", "⌘K searches pages, templates, users and renders, and runs actions like adding a pack or switching USD checkout."),
        ("Health on one screen", "Videos made, revenue, failures, AI budget and payments together, instead of across the Dashboard, Renders, Error logs and AI tabs."),
        ("Optional dark theme", "Same menu and layout as Concepts A and B, so it can be a theme switch rather than a separate design."),
    ])
    return page("Admin concept C", CSS_C, body)


if __name__ == "__main__":
    for name, fn in [("concept-a-template-studio", concept_a), ("concept-b-pricing-hub", concept_b), ("concept-c-command-center", concept_c)]:
        (OUT / f"{name}.html").write_text(fn(), encoding="utf-8")
        print("wrote", name + ".html")
