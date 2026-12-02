"use client"

import * as React from "react"
import { gsap } from "gsap"
import { useGSAP } from "@gsap/react"

gsap.registerPlugin(useGSAP)

export interface RevealTransitionProps {
  /** Where the pulse blooms from (the dissolved button's centre), in viewport pixels. */
  origin: { x: number; y: number }
  /** Stage 1: pulses once, then lifts away. */
  cover: React.RefObject<HTMLElement | null>
  /** Stage 3: slides up from below. */
  target: React.RefObject<HTMLElement | null>
  onDone: () => void
}

/**
 * Stage 2: a smooth slide with a pulse.
 *
 *   0.00s  a soft light pulse blooms from that point, and a second, wider one follows it
 *   0.10s  Stage 1 breathes in once, then lifts up and fades, with a slight parallax
 *   0.15s  Stage 3 glides up from below, a glowing seam riding its top edge
 *  ~1.30s  done: everything is cleared and Stage 3 is back in normal flow
 *
 * With reduced motion it's a 200ms crossfade.
 */
export function RevealTransition({ origin, cover, target, onDone }: RevealTransitionProps) {
  const pulseA = React.useRef<HTMLDivElement>(null)
  const pulseB = React.useRef<HTMLDivElement>(null)
  const seam = React.useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const t = target.current
    const c = cover.current
    if (!t || !c) return
    const finish = () => {
      gsap.set(t, { clearProps: "transform,opacity,willChange" })
      onDone()
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.timeline({ onComplete: finish })
        .fromTo(t, { yPercent: 0, y: 0, opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none" }, 0)
        .to(c, { opacity: 0, duration: 0.2, ease: "none" }, 0)
      return
    }

    const h = window.innerHeight
    const { x, y } = origin
    gsap.set([pulseA.current, pulseB.current], { left: x, top: y, xPercent: -50, yPercent: -50 })

    gsap.set(t, { opacity: 1, yPercent: 100, y: 0 }) // park below the fold before the first paint
    const tl = gsap.timeline({ onComplete: finish })
    // pulse
    tl.fromTo(pulseA.current, { scale: 0.05, opacity: 0.95 }, { scale: 1, opacity: 0, duration: 0.85, ease: "power2.out" }, 0)
      .fromTo(pulseB.current, { scale: 0.05, opacity: 0.55 }, { scale: 1, opacity: 0, duration: 1.15, ease: "power2.out" }, 0.12)
      // stage 1: one breath, then lift away
      .to(c, { scale: 1.012, duration: 0.16, ease: "sine.out" }, 0.08)
      .to(c, { scale: 1, duration: 0.2, ease: "sine.inOut" }, 0.24)
      .to(c, { yPercent: -24, opacity: 0, duration: 1.05, ease: "power3.inOut" }, 0.24)
      // stage 3: glide up. Translate only: a scale here would make the browser re-rasterize this
      // photo-heavy layer every frame, which shows as a blank panel on slower machines.
      .fromTo(
        t,
        { yPercent: 100, y: 0 },
        {
          yPercent: 0,
          y: 0,
          duration: 1.15,
          ease: "power4.inOut",
          onUpdate() {
            const top = ((gsap.getProperty(t, "yPercent") as number) / 100) * h
            gsap.set(seam.current, { y: top })
          },
        },
        0.15
      )
      .fromTo(seam.current, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.15)
      .to(seam.current, { opacity: 0, duration: 0.3 }, 1.0)
    // runs once per reveal; the parent mounts this component fresh each time
  }, [])

  return (
    <>
      <div
        ref={pulseA}
        aria-hidden
        className="pointer-events-none fixed z-40 size-[140vmax] rounded-full opacity-0"
        style={{ background: "radial-gradient(closest-side, rgb(255 255 255 / 0.55), rgb(139 123 255 / 0.35) 30%, rgb(124 231 255 / 0.12) 55%, transparent 72%)" }}
      />
      <div
        ref={pulseB}
        aria-hidden
        className="pointer-events-none fixed z-40 size-[220vmax] rounded-full opacity-0"
        style={{ background: "radial-gradient(closest-side, transparent 55%, rgb(124 231 255 / 0.28) 66%, rgb(139 123 255 / 0.18) 72%, transparent 80%)" }}
      />
      <div
        ref={seam}
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-px opacity-0"
        style={{
          background: "linear-gradient(90deg, transparent, rgb(200 190 255 / 0.95) 20%, rgb(124 231 255) 50%, rgb(200 190 255 / 0.95) 80%, transparent)",
          boxShadow: "0 0 18px 3px rgb(139 123 255 / 0.6), 0 0 60px 10px rgb(124 231 255 / 0.25)",
        }}
      />
    </>
  )
}
