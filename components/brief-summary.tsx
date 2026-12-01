"use client"

import { CalendarClock, Layers, Sparkles, TriangleAlert } from "lucide-react"

import { useToday } from "@/lib/use-today"
import { WEEKS_PER_FEATURE, type Theme } from "@/lib/themes"

export interface BriefSummaryProps {
  theme: Theme | null
  fallback: Theme
  pages: string[]
  features: string[]
  /** yyyy-mm-dd or "" */
  deadline: string
  flexible: boolean
}

const WEEK = 7 * 24 * 60 * 60 * 1000

/** Typical weeks for the style, plus a little per feature and per page beyond the usual. */
export function estimateWeeks(theme: Theme, pages: number, features: number) {
  const raw = theme.typicalWeeks + features * WEEKS_PER_FEATURE + Math.max(0, pages - theme.typicalPages) * 0.25
  return Math.ceil(raw * 2) / 2
}

const fmtWeeks = (w: number) => `~${Number.isInteger(w) ? w : w.toFixed(1)} weeks`

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

/** Stage 3b's live summary. Sticky beside the form on desktop, under it on mobile. No money. */
export function BriefSummary({ theme, fallback, pages, features, deadline, flexible }: BriefSummaryProps) {
  const today = useToday()
  const basis = theme ?? fallback
  const weeks = estimateWeeks(basis, pages.length, features.length)

  let tight = false
  if (deadline && today) {
    const days = (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number)
      return Date.UTC(y, m - 1, d)
    }
    const available = (days(deadline) - days(today)) / WEEK + (flexible ? 1 : 0)
    tight = available < weeks
  }

  return (
    <aside
      aria-labelledby="summary-title"
      className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm lg:sticky lg:top-8"
    >
      <p id="summary-title" className="font-mono text-[11px] tracking-[0.2em] text-white/50 uppercase">
        Your brief so far
      </p>

      <dl className="mt-5 space-y-5 text-sm">
        <div>
          <dt className="flex items-center gap-2 text-white/50">
            <Sparkles className="size-4" aria-hidden /> Style
          </dt>
          <dd className="mt-1.5 flex items-center gap-2 font-medium">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: basis.accent }} />
            {theme ? theme.name.replace("\n", " ") : "Not picked yet"}
          </dd>
        </div>

        <div>
          <dt className="flex items-center gap-2 text-white/50">
            <Layers className="size-4" aria-hidden /> Pages
          </dt>
          <dd className="mt-1.5">{pages.length ? pages.join(", ") : <span className="text-white/40">None picked</span>}</dd>
        </div>

        <div>
          <dt className="flex items-center gap-2 text-white/50">
            <Sparkles className="size-4" aria-hidden /> Features
          </dt>
          <dd className="mt-1.5">{features.length ? features.join(", ") : <span className="text-white/40">None picked</span>}</dd>
        </div>

        <div>
          <dt className="flex items-center gap-2 text-white/50">
            <CalendarClock className="size-4" aria-hidden /> Deadline
          </dt>
          <dd className="mt-1.5">
            {deadline ? `${fmtDate(deadline)}${flexible ? " (±1 week)" : ""}` : <span className="text-white/40">Not set</span>}
          </dd>
        </div>

        <div className="border-t border-white/10 pt-5">
          <dt className="text-white/50">Rough timeline</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight" aria-live="polite">
            {fmtWeeks(weeks)}
          </dd>
        </div>
      </dl>

      {tight ? (
        <p role="status" className="mt-4 flex gap-2 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-3 text-sm text-amber-100/90">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          That date is tight for this scope. We can suggest a phased launch.
        </p>
      ) : null}

      <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-relaxed text-white/50">
        Pricing is tailored to your brief. We&apos;ll share a quote after we review it.
      </p>
    </aside>
  )
}
