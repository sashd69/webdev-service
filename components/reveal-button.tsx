"use client"

/*
 * Stage 1's only control: a dark glass pill that dissolves into light.
 *
 * Idle: a slow violet → teal sheen drifts through the pill and its halo breathes; on a mouse, a
 * soft light follows the cursor.
 * Click: the label blurs away, the halo pulses once, and the pill dissolves left to right into
 * drifting violet/white motes (drawn on a viewport canvas, additive). At ~0.8s it calls
 * onRevealed() with the pill's centre, so the reveal blooms from where the button was.
 * Reduced motion: a 150ms fade, then onRevealed().
 */
import * as React from "react"
import { createPortal } from "react-dom"
import { gsap } from "gsap"
import { useGSAP } from "@gsap/react"

import { cn } from "@/lib/utils"

/* `seed`, `draw` and `reveal` only run from the click handler and requestAnimationFrame, never
   during render. The React Compiler lint rules can't see that, so they're off for this file (the
   compiler itself isn't enabled in this project). */
/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/immutability */

gsap.registerPlugin(useGSAP)

export interface RevealButtonProps {
  /** Called once the dissolve has peaked, with the pill's centre in the viewport. */
  onRevealed: (at: { x: number; y: number }) => void
  label?: string
}

const SHEEN = "linear-gradient(110deg, #0d0c14 0%, #1d1833 35%, #0c1a20 70%, #0d0c14 100%)"
const MOTE_COLORS = ["#9d8cff", "#b9adff", "#7ce7ff", "#e6e2ff", "#ffffff"]
const SWEEP_MS = 520 // left → right dissolve
const REVEAL_AT = 0.8 // seconds after click

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
  r: number
  sprite: number
  seed: number
}

const subscribeNothing = () => () => {}

/** One soft round glow per colour, drawn once and stamped per mote. */
function makeSprites() {
  return MOTE_COLORS.map((c) => {
    const s = document.createElement("canvas")
    s.width = s.height = 32
    const g = s.getContext("2d")!
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, c)
    grd.addColorStop(0.35, c + "99")
    grd.addColorStop(1, c + "00")
    g.fillStyle = grd
    g.fillRect(0, 0, 32, 32)
    return s
  })
}

export function RevealButton({ onRevealed, label = "Choose what you want" }: RevealButtonProps) {
  const root = React.useRef<HTMLDivElement>(null)
  const btn = React.useRef<HTMLButtonElement>(null)
  const halo = React.useRef<HTMLDivElement>(null)
  const text = React.useRef<HTMLSpanElement>(null)
  const cv = React.useRef<HTMLCanvasElement>(null)
  const motes = React.useRef<Mote[]>([])
  const sprites = React.useRef<HTMLCanvasElement[]>([])
  const raf = React.useRef(0)
  const [busy, setBusy] = React.useState(false)
  // client-only, so the portal never renders during prerender
  const mounted = React.useSyncExternalStore(subscribeNothing, () => true, () => false)

  React.useEffect(() => {
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      motes.current = []
    }
  }, [])

  React.useEffect(() => {
    const c = cv.current
    if (!c) return
    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2)
      c.width = window.innerWidth * d
      c.height = window.innerHeight * d
    }
    size()
    window.addEventListener("resize", size)
    return () => window.removeEventListener("resize", size)
  }, [mounted])

  const { contextSafe } = useGSAP({ scope: root })

  const draw = (now: number) => {
    const c = cv.current
    if (!c) {
      raf.current = 0
      return
    }
    const g = c.getContext("2d")!
    const d = Math.min(window.devicePixelRatio || 1, 2)
    g.setTransform(d, 0, 0, d, 0, 0)
    g.clearRect(0, 0, c.width / d, c.height / d)
    g.globalCompositeOperation = "lighter"
    motes.current = motes.current.filter((m) => now - m.born < m.life)
    for (const m of motes.current) {
      const age = now - m.born
      if (age < 0) continue
      const t = age / m.life
      const s = age / 1000
      // drift, rise a little faster over time, and wander sideways
      const x = m.x + m.vx * s + Math.sin(m.seed + s * 5) * 6 * t
      const y = m.y + m.vy * s - 40 * s * s
      const fadeIn = Math.min(1, t / 0.08)
      g.globalAlpha = fadeIn * (1 - t) ** 1.6
      const r = m.r * (1 - 0.45 * t) * 3
      g.drawImage(sprites.current[m.sprite], x - r, y - r, r * 2, r * 2)
    }
    g.globalAlpha = 1
    raf.current = motes.current.length ? requestAnimationFrame(draw) : 0
  }

  /** Fill the pill's capsule with motes; the rim gets brighter, denser ones. */
  const seed = (rect: DOMRect, start: number) => {
    if (!sprites.current.length) sprites.current = makeSprites()
    const rad = rect.height / 2
    const step = 3.5
    const list: Mote[] = []
    for (let y = rect.top + 1; y < rect.bottom - 1; y += step) {
      for (let x = rect.left + 1; x < rect.right - 1; x += step) {
        const dx = x < rect.left + rad ? rect.left + rad - x : x > rect.right - rad ? x - (rect.right - rad) : 0
        const dy = y - (rect.top + rad)
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist > rad) continue
        const rim = rad - dist < 2.5 || y < rect.top + 2.5 || y > rect.bottom - 2.5
        if (!rim && Math.random() > 0.5) continue
        list.push({
          x: x + (Math.random() - 0.5) * step,
          y: y + (Math.random() - 0.5) * step,
          vx: 18 + Math.random() * 55,
          vy: -(16 + Math.random() * 60),
          born: start + ((x - rect.left) / rect.width) * SWEEP_MS + Math.random() * 90,
          life: 650 + Math.random() * 650,
          r: rim ? 1.5 : 0.6 + Math.random() * 1.1,
          sprite: rim ? 3 + ((Math.random() * 2) | 0) : (Math.random() * 3) | 0,
          seed: Math.random() * 6.283,
        })
      }
    }
    motes.current.push(...list)
    if (!raf.current) raf.current = requestAnimationFrame(draw)
  }

  const reveal = contextSafe(() => {
    const b = btn.current
    if (busy || !b) return
    setBusy(true)
    const rect = b.getBoundingClientRect()
    const centre = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.to([b, halo.current], { opacity: 0, duration: 0.15, onComplete: () => onRevealed(centre) })
      return
    }

    seed(rect, performance.now() + 60)
    gsap
      .timeline()
      .to(text.current, { opacity: 0, filter: "blur(6px)", letterSpacing: "0.4em", duration: 0.35, ease: "power2.in" }, 0)
      .to(halo.current, { opacity: 0.95, scale: 1.25, duration: 0.22, ease: "power2.out" }, 0)
      .to(halo.current, { opacity: 0, scale: 1.5, duration: 0.6, ease: "power2.in" }, 0.22)
      .fromTo(b, { "--d": 0 }, { "--d": 1, duration: SWEEP_MS / 1000 + 0.05, ease: "power1.in" }, 0.06)
      .call(() => onRevealed(centre), [], REVEAL_AT)
  })

  const follow = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`)
  }

  // the pill is erased behind a soft edge that sweeps left → right as --d goes 0 → 1
  const mask = "linear-gradient(90deg, transparent calc(var(--d) * 120% - 20%), #000 calc(var(--d) * 120%))"

  return (
    <div ref={root} className="relative w-[min(20rem,82vw)]">
      <div
        ref={halo}
        aria-hidden
        className="reveal-halo pointer-events-none absolute -inset-4 rounded-full opacity-40 blur-2xl"
        style={{ background: "conic-gradient(from 200deg, #9d8cff, transparent 30%, #7ce7ff 55%, transparent 80%, #9d8cff)" }}
      />
      <button
        ref={btn}
        type="button"
        onClick={reveal}
        onPointerMove={follow}
        aria-busy={busy}
        aria-disabled={busy}
        className={cn(
          "reveal-pill group relative grid h-14 w-full place-items-center overflow-hidden rounded-[28px] px-6",
          "font-mono text-[12px] font-semibold tracking-[0.1em] whitespace-nowrap text-[#e6e2ff] uppercase sm:text-[13px] sm:tracking-[0.14em]",
          "border border-white/12 transition-[border-color] hover:border-white/25",
          "shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_0_0_1px_rgb(157_140_255/0.08),0_14px_44px_-16px_rgb(157_140_255/0.6)]",
          "outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b9adff]"
        )}
        style={{
          backgroundImage: SHEEN,
          backgroundSize: "250% 100%",
          ["--d" as string]: 0,
          ["--mx" as string]: "50%",
          ["--my" as string]: "50%",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: "radial-gradient(120px circle at var(--mx) var(--my), rgb(185 173 255 / 0.22), transparent 70%)" }}
        />
        <span ref={text} className="relative">
          {label}
        </span>
      </button>
      {mounted &&
        createPortal(
          <canvas ref={cv} aria-hidden className="pointer-events-none fixed inset-0 z-[100] h-screen w-screen" />,
          document.body
        )}
    </div>
  )
}
