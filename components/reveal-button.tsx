"use client"

import * as React from "react"

import { EnvelopeButton, type EnvelopeButtonHandle } from "@/components/ui/envelope-button"

export interface RevealButtonProps {
  /** Called at the flash, with its position in the viewport. */
  onRevealed: (at: { x: number; y: number }) => void
  label?: string
}

/**
 * Stage 1's only control: the envelope-subscribe button and animation without the form.
 * One click plays toEnvelope() then toDone() back to back (~2.3s), then reports the flash.
 */
export function RevealButton({ onRevealed, label = "Reveal your website" }: RevealButtonProps) {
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
      tempo={1.3}
      showCheck={false}
      onClick={reveal}
      aria-busy={busy}
      aria-disabled={busy}
      wrapperClassName="w-[min(20rem,82vw)]"
    />
  )
}
