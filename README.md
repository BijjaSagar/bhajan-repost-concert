# भजन Repost: concert site and ticketing

7 January 2027, 6:30 PM, Balaji Sarovar Lawn, Solapur. Site: https://bhajanrepost.in

| What | Where |
|---|---|
| Event details, prices, capacity, seating plan | `shared/event.js` |
| Page | `src/ui/Home.tsx`, styles in `src/style.css` |
| Live 3D stage (Blender model, baked light, camera plan) | `src/stage/`, model source in `render/` (`bake.py`, then `pack.py`), output in `public/brand/stage/` |
| Music: "No Copyright Devotional Music" by GNK No Copyright Background Music, credited in the footer | `public/brand/bhajan.mp3` |
| Orders, payment checks, tickets, team tools | `api/_lib/core.js`, `api/_lib/store.js` |
| Team page (counts, gate scan, office sale) | `/team` |

## Run locally
`npm install`, copy `.env.example` to `.env.local`, then `npm run dev`. With `DEMO_PAYMENTS=1` no money moves. The team PIN is then `demo` unless you set one.

## Go live
1. **Vercel > Storage:** connect Upstash Redis (adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`).
2. **Razorpay:** complete KYC, turn on automatic capture, and add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in Vercel.
3. **Razorpay > Webhooks:** URL `https://www.bhajanrepost.in/api/webhook` (the address without www redirects, so do not use it), event `payment.captured`, a long secret. Put the same secret in `RAZORPAY_WEBHOOK_SECRET`.
4. **Charge on the buyer:** ask Razorpay Support to activate the Convenience Fee Model, choose it in Settings > Fee Bearer, then set `ONLINE_CHARGE=razorpay`. If it is not activated in time, leave Razorpay on the normal model and set `ONLINE_CHARGE=site`. Never combine `site` with the Convenience Fee Model: the buyer would pay twice.
5. Set `TEAM_PIN` (8+ characters), `CAP_GOLD`, `CAP_SILVER` (total) and `ONLINE_GOLD`, `ONLINE_SILVER` (website only).
6. Optional Telegram alert for every booking: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
   Ticket email: turn on 2-step verification on a Gmail account, create an app password, then set `GMAIL_USER`, `GMAIL_APP_PASSWORD` and `NOTIFY_EMAIL` in Vercel. Buyers get a PDF ticket; `NOTIFY_EMAIL` gets every booking.
7. Approve the text in `src/ui/Policies.tsx`, fill `officeAddress`, set `POLICIES_APPROVED` to true.
8. **Domain:** Vercel > Settings > Domains > add `bhajanrepost.in`, then copy the records it shows into GoDaddy DNS.
9. Buy one real Silver pass, scan it, refund it.

Until steps 1, 2 and 4 are done online payment shows "Opens soon", only offline booking on WhatsApp works, and the site never makes a ticket. `SALES_OPEN=0` stops sales at once. Printed passes sold outside `/team` are not counted, so lower the caps by that number.
