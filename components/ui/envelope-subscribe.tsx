"use client"

/*
 * Envelope subscribe: an email field plus the envelope button. On submit the button melts into an
 * envelope that draws itself, folds and flies off with a particle trail.
 *
 * The original envelope-subscribe source wasn't available when this project was set up, so this
 * is rebuilt from the same engine (see ./envelope-button.tsx), which holds all the animation.
 * The site itself doesn't use this form; it uses EnvelopeButton directly (Stage 1 and the brief).
 */
import * as React from "react"

import { cn } from "@/lib/utils"
import { EnvelopeButton, type EnvelopeButtonHandle } from "@/components/ui/envelope-button"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export interface EnvelopeSubscribeProps {
  onSubscribe: (email: string) => Promise<void>
  label?: string
  className?: string
}

export function EnvelopeSubscribe({ onSubscribe, label = "Subscribe", className }: EnvelopeSubscribeProps) {
  const id = React.useId()
  const env = React.useRef<EnvelopeButtonHandle>(null)
  const [email, setEmail] = React.useState("")
  const [msg, setMsg] = React.useState("")
  const [phase, setPhase] = React.useState<"idle" | "sending" | "sent">("idle")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (phase !== "idle") return
    if (!EMAIL.test(email.trim())) {
      setMsg(email ? "That doesn't look like an email yet." : "Add your email first.")
      return
    }
    setMsg("")
    setPhase("sending")
    const intro = env.current!.toEnvelope()
    try {
      await Promise.all([onSubscribe(email.trim()), intro])
      await env.current!.toDone()
      setPhase("sent")
    } catch {
      await env.current!.reset(true)
      setPhase("idle")
      setMsg("Couldn't subscribe. Try again.")
    }
  }

  return (
    <form onSubmit={submit} noValidate className={cn("w-full max-w-sm space-y-3", className)}>
      <label htmlFor={id} className="block font-mono text-xs tracking-[0.14em] text-white/60 uppercase">
        Email
      </label>
      <input
        id={id}
        type="email"
        autoComplete="email"
        value={email}
        readOnly={phase !== "idle"}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={!!msg}
        aria-describedby={`${id}-m`}
        className="h-12 w-full rounded-xl border border-white/15 bg-white/5 px-4 text-white outline-none focus-visible:ring-2 focus-visible:ring-white/50"
      />
      <p id={`${id}-m`} role={msg ? "alert" : undefined} className="min-h-4 text-xs text-red-300">
        {msg}
      </p>
      <EnvelopeButton ref={env} type="submit" label={label} disabled={phase === "sending"} />
      <p role="status" className="text-sm text-white/70">
        {phase === "sent" ? "You're on the list." : ""}
      </p>
    </form>
  )
}

export default EnvelopeSubscribe
