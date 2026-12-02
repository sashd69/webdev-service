"use client"

import * as React from "react"

import { BriefForm } from "@/components/brief-form"
import { RevealTransition } from "@/components/reveal-transition"
import { SealedDoor } from "@/components/sealed-door"
import { ThemePicker } from "@/components/theme-picker"
import type { Theme } from "@/lib/themes"

type Stage = "door" | "revealing" | "open"

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * One page, three stages:
 *   1. the sealed door (fixed, full screen), with the dissolving reveal button
 *   2. the reveal: a pulse blooms where the button dissolved, stage 1 lifts away and stage 3 slides up
 *   3. pick a style (carousel), then the brief form, in normal page flow
 *
 * While the door is shown, stage 3 sits underneath as a fixed, hidden, inert layer. During the
 * reveal it slides up from below the fold. Once open it returns to normal flow at scroll 0, so the
 * switch is seamless, and the door is unmounted.
 */
export default function Page() {
  const [stage, setStage] = React.useState<Stage>("door")
  const [origin, setOrigin] = React.useState({ x: 0, y: 0 })
  const [theme, setTheme] = React.useState<Theme | null>(null)

  const door = React.useRef<HTMLElement>(null)
  const content = React.useRef<HTMLDivElement>(null)
  const picker = React.useRef<HTMLElement>(null)
  const brief = React.useRef<HTMLElement>(null)
  const firstField = React.useRef<HTMLInputElement>(null)
  const justRevealed = React.useRef(false)

  const focusCarousel = () =>
    picker.current?.querySelector<HTMLElement>('[aria-roledescription="carousel"]')?.focus({ preventScroll: true })

  // Deep links and the back button: #choose / #brief skip the door, no hash shows it again.
  React.useEffect(() => {
    const sync = () => {
      if (location.hash === "#choose" || location.hash === "#brief") setStage("open")
      else {
        setStage("door")
        window.scrollTo(0, 0)
      }
    }
    if (location.hash) sync()
    window.addEventListener("popstate", sync)
    return () => window.removeEventListener("popstate", sync)
  }, [])

  // No page scroll until the door is open.
  React.useEffect(() => {
    document.documentElement.style.overflow = stage === "open" ? "" : "hidden"
    return () => {
      document.documentElement.style.overflow = ""
    }
  }, [stage])

  const onRevealed = (at: { x: number; y: number }) => {
    setOrigin(at)
    setStage("revealing")
  }

  const onRevealDone = () => {
    const el = content.current
    if (el) {
      el.style.transform = ""
      el.style.opacity = ""
      el.style.willChange = ""
    }
    window.scrollTo(0, 0)
    justRevealed.current = true
    setStage("open")
    history.pushState(null, "", "#choose")
  }

  // After the reveal commits (door unmounted, stage 3 back in flow), hand focus to the carousel.
  React.useEffect(() => {
    if (stage !== "open" || !justRevealed.current) return
    justRevealed.current = false
    focusCarousel()
  }, [stage])

  const scrollToEl = (el: HTMLElement | null, then?: () => void) => {
    if (!el) return
    const smooth = !reducedMotion()
    el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" })
    if (!then) return
    if (!smooth) return then()
    let fired = false
    const go = () => {
      if (fired) return
      fired = true
      window.removeEventListener("scrollend", go)
      then()
    }
    window.addEventListener("scrollend", go, { once: true })
    window.setTimeout(go, 1200) // browsers without scrollend
  }

  const choose = (t: Theme) => {
    setTheme(t)
    // let the pulse land, then glide down to the brief and put the caret in the first field
    window.setTimeout(
      () => scrollToEl(brief.current, () => firstField.current?.focus({ preventScroll: true })),
      reducedMotion() ? 0 : 280
    )
  }

  const changeStyle = () => scrollToEl(picker.current, focusCarousel)

  const hidden = stage !== "open"

  return (
    <>
      <div
        ref={content}
        inert={stage === "door"}
        aria-hidden={stage === "door" ? true : undefined}
        className={hidden ? "fixed inset-0 z-20 overflow-hidden" : "relative"}
        style={
          stage === "door"
            ? // painted but invisible, so its photos are decoded before the slide starts
              { opacity: 0, pointerEvents: "none", willChange: "transform, opacity" }
            : stage === "revealing"
              ? { willChange: "transform" } // RevealTransition parks it below the fold before the first paint
              : undefined
        }
      >
        <main>
          <ThemePicker ref={picker} onChoose={choose} />
          <BriefForm ref={brief} theme={theme} onChangeStyle={changeStyle} firstFieldRef={firstField} />
        </main>
      </div>

      {stage !== "open" ? <SealedDoor ref={door} onRevealed={onRevealed} /> : null}
      {stage === "revealing" ? (
        <RevealTransition origin={origin} cover={door} target={content} onDone={onRevealDone} />
      ) : null}
    </>
  )
}
