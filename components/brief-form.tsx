"use client"

import * as React from "react"
import { Check, Plus, X } from "lucide-react"

import { BriefSummary } from "@/components/brief-summary"
import { EnvelopeButton, inkFor, type EnvelopeButtonHandle } from "@/components/ui/envelope-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { glowable, mix, rgbTriplet } from "@/lib/color"
import { submitBrief, type BriefData, type ContactMethod } from "@/lib/submit"
import { CUSTOM_THEME, type Theme } from "@/lib/themes"
import { todayISO, useToday } from "@/lib/use-today"
import { cn } from "@/lib/utils"

const PAGES = ["Home", "About", "Services", "Menu/Products", "Gallery", "Blog", "Contact"]
const FEATURES = [
  "Online booking",
  "E-commerce/payments",
  "Blog/CMS",
  "Multi-language",
  "WhatsApp chat",
  "Contact form",
  "SEO setup",
  "Analytics",
]
const ASSETS = ["I have a logo", "I have brand colours", "I need branding too"]
const CONTACTS: { id: ContactMethod; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "call", label: "Call" },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

type Fields = Omit<BriefData, "styleId" | "styleName">
type ErrorKey = "name" | "email" | "business" | "description" | "references" | "deadline"
type Errors = Partial<Record<ErrorKey, string>>

const EMPTY: Fields = {
  name: "",
  email: "",
  phone: "",
  business: "",
  description: "",
  pages: ["Home", "Contact"],
  features: [],
  brandAssets: [],
  references: [""],
  deadline: "",
  flexible: true,
  contact: "email",
}

function isUrl(v: string) {
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`)
    return u.hostname.includes(".")
  } catch {
    return false
  }
}

function validate(f: Fields): Errors {
  const e: Errors = {}
  if (!f.name.trim()) e.name = "Tell us your name."
  if (!f.email.trim()) e.email = "We need an email to reply to."
  else if (!EMAIL.test(f.email.trim())) e.email = "That doesn't look like an email yet."
  if (!f.business.trim()) e.business = "What's the business or brand called?"
  if (f.description.trim().length < 10) e.description = "A sentence or two is enough to start."
  if (f.references.some((r) => r.trim() && !isUrl(r.trim()))) e.references = "One of these links doesn't look right."
  if (f.deadline && f.deadline < todayISO()) e.deadline = "Pick a date from today on."
  return e
}

const ORDER: ErrorKey[] = ["name", "email", "business", "description", "references", "deadline"]

/* ---------- small building blocks ---------- */

function Chip({ on, onClick, children, role = "checkbox" }: { on: boolean; onClick: () => void; children: React.ReactNode; role?: "checkbox" | "radio" }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb)/0.6)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070a]",
        on
          ? "border-[rgb(var(--accent-rgb)/0.8)] bg-[rgb(var(--accent-rgb)/0.16)] text-white"
          : "border-white/12 bg-white/[0.02] text-white/70 hover:border-white/25 hover:text-white"
      )}
    >
      {on ? <Check className="size-3.5" aria-hidden /> : null}
      {children}
    </button>
  )
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return (
    <p id={id} className="mt-1.5 min-h-4 text-xs text-red-300" role={msg ? "alert" : undefined}>
      {msg}
    </p>
  )
}

const inputCls =
  "h-11 rounded-xl border-white/12 bg-white/[0.03] px-3.5 text-base md:text-sm focus-visible:border-[rgb(var(--accent-rgb)/0.8)] focus-visible:ring-[rgb(var(--accent-rgb)/0.3)] dark:bg-white/[0.03]"

/* ---------- the form ---------- */

export interface BriefFormProps {
  ref?: React.Ref<HTMLElement>
  theme: Theme | null
  onChangeStyle: () => void
  /** Receives the first field, so choosing a style can move focus here. */
  firstFieldRef?: React.Ref<HTMLInputElement>
}

/** Stage 3b: the brief. Everything is kept on failure; nothing goes in the URL. */
export function BriefForm({ ref, theme, onChangeStyle, firstFieldRef }: BriefFormProps) {
  const uid = React.useId()
  const today = useToday()
  const env = React.useRef<EnvelopeButtonHandle>(null)
  const [f, setF] = React.useState<Fields>(EMPTY)
  const [errors, setErrors] = React.useState<Errors>({})
  const [tried, setTried] = React.useState(false)
  const [phase, setPhase] = React.useState<"idle" | "sending" | "sent" | "error">("idle")
  const [customPage, setCustomPage] = React.useState("")

  const accent = glowable((theme ?? CUSTOM_THEME).accent)
  const colors: [string, string, string] = [accent, mix(accent, "#ffffff", 0.45), mix(accent, "#7ce7ff", 0.3)]
  const ink = inkFor(colors[1])
  const locked = phase === "sending" || phase === "sent"

  const id = (k: string) => `${uid}-${k}`
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => {
    setF((prev) => {
      const next = { ...prev, [k]: v }
      if (tried) setErrors(validate(next))
      return next
    })
    if (phase === "error") setPhase("idle")
  }
  const toggle = (k: "pages" | "features" | "brandAssets", v: string) =>
    set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v])

  const addCustomPage = () => {
    const v = customPage.trim()
    if (!v || f.pages.some((p) => p.toLowerCase() === v.toLowerCase())) return
    set("pages", [...f.pages, v])
    setCustomPage("")
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (locked) return
    setTried(true)
    const errs = validate(f)
    setErrors(errs)
    const firstBad = ORDER.find((k) => errs[k])
    if (firstBad) {
      const el = document.getElementById(id(firstBad === "references" ? "ref-0" : firstBad))
      el?.focus()
      return
    }

    const t = theme ?? CUSTOM_THEME
    const data: BriefData = {
      ...f,
      styleId: t.id,
      styleName: t.name.replace("\n", " "),
      name: f.name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim(),
      business: f.business.trim(),
      description: f.description.trim(),
      references: f.references.map((r) => r.trim()).filter(Boolean),
    }

    setPhase("sending")
    const intro = env.current!.toEnvelope()
    try {
      await Promise.all([submitBrief(data), intro])
      await env.current!.toDone()
      setPhase("sent")
    } catch {
      await intro.catch(() => {})
      await env.current?.reset(true)
      setPhase("error")
    }
  }

  return (
    <section
      ref={ref}
      id="brief"
      aria-labelledby={id("title")}
      className="relative overflow-x-clip bg-[#07070a] px-4 py-20 text-white sm:px-6 md:py-28"
      style={{ ["--accent-rgb" as string]: rgbTriplet(accent) }}
    >
      {/* the form's glow takes the chosen accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-24 left-1/2 h-[36rem] w-[min(60rem,140vw)] -translate-x-1/2 rounded-full opacity-30 blur-[120px] transition-[background] duration-700"
        style={{ background: `radial-gradient(closest-side, ${accent}, transparent)` }}
      />

      <div className="relative mx-auto max-w-6xl">
        <header className="max-w-2xl">
          <h2 id={id("title")} className="text-4xl font-semibold tracking-[-0.03em] md:text-6xl">
            Tell us what to build
          </h2>
          <p className="mt-4 text-white/60 md:text-lg">
            We&apos;ll review your brief and reply within 24 hours with a plan and a tailored quote.
          </p>
        </header>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="font-mono text-[11px] tracking-[0.2em] text-white/45 uppercase">Style</span>
          <span
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm"
            style={{ borderColor: `${accent}aa`, background: `${accent}22` }}
          >
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: accent, boxShadow: `0 0 12px ${accent}` }} />
            {theme ? theme.name.replace("\n", " ") : "Not picked yet"}
          </span>
          <button
            type="button"
            onClick={onChangeStyle}
            className="inline-flex min-h-11 items-center px-2 text-sm text-white/70 underline-offset-4 outline-none hover:text-white hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {theme ? "Change" : "Pick one"}
          </button>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <form
            onSubmit={submit}
            noValidate
            aria-labelledby={id("title")}
            className="relative rounded-3xl border border-white/10 bg-white/[0.025] p-5 shadow-[0_0_80px_-30px_rgb(var(--accent-rgb)/0.6)] backdrop-blur-sm sm:p-8"
          >
            <fieldset disabled={locked} className="min-w-0 space-y-6">
              <legend className="sr-only">Your brief</legend>

              <div className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
                <div>
                  <Label htmlFor={id("name")} className="mb-2">Name *</Label>
                  <Input
                    ref={firstFieldRef}
                    id={id("name")}
                    autoComplete="name"
                    value={f.name}
                    onChange={(e) => set("name", e.target.value)}
                    aria-invalid={!!errors.name}
                    aria-describedby={id("name-err")}
                    className={inputCls}
                  />
                  <FieldError id={id("name-err")} msg={errors.name} />
                </div>
                <div>
                  <Label htmlFor={id("email")} className="mb-2">Email *</Label>
                  <Input
                    id={id("email")}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={f.email}
                    onChange={(e) => set("email", e.target.value)}
                    aria-invalid={!!errors.email}
                    aria-describedby={id("email-err")}
                    className={inputCls}
                  />
                  <FieldError id={id("email-err")} msg={errors.email} />
                </div>
                <div>
                  <Label htmlFor={id("phone")} className="mb-2">
                    Phone <span className="font-normal text-white/40">(optional)</span>
                  </Label>
                  <Input
                    id={id("phone")}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={f.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    className={inputCls}
                  />
                  <FieldError id={id("phone-err")} />
                </div>
                <div>
                  <Label htmlFor={id("business")} className="mb-2">Business / brand name *</Label>
                  <Input
                    id={id("business")}
                    autoComplete="organization"
                    value={f.business}
                    onChange={(e) => set("business", e.target.value)}
                    aria-invalid={!!errors.business}
                    aria-describedby={id("business-err")}
                    className={inputCls}
                  />
                  <FieldError id={id("business-err")} msg={errors.business} />
                </div>
              </div>

              <div>
                <Label htmlFor={id("description")} className="mb-2">Describe what you need *</Label>
                <Textarea
                  id={id("description")}
                  rows={5}
                  placeholder="What does your business do, who visits the site, and what should they do there?"
                  value={f.description}
                  onChange={(e) => set("description", e.target.value)}
                  aria-invalid={!!errors.description}
                  aria-describedby={id("description-err")}
                  className={cn(inputCls, "h-auto min-h-32 resize-y py-3")}
                />
                <FieldError id={id("description-err")} msg={errors.description} />
              </div>

              <div role="group" aria-labelledby={id("pages-l")}>
                <p id={id("pages-l")} className="mb-3 text-sm font-medium">Pages needed</p>
                <div className="flex flex-wrap gap-2">
                  {[...PAGES, ...f.pages.filter((p) => !PAGES.includes(p))].map((p) => (
                    <Chip key={p} on={f.pages.includes(p)} onClick={() => toggle("pages", p)}>
                      {p}
                    </Chip>
                  ))}
                </div>
                <div className="mt-3 flex max-w-sm gap-2">
                  <Label htmlFor={id("custom-page")} className="sr-only">Add a custom page</Label>
                  <Input
                    id={id("custom-page")}
                    placeholder="Add a page, e.g. Careers"
                    value={customPage}
                    onChange={(e) => setCustomPage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        addCustomPage()
                      }
                    }}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={addCustomPage}
                    aria-label="Add page"
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/12 text-white/80 outline-none hover:border-white/30 focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <Plus className="size-4" aria-hidden />
                  </button>
                </div>
              </div>

              <div role="group" aria-labelledby={id("features-l")}>
                <p id={id("features-l")} className="mb-3 text-sm font-medium">Features</p>
                <div className="flex flex-wrap gap-2">
                  {FEATURES.map((x) => (
                    <Chip key={x} on={f.features.includes(x)} onClick={() => toggle("features", x)}>
                      {x}
                    </Chip>
                  ))}
                </div>
              </div>

              <div role="group" aria-labelledby={id("assets-l")}>
                <p id={id("assets-l")} className="mb-3 text-sm font-medium">Brand assets</p>
                <div className="flex flex-wrap gap-2">
                  {ASSETS.map((x) => (
                    <Chip key={x} on={f.brandAssets.includes(x)} onClick={() => toggle("brandAssets", x)}>
                      {x}
                    </Chip>
                  ))}
                </div>
              </div>

              <div role="group" aria-labelledby={id("refs-l")}>
                <p id={id("refs-l")} className="mb-3 text-sm font-medium">
                  Sites you like <span className="font-normal text-white/40">(up to 3)</span>
                </p>
                <div className="space-y-2">
                  {f.references.map((r, i) => (
                    <div key={i} className="flex gap-2">
                      <Label htmlFor={id(`ref-${i}`)} className="sr-only">Reference site {i + 1}</Label>
                      <Input
                        id={id(`ref-${i}`)}
                        type="url"
                        inputMode="url"
                        placeholder="https://"
                        value={r}
                        onChange={(e) => set("references", f.references.map((x, j) => (j === i ? e.target.value : x)))}
                        aria-invalid={!!errors.references && !!r.trim() && !isUrl(r.trim())}
                        aria-describedby={id("refs-err")}
                        className={inputCls}
                      />
                      {f.references.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => set("references", f.references.filter((_, j) => j !== i))}
                          aria-label={`Remove reference site ${i + 1}`}
                          className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/12 text-white/70 outline-none hover:border-white/30 focus-visible:ring-2 focus-visible:ring-white/60"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
                {f.references.length < 3 ? (
                  <button
                    type="button"
                    onClick={() => set("references", [...f.references, ""])}
                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-white/70 outline-none hover:text-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <Plus className="size-4" aria-hidden /> Add another
                  </button>
                ) : null}
                <FieldError id={id("refs-err")} msg={errors.references} />
              </div>

              <div className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
                <div>
                  <Label htmlFor={id("deadline")} className="mb-2">Deadline</Label>
                  <Input
                    id={id("deadline")}
                    type="date"
                    min={today || undefined}
                    value={f.deadline}
                    onChange={(e) => set("deadline", e.target.value)}
                    aria-invalid={!!errors.deadline}
                    aria-describedby={id("deadline-err")}
                    className={cn(inputCls, "[color-scheme:dark]")}
                  />
                  <FieldError id={id("deadline-err")} msg={errors.deadline} />
                </div>
                <div className="flex min-h-11 items-center gap-3 sm:mt-7 sm:self-start">
                  <Switch
                    id={id("flexible")}
                    checked={f.flexible}
                    onCheckedChange={(v) => set("flexible", v)}
                    className="data-checked:bg-[rgb(var(--accent-rgb))]"
                  />
                  <Label htmlFor={id("flexible")} className="font-normal text-white/80">Flexible ±1 week</Label>
                </div>
              </div>

              <div role="radiogroup" aria-labelledby={id("contact-l")}>
                <p id={id("contact-l")} className="mb-3 text-sm font-medium">Preferred contact</p>
                <div className="flex flex-wrap gap-2">
                  {CONTACTS.map((c) => (
                    <Chip key={c.id} role="radio" on={f.contact === c.id} onClick={() => set("contact", c.id)}>
                      {c.label}
                    </Chip>
                  ))}
                </div>
              </div>
            </fieldset>

            <div className="mt-8 border-t border-white/10 pt-8">
              <EnvelopeButton
                ref={env}
                type="submit"
                label={phase === "sending" ? "Sending…" : "Send my brief"}
                colors={colors}
                ink={ink}
                disabled={phase === "sending" || phase === "sent"}
                aria-busy={phase === "sending"}
                wrapperClassName="mx-auto max-w-sm"
              />
              <div role="status" aria-live="polite" className="mt-5 min-h-6 text-center text-sm">
                {phase === "sent" ? (
                  <p className="text-white">Brief sent. We&apos;ll be in touch with a plan and quote.</p>
                ) : phase === "error" ? (
                  <p className="text-red-300">That didn&apos;t go through. Everything you wrote is still here, so try again.</p>
                ) : null}
              </div>
            </div>
          </form>

          <BriefSummary
            theme={theme}
            fallback={CUSTOM_THEME}
            pages={f.pages}
            features={f.features}
            deadline={f.deadline}
            flexible={f.flexible}
          />
        </div>
      </div>
    </section>
  )
}
