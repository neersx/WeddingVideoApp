# Pricing: home page section and /pricing page (draft copy)

All numbers are taken from the live credit model:
- `billing/pricing.py`
- `ai/config.py`
- `billing/catalog.py`

Prices shown on the real pages are loaded from the server, so an admin price change shows up on its own.

## The facts the copy relies on

| Item | Value |
|---|---|
| Welcome credits | 100, once, when an account is created |
| Template video, 10 s | 20 credits |
| Template video, 20 s | 40 credits |
| Template video, 30 s | 60 credits |
| AI video, quick | 60 credits |
| AI video, full | 100 credits |
| Starter pack | 10 credits for ₹100 / $2 |
| Value pack | 50 + 5 bonus = 55 credits for ₹500 / $10 |
| Pro pack | 100 + 20 bonus = 120 credits for ₹1,000 / $20 |
| Out of credits | 1 free video a day, with a watermark; the watermark can be removed later for that video's usual credits |
| Failed video | its credits are returned automatically |
| Download link | the file is kept for 10 days |
| Checkout | Razorpay, in ₹ for India and $ elsewhere |

**Decided (2026-12-12):**
1. Home section: Option A (packs up front).
2. Credits never expire.
3. "Free" wording changed site-wide to "Start with 100 free credits", including the search landing pages.
4. Refund policy not decided yet, so the refund question is left out of the FAQ.

---

## 1. Home page section (between "How it works" and "Mission")

**Eyebrow:** Pricing

**Heading:** Start with 100 free credits

**Intro:** Every new account gets 100 credits, enough for five 10‑second videos or two 20‑second ones. Buy more only when you need them, from ₹100.

**Toggle:** ₹ India · $ Other countries

**Cards:**

| Card | Price | Credits | Line |
|---|---|---|---|
| Welcome | Free | 100 credits | When you sign up. No card needed. |
| Starter | ₹100 / $2 | 10 credits | Top up a little. |
| Value | ₹500 / $10 | 50 + 5 bonus | 2 videos of 10 seconds, or 1 of 20 seconds. |
| Pro *(Best value)* | ₹1,000 / $20 | 100 + 20 bonus | 6 videos of 10 seconds, or 3 of 20 seconds. |

**What a video costs (strip under the cards):**
- 10 s: 20 credits
- 20 s: 40 credits
- 30 s: 60 credits
- AI video: 60–100 credits

**Footnote:** Out of credits? Make one free video a day, with a watermark.

**Links:** "See full pricing →" goes to /pricing. "Start with 100 free credits" goes to /create-video.

---

## 2. /pricing page

**Page title (SEO):** Pricing: Video Invitation Credits from ₹100 | Invita Videos

**Meta description:** Start with 100 free credits. A 10-second invitation video costs 20 credits; credit packs start at ₹100 or $2. No subscription, and credits never expire.

### Hero
- **Heading:** Simple pricing, no subscription
- **Intro:** Sign up and get 100 free credits. Pay only for the videos you make, and top up when you need more.
- **Toggle:** ₹ India · $ Other countries
- **Three points:**
  - 100 credits free when you sign up
  - Credits never expire
  - 1 free video a day, even with no credits

### How credits work (3 steps)
1. **Sign up and get 100 credits.** They're added to your account straight away.
2. **Make your video.** Each video costs credits based on its length, and you see the price before you create it.
3. **Top up when you need to.** Buy a pack in ₹ or $. Bigger packs come with bonus credits.

### What a video costs

| Video | Credits | About |
|---|---|---|
| 10-second template video | 20 | ₹200 / $4 |
| 20-second template video | 40 | ₹400 / $8 |
| 30-second template video | 60 | ₹600 / $12 |
| AI video, quick | 60 | ₹600 / $12 |
| AI video, full | 100 | ₹1,000 / $20 |

**Note under the table:** "About" uses the Starter pack rate (₹10 or $0.20 per credit). With bonus credits in the Value and Pro packs, each video costs less. Some special templates may have their own price, which is always shown before you create.

**Every video includes:**
- Your names, dates and venue
- Your photos (on templates that use them)
- Music
- A link to share
- Download as MP4 for 10 days

### Credit packs

| Pack | Price | Credits | Per credit | Makes |
|---|---|---|---|---|
| Starter | ₹100 / $2 | 10 | ₹10 | Tops up a shortfall |
| Value | ₹500 / $10 | 55 (50 + 5 bonus, 10% extra) | ₹9.09 | 2 videos of 10 seconds, or 1 of 20 seconds |
| Pro *(Best value)* | ₹1,000 / $20 | 120 (100 + 20 bonus, 20% extra) | ₹8.33 | 6 videos of 10 seconds, 3 of 20 seconds, or 2 of 30 seconds |

**Under the packs:** Secure checkout with Razorpay. Credits are added as soon as payment is confirmed.

### Your welcome credits can make
- 5 videos of 10 seconds
- 2 videos of 20 seconds (with 20 credits left)
- 1 video of 30 seconds and 2 of 10 seconds
- 1 full AI video

### Out of credits? One free video a day
You can still make one video a day for free. It has a watermark. If you like it, remove the watermark later by paying that video's usual credits, with nothing to fill in again.

### FAQ
- **Do credits expire?** No. Credits you get or buy stay in your account until you use them.
- **What happens if a video fails?** The credits are returned to your account automatically.
- **Can I see the price before I create a video?** Yes. The price is shown on the create button, and nothing is charged until you confirm.
- **Which currency will I pay in?** Rupees (₹) in India and US dollars ($) in other countries. Credits work the same in both.
- **How do I pay?** Through Razorpay's secure checkout. UPI, cards and net banking are available in India.
- **How long can I download my video?** The file is kept for 10 days after it's made. Save it to your phone or computer to keep it.
- **Can I get a refund on credits I bought?** *Placeholder: confirm the policy.* Write to info@invitavideos.com and we'll help.
- **Is there a subscription?** No. You only pay for credit packs you choose to buy.

### Closing call to action
- **Heading:** Make your first invitation free
- **Text:** 100 credits are waiting when you sign up.
- **Buttons:** Create a video · Create with AI
