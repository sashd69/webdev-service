"use client"

import * as React from "react"

import { AsciiBackground } from "@/components/ascii-background"
import { RevealButton } from "@/components/reveal-button"
import { HERO_ASCII, HERO_ASCII_SOURCE } from "@/lib/ascii-preset"
import { STUDIO_NAME } from "@/lib/site"

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

export interface SealedDoorProps {
  ref?: React.Ref<HTMLElement>
  onRevealed: (at: { x: number; y: number }) => void
}

/** Stage 1: an animated ASCII landscape, one breathing glow, one button. */
export function SealedDoor({ ref, onRevealed }: SealedDoorProps) {
  return (
    <section
      ref={ref}
      aria-label={`${STUDIO_NAME}, a sealed preview`}
      className="fixed inset-0 z-10 flex h-[100svh] flex-col items-center justify-center overflow-hidden bg-[#07070a] text-white"
    >
      <AsciiBackground params={HERO_ASCII} src={HERO_ASCII_SOURCE} className="absolute inset-0" />

      {/* keep the centre quiet so the button and its line read cleanly */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 24rem 12rem at 50% 50%, rgb(7 7 10 / 0.6), transparent 75%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center opacity-40">
        <div className="door-glow size-[min(40rem,110vw)] rounded-full blur-3xl" />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: "200px 200px" }}
      />

      <p className="absolute top-6 left-1/2 -translate-x-1/2 font-mono text-[11px] tracking-[0.3em] text-white/60 uppercase">
        {STUDIO_NAME}
      </p>

      <div className="relative flex flex-col items-center gap-6">
        <RevealButton onRevealed={onRevealed} />
        <p className="max-w-[80vw] text-center font-mono text-xs tracking-[0.12em] text-white/60">Something is being built for you.</p>
      </div>
    </section>
  )
}
