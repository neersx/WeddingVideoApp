"""AI video creation mockups (quick + full), in the style of ../create-flow-redesign.

    python3 build.py   # writes concept-*.html
    ./render.sh        # screenshots them to PNG
"""
from pathlib import Path

OUT = Path(__file__).parent
# Reuse the shared CSS and drawing helpers from the create-flow boards
# (only the helper part of that file, not its concept builders).
_src = (OUT.parent / "create-flow-redesign" / "build.py").read_text()
_ns = {"__file__": str(OUT / "build.py")}
exec(_src.split("# ───────────────────────────── Concept A")[0], _ns)
CSS, SVG, art, thumb, phone, head, bar = (_ns[k] for k in ("CSS", "SVG", "art", "thumb", "phone", "head", "bar"))

CSS += """
.mode{background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:14px;position:relative}
.mode.sel{border-color:var(--mag);box-shadow:0 0 0 3px rgba(200,10,118,.1)}
.mode h3{font-size:19px;display:flex;align-items:center;gap:8px}
.mode p{font-size:12px;color:var(--mute);margin-top:4px;line-height:1.4}
.mode ul{list-style:none;margin-top:8px;display:flex;flex-wrap:wrap;gap:5px}
.mode li{font-size:10.5px;background:#F7EEF4;border-radius:99px;padding:3px 8px;color:#5E465C}
.price{position:absolute;right:12px;top:12px;font-size:10.5px;font-weight:700;border-radius:99px;padding:4px 9px}
.price.free{background:#E8F7EE;color:#1B7A45}.price.cr{background:#FFF0F7;color:#8D1B63}
.hero{margin:10px 20px 0;border-radius:20px;padding:14px 16px;color:#fff;background:linear-gradient(135deg,#6012A8,#C80A76 60%,#E66B24);box-shadow:0 14px 30px rgba(138,20,104,.25)}
.hero b{font-family:'Cabinet Grotesk',sans-serif;font-size:19px;display:block}
.hero span{font-size:12px;opacity:.9}
.row2{display:flex;gap:8px}.row2 .field{flex:1;min-width:0}
.evrow{display:flex;gap:9px;align-items:center;background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:8px 10px}
.evrow .ph{width:38px;height:38px;border-radius:10px;flex:none;display:grid;place-items:center;font-size:16px;background:var(--tint);border:1.5px dashed #D9A9C6;color:var(--mag)}
.evrow b{font-size:13.5px;display:block}.evrow small{font-size:11px;color:var(--mute)}
.evrow .x{margin-left:auto;color:#B7A4B4;font-size:14px}
.cost{display:flex;justify-content:space-between;align-items:center;background:#FFF8EE;border:1px solid #F3DDB8;border-radius:14px;padding:9px 12px;font-size:12px}
.cost b{font-size:13px}
.check{display:flex;gap:10px;align-items:center;font-size:13px;padding:7px 0}
.check i{width:20px;height:20px;border-radius:50%;flex:none;display:grid;place-items:center;font-style:normal;font-size:11px;color:#fff;background:#1B9A55}
.check.now i{background:none;border:2.5px solid var(--mag);border-right-color:transparent}
.check.todo{color:#B7A4B4}.check.todo i{background:#EBD3E0}
.why{background:#fff;border:1px solid var(--line);border-radius:14px;padding:9px 12px;font-size:11.5px;line-height:1.45;color:#4d3a4c}
.why b{color:var(--mag);font-size:10px;letter-spacing:.1em;text-transform:uppercase;display:block;margin-bottom:2px}
.wm{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.wm .rows{position:absolute;inset:-60%;transform:rotate(-28deg);display:flex;flex-direction:column;justify-content:center;gap:26px;font:800 11px Arial;letter-spacing:4px;color:rgba(255,255,255,.4);white-space:nowrap}
.wm .band{position:absolute;left:0;right:0;bottom:0;padding:9px 4px 7px;text-align:center;font:700 8px Arial;color:#fff;background:linear-gradient(180deg,transparent,rgba(0,0,0,.6))}
.lock{display:flex;gap:8px}.lock span{flex:1;text-align:center;border-radius:99px;padding:10px;font-size:12.5px;font-weight:600;background:#F1E6EE;color:#B7A4B4}
.sheet{position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:26px 26px 0 0;padding:10px 20px 22px;box-shadow:0 -14px 40px rgba(50,17,58,.25)}
.sheet .grab{width:40px;height:5px;border-radius:9px;background:#E3CFDC;margin:0 auto 12px}
.dim{position:absolute;inset:0;background:rgba(30,10,35,.45)}
.ok{display:inline-flex;gap:6px;align-items:center;font-size:11px;font-weight:600;color:#1B7A45;background:#E8F7EE;border-radius:99px;padding:4px 10px}
"""

WM = ('<div class="wm"><div class="rows">' + "".join(f'<span style="margin-left:{-40 if i % 2 else 0}px">{"PREVIEW · INVITAVIDEOS · " * 4}</span>' for i in range(14))
      + '</div><div class="band">Preview · unlock to download</div></div>')
PLAY = '<div class="play">▶</div>'


def page(name, body):
    (OUT / f"{name}.html").write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{body}</body>')


def appbar(title="Invita<i>Videos</i>", back=True):
    b = '<div class="back">‹</div>' if back else '<div style="width:30px"></div>'
    return f'<div class="appbar">{b}<div class="logo">{title}</div><div style="width:30px"></div></div>'


def video(w, h, fs, locked=False, badge=""):
    extra = PLAY + (WM if locked else "") + (f'<div class="badge">{badge}</div>' if badge else "")
    return f'<div style="border-radius:18px;overflow:hidden;box-shadow:0 16px 36px rgba(138,60,20,.3);position:relative">{art("wedding", w, h, fs=fs, extra=extra)}</div>'


def cols(phones, caps):
    return '<div class="row">' + "".join(f'<div class="col">{p}<div class="cap"><b>{t}</b>{d}</div></div>' for p, (t, d) in zip(phones, caps)) + "</div>"


# ───────────────────────── Board 1: the phone flow ─────────────────────────
def board_flow():
    p1 = phone(appbar(back=False) + '<div class="q">Create your video</div>'
               '<div class="hero"><b>✨ Make it with AI</b><span>Tell us about your wedding. AI picks the look, music and words.</span></div>'
               '<div class="body"><div class="mode sel"><span class="price free">1st one free</span><h3>⚡ Quick · 30s</h3><p>Names, date and venue. Ready in about a minute.</p>'
               '<ul><li>Bride &amp; groom</li><li>Date</li><li>Venue</li><li>1 photo (optional)</li></ul></div>'
               '<div class="mode"><span class="price cr">15 credits</span><h3>🎬 Full · up to 45s</h3><p>Every event, your culture, your photos.</p>'
               '<ul><li>Mehndi</li><li>Sangeet</li><li>Wedding</li><li>Reception</li><li>+ photos</li></ul></div>'
               '<div style="text-align:center;font-size:12.5px;color:var(--mag);font-weight:600">or pick a template yourself →</div>'
               '<div class="ctas"><div class="cta">Continue</div></div></div>')
    p2 = phone(appbar() + '<div class="stepno">⚡ Quick video</div><div class="q">The basics</div><div class="sub">That\'s all AI needs.</div><div class="body" style="gap:8px">'
               '<div class="field"><label>Country</label><span>🇮🇳 India ▾</span></div>'
               '<div class="row2"><div class="field"><label>Bride</label><span>Aisha</span></div><div class="field focus"><label>Groom</label><span>Rohan |</span></div></div>'
               '<div class="field"><label>Wedding date</label><span>Nov 21, 2026 📅</span></div>'
               '<div class="field"><label>Venue</label><span>Taj Lake Palace, Udaipur</span></div>'
               '<div class="evrow"><div class="ph">＋</div><div><b>Add a photo</b><small>Optional · makes it personal</small></div></div>'
               '<div class="ctas"><div class="cta" style="margin-bottom:6px">✨ Create my video</div><div style="text-align:center;font-size:11px;color:var(--mute);margin-bottom:14px">Free · your first quick video</div></div></div>')
    ev = lambda icon, n, d, ph=False: (f'<div class="evrow"><div class="ph" style="{"background:#F4B93E;border:none;color:#fff" if ph else ""}">{"🖼" if ph else "＋"}</div>'
                                        f'<div><b>{icon} {n}</b><small>{d}</small></div><div class="x">✕</div></div>')
    p3 = phone(bar(3, 4) + '<div class="q">Your events</div><div class="sub">Add each one. Photos are optional.</div><div class="body" style="gap:7px">'
               + ev("🌿", "Mehndi", "Thu, Nov 19 · 4 PM", True) + ev("🎶", "Sangeet", "Fri, Nov 20 · 7 PM") + ev("💍", "Wedding", "Sat, Nov 21 · 6 PM", True) + ev("🥂", "Reception", "Sun, Nov 22 · 8 PM")
               + '<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="chip">＋ Haldi</span><span class="chip">＋ Nikah</span><span class="chip">＋ Other</span></div>'
               '<div class="ctas"><div class="cta">Continue</div></div></div>')
    p4 = phone(appbar(back=False) + '<div class="body" style="align-items:center;padding-top:26px;gap:6px">'
               '<div style="width:96px;height:96px;border-radius:50%;background:conic-gradient(var(--mag) 0 62%,#F1E2EC 0);display:grid;place-items:center"><div style="width:78px;height:78px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-size:30px">✨</div></div>'
               '<div class="q" style="text-align:center;padding:14px 10px 0;font-size:22px">Making your video</div><div class="sub" style="text-align:center;padding:4px 10px 8px">About a minute. You can leave this page; it\'s saved to My videos.</div>'
               '<div style="width:100%;background:#fff;border:1px solid var(--line);border-radius:16px;padding:6px 14px">'
               '<div class="check"><i>✓</i>Read your details</div><div class="check"><i>✓</i><span>Picked <b>Royal Palace</b> for an Indian wedding</span></div>'
               '<div class="check"><i>✓</i><span>Chose music: <b>Shehnai Romance</b></span></div><div class="check now"><i></i>Rendering your video…</div><div class="check todo"><i></i>Ready to watch</div></div></div>')
    p5 = phone(appbar() + '<div class="q" style="text-align:center;font-size:22px">Your preview is ready 🎉</div><div class="body" style="align-items:center;gap:8px;padding-top:10px">'
               + video(140, 214, 24, locked=True)
               + '<div class="why"><b>Why this look</b>Royal Palace suits a palace venue in Udaipur; shehnai music for a traditional feel.</div>'
               '<div class="cta" style="width:100%;margin:2px 0 0;padding:12px">🔓 Unlock to download · 5 credits</div>'
               '<div style="font-size:12px;color:var(--mag);font-weight:600">↻ Try a different look · 2 credits</div></div>')
    caps = [("1 · Choose Quick or Full", "AI sits at the top of Create. Price is on each card. Templates stay one tap away."),
            ("2 · Quick: one screen", "Country, names, date, venue, optional photo. First one free."),
            ("3 · Full: events step", "Add events with dates and optional photos. Common ones are one tap."),
            ("4 · AI shows its work", "Each choice appears as it's made, so the wait feels short."),
            ("5 · Watch free, unlock to keep", "Watermarked preview with the reason for the look. Download unlocks for credits.")]
    foot = ('<div class="foot"><div><b>Full flow = 4 short steps</b>1 Couple &amp; photos · 2 Culture &amp; country · 3 Events · 4 Review &amp; pay. Quick skips to one screen.</div>'
            '<div><b>Price before effort</b>Each card shows its cost, and the Create button says it again ("Free", "2 credits", "15 credits"). No surprises after the wait.</div>'
            '<div><b>Names stay yours</b>AI chooses look, music and wording; names, dates and venues come exactly as typed.</div></div>')
    page("concept-1-phone-flow", head("AI video · phone", "Make it with AI", "Two ways in: a free 30-second Quick video, or a Full video with every event for 15 credits. AI chooses the look, music and words.",
                                      ["<b>Quick</b> 1st free, then 2 credits", "<b>Unlock</b> 5 credits", "<b>Full</b> 15 credits"]) + cols([p1, p2, p3, p4, p5], caps) + foot)


# ───────────────────────── Board 2: desktop, full video ─────────────────────────
def board_desktop():
    f = lambda l, v, c="": f'<div class="field {c}" style="flex:1"><label>{l}</label><span>{v}</span></div>'

    def sec(n, title, inner, extra=""):
        return (f'<div style="padding:18px 0;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">'
                f'<div class="hd" style="font-size:19px"><span style="display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--grad);color:#fff;font-size:13px;margin-right:10px">{n}</span>{title}</div>{extra}</div>{inner}</div>')
    photo = lambda c: f'<div style="width:62px;height:62px;border-radius:12px;background:{c}"></div>'
    evr = lambda n, d, v, ph: (f'<div style="display:grid;grid-template-columns:44px 1.1fr 1.2fr 1.6fr 24px;gap:10px;align-items:center;background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:8px 12px;font-size:14px">'
                               f'<div class="evrow" style="padding:0;border:none"><div class="ph" style="{"background:#F4B93E;border:none;color:#fff" if ph else ""}">{"🖼" if ph else "＋"}</div></div><b>{n}</b><span>{d}</span><span style="color:var(--mute)">{v}</span><span style="color:#B7A4B4">✕</span></div>')
    left = ('<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;color:var(--mag)">✨ Make it with AI</div>'
            '<div style="display:flex;gap:6px;background:#F3E8F0;border-radius:99px;padding:4px"><span class="chip" style="border:none;background:none">⚡ Quick · 30s</span><span class="chip sel" style="border:none;background:#fff">🎬 Full · up to 45s</span></div></div>'
            '<div class="hd" style="font-size:32px;margin:10px 0 14px">Tell us about your wedding</div>'
            + sec(1, "The couple", f'<div style="display:flex;gap:12px;align-items:center">{f("Bride","Aisha Khan")}{f("Groom","Rohan Mehta")}<div style="display:flex;gap:8px">{photo("linear-gradient(135deg,#E8924A,#B9862B)")}{photo("linear-gradient(135deg,#C80A76,#6012A8)")}<div class="ph" style="width:62px;height:62px;border-radius:12px;display:grid;place-items:center;background:var(--tint);border:1.5px dashed #D9A9C6;color:var(--mag);font-size:20px">＋</div></div></div>')
            + sec(2, "Culture &amp; country", f'<div style="display:flex;gap:12px">{f("Country","🇮🇳 India ▾")}{f("Culture / tradition","Hindu · Punjabi ▾")}{f("Language of the video","English ▾")}</div>',
                  '<span style="font-size:13px;color:var(--mute)">Helps AI choose the look and words</span>')
            + sec(3, "Events", '<div style="display:flex;flex-direction:column;gap:7px">'
                  + evr("🌿 Mehndi", "Thu, Nov 19 · 4 PM", "Family home, Udaipur", True) + evr("🎶 Sangeet", "Fri, Nov 20 · 7 PM", "Lakeside lawns", False)
                  + evr("💍 Wedding", "Sat, Nov 21 · 6 PM", "Taj Lake Palace", True) + evr("🥂 Reception", "Sun, Nov 22 · 8 PM", "Durbar Hall", False)
                  + '<div style="display:flex;gap:8px;margin-top:4px"><span class="chip">＋ Add event</span><span class="chip">＋ Haldi</span><span class="chip">＋ Nikah</span><span class="chip">＋ Walima</span></div></div>',
                  '<span class="opt" style="font-size:12px;padding:4px 12px">Photos optional</span>')
            + sec(4, "Anything else?", '<div class="field"><label>Note for the AI <em class="opt">Optional</em></label><span style="color:#B7A4B4">e.g. "keep it elegant, we love old Bollywood music"</span></div>'))
    right = ('<div style="display:flex;flex-direction:column;gap:14px">'
             '<div class="hd" style="font-size:20px">Your video</div>'
             '<div style="background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px;font-size:14px;line-height:1.9">'
             '<div style="display:flex;justify-content:space-between"><span style="color:var(--mute)">Length</span><b>up to 45 seconds</b></div>'
             '<div style="display:flex;justify-content:space-between"><span style="color:var(--mute)">Events</span><b>4 · in date order</b></div>'
             '<div style="display:flex;justify-content:space-between"><span style="color:var(--mute)">Photos</span><b>4</b></div>'
             '<div style="display:flex;justify-content:space-between"><span style="color:var(--mute)">Look &amp; music</span><b style="color:var(--mag)">✨ AI picks</b></div>'
             '<div style="display:flex;justify-content:space-between"><span style="color:var(--mute)">Download &amp; share</span><b>Included</b></div></div>'
             '<div class="cost" style="font-size:14px;padding:12px 14px"><span>Cost<br><b style="font-size:20px">15 credits</b></span><span style="text-align:right">Your balance<br><b style="font-size:20px">40</b></span></div>'
             '<div class="cta" style="margin:0;padding:16px;font-size:17px">✨ Create my video · 15 credits</div>'
             '<div style="font-size:12.5px;color:var(--mute);text-align:center;line-height:1.5">Credits are only taken when your video is ready.<br>Names, dates and venues appear exactly as you typed them.</div>'
             '<div style="border-top:1px solid var(--line);padding-top:14px;font-size:13px;color:var(--mute)"><b style="color:var(--ink)">Not enough credits?</b><br>The button becomes <span style="color:var(--mag);font-weight:600">Buy credits</span> and your details are kept.</div></div>')
    browser = ('<div style="background:#fff;border-radius:26px;box-shadow:0 30px 70px rgba(50,17,58,.18);overflow:hidden;border:1px solid var(--line)">'
               '<div style="display:flex;align-items:center;gap:8px;padding:14px 20px;background:#F3EAF1;border-bottom:1px solid var(--line)"><i style="width:11px;height:11px;border-radius:50%;background:#FF5F57"></i><i style="width:11px;height:11px;border-radius:50%;background:#FEBC2E"></i><i style="width:11px;height:11px;border-radius:50%;background:#28C840"></i>'
               '<div style="margin-left:18px;background:#fff;border-radius:99px;padding:6px 18px;font-size:13px;color:var(--mute);width:520px">invitavideos.com/create/ai</div></div>'
               f'<div style="display:grid;grid-template-columns:1fr 420px;background:var(--bg)"><div style="padding:30px 44px">{left}</div><div style="background:linear-gradient(180deg,#FFF1F7,#FFF8EE);padding:34px 34px;border-left:1px solid var(--line)">{right}</div></div></div>')
    foot = ('<div class="foot"><div><b>One page on desktop</b>The same four sections as the phone steps, all visible. Quick / Full is a toggle at the top; Quick hides sections 2–4.</div>'
            '<div><b>Cost panel stays in view</b>Length, events, photos and the price update as events are added. Balance is shown before they press Create.</div>'
            '<div><b>Optional note for the AI</b>A short wish ("elegant", "old Bollywood") is passed to AI as preference, never as instructions that change names or dates.</div></div>')
    page("concept-2-desktop-full", head("AI video · desktop", "Full video on one page", "On larger screens the Full form is a single page with a sticky cost panel, so people see exactly what they get and what it costs.",
                                         ["<b>Sticky</b> cost &amp; balance", "<b>Charged</b> only when ready", "Quick / Full <b>toggle</b>"]) + browser + foot)


# ───────────────────────── Board 3: after the video ─────────────────────────
def board_result():
    r1 = phone(appbar() + '<div class="body" style="align-items:center;gap:8px;padding-top:6px">' + video(160, 246, 28, locked=True, badge="Preview")
               + '<div class="lock" style="width:100%"><span>⬇ Download</span><span>Share</span></div>'
               '<div class="cta" style="width:100%;margin:4px 0 0;padding:12px">🔓 Unlock · 5 credits</div><div style="font-size:11px;color:var(--mute)">You can watch it as often as you like.</div></div>')
    r2 = phone('<div style="position:relative;flex:1">' + appbar() + '<div class="body" style="align-items:center;padding-top:6px">' + video(160, 246, 28, locked=True) + '</div>'
               '<div class="dim"></div><div class="sheet"><div class="grab"></div><div class="hd" style="font-size:21px">Unlock your video</div>'
               '<div style="font-size:12.5px;color:var(--mute);margin:4px 0 12px;line-height:1.45">We\'ll make a clean copy without the watermark, ready to download and share.</div>'
               '<div class="cost"><span>Unlock<br><b>5 credits</b></span><span style="text-align:right">Balance after<br><b>35</b></span></div>'
               '<div class="cta" style="margin:14px 0 6px">Unlock · 5 credits</div><div style="text-align:center;font-size:12px;color:var(--mute)">Not now</div></div></div>')
    r3 = phone(appbar() + '<div class="q" style="text-align:center;font-size:22px">Ready to share 🎉</div><div class="body" style="align-items:center;gap:8px;padding-top:8px">' + video(140, 214, 24)
               + '<div class="cta" style="width:100%;margin:2px 0 0;padding:12px">⬇ Download video</div>'
               '<div style="display:flex;gap:8px;width:100%"><span class="chip" style="flex:1;justify-content:center;padding:9px">WhatsApp</span><span class="chip" style="flex:1;justify-content:center;padding:9px">Instagram</span></div>'
               '<div class="chip" style="width:100%;justify-content:center;padding:10px;border-color:var(--mag);color:var(--mag);font-weight:600">☁ Save to My videos · kept forever</div></div>')
    item = lambda title, sub, right, locked=False: (f'<div style="display:flex;gap:10px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:16px;padding:8px">'
                                                    f'<div style="position:relative;border-radius:10px;overflow:hidden">{art("wedding", 52, 78, fs=9, extra=WM if locked else "")}</div>'
                                                    f'<div style="flex:1;min-width:0"><b style="font-size:13.5px">{title}</b><div style="font-size:11px;color:var(--mute);margin-top:2px">{sub}</div><div style="margin-top:6px">{right}</div></div></div>')
    r4 = phone(appbar() + '<div class="q" style="font-size:22px">My videos</div><div class="body" style="gap:8px">'
               + item("Aisha &amp; Rohan · Full", "4 events · 45s · Nov 21", '<span class="ok">☁ Saved</span>')
               + item("Aisha &amp; Rohan · Quick", "Royal Palace · 30s", '<span class="ok">✓ Unlocked</span> <span style="font-size:11px;color:var(--mag);font-weight:600;margin-left:6px">☁ Save</span>')
               + item("Aisha &amp; Rohan · Quick", "Preview with watermark", '<span class="chip" style="padding:4px 10px;font-size:11px;border-color:var(--mag);color:var(--mag)">🔓 Unlock · 5</span>', locked=True)
               + '<div style="font-size:11px;color:var(--mute);text-align:center;margin-top:2px">Unsaved videos are kept for 10 days.</div></div>')
    r5 = phone('<div style="position:relative;flex:1">' + appbar() + '<div class="body" style="padding-top:6px"><div class="field"><label>Bride</label><span>Aisha</span></div><div class="field"><label>Groom</label><span>Rohan</span></div></div>'
               '<div class="dim"></div><div class="sheet"><div class="grab"></div><div class="hd" style="font-size:21px">You need 15 credits</div>'
               '<div style="font-size:12.5px;color:var(--mute);margin:4px 0 12px;line-height:1.45">You have 6. Your details are saved; you\'ll come right back here.</div>'
               '<div style="display:flex;flex-direction:column;gap:7px">'
               '<div class="optrow" style="font-size:13px"><div><small>Starter</small>20 credits</div><b>$9</b></div>'
               '<div class="optrow" style="font-size:13px;border:1.5px solid var(--mag)"><div><small style="color:var(--mag)">Popular</small>50 credits</div><b>$19</b></div></div>'
               '<div class="cta" style="margin:14px 0 0">Buy &amp; create my video</div></div></div>')
    caps = [("Locked preview", "Watch freely. Download and share are greyed out with one clear unlock button."),
            ("Unlock sheet", "Price and balance-after, then a clean re-render. No second AI cost."),
            ("Unlocked &amp; paid", "Download, share, and save permanently to the cloud."),
            ("My videos", "Status at a glance: saved, unlocked or preview, with the next action inline."),
            ("Not enough credits", "Shown before creating, details kept. (Pack prices illustrative.)")]
    foot = ('<div class="foot"><div><b>Unlock is the paywall</b>The free Quick video earns trust; the clean download is what people pay for. Unlocking twice never charges twice.</div>'
            '<div><b>Save = permanent copy</b>Paid videos can be saved to cloud storage so they outlive the 10-day cleanup. Previews can\'t be saved.</div>'
            '<div><b>Same screens for templates</b>Template videos use the same result and My videos screens, just without the lock.</div></div>')
    page("concept-3-after-the-video", head("AI video · after creating", "Preview, unlock, save", "What people see once the video is made: a watermarked preview, a simple unlock, and a permanent save for paid videos.",
                                            ["<b>Preview</b> free to watch", "<b>Unlock</b> to download", "<b>Save</b> forever"]) + cols([r1, r2, r3, r4, r5], caps) + foot)


board_flow(); board_desktop(); board_result()
print("wrote", *sorted(p.name for p in OUT.glob("concept-*.html")))
