"use client"

import * as React from "react"
import { gsap } from "gsap"

import { HeroCarousel, type HeroCarouselItem } from "@/components/ui/hero-carousel"
import { ShinyButton } from "@/components/ui/shiny-button"
import { STUDIO_NAME } from "@/lib/site"
import { CUSTOM_THEME, THEMES, type Theme } from "@/lib/themes"

const ITEMS: HeroCarouselItem[] = THEMES.map((t) => ({
  id: t.id,
  title: t.name,
  image: t.image,
  credit: t.tagline,
  meta: [`${t.typicalPages} PAGES`, `~${t.typicalWeeks} WKS`, t.highlight.toUpperCase()],
  accent: t.accent,
}))

export interface ThemePickerProps {
  ref?: React.Ref<HTMLElement>
  /** Called with the chosen style, or CUSTOM_THEME for "Skip". */
  onChoose: (theme: Theme) => void
  defaultIndex?: number
}

/** Stage 3a: a full-screen carousel of website styles; the whole screen re-grades to each. */
export function ThemePicker({ ref, onChoose, defaultIndex = 2 }: ThemePickerProps) {
  const section = React.useRef<HTMLElement | null>(null)
  const [index, setIndex] = React.useState(defaultIndex)
  const theme = THEMES[index]

  const setRefs = React.useCallback(
    (el: HTMLElement | null) => {
      section.current = el
      if (typeof ref === "function") ref(el)
      else if (ref) ref.current = el
    },
    [ref]
  )

  const choose = (i: number) => {
    const card = section.current?.querySelectorAll<HTMLElement>("[data-carousel-card]")[i]
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (card && !reduced) {
      gsap.fromTo(
        card,
        { boxShadow: `0 0 0 0 ${THEMES[i].accent}` },
        { boxShadow: `0 0 0 6px transparent, 0 0 60px 10px ${THEMES[i].accent}`, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out", clearProps: "boxShadow" }
      )
      gsap.fromTo(card, { scale: 1 }, { scale: 1.05, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out", clearProps: "scale" })
    }
    onChoose(THEMES[i])
  }

  return (
    <section ref={setRefs} id="choose" aria-label="Pick a style" className="relative h-[100svh] w-full">
      <HeroCarousel
        items={ITEMS}
        index={index}
        onIndexChange={setIndex}
        onSelect={choose}
        brand={STUDIO_NAME}
        label="Website styles"
        actions={
          <>
            <ShinyButton
              label="Choose this style →"
              onClick={() => choose(index)}
              fillColor="#07070a"
              accentColor={theme.accent === "#334155" || theme.accent === "#1e3a5f" ? "#7ca8ff" : theme.accent}
              accentSoftColor="#ffffff"
            />
            <button
              type="button"
              onClick={() => onChoose(CUSTOM_THEME)}
              className="inline-flex min-h-11 items-center font-mono text-xs tracking-[0.14em] text-white/75 uppercase underline-offset-4 outline-none hover:text-white hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-white/70"
            >
              Skip, I&apos;ll describe it myself
            </button>
          </>
        }
      />
    </section>
  )
}
