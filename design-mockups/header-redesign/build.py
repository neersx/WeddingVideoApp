"""Signed-in header mockups. python3 build.py && ./render.sh"""
from pathlib import Path
OUT = Path(__file__).parent
LOGO = "../../frontend/public/images/ivlogo-header.webp"
CSS = """
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Cabinet+Grotesk:wght@800&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body{width:1400px;background:#F6EEF3;font-family:'IBM Plex Sans',sans-serif;color:#32113A;padding:40px 50px;-webkit-font-smoothing:antialiased}
h1{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:40px;letter-spacing:-.02em}
.sub{font-size:17px;color:#7A6478;margin:6px 0 26px;max-width:900px;line-height:1.45}
.opt{margin-bottom:34px}
.tag{font-size:12.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:#C80A76;margin-bottom:6px}
.why{font-size:15px;color:#4d3a4c;margin:8px 0 12px;max-width:1000px;line-height:1.5}
.frame{width:1260px;background:#FFFDF9;border-radius:14px;box-shadow:0 20px 50px rgba(50,17,58,.14);border:1px solid #E3CFDB;position:relative}
.hd{display:flex;align-items:center;gap:12px;padding:10px 40px;height:72px;border-bottom:1px solid rgba(0,0,0,.05)}
.hd img{height:48px}
.nav{display:flex;gap:2px;margin-left:auto}
.nav a{font-size:14px;font-weight:500;color:#5B4559;padding:8px 12px;border-radius:99px}
.nav a.on{background:#F3E8F5;color:#6B145E}
.chip{display:inline-flex;align-items:center;gap:6px;border:1px solid #F2D9A0;background:#FFF8E6;color:#7A4B00;font-weight:700;font-size:14px;border-radius:99px;padding:9px 14px}
.chip small{font-weight:600;font-size:14px}
.av{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#6012A8,#C80A76);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px}
.acct{display:inline-flex;align-items:center;gap:8px;border:1px solid #EBD3E0;background:#fff;border-radius:99px;padding:4px 10px 4px 4px;font-size:13px;font-weight:600}
.cv{display:inline-flex;align-items:center;gap:7px;background:#32113A;color:#fff;font-weight:600;font-size:14px;border-radius:99px;padding:11px 17px}
.menu{position:absolute;right:150px;top:66px;width:250px;background:#fff;border:1px solid #ECD5E2;border-radius:18px;box-shadow:0 22px 50px rgba(50,17,58,.2);padding:8px;z-index:5}
.menu .who{padding:10px 12px 12px;border-bottom:1px solid #F3E6EE;margin-bottom:6px}
.menu .who b{display:block;font-size:14px}.menu .who span{font-size:12px;color:#7A6478}
.menu .bal{display:flex;justify-content:space-between;align-items:center;background:#FFF8E6;border-radius:12px;padding:10px 12px;margin:0 0 6px;font-size:13px;color:#7A4B00}
.menu .bal b{font-size:18px}.menu .bal a{font-weight:700;color:#85155F;font-size:12.5px}
.menu .it{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;font-size:14px;font-weight:500;color:#3E2B3C}
.menu .it:hover,.menu .it.h{background:#FFF0F7}
.menu hr{border:0;border-top:1px solid #F3E6EE;margin:6px 0}
.ph{width:340px;border-radius:34px;background:#1d1020;padding:8px;box-shadow:0 24px 50px rgba(50,17,58,.22)}
.sc{background:#FFFDF9;border-radius:27px;overflow:hidden;height:420px;position:relative}
.mh{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(0,0,0,.05)}
.mh img{height:32px}
.hamb{width:38px;height:38px;border:1px solid #EBD3E0;border-radius:50%;display:grid;place-items:center;background:#fff;font-size:16px}
svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
"""
GIFT='<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13"/><path d="M12 8S10.5 3 7.5 3.5 7 8 12 8zM12 8s1.5-5 4.5-4.5S17 8 12 8z"/></svg>'
ARW='<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
CHEV='<svg viewBox="0 0 24 24" style="width:14px;height:14px"><path d="m6 9 6 6 6-6"/></svg>'
def ic(p): return f'<svg viewBox="0 0 24 24">{p}</svg>'
DL=ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'); OR=ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'); OUT_=ic('<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>')
BASE='<a class="on">Home</a><a>Templates</a><a>Pricing</a><a>About</a><a>Contact</a>'
def board():
    a=f'''<div class="opt"><div class="tag">Option A · Recommended</div>
<div class="why"><b>Account menu holds the personal links.</b> “My Downloads” and “My Orders” move out of the top bar into a dropdown, so the main nav is the same five links for everyone. The account button shows the name, and the menu shows the balance, a Buy credits link and Sign out.</div>
<div class="frame"><div class="hd"><img src="{LOGO}"><div class="nav">{BASE}</div>
<span class="chip">{GIFT}100 <small>credits</small></span>
<span class="acct"><span class="av">N</span>Neers {CHEV}</span><span class="cv">Create Video {ARW}</span></div>
<div class="menu"><div class="who"><b>Neers</b><span>thedreamwedds@gmail.com</span></div>
<div class="bal"><span>Available<br><b>100 credits</b></span><a>Buy more</a></div>
<div class="it h">{DL}My Downloads</div><div class="it">{OR}My Orders</div><hr><div class="it">{OUT_}Sign out</div></div>
<div style="height:250px"></div></div></div>'''
    b=f'''<div class="opt"><div class="tag">Option B</div>
<div class="why"><b>One combined account pill.</b> Avatar, name and balance in a single control, so the header has one fewer element. Same dropdown as A. Cleaner, but the balance is less eye-catching.</div>
<div class="frame"><div class="hd"><img src="{LOGO}"><div class="nav">{BASE}</div>
<span class="acct" style="padding:4px 12px 4px 4px;gap:10px"><span class="av">N</span><span style="line-height:1.15">Neers<br><span style="color:#7A4B00;font-size:12px">{GIFT.replace('<svg','<svg style="width:12px;height:12px;vertical-align:-2px"')} 100 credits</span></span>{CHEV}</span><span class="cv">Create Video {ARW}</span></div></div></div>'''
    mob=lambda inner:f'<div class="ph"><div class="sc"><div class="mh"><img src="{LOGO}"><span style="margin-left:auto" class="chip">{GIFT}100</span><span class="av" style="width:36px;height:36px">N</span><span class="hamb">☰</span></div>{inner}</div></div>'
    menu='''<div style="position:absolute;right:10px;top:62px;width:240px;background:#fff;border:1px solid #ECD5E2;border-radius:18px;box-shadow:0 22px 50px rgba(50,17,58,.2);padding:8px"><div class="menu" style="position:static;width:auto;border:0;box-shadow:none;padding:0"><div class="who"><b>Neers</b><span>thedreamwedds@gmail.com</span></div><div class="bal"><span>Available<br><b>100 credits</b></span><a>Buy more</a></div><div class="it">'''+DL+'''My Downloads</div><div class="it">'''+OR+'''My Orders</div><hr><div class="it">'''+OUT_+'''Sign out</div></div></div>'''
    c=f'''<div class="opt"><div class="tag">Phone, for Option A</div>
<div class="why">Logo, credits, avatar and menu button fit on one row. Tapping the avatar opens the same account menu; the “Create” button sits in the page itself (the hero already has one).</div>
<div style="display:flex;gap:30px">{mob('')}{mob(menu)}</div></div>'''
    return a+b+c
html=f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><h1>Signed-in header</h1><div class="sub">The current header has seven links plus credits, account and Create Video, so it wraps at normal laptop widths. These options keep one row.</div>{board()}</body></html>'
(OUT/'header-options.html').write_text(html)
