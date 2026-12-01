/**
 * The website styles a client can pick in Stage 3a.
 *
 * To change a style, edit its entry here: the carousel, the brief chip, the form glow and the
 * timeline estimate all read from this list. `name` uses "\n" to split the headline over two lines.
 * Images are Unsplash photos (portrait crop); if one fails to load, the card shows a gradient in
 * its accent colour instead.
 *
 * There are deliberately no price fields. Pricing is quoted per brief.
 */
export interface Theme {
  id: string
  /** Headline, two lines split by "\n". */
  name: string
  /** Who it's for, shown as the carousel credit ("FOR …"). */
  tagline: string
  /** Colour the whole page re-grades to. */
  accent: string
  image: string
  typicalPages: number
  typicalWeeks: number
  /** The standout feature. */
  highlight: string
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=1200&q=80&h=1600&fit=crop`

export const THEMES: Theme[] = [
  {
    id: "warm-table",
    name: "Warm\nTable",
    tagline: "FOR RESTAURANTS & CAFÉS",
    accent: "#c2410c",
    image: unsplash("1414235077428-338989a2e8c0"),
    typicalPages: 5,
    typicalWeeks: 2,
    highlight: "Online menu",
  },
  {
    id: "open-house",
    name: "Open\nHouse",
    tagline: "FOR REAL ESTATE & ARCHITECTS",
    accent: "#1e3a5f",
    image: unsplash("1600585154340-be6161a56a0c"),
    typicalPages: 8,
    typicalWeeks: 4,
    highlight: "Property listings",
  },
  {
    id: "launch-pad",
    name: "Launch\nPad",
    tagline: "FOR SAAS & STARTUPS",
    accent: "#6c5cff",
    image: unsplash("1551434678-e076c223a692"),
    typicalPages: 6,
    typicalWeeks: 3,
    highlight: "Product demo",
  },
  {
    id: "runway-store",
    name: "Runway\nStore",
    tagline: "FOR FASHION & E-COMMERCE",
    accent: "#ff2f9c",
    image: unsplash("1509631179647-0177331693ae"),
    typicalPages: 10,
    typicalWeeks: 5,
    highlight: "Online store",
  },
  {
    id: "signature-folio",
    name: "Signature\nFolio",
    tagline: "FOR CREATORS & PORTFOLIOS",
    accent: "#e5e5e5",
    image: unsplash("1452587925148-ce544e77e70d"),
    typicalPages: 4,
    typicalWeeks: 2,
    highlight: "Work gallery",
  },
  {
    id: "pulse-fit",
    name: "Pulse\nFit",
    tagline: "FOR GYMS & WELLNESS",
    accent: "#ef4444",
    image: unsplash("1534438327276-14e5300c3a48"),
    typicalPages: 6,
    typicalWeeks: 3,
    highlight: "Class booking",
  },
  {
    id: "calm-care",
    name: "Calm\nCare",
    tagline: "FOR CLINICS & HEALTHCARE",
    accent: "#0ea5e9",
    image: unsplash("1576091160399-112ba8d25d1d"),
    typicalPages: 7,
    typicalWeeks: 3,
    highlight: "Appointments",
  },
  {
    id: "golden-hour",
    name: "Golden\nHour",
    tagline: "FOR WEDDINGS & EVENTS",
    accent: "#d4a373",
    image: unsplash("1519741497674-611481863552"),
    typicalPages: 5,
    typicalWeeks: 2,
    highlight: "RSVP & gallery",
  },
  {
    id: "grand-stay",
    name: "Grand\nStay",
    tagline: "FOR HOTELS & TRAVEL",
    accent: "#0d9488",
    image: unsplash("1566073771259-6a8506099945"),
    typicalPages: 8,
    typicalWeeks: 4,
    highlight: "Room booking",
  },
  {
    id: "trust-ledger",
    name: "Trust\nLedger",
    tagline: "FOR LAW, FINANCE & CONSULTING",
    accent: "#334155",
    image: unsplash("1486406146926-c627a92ad1ab"),
    typicalPages: 6,
    typicalWeeks: 3,
    highlight: "Consult requests",
  },
]

/** "Skip, I'll describe it myself." */
export const CUSTOM_THEME: Theme = {
  id: "custom",
  name: "Custom",
  tagline: "DESCRIBED IN YOUR BRIEF",
  accent: "#8b7bff",
  image: "",
  typicalPages: 5,
  typicalWeeks: 3,
  highlight: "Your idea",
}

/** Extra weeks each requested feature adds to the rough timeline. */
export const WEEKS_PER_FEATURE = 0.5
