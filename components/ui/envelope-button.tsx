"use client"

/*
 * The envelope button: the animated half of `envelope-subscribe`, without the form.
 *
 * Keeps: the gradient pill and its shifting gradient, the breathing halo, the cursor tilt and
 * light, the canvas particle engine, `toEnvelope()` (the button melts into a seal and an envelope
 * draws itself) and `toDone()` (the envelope folds, flies off on a curve with a particle trail,
 * then a flash).
 *
 * The parent drives it through a ref:
 *   await ref.current.toEnvelope()
 *   const flash = await ref.current.toDone()   // resolves at the flash, with its viewport position
 *   await ref.current.reset(true)              // back to the pill, with a shake (e.g. on error)
 *
 * The particle canvas and the flash are portalled to <body> and positioned in viewport
 * coordinates, so the flight can leave the button's box (and its tilt) without being clipped.
 */
import * as React from "react"
import { createPortal } from "react-dom"
import { gsap } from "gsap"
import { MotionPathPlugin } from "gsap/MotionPathPlugin"
import { useGSAP } from "@gsap/react"

import { cn } from "@/lib/utils"

/* The engine below is imperative animation code: `loop`, `spawn`, `toEnvelope`, `toDone` and
   `reset` only ever run from click handlers, GSAP callbacks and requestAnimationFrame, never during
   render. The React Compiler lint rules can't see that, so they're switched off for this file
   (the compiler itself is not enabled in this project). */
/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/immutability */

const subscribeNothing = () => () => {}

gsap.registerPlugin(useGSAP, MotionPathPlugin)

export interface EnvelopeButtonHandle {
  /** Button melts into a seal, envelope draws itself. Resolves when drawn. */
  toEnvelope: () => Promise<void>
  /** Fold, fly, flash. Resolves at the flash with its position in the viewport. */
  toDone: () => Promise<{ x: number; y: number }>
  /** Back to the pill (after an error), optionally with a shake. */
  reset: (shake?: boolean) => Promise<void>
}

export interface EnvelopeButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children" | "color"> {
  ref?: React.Ref<EnvelopeButtonHandle>
  /** Text on the pill. */
  label: string
  /** Three gradient stops. @default violet → cyan → lilac */
  colors?: [string, string, string]
  /** Label / icon colour on the pill. @default "#07070a" */
  ink?: string
  /** Playback speed of the whole sequence. @default 1 */
  tempo?: number
  /**
   * Colour of the light: halo, button shadow, sparks, rings, the flying envelope and the flash.
   * Set it when the pill itself is dark, so the motion still glows. @default the middle gradient stop
   */
  glow?: string
  /** Show the check and rings on the pill after the flash. @default true */
  showCheck?: boolean
  wrapperClassName?: string
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  r: number
  c: string
}

export const DEFAULT_COLORS: [string, string, string] = ["#8b7bff", "#7ce7ff", "#c4a8ff"]

const still = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Black or white, whichever reads better on `hex`. */
export function inkFor(hex: string) {
  const h = hex.replace("#", "")
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return L > 0.3 ? "#07070a" : "#ffffff"
}

export function EnvelopeButton({
  ref,
  label,
  colors = DEFAULT_COLORS,
  ink = "#07070a",
  tempo = 1,
  glow,
  showCheck = true,
  className,
  wrapperClassName,
  type = "button",
  style,
  ...rest
}: EnvelopeButtonProps) {
  const root = React.useRef<HTMLDivElement>(null)
  const wrap = React.useRef<HTMLDivElement>(null)
  const btn = React.useRef<HTMLButtonElement>(null)
  const fly = React.useRef<HTMLSpanElement>(null)
  const cv = React.useRef<HTMLCanvasElement>(null)
  const flash = React.useRef<HTMLDivElement>(null)
  const parts = React.useRef<Particle[]>([])
  const raf = React.useRef(0)
  const bob = React.useRef<gsap.core.Tween | null>(null)
  const shimmer = React.useRef<gsap.core.Tween | null>(null)
  // true on the client only, so the portal never renders during SSR
  const mounted = React.useSyncExternalStore(subscribeNothing, () => true, () => false)

  const [c0, c1, c2] = colors
  const gradient = `linear-gradient(110deg, ${c0} 0%, ${c1} 35%, ${c2} 70%, ${c0} 100%)`
  const g = glow ?? c1
  const sparks = React.useMemo(
    () => (glow ? [glow, glow, "#c7f3ff", "#ffffff", "#ffffff"] : [c0, c1, c2, "#ffffff", "#ffffff"]),
    [glow, c0, c1, c2]
  )

  React.useEffect(() => {
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      parts.current = []
    }
  }, [])

  /* ---------- canvas: viewport-sized, only painted while particles live ---------- */
  React.useEffect(() => {
    const c = cv.current
    if (!c) return
    const size = () => {
      const dpr = window.devicePixelRatio || 1
      c.width = window.innerWidth * dpr
      c.height = window.innerHeight * dpr
    }
    size()
    window.addEventListener("resize", size)
    return () => window.removeEventListener("resize", size)
  }, [mounted])

  const loop = () => {
    const c = cv.current
    if (!c) {
      raf.current = 0
      return
    }
    const g = c.getContext("2d")!
    const dpr = window.devicePixelRatio || 1
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = "lighter"
    parts.current = parts.current.filter((p) => p.life < p.max)
    for (const p of parts.current) {
      p.life++
      p.vy += 0.045
      p.vx *= 0.985
      p.vy *= 0.985
      p.x += p.vx
      p.y += p.vy
      const t = 1 - p.life / p.max
      g.globalAlpha = Math.max(0, t) * 0.9
      const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2)
      grd.addColorStop(0, p.c)
      grd.addColorStop(1, "transparent")
      g.fillStyle = grd
      g.beginPath()
      g.arc(p.x, p.y, p.r * 3.2 * (0.4 + t * 0.6), 0, 6.283)
      g.fill()
    }
    raf.current = parts.current.length ? requestAnimationFrame(loop) : 0
  }

  const spawn = (x: number, y: number, n: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283
      const s = speed * (0.3 + Math.random())
      parts.current.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0,
        max: 30 + Math.random() * 40,
        r: 1.2 + Math.random() * 2.2,
        c: sparks[(Math.random() * sparks.length) | 0],
      })
    }
    if (!raf.current) raf.current = requestAnimationFrame(loop)
  }

  const centerOf = (el: Element) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }

  const { contextSafe } = useGSAP({ scope: root })

  /* ---------- ambient: shifting gradient, breathing halo, cursor tilt + light ---------- */
  useGSAP(
    () => {
      if (still()) return
      const b = btn.current!
      gsap.to(".eb-halo", { opacity: 0.6, scale: 1.06, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1 })
      shimmer.current = gsap.to(b, { backgroundPosition: "200% 0", duration: 5, ease: "none", repeat: -1 })
      if (!window.matchMedia("(pointer: fine)").matches) return
      gsap.set(b, { transformPerspective: 600 })
      const rx = gsap.quickTo(b, "rotationX", { duration: 0.5, ease: "power3.out" })
      const ry = gsap.quickTo(b, "rotationY", { duration: 0.5, ease: "power3.out" })
      const move = (e: PointerEvent) => {
        const r = b.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width - 0.5
        const py = (e.clientY - r.top) / r.height - 0.5
        ry(px * 14)
        rx(-py * 14)
        b.style.setProperty("--mx", `${e.clientX - r.left}px`)
        b.style.setProperty("--my", `${e.clientY - r.top}px`)
      }
      const leave = () => {
        rx(0)
        ry(0)
      }
      b.addEventListener("pointermove", move)
      b.addEventListener("pointerleave", leave)
      return () => {
        b.removeEventListener("pointermove", move)
        b.removeEventListener("pointerleave", leave)
      }
    },
    { scope: root }
  )

  /* ---------- step 1: button melts into a seal, envelope draws itself ---------- */
  const toEnvelope = contextSafe(() => {
    const b = btn.current!
    const fast = still()
    shimmer.current?.kill()
    gsap.set(b, { width: b.offsetWidth })
    gsap.to(b, { rotationX: 0, rotationY: 0, duration: 0.2 })
    const tl = gsap.timeline().timeScale(tempo)
    tl.to(".eb-label", { opacity: 0, y: fast ? 0 : -8, duration: 0.15 })
    if (fast) tl.set(b, { width: 56 }).to(".eb-env", { opacity: 1, duration: 0.2 })
    else
      tl.to(b, { width: 56, duration: 0.55, ease: "elastic.out(1,0.7)" }, 0.05)
        .set(".eb-env", { opacity: 1 }, 0.3)
        .fromTo(".eb-env .draw", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, ease: "power2.out", stagger: 0.12 }, 0.3)
        .fromTo(".eb-flap", { scaleY: 1 }, { scaleY: -1, svgOrigin: "12 7", duration: 0.35, ease: "back.out(2)" }, 0.75)
    return new Promise<void>((resolve) => {
      tl.eventCallback("onComplete", () => {
        // Idle bob while the parent waits (e.g. on a network request).
        if (!fast) bob.current = gsap.to(".eb-env", { y: -2.5, rotation: 3, duration: 0.55, ease: "sine.inOut", yoyo: true, repeat: -1 })
        resolve()
      })
    })
  })

  /* ---------- step 2: fold, launch on a curve with a particle trail, flash ---------- */
  const toDone = contextSafe(() => {
    bob.current?.kill()
    const fast = still()
    const tl = gsap.timeline().timeScale(tempo)
    let resolveFlash!: (p: { x: number; y: number }) => void
    const atFlash = new Promise<{ x: number; y: number }>((r) => (resolveFlash = r))

    const checkIn = () => {
      if (!showCheck) return
      tl.set(".eb-check", { opacity: 1 }).fromTo(
        ".eb-check path",
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.5, ease: "power3.out", immediateRender: false }
      )
    }

    if (fast) {
      tl.to(".eb-env", { opacity: 0, duration: 0.15 }).add(() => resolveFlash(centerOf(btn.current!)))
      checkIn()
      return atFlash
    }

    tl.to(".eb-env", { y: 0, rotation: 0, duration: 0.1 })
      .to(".eb-flap", { scaleY: 1, svgOrigin: "12 7", duration: 0.25, ease: "power2.in" })
      .to(".eb-env", { scaleX: 0.62, scaleY: 0.82, duration: 0.22, ease: "power2.inOut" }) // fold
      .to(".eb-env", { scale: 1.25, duration: 0.14, ease: "power2.out" })
      .set(".eb-env", { opacity: 0 })
      .set(fly.current, { opacity: 1, x: 0, y: 0, rotation: -20, scale: 1 })
      .to(fly.current, {
        duration: 1.15,
        ease: "power2.inOut",
        motionPath: {
          path: [
            { x: 0, y: 0 },
            { x: -70, y: -90 },
            { x: 40, y: -210 },
            { x: 150, y: -250 },
          ],
          curviness: 1.6,
          autoRotate: 90,
        },
        scale: 0.45,
        onUpdate() {
          const c = centerOf(fly.current!)
          spawn(c.x, c.y, 3, 1.1)
        },
      })
      .to(".eb-fly svg", { rotation: 360, duration: 1.15, ease: "power1.in", transformOrigin: "50% 50%" }, "<")
      .set(fly.current, { opacity: 0 })
      .add(() => {
        const c = centerOf(fly.current!)
        spawn(c.x, c.y, 70, 4.6)
        spawn(c.x, c.y, 24, 2)
        gsap.set(flash.current, { left: c.x, top: c.y })
        resolveFlash(c)
      })
      .fromTo(flash.current, { opacity: 0.9, scale: 0.2 }, { opacity: 0, scale: 1.6, duration: 0.7, ease: "power2.out", immediateRender: false }, "<")
      .to(".eb-halo", { opacity: 0.85, scale: 1.12, duration: 0.25, yoyo: true, repeat: 1 }, "<")
    if (showCheck) {
      checkIn()
      tl.add(() => {
        const c = centerOf(btn.current!)
        spawn(c.x, c.y, 36, 3.2)
      }, "<0.1")
        .fromTo(btn.current, { scale: 1 }, { scale: 1.14, duration: 0.15, yoyo: true, repeat: 1, ease: "power1.inOut" }, "<")
        .fromTo(".eb-ring", { scale: 1, opacity: 0.7 }, { scale: 2.6, opacity: 0, duration: 0.9, stagger: 0.16, ease: "power2.out", immediateRender: false }, "<")
    }
    return atFlash
  })

  /* ---------- back to the pill ---------- */
  const reset = contextSafe((shake = false) => {
    bob.current?.kill()
    const fast = still()
    const tl = gsap.timeline()
    tl.to(".eb-env,.eb-check", { opacity: 0, duration: 0.15 })
      .to(btn.current, { width: wrap.current!.offsetWidth, duration: fast ? 0.01 : 0.5, ease: "elastic.out(1,0.8)" }, 0.1)
      .to(".eb-label", { opacity: 1, y: 0, duration: 0.2 }, fast ? 0 : 0.4)
    if (shake && !fast) tl.fromTo(wrap.current, { x: 0 }, { keyframes: { x: [-9, 9, -6, 6, 0] }, duration: 0.45 }, 0.1)
    return new Promise<void>((resolve) => {
      tl.eventCallback("onComplete", () => {
        gsap.set(btn.current, { clearProps: "width,scale" })
        gsap.set(".eb-env,.eb-check,.eb-label", { clearProps: "all" })
        gsap.set(fly.current, { clearProps: "all" })
        gsap.set(".eb-env .draw,.eb-check path", { strokeDashoffset: 1 })
        if (!fast) shimmer.current = gsap.to(btn.current, { backgroundPosition: "200% 0", duration: 5, ease: "none", repeat: -1 })
        resolve()
      })
    })
  })

  React.useImperativeHandle(ref, () => ({ toEnvelope, toDone, reset }), [toEnvelope, toDone, reset])

  return (
    <div ref={root} className={cn("relative w-full", wrapperClassName)}>
      <div
        aria-hidden
        className="eb-halo pointer-events-none absolute -inset-3 rounded-full opacity-35 blur-2xl"
        style={{
          background: glow
            ? `conic-gradient(from 200deg, ${glow}, transparent 30%, ${glow} 55%, transparent 80%, ${glow})`
            : `conic-gradient(from 200deg, ${c0}, ${c1}, ${c2}, ${c0})`,
        }}
      />
      <div ref={wrap} className="relative flex justify-center">
        <button
          ref={btn}
          type={type}
          {...rest}
          style={{
            backgroundImage: gradient,
            backgroundSize: "250% 100%",
            color: ink,
            ["--mx" as string]: "50%",
            ["--my" as string]: "50%",
            ["--eb-glow" as string]: `color-mix(in srgb, ${g} 60%, transparent)`,
            ...style,
          }}
          className={cn(
            "relative grid h-14 w-full place-items-center rounded-[28px] px-6 font-mono text-[13px] font-semibold tracking-[0.14em] uppercase",
            "shadow-[0_12px_40px_-10px_var(--eb-glow)] outline-none",
            "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
            className
          )}
        >
          {/* cursor light */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            style={{ background: "radial-gradient(140px circle at var(--mx) var(--my), rgb(255 255 255 / 0.5), transparent 70%)", mixBlendMode: "soft-light" }}
          />
          <span className="eb-label relative">{label}</span>
          <svg className="eb-env pointer-events-none absolute opacity-0" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect className="draw" x="3" y="7" width="18" height="12" rx="2.2" pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
            <polyline className="eb-flap draw" points="3.4,7.6 12,13.6 20.6,7.6" pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
          </svg>
          <svg className="eb-check pointer-events-none absolute opacity-0" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 12.5l4 4 8-9" pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
          </svg>
          {[0, 1].map((i) => (
            <span key={i} aria-hidden className="eb-ring pointer-events-none absolute size-14 rounded-full border-2 opacity-0" style={{ borderColor: g }} />
          ))}
        </button>
        <span ref={fly} aria-hidden className="eb-fly pointer-events-none absolute top-1/2 left-1/2 -mt-4 -ml-4 opacity-0">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#07070a" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 10px ${g})` }}>
            <rect x="3" y="7" width="18" height="12" rx="2.2" fill={g} />
            <polyline points="3.4,7.6 12,13.6 20.6,7.6" />
          </svg>
        </span>
      </div>
      {mounted &&
        createPortal(
          <>
            <canvas ref={cv} aria-hidden className="pointer-events-none fixed inset-0 z-[100] h-screen w-screen" />
            <div
              ref={flash}
              aria-hidden
              className="pointer-events-none fixed z-[99] -ml-56 -mt-56 size-[28rem] rounded-full opacity-0"
              style={{ background: `radial-gradient(circle, #ffffff 0%, ${g} 25%, transparent 65%)`, mixBlendMode: "plus-lighter" }}
            />
          </>,
          document.body
        )}
    </div>
  )
}

export default EnvelopeButton
