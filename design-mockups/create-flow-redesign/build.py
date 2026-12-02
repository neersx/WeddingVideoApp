"""Generates the three create-flow concept boards as HTML (rendered to PNG with headless Chrome).

    python3 build.py            # writes concept-*.html next to this file
    ./render.sh                 # screenshots them to PNG

Everything is drawn with CSS/SVG so the boards stay editable; photos are
placeholders for the designed default backgrounds the real flow would use.
"""
from pathlib import Path

OUT = Path(__file__).parent

CSS = """
@font-face{font-family:'Cabinet Grotesk',sans-serif;src:url('https://cdn.fontshare.com/wf/CKQBK2QBTCDREE7L3MXZ3PPW7LDNJCWU/OTOY7FQFSFOJVZKJWKO2EHUJLOGBDN4Q/4CO2ETY7NITKLUDKMYJ75RHJSPHOJ7XT.woff2') format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'Cabinet Grotesk',sans-serif;src:url('https://cdn.fontshare.com/wf/XMXWOHABYLQDJ42L65EFRYNVRY37HQCB/B2O4O6V3JMFM2WDCYQI3A47L5U4THDUL/WN5274VQ3AUBDFP74GB4EC4XYJ3EKVNE.woff2') format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:'Cabinet Grotesk',sans-serif;src:url('https://cdn.fontshare.com/wf/ZX6AQLSFYVDPN2URWO2MQFGTYYOHIS64/TPYPKOYWFQVNJHLLRXD4KFYX4LUOUW4Z/6QH2ALVTTK7IRVO5MYOQQ3OZNXW5SSS3.woff2') format('woff2');font-weight:800;font-display:swap}
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap');
:root{--ink:#32113A;--mag:#C80A76;--vio:#6012A8;--ora:#E66B24;--gold:#F4B93E;--bg:#FFFDF9;--tint:#FFF6FB;--line:#ECD5E2;--mute:#7A6478;--grad:linear-gradient(90deg,#6012A8,#C80A76 55%,#E66B24)}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1800px;background:#F6EEF3;font-family:'IBM Plex Sans',sans-serif;color:var(--ink);padding:44px 56px 40px}
h1,h2,h3,.hd{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;letter-spacing:-.02em}
.board-head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:30px}
.board-head .tag{font-size:13px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:var(--mag)}
.board-head h1{font-size:46px;line-height:1.05;margin-top:6px}
.board-head p{font-size:18px;color:var(--mute);margin-top:8px;max-width:760px;line-height:1.45}
.pills{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;max-width:520px}
.pill{background:#fff;border:1px solid var(--line);border-radius:99px;padding:8px 16px;font-size:14px;font-weight:500}
.pill b{color:var(--mag)}
.row{display:flex;gap:34px;justify-content:center;align-items:flex-start}
.cap{margin-top:18px;text-align:center;font-size:15px;line-height:1.4;color:var(--mute);max-width:310px}
.cap b{display:block;font-family:'Cabinet Grotesk',sans-serif;font-size:19px;color:var(--ink);margin-bottom:3px}
.col{display:flex;flex-direction:column;align-items:center}
.foot{margin-top:34px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.foot div{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px 22px;font-size:15px;line-height:1.5;color:#4d3a4c}
.foot b{display:block;font-family:'Cabinet Grotesk',sans-serif;font-size:18px;color:var(--ink);margin-bottom:4px}
/* phone */
.phone{width:310px;height:640px;border-radius:44px;background:#1d1020;padding:9px;box-shadow:0 30px 60px rgba(50,17,58,.22)}
.screen{width:100%;height:100%;border-radius:36px;background:var(--bg);overflow:hidden;display:flex;flex-direction:column;position:relative}
.status{display:flex;justify-content:space-between;padding:14px 24px 4px;font-size:12px;font-weight:600}
.appbar{display:flex;align-items:center;justify-content:space-between;padding:6px 20px 8px}
.appbar .logo{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:15px;color:var(--ink)}
.appbar .logo i{font-style:normal;color:var(--mag)}
.back{width:30px;height:30px;border-radius:50%;border:1px solid var(--line);display:grid;place-items:center;font-size:14px;background:#fff}
.steps{display:flex;gap:6px;padding:0 20px}
.steps i{flex:1;height:5px;border-radius:9px;background:#EBD3E0}
.steps i.on{background:var(--grad)}
.stepno{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:600;color:var(--mag);padding:14px 20px 0}
.q{font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:25px;line-height:1.08;letter-spacing:-.02em;padding:6px 20px 0}
.sub{font-size:13px;color:var(--mute);padding:6px 20px 0;line-height:1.4}
.body{padding:14px 20px 0;display:flex;flex-direction:column;gap:10px;flex:1;min-height:0}
.cta{margin:auto 20px 22px;display:block;text-align:center;border-radius:99px;padding:14px;font-weight:600;font-size:15px;color:#fff;background:var(--grad);box-shadow:0 12px 26px rgba(138,20,104,.24)}
.cta.ghost{background:none;color:var(--ink);box-shadow:none;padding:6px;margin-bottom:12px;font-weight:500;font-size:13px}
.ctas{margin-top:auto}
.field{background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:9px 14px}
.field label{display:block;font-size:10px;letter-spacing:.1em;text-transform:uppercase;font-weight:600;color:var(--mute)}
.field span{display:block;font-size:16px;font-weight:500;margin-top:1px}
.field.focus{border-color:var(--mag);box-shadow:0 0 0 3px rgba(200,10,118,.1)}
.opt{font-size:10px;font-weight:600;color:var(--mute);background:#F3E8F0;border-radius:99px;padding:2px 8px;margin-left:6px;letter-spacing:.04em;text-transform:none;vertical-align:1px}
.ev{display:flex;gap:14px;align-items:center;background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:10px;position:relative}
.ev.sel{border-color:var(--mag);box-shadow:0 0 0 3px rgba(200,10,118,.1)}
.ev .th{width:64px;height:84px;border-radius:12px;flex:none;position:relative;overflow:hidden}
.ev h3{font-size:18px}
.ev p{font-size:12px;color:var(--mute);margin-top:2px;line-height:1.35}
.tick{position:absolute;right:12px;top:12px;width:22px;height:22px;border-radius:50%;background:var(--mag);color:#fff;font-size:13px;display:grid;place-items:center}
.drop{border:2px dashed #D9A9C6;border-radius:18px;background:var(--tint);padding:18px 12px;text-align:center}
.drop .ic{width:42px;height:42px;border-radius:50%;background:#fff;display:grid;place-items:center;margin:0 auto 6px;font-size:20px;box-shadow:0 4px 12px rgba(138,20,104,.12)}
.drop b{font-size:14px;display:block}.drop small{font-size:11px;color:var(--mute)}
.or{display:flex;align-items:center;gap:10px;font-size:11px;color:var(--mute);text-transform:uppercase;letter-spacing:.1em}
.or:before,.or:after{content:"";flex:1;height:1px;background:var(--line)}
.bgs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.bgs div{aspect-ratio:3/4;border-radius:12px;position:relative;overflow:hidden;border:2px solid transparent}
.bgs div.sel{border-color:var(--mag)}
.bgs span{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:10px;font-weight:600;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.5)}
.chip{display:inline-flex;align-items:center;gap:6px;border-radius:99px;border:1.5px solid var(--line);background:#fff;padding:7px 12px;font-size:12px;font-weight:500}
.chip.sel{border-color:var(--mag);background:#FFF0F7;color:#8D1B63}
.chip em{font-style:normal;color:var(--mag);font-weight:600}
.opts{display:flex;flex-direction:column;gap:7px}
.optrow{display:flex;justify-content:space-between;align-items:center;background:#fff;border:1px solid var(--line);border-radius:14px;padding:9px 12px;font-size:12.5px}
.optrow small{display:block;color:var(--mute);font-size:10px;letter-spacing:.08em;text-transform:uppercase;font-weight:600}
.optrow a{color:var(--mag);font-weight:600;font-size:12px}
/* art */
.art{position:relative;overflow:hidden;color:#fff}
.art svg.bg{position:absolute;inset:0;width:100%;height:100%}
.art .txt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:'Cormorant Garamond',serif;padding:8%}
.art .txt small{font-family:'IBM Plex Sans';font-size:.19em;letter-spacing:.22em;text-transform:uppercase;opacity:.85}
.art .txt b{font-weight:600;font-size:1em;line-height:1.05;margin:.18em 0}
.art .txt em{font-size:.5em;opacity:.9}
.play{position:absolute;left:50%;bottom:7%;width:2.3em;height:2.3em;margin-left:-1.15em;border-radius:50%;background:rgba(255,255,255,.92);display:grid;place-items:center;color:var(--ink);font-size:.62em;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.badge{position:absolute;top:10px;left:10px;font-size:10px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;background:rgba(0,0,0,.45);color:#fff;border-radius:99px;padding:4px 10px;backdrop-filter:blur(6px)}
"""

SVG = {
    "wedding": """<svg class="bg" viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="w{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8DFB6"/><stop offset="1" stop-color="#E8924A"/></linearGradient></defs><rect width="180" height="320" fill="url(#w{u})"/><path d="M26 320V140a64 64 0 0 1 128 0V320" fill="none" stroke="#B9862B" stroke-width="1.6" opacity=".7"/><path d="M38 320V146a52 52 0 0 1 104 0V320" fill="none" stroke="#B9862B" stroke-width=".8" opacity=".5"/><g fill="#D9541E"><circle cx="18" cy="22" r="11"/><circle cx="36" cy="12" r="9"/><circle cx="10" cy="44" r="8"/><circle cx="162" cy="26" r="11"/><circle cx="146" cy="12" r="8"/><circle cx="172" cy="48" r="8"/><circle cx="24" cy="300" r="10"/><circle cx="158" cy="296" r="11"/></g><g fill="#F4B93E"><circle cx="30" cy="30" r="7"/><circle cx="152" cy="36" r="7"/><circle cx="14" cy="296" r="6"/><circle cx="170" cy="304" r="6"/><circle cx="48" cy="306" r="5"/></g><g fill="#fff" opacity=".7"><ellipse cx="70" cy="60" rx="3" ry="5" transform="rotate(30 70 60)"/><ellipse cx="116" cy="84" rx="3" ry="5" transform="rotate(-25 116 84)"/><ellipse cx="60" cy="250" rx="3" ry="5" transform="rotate(20 60 250)"/><ellipse cx="124" cy="262" rx="3" ry="5" transform="rotate(-30 124 262)"/></g></svg>""",
    "engagement": """<svg class="bg" viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="e{u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#150D1F"/><stop offset="1" stop-color="#6D3B63"/></linearGradient><filter id="b{u}"><feGaussianBlur stdDeviation="5"/></filter></defs><rect width="180" height="320" fill="url(#e{u})"/><g filter="url(#b{u})" fill="#E7C694"><circle cx="30" cy="60" r="16" opacity=".4"/><circle cx="150" cy="40" r="22" opacity=".3"/><circle cx="140" cy="250" r="26" opacity=".25"/><circle cx="26" cy="270" r="18" opacity=".35"/><circle cx="96" cy="30" r="10" opacity=".35"/></g><g fill="none" stroke="#E7C694" stroke-width="2.2"><circle cx="78" cy="96" r="24"/><circle cx="102" cy="96" r="24"/></g><path d="M90 66l5 6-5 6-5-6z" fill="#fff" opacity=".9"/></svg>""",
    "birthday": """<svg class="bg" viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="b{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6FA5"/><stop offset="1" stop-color="#FFB347"/></linearGradient></defs><rect width="180" height="320" fill="url(#b{u})"/><g><ellipse cx="34" cy="62" rx="16" ry="20" fill="#7C4DFF"/><ellipse cx="146" cy="52" rx="15" ry="19" fill="#26C6DA"/><ellipse cx="124" cy="92" rx="13" ry="17" fill="#FFEB3B"/><path d="M34 82q-6 30 8 52M146 71q4 36-10 60M124 109q-4 24 4 40" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/></g><g><rect x="20" y="170" width="8" height="4" fill="#fff" transform="rotate(30 20 170)"/><rect x="150" y="180" width="8" height="4" fill="#7C4DFF" transform="rotate(-40 150 180)"/><rect x="60" y="260" width="8" height="4" fill="#FFEB3B" transform="rotate(60 60 260)"/><rect x="130" y="280" width="8" height="4" fill="#fff" transform="rotate(20 130 280)"/><rect x="30" y="290" width="8" height="4" fill="#26C6DA" transform="rotate(-20 30 290)"/><circle cx="160" cy="230" r="3" fill="#fff"/><circle cx="24" cy="226" r="3" fill="#FFEB3B"/><circle cx="96" cy="300" r="3" fill="#7C4DFF"/></g></svg>""",
}
_uid = [0]


def art(kind, w, h, big="Aisha &amp; Rohan", small="Together with their families", date="November 21, 2026", fs=None, extra=""):
    _uid[0] += 1
    svg = SVG[kind].replace("{u}", str(_uid[0]))
    fs = fs or round(w * 0.16)
    if kind == "birthday":
        small, date = "Let's celebrate", "Saturday, June 14"
    elif kind == "engagement":
        small = "She said yes"
    return f'<div class="art" style="width:{w}px;height:{h}px;font-size:{fs}px">{svg}<div class="txt"><small>{small}</small><b>{big}</b><em>{date}</em></div>{extra}</div>'


def thumb(kind, w=64, h=84):
    _uid[0] += 1
    return f'<div class="th art" style="width:{w}px;height:{h}px">{SVG[kind].replace("{u}", str(_uid[0]))}</div>'


def phone(inner, time="9:41"):
    return f'<div class="phone"><div class="screen"><div class="status"><span>{time}</span><span>● ▮▮▮</span></div>{inner}</div></div>'


def head(tag, title, pitch, pills):
    ps = "".join(f'<span class="pill">{p}</span>' for p in pills)
    return f'<div class="board-head"><div><div class="tag">{tag}</div><h1>{title}</h1><p>{pitch}</p></div><div class="pills">{ps}</div></div>'


def page(name, body):
    (OUT / f"{name}.html").write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{body}</body>')


def bar(step, total, back=True):
    dots = "".join(f'<i class="{"on" if i < step else ""}"></i>' for i in range(total))
    b = '<div class="back">‹</div>' if back else '<div style="width:30px"></div>'
    return f'<div class="appbar">{b}<div class="logo">Invita<i>Videos</i></div><div style="width:30px"></div></div><div class="steps">{dots}</div><div class="stepno">Step {step} of {total}</div>'


# ───────────────────────────── Concept A: one question per screen ─────────────────────────────
def concept_a():
    s1 = phone(bar(1, 3, back=False) + '<div class="q">What are you celebrating?</div><div class="sub">Pick one. We\'ll choose a beautiful look and music for you.</div><div class="body">'
               f'<div class="ev sel">{thumb("wedding")}<div><h3>Wedding</h3><p>Invitation, save the date, ceremony &amp; reception</p></div><div class="tick">✓</div></div>'
               f'<div class="ev">{thumb("engagement")}<div><h3>Engagement</h3><p>Announce the news, ring ceremony</p></div></div>'
               f'<div class="ev">{thumb("birthday")}<div><h3>Birthday</h3><p>Kids, milestones, surprise parties</p></div></div>'
               '<div class="ctas"><div class="cta">Continue</div></div></div>')
    s2 = phone(bar(2, 3) + '<div class="q">Tell us the basics</div><div class="sub">Just three things. You can fine-tune later.</div><div class="body">'
               '<div class="field"><label>Partner one</label><span>Aisha</span></div>'
               '<div class="field focus"><label>Partner two</label><span>Rohan |</span></div>'
               '<div class="field"><label>Wedding date</label><span>Nov 21, 2026 📅</span></div>'
               '<div class="field"><label>City <em class="opt">Optional</em></label><span style="color:#B7A4B4">Udaipur</span></div>'
               '<div class="ctas"><div class="cta">Continue</div></div></div>')
    s3 = phone(bar(3, 3) + '<div class="q">Add photos <em class="opt" style="font-size:11px;vertical-align:4px">Optional</em></div><div class="sub">Skip this and we\'ll use a designed background.</div><div class="body">'
               '<div class="drop"><div class="ic">🖼</div><b>Add your photos</b><small>Up to 6 · from your phone or gallery</small></div>'
               '<div class="or">or pick a background</div>'
               f'<div class="bgs"><div class="sel art">{SVG["wedding"].replace("{u}","91")}<span>Marigold</span></div><div class="art" style="background:linear-gradient(160deg,#FFF0F5,#E9B6C6)"><span style="color:#6F2946;text-shadow:none">Blush</span></div><div class="art" style="background:linear-gradient(160deg,#0B0B0F,#2B1B3D)"><span>Midnight</span></div></div>'
               '<div class="ctas"><div class="cta">See my video</div></div></div>')
    play = '<div class="play">▶</div>'
    s4 = phone(bar(3, 3) + '<div class="q">Looks great, Aisha &amp; Rohan!</div><div class="body" style="align-items:center;gap:8px;padding-top:8px">'
               f'<div style="border-radius:20px;overflow:hidden;box-shadow:0 18px 40px rgba(138,60,20,.3)">{art("wedding",164,248,fs=29,extra=play)}</div>'
               '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center"><span class="chip">🎨 Marigold <em>Change</em></span><span class="chip">♪ Romantic <em>Change</em></span></div>'
               '<div class="ctas" style="width:100%"><div class="cta" style="margin-bottom:6px">Create my video</div><div style="text-align:center;font-size:11px;color:var(--mute);margin-bottom:14px">Free · sign in with Google to save it</div></div></div>')
    s5 = phone('<div class="appbar"><div style="width:30px"></div><div class="logo">Invita<i>Videos</i></div><div style="width:30px"></div></div>'
               '<div class="q" style="text-align:center">Your video is ready 🎉</div><div class="body" style="align-items:center;gap:10px;padding-top:12px">'
               f'<div style="border-radius:18px;overflow:hidden;box-shadow:0 16px 36px rgba(138,60,20,.3)">{art("wedding",136,206,fs=24,extra=play)}</div>'
               '<div class="cta" style="width:100%;margin:6px 0 0">⬇ Download video</div>'
               '<div style="display:flex;gap:8px;width:100%"><span class="chip" style="flex:1;justify-content:center;padding:10px">WhatsApp</span><span class="chip" style="flex:1;justify-content:center;padding:10px">Instagram</span></div>'
               '<div style="font-size:13px;color:var(--mag);font-weight:600;margin-top:2px">Make another video</div></div>')
    caps = [("1 · Pick the event", "Three big choices. No template catalog."),
            ("2 · The basics", "Names, date, optional city. Nothing else."),
            ("3 · Photos are optional", "Skip, or pick a designed background."),
            ("4 · Preview &amp; create", "Look and music already chosen. Change only if you want."),
            ("5 · Download &amp; share", "Straight to WhatsApp or Instagram.")]
    cols = "".join(f'<div class="col">{p}<div class="cap"><b>{t}</b>{d}</div></div>' for p, (t, d) in zip([s1, s2, s3, s4, s5], caps))
    foot = ('<div class="foot"><div><b>3 screens before the video</b>Today: style → details → images → music, with a template catalog first.</div>'
            '<div><b>Defaults do the work</b>The best template and a matching song are chosen from the event. Music and look become optional "Change" links.</div>'
            '<div><b>Mobile-first</b>Most visitors arrive on phones. One question per screen, big tap targets, sign-in only at the final step.</div></div>')
    page("concept-a-guided-steps", head("Concept A", "One question at a time", "A guided, phone-first flow. Each screen asks one thing, shows progress, and always has an obvious next tap.",
                                          ["Best for <b>first-time</b> users", "Highest <b>completion</b> rate", "Smallest change to today's pages"]) + f'<div class="row">{cols}</div>' + foot)


# ───────────────────────────── Concept B: one page + live preview ─────────────────────────────
def concept_b():
    seg = ('<div style="display:flex;gap:10px">'
           '<div class="chip sel" style="padding:12px 22px;font-size:16px;border-radius:16px">💍&nbsp; Wedding</div>'
           '<div class="chip" style="padding:12px 22px;font-size:16px;border-radius:16px">💞&nbsp; Engagement</div>'
           '<div class="chip" style="padding:12px 22px;font-size:16px;border-radius:16px">🎂&nbsp; Birthday</div></div>')
    def sec(n, title, extra, inner):
        return f'<div style="padding:20px 0;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><div class="hd" style="font-size:19px"><span style="display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--grad);color:#fff;font-size:13px;margin-right:10px">{n}</span>{title}</div>{extra}</div>{inner}</div>'
    f = lambda l, v, c="": f'<div class="field {c}" style="flex:1"><label>{l}</label><span>{v}</span></div>'
    swatch = {
        "Marigold": SVG["wedding"].replace("{u}", "70"),
        "Midnight": None, "Royal Blush": None, "Emerald": None}
    flat = {"Midnight": "linear-gradient(160deg,#0B0B0F,#2B1B3D 70%,#7A5C9E)", "Royal Blush": "linear-gradient(160deg,#FFF8F1,#E9B6C6 60%,#6F2946)", "Emerald": "linear-gradient(160deg,#0D3028,#063F32 60%,#D6B56D)"}
    def look(i, n):
        inner = swatch[n] if swatch[n] else ""
        bg = f"background:{flat[n]};" if n in flat else ""
        return f'<div style="text-align:center"><div style="width:74px;height:104px;border-radius:12px;overflow:hidden;{bg}border:2.5px solid {"var(--mag)" if i==0 else "transparent"}" class="art">{inner}</div><div style="font-size:12px;margin-top:5px;font-weight:{600 if i==0 else 400}">{n}</div></div>'
    looks = "".join(look(i, n) for i, n in enumerate(["Marigold", "Midnight", "Royal Blush", "Emerald"]))
    left = (f'<div style="margin-bottom:16px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;color:var(--mag)">Create your video</div>'
            f'<div class="hd" style="font-size:34px;margin-bottom:16px;line-height:1.05">What are you celebrating?</div>{seg}<div style="height:18px"></div>'
            + sec(1, "The basics", '<span class="chip" style="background:#E8F7EE;border-color:#BFE6CE;color:#1B7A45">✓ Required</span>',
                  f'<div style="display:flex;gap:12px;margin-bottom:12px">{f("Partner one","Aisha")}{f("Partner two","Rohan")}</div><div style="display:flex;gap:12px">{f("Wedding date","Nov 21, 2026  📅")}{f(chr(67)+"ity <em class=opt>Optional</em>","Udaipur")}</div>')
            + sec(2, "Photos", '<span class="opt" style="font-size:12px;padding:4px 12px">Optional</span>',
                  '<div style="display:flex;gap:14px;align-items:center"><div class="drop" style="flex:1;padding:14px"><b style="font-size:15px">＋ Add photos</b><small>or drag them here</small></div><div style="flex:1;font-size:14px;line-height:1.45;color:var(--mute)"><b style="color:var(--ink)">No photos? No problem.</b><br>We\'ll use the designed background you pick below.</div></div>')
            + sec(3, "Look", '<span style="font-size:13px;color:var(--mag);font-weight:600">Auto-picked for weddings</span>', f'<div style="display:flex;gap:14px">{looks}</div>')
            + sec(4, "Music", '<span class="opt" style="font-size:12px;padding:4px 12px">Optional</span>',
                  '<div class="optrow" style="padding:12px 16px;font-size:15px"><div><small>Selected for you</small>♪ &nbsp;Romantic · 0:20</div><div style="display:flex;gap:16px"><a>▶ Preview</a><a>Change</a></div></div>')
            + '<div style="display:flex;align-items:center;gap:20px;border-top:1px solid var(--line);padding-top:20px"><div class="cta" style="margin:0;padding:16px 42px;font-size:17px">Create my video</div><div style="font-size:14px;color:var(--mute);line-height:1.4"><b style="color:var(--ink)">2 of 2</b> required details done<br>Free · takes about a minute</div></div>')
    right = (f'<div style="display:flex;flex-direction:column;align-items:center;gap:14px"><div class="chip" style="background:#fff">● Live preview · updates as you type</div>'
             f'<div style="border-radius:26px;overflow:hidden;box-shadow:0 28px 60px rgba(138,60,20,.32)">{art("wedding",300,533,fs=48,extra="<div class=play>▶</div><div class=badge>Marigold · 20s</div>")}</div>'
             '<div style="display:flex;gap:8px"><span class="chip">9:16 · Reels &amp; Stories</span><span class="chip">♪ Romantic</span></div></div>')
    browser = (f'<div style="background:#fff;border-radius:26px;box-shadow:0 30px 70px rgba(50,17,58,.18);overflow:hidden;border:1px solid var(--line)">'
               f'<div style="display:flex;align-items:center;gap:8px;padding:14px 20px;background:#F3EAF1;border-bottom:1px solid var(--line)"><i style="width:11px;height:11px;border-radius:50%;background:#FF5F57"></i><i style="width:11px;height:11px;border-radius:50%;background:#FEBC2E"></i><i style="width:11px;height:11px;border-radius:50%;background:#28C840"></i><div style="margin-left:18px;background:#fff;border-radius:99px;padding:5px 18px;font-size:13px;color:var(--mute);flex:1;max-width:420px">invitavideos.com/create-video</div></div>'
               f'<div style="display:grid;grid-template-columns:1fr 520px;gap:0;background:var(--bg)"><div style="padding:34px 48px 34px">{left}</div><div style="background:linear-gradient(180deg,#FFF1F7,#FFF8EE);padding:44px 40px;border-left:1px solid var(--line)">{right}</div></div></div>')
    foot = ('<div class="foot"><div><b>Everything on one screen</b>Nothing is hidden behind steps. People who want speed finish in a minute; people who want control can change anything.</div>'
            '<div><b>Live preview is the guide</b>The video updates as names and date are typed, so users see their result instead of guessing what a template will look like.</div>'
            '<div><b>Required vs optional is explicit</b>Only two details are required. Photos and music say "Optional" and already have good defaults.</div></div>')
    page("concept-b-live-preview", head("Concept B", "One page, live preview", "A single page for desktop and tablet. The event choice sets smart defaults and the video builds itself beside the form.",
                                          ["Best for <b>desktop</b> visitors", "Most <b>visual</b> feedback", "Power users can still tweak"]) + browser + foot)


# ───────────────────────────── Concept C: conversational assistant ─────────────────────────────
def concept_c():
    def bot(t):
        return f'<div style="display:flex;gap:8px;align-items:flex-end"><div style="width:26px;height:26px;border-radius:50%;background:var(--grad);flex:none;display:grid;place-items:center;color:#fff;font-size:12px">✦</div><div style="background:#fff;border:1px solid var(--line);border-radius:18px 18px 18px 4px;padding:10px 13px;font-size:13.5px;line-height:1.4;max-width:210px">{t}</div></div>'
    def me(t):
        return f'<div style="align-self:flex-end;background:var(--ink);color:#fff;border-radius:18px 18px 4px 18px;padding:9px 14px;font-size:13.5px">{t}</div>'
    chips = lambda items, sel=None: '<div style="display:flex;flex-wrap:wrap;gap:7px;padding-left:34px">' + "".join(f'<span class="chip{" sel" if i == sel else ""}" style="font-size:13px;padding:8px 14px">{c}</span>' for i, c in enumerate(items)) + '</div>'
    top = '<div class="appbar" style="border-bottom:1px solid var(--line);padding-bottom:10px"><div class="back">‹</div><div style="text-align:center"><div class="logo">Invita<i>Videos</i></div><div style="font-size:10px;color:#1B7A45">● Guide · about 1 minute</div></div><div style="width:30px"></div></div>'
    inp = lambda p: f'<div style="margin:auto 14px 16px;display:flex;gap:8px;align-items:center"><div style="flex:1;background:#fff;border:1.5px solid var(--line);border-radius:99px;padding:11px 16px;font-size:13px;color:#B7A4B4">{p}</div><div style="width:40px;height:40px;border-radius:50%;background:var(--grad);color:#fff;display:grid;place-items:center">➤</div></div>'
    c1 = phone(top + '<div class="body" style="padding:14px 14px 0;gap:12px">' + bot("Hi! 👋 I'll help you make a video invitation in about a minute. <b>What are you celebrating?</b>")
               + chips(["💍 Wedding", "💞 Engagement", "🎂 Birthday"]) + '</div>' + inp("Or type it here…"))
    c2 = phone(top + '<div class="body" style="padding:14px 14px 0;gap:10px;overflow:hidden">' + me("💍 Wedding") + bot("Congratulations! 🎉 Who's getting married?")
               + me("Aisha &amp; Rohan") + bot("Lovely. <b>When's the big day?</b>") + chips(["📅 Pick a date", "Not sure yet"], 0)
               + '<div style="margin-left:34px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:10px 14px;font-size:13px;display:flex;justify-content:space-between"><span><small style="display:block;font-size:10px;color:var(--mute);letter-spacing:.1em;text-transform:uppercase;font-weight:600">Date</small>Nov 21, 2026</span><span style="color:var(--mag);font-weight:600;align-self:center">Done ✓</span></div></div>' + inp("Type your answer…"))
    c3 = phone(top + '<div class="body" style="padding:14px 14px 0;gap:10px;overflow:hidden">' + me("Nov 21, 2026") + bot("Which city? <span style='color:var(--mute)'>(optional)</span>") + me("Skip")
               + bot("Do you have photos to add? <b>It's optional</b> — I can use a designed background instead.")
               + '<div style="display:flex;flex-direction:column;gap:7px;padding-left:34px"><span class="chip" style="font-size:13px;padding:9px 14px">🖼 Add my photos</span><span class="chip sel" style="font-size:13px;padding:9px 14px">✨ Use a designed background</span></div>'
               + bot("Great choice. Pick a style:") + f'<div style="display:flex;gap:8px;padding-left:34px">' + "".join(f'<div class="art" style="width:56px;height:78px;border-radius:10px;border:2px solid {"var(--mag)" if i==0 else "transparent"}">{SVG[k].replace("{u}", str(80+i))}</div>' for i, k in enumerate(["wedding", "engagement", "birthday"])) + '</div></div>' + inp("Type your answer…"))
    play = "<div class=play>▶</div>"
    c4 = phone(top + '<div class="body" style="padding:14px 14px 0;gap:10px;overflow:hidden">' + bot("All set! Here's your wedding video, with <b>Romantic</b> music. ♪")
               + f'<div style="margin-left:34px;border-radius:18px;overflow:hidden;width:150px;box-shadow:0 14px 30px rgba(138,60,20,.3)">{art("wedding",150,226,fs=26,extra=play)}</div>'
               + chips(["🎨 Change look", "♪ Change music", "⏱ 20 sec"])
               + '<div style="margin-top:auto"><div class="cta" style="margin:0 0 6px">Looks good — create it</div><div style="text-align:center;font-size:11px;color:var(--mute);margin-bottom:14px">Free · sign in with Google to save it</div></div></div>')
    caps = [("Starts with one friendly question", "Tap a choice or type. No forms in sight."),
            ("Asks one thing at a time", "Only names and date are needed to move on."),
            ("Optional is offered, never required", "Skip city or photos with one tap."),
            ("Ends on the preview", "Look and music are shown as editable chips.")]
    cols = "".join(f'<div class="col">{p}<div class="cap"><b>{t}</b>{d}</div></div>' for p, (t, d) in zip([c1, c2, c3, c4], caps))
    foot = ('<div class="foot"><div><b>Feels like help, not a tool</b>People who find editors intimidating get a guided conversation. Every reply is a tap, a short answer or "Skip".</div>'
            '<div><b>Same engine underneath</b>The chat fills the same fields (names, date, photos, template, music) and calls the same render API. Only the interface changes.</div>'
            '<div><b>Higher build cost</b>Needs custom chat UI and careful validation (dates, names). Best as a second phase after Concept A proves the defaults.</div></div>')
    page("concept-c-guided-chat", head("Concept C", "A friendly guide", "A chat-style assistant that walks users through each choice and fills in sensible defaults. The friendliest option, with the most new UI to build.",
                                         ["Best for <b>non-technical</b> users", "Most <b>delightful</b>", "Highest build effort"]) + f'<div class="row">{cols}</div>' + foot)


concept_a(); concept_b(); concept_c()
print("wrote", *sorted(p.name for p in OUT.glob("concept-*.html")))
