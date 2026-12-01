"use client"

import * as React from "react"

import { EnvelopeButton, type EnvelopeButtonHandle } from "@/components/ui/envelope-button"

export interface RevealButtonProps {
  /** Called at the flash, with its position in the viewport. */
  onRevealed: (at: { x: number; y: number }) => void
  label?: string
}

/* A dark glass pill to sit inside the near-black ASCII scene: ink-dark stops with a faint
   violet → teal sheen sliding through, light text, and a violet glow for the light effects. */
const DARK: [string, string, string] = ["#0d0c14", "#1d1833", "#0c1a20"]
const INK = "#e6e2ff"
const GLOW = "#9d8cff"

/**
 * Stage 1's only control: the envelope-subscribe button and animation without the form.
 * One click plays toEnvelope() then toDone() back to back (~2.3s), then reports the flash.
 */
export function RevealButton({ onRevealed, label = "Choose what you want" }: RevealButtonProps) {
  const env = React.useRef<EnvelopeButtonHandle>(null)
  const [busy, setBusy] = React.useState(false)

  const reveal = async () => {
    if (busy || !env.current) return
    setBusy(true)
    await env.current.toEnvelope()
    const at = await env.current.toDone()
    onRevealed(at)
  }

  return (
    <EnvelopeButton
      ref={env}
      label={label}
      colors={DARK}
      ink={INK}
      glow={GLOW}
      tempo={1.3}
      showCheck={false}
      onClick={reveal}
      aria-busy={busy}
      aria-disabled={busy}
      wrapperClassName="w-[min(20rem,82vw)]"
      className="border border-white/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_0_0_1px_rgb(157_140_255/0.08),0_14px_44px_-16px_var(--eb-glow)] transition-[border-color] hover:border-white/25"
    />
  )
}
