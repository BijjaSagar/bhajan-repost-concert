# Bhajan Repost — Open-Lawn Concert & 3D Seat Booking

An interactive concert website for **Bhajan Repost**, a Gen Z devotional music concert on an open lawn.
Visitors explore the venue in 3D, sit in any chair to see their exact view of the stage, pick seats,
check out and download QR tickets.

> All event details, prices, perks and timings are **placeholders** — edit them in `src/data/venueData.ts`
> and `src/components/ConcertShowcase.tsx`.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build in dist/
```

Add `?quality=low` or `?quality=high` to the URL to force a graphics level (useful for testing).

## What's inside

| Area | Where |
|---|---|
| Event info, sections, prices, chair layout (≈1,300 chairs) | `src/data/venueData.ts` |
| 3D scene controller (camera flights, seat view, day→night, bloom) | `src/three/ArenaSceneManager.ts` |
| Open lawn: grass, trees, hedges, festoon lights, lanterns, risers, VIP decks, food stalls, entrance arch, petals, sky lanterns | `src/three/builders/environment.ts` |
| Stage: truss + roof, animated LED screens, moving beams, marigold garlands, T-ramp with diyas, singer & band | `src/three/builders/stage.ts` |
| Real chair models (concert / premium / lounge) + seated crowd | `src/three/builders/chairs.ts` |
| Sky, sun, moon, stars and the 4 PM → 10 PM colour timeline | `src/three/atmosphere.ts` |
| Background music — original "rock bhajan" generated live (no audio files) | `src/audio/BhajanBeat.ts` |
| Day / night theme logic (follows the show time) | `src/lib/showTime.ts`, `src/index.css` |
| Ticket generator (PNG, multi-page PDF, calendar .ics, QR) | `src/lib/ticket.ts` |
| Checkout (seats → details → payment → tickets) | `src/components/CheckoutModal.tsx` |

### Theme
- **Auto** (default) follows the visitor's clock mapped onto the event: daytime before sunset
  (white theme, sunny lawn), dark theme after ~6:35 PM with festoons, beams and phone lights.
- The **show-time slider** (4 PM → 10 PM) changes the 3D lawn and the UI theme together.

### Music
`BhajanBeat` is an original composition generated with the Web Audio API: dholak in keherwa taal,
manjeera, tanpura drone, harmonium chords and melody, plus an 808 kick, claps, hats and sub bass.
It starts only when the visitor taps **Play vibe** (browsers block autoplay). The 3D lights, LED
screens and crowd react to the beat.

## Before going live
1. **Payments are simulated.** Connect a gateway (e.g. Razorpay or Stripe) in `CheckoutModal.pay()`
   and confirm the booking on a server — don't trust the browser.
2. **Seat availability is local.** Bookings are saved in the visitor's browser (`localStorage`) and
   "taken" seats are generated. A real launch needs a backend that holds seat inventory, locks seats
   during checkout and issues signed ticket QR codes.
3. The floorplan says all sections are standing; this build shows chairs. Confirm with the organiser.
4. Replace placeholder prices, promo codes (`BHAJAN10`, `GENZ100`), schedule and perks.
