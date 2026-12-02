# STUDIO: reveal, pick, brief

A one-page site for a custom website-design service, in three stages:

1. **The sealed door.** An animated ASCII landscape, one glow, one button. "Choose what you want"
   dissolves left to right into drifting violet and white light.
2. **The reveal.** A soft pulse blooms where the button dissolved, the door lifts away and the
   rest of the page slides up from below.
3. **Pick and brief.** A full-screen carousel of website styles re-colours the whole screen.
   "Choose this style →" glides down to the brief form with the style filled in.

There are no prices anywhere on the site. Pricing is quoted after reading the brief.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
```

Needs Node 20+. Stack: Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, GSAP,
framer-motion, lucide-react.

## Change the name, styles and images

- **Studio name:** `lib/site.ts` → `STUDIO_NAME`.
- **Styles:** `lib/themes.ts` → `THEMES`. Each entry has an `id`, a `name` (use `\n` to split the
  headline over two lines), a `tagline` ("FOR …"), an `accent` (the colour the whole page
  re-grades to), an `image`, `typicalPages`, `typicalWeeks` and a `highlight`.
  The carousel, the brief chip, the form glow and the timeline estimate all read from this list.
- **Images:** the `unsplash("<photo-id>")` helper in `lib/themes.ts` builds a portrait crop
  (`?w=1200&q=80&h=1600&fit=crop`). Swap in any Unsplash photo ID, or a full URL to your own image.
  If an image fails to load, that card shows a gradient in its accent colour instead.
- **Timeline estimate:** the style's `typicalWeeks`, plus `WEEKS_PER_FEATURE` (in `lib/themes.ts`)
  for each feature, plus a little for pages beyond the style's typical count
  (`estimateWeeks` in `components/brief-summary.tsx`).

## Connect form submissions

Every brief goes through one function: `submitBrief(data)` in `lib/submit.ts`. Right now it waits
1.5s and resolves. The comment at the top of that file has drop-in code for:

- **Formspree:** a single `fetch` POST.
- **Resend:** a `app/api/brief/route.ts` route handler, so the API key stays on the server.
- **Supabase:** an insert into a `briefs` table.

If `submitBrief` throws, the form keeps everything the client typed and shows a retry message.
Briefs are always sent in a request body, never in the URL.

## Where things live

| File | What it is |
| --- | --- |
| `app/page.tsx` | Puts the three stages together; hash (`#choose`) and back-button handling |
| `components/sealed-door.tsx` | Stage 1 |
| `components/reveal-button.tsx` | Stage 1's dark pill button and its dissolve-into-light animation |
| `components/reveal-transition.tsx` | Stage 2: pulse from the flash, then a slide up with a glowing seam |
| `components/ascii-background.tsx` | Stage 1's animated ASCII background (Canvas2D) |
| `lib/ascii-preset.ts` | The ASCII look's parameters and source photo |
| `components/theme-picker.tsx` | Stage 3a: the style carousel and its buttons |
| `components/brief-form.tsx` | Stage 3b: the brief form, with the envelope submit |
| `components/brief-summary.tsx` | The live brief summary card |
| `components/ui/hero-carousel.tsx` | The provided carousel, with its `\n` escapes restored and a few additive props |
| `components/ui/envelope-button.tsx` | The envelope animation used by the brief's Send button |
| `components/ui/envelope-subscribe.tsx` | An email-subscribe form built on that engine (not used on the page) |
| `components/ui/shiny-button.tsx` | The provided shiny button ("Choose this style →") |
| `lib/themes.ts`, `lib/submit.ts`, `lib/site.ts` | Data, the submit hook, the name and pricing line |

## Accessibility and motion

- `prefers-reduced-motion` is respected throughout. The reveal becomes a 200ms crossfade, the ASCII background holds a still frame, the Stage 1
  button simply fades, and the brief's envelope skips its flight.
- The carousel works with the arrow keys, Home and End. Enter or Space on the focused carousel (or
  its focused card) picks that style and moves focus to the form's first field.
- After the reveal, focus moves to the carousel. The back button returns to the sealed door.
