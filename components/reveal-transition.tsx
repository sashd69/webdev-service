"use client"

import * as React from "react"
import { gsap } from "gsap"
import { useGSAP } from "@gsap/react"

// The animation writes to the target DOM node's style on every frame, which the React Compiler
// lint reads as mutating a prop. The compiler isn't enabled here, so the rule is off for this file.
/* eslint-disable react-hooks/immutability */

gsap.registerPlugin(useGSAP)

export interface RevealTransitionProps {
  /** Where the circle opens from (the envelope's flash), in viewport pixels. */
  origin: { x: number; y: number }
  /** Stage 1: fades, scales back and blurs. */
  cover: React.RefObject<HTMLElement | null>
  /** Stage 3: uncovered by the growing circle. */
  target: React.RefObject<HTMLElement | null>
  onDone: () => void
}

/**
 * Stage 2. A circular clip-path opens from the flash and uncovers Stage 3, while Stage 1 fades
 * back and a thin glowing ring rides the circle's edge. With reduced motion it's a 200ms crossfade.
 */
export function RevealTransition({ origin, cover, target, onDone }: RevealTransitionProps) {
  const ring = React.useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const t = target.current
    const c = cover.current
    if (!t || !c) return
    const { x, y } = origin
    const finish = onDone

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(t, { clipPath: "none", opacity: 0 })
      gsap.timeline({ onComplete: finish })
        .to(t, { opacity: 1, duration: 0.2, ease: "none" }, 0)
        .to(c, { opacity: 0, duration: 0.2, ease: "none" }, 0)
      return
    }

    // circle(N%) is N% of the viewport's diagonal / √2, so the ring can match it in pixels.
    const unit = Math.hypot(window.innerWidth, window.innerHeight) / Math.SQRT2 / 100
    const p = { r: 0 }
    const paint = () => {
      t.style.clipPath = `circle(${p.r}% at ${x}px ${y}px)`
      const px = p.r * unit
      gsap.set(ring.current, { width: px * 2, height: px * 2, left: x - px, top: y - px })
    }
    paint()
    gsap.set(ring.current, { opacity: 1 })

    gsap.timeline({ onComplete: finish })
      .to(p, { r: 150, duration: 1.1, ease: "power4.inOut", onUpdate: paint }, 0)
      .to(c, { opacity: 0, scale: 0.96, filter: "blur(8px)", duration: 1.1, ease: "power3.inOut" }, 0)
      .to(ring.current, { opacity: 0, duration: 0.35, ease: "power1.in" }, 0.8)
    // runs once per reveal; the parent mounts this component fresh each time
  }, [])

  return (
    <div
      ref={ring}
      aria-hidden
      className="pointer-events-none fixed z-40 rounded-full opacity-0"
      style={{
        border: "1.5px solid rgb(200 190 255 / 0.85)",
        boxShadow: "0 0 24px 4px rgb(139 123 255 / 0.55), inset 0 0 24px 2px rgb(124 231 255 / 0.4)",
      }}
    />
  )
}
