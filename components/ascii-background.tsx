"use client"

/*
 * ASCII-art background, rendered with Canvas2D.
 *
 * Pipeline (once per resize):
 *   1. cover-fit the source photo to the canvas; build the backdrop for `bgMode`
 *   2. sample the average colour of every `cellSize` cell (at double vertical resolution, so
 *      "halfblocks" has real detail), apply brightness → contrast → saturation → grayscale →
 *      tone curve, and add Sobel edges for `edgeEmphasis`
 * Then every frame (capped at 30fps, paused when off-screen or the tab is hidden):
 *   3. draw the backdrop, then one primitive per cell for `renderMode` through `styleBlend`,
 *      gated by `coverage`, shaped by `density`/`invert`, moved by `animStyle`
 *   4. tint via `overlayBlend`; blur is applied as a CSS filter on the canvas
 *   5. post-effects from `pfx`, 6. lights, 7. the mask back to the plain photo
 *
 * With prefers-reduced-motion (or `animated: false`) it renders one still frame.
 * Everything stops when the component unmounts.
 */
import * as React from "react"

import type { AsciiParams, RenderMode } from "@/lib/ascii-preset"
import { cn } from "@/lib/utils"

const CHARSETS: Record<string, string> = {
  standard: " .:-=+*#%@",
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  binary: " 01",
  minimal: " .:+#",
  letters: " ilocaeRMWB",
}
const HEX = "0123456789ABCDEF"
const MATRIX = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789"
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const TAU = Math.PI * 2
const FPS = 30

/* ---------- helpers ---------- */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v)
/** Stable 0-1 hash per cell. */
const hash = (i: number, seed: number) => {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function curve(points: { x: number; y: number }[]) {
  const pts = [...points].sort((a, b) => a.x - b.x)
  const identity = pts.length === 2 && pts[0].x === 0 && pts[0].y === 0 && pts[1].x === 1 && pts[1].y === 1
  if (identity || pts.length < 2) return null
  return (v: number) => {
    if (v <= pts[0].x) return pts[0].y
    for (let k = 1; k < pts.length; k++) {
      if (v <= pts[k].x) {
        const a = pts[k - 1]
        const b = pts[k]
        return a.y + ((v - a.x) / (b.x - a.x || 1)) * (b.y - a.y)
      }
    }
    return pts[pts.length - 1].y
  }
}

/** brightness → contrast → saturation → grayscale → tone curve, in 0-255. */
function adjuster(p: AsciiParams) {
  const br = p.brightness * 2.55
  const c = p.contrast / 100
  const s = p.saturation / 100
  const gs = p.grayscale / 100
  const tone = curve(p.toneCurve)
  return (r: number, g: number, b: number): [number, number, number] => {
    r = (r + br - 128) * c + 128
    g = (g + br - 128) * c + 128
    b = (b + br - 128) * c + 128
    let y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    r = y + (r - y) * s
    g = y + (g - y) * s
    b = y + (b - y) * s
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    r += (y - r) * gs
    g += (y - g) * gs
    b += (y - b) * gs
    r = clamp255(r)
    g = clamp255(g)
    b = clamp255(b)
    if (tone) {
      r = tone(r / 255) * 255
      g = tone(g / 255) * 255
      b = tone(b / 255) * 255
    }
    return [r, g, b]
  }
}

const canvas2d = (w: number, h: number) => {
  const c = document.createElement("canvas")
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** Draw `img` to cover a w×h canvas, like object-fit: cover. */
function coverFit(img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const c = canvas2d(w, h)
  const x = c.getContext("2d")!
  const s = Math.max(w / img.width, h / img.height)
  const dw = img.width * s
  const dh = img.height * s
  x.imageSmoothingQuality = "high"
  x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
  return c
}

/** Stand-in if the photo can't load: a moonlit sea of layered waves. */
function fallbackSource(w = 1200, h = 800) {
  const c = canvas2d(w, h)
  const x = c.getContext("2d")!
  const sky = x.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, "#0b1a33")
  sky.addColorStop(0.55, "#3b6ea8")
  sky.addColorStop(1, "#06121f")
  x.fillStyle = sky
  x.fillRect(0, 0, w, h)
  const moon = x.createRadialGradient(w * 0.7, h * 0.25, 0, w * 0.7, h * 0.25, h * 0.35)
  moon.addColorStop(0, "rgb(255 255 240 / 0.9)")
  moon.addColorStop(1, "transparent")
  x.fillStyle = moon
  x.fillRect(0, 0, w, h)
  for (let k = 0; k < 7; k++) {
    const base = h * (0.5 + k * 0.07)
    x.beginPath()
    x.moveTo(0, h)
    for (let px = 0; px <= w; px += 8) x.lineTo(px, base + Math.sin(px / (90 + k * 30) + k * 1.7) * (18 + k * 6))
    x.lineTo(w, h)
    x.closePath()
    x.fillStyle = `rgb(${40 + k * 12} ${110 + k * 14} ${170 + k * 10} / ${0.35 + k * 0.08})`
    x.fill()
  }
  return c
}

/* ---------- the sampled grid ---------- */

interface Grid {
  cols: number
  rows: number
  /** adjusted colour per cell, and per half-cell (top/bottom) */
  r: Float32Array
  g: Float32Array
  b: Float32Array
  rt: Float32Array
  gt: Float32Array
  bt: Float32Array
  rb: Float32Array
  gb: Float32Array
  bb: Float32Array
  /** luminance 0-1 (edges included) */
  l: Float32Array
  h1: Float32Array
  h2: Float32Array
}

function sample(photo: HTMLCanvasElement, w: number, h: number, p: AsciiParams): Grid {
  const cell = Math.max(3, p.cellSize)
  const cols = Math.ceil(w / cell)
  const rows = Math.ceil(h / cell)
  const s = canvas2d(cols, rows * 2)
  const sx = s.getContext("2d", { willReadFrequently: true })!
  sx.imageSmoothingQuality = "high"
  sx.drawImage(photo, 0, 0, cols, rows * 2)
  const d = sx.getImageData(0, 0, cols, rows * 2).data
  const adj = adjuster(p)
  const n = cols * rows
  const G: Grid = {
    cols, rows,
    r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n),
    rt: new Float32Array(n), gt: new Float32Array(n), bt: new Float32Array(n),
    rb: new Float32Array(n), gb: new Float32Array(n), bb: new Float32Array(n),
    l: new Float32Array(n), h1: new Float32Array(n), h2: new Float32Array(n),
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x
      const a = ((y * 2) * cols + x) * 4
      const c = ((y * 2 + 1) * cols + x) * 4
      const [r1, g1, b1] = adj(d[a], d[a + 1], d[a + 2])
      const [r2, g2, b2] = adj(d[c], d[c + 1], d[c + 2])
      G.rt[i] = r1; G.gt[i] = g1; G.bt[i] = b1
      G.rb[i] = r2; G.gb[i] = g2; G.bb[i] = b2
      G.r[i] = (r1 + r2) / 2; G.g[i] = (g1 + g2) / 2; G.b[i] = (b1 + b2) / 2
      G.l[i] = (0.2126 * G.r[i] + 0.7152 * G.g[i] + 0.0722 * G.b[i]) / 255
      G.h1[i] = hash(i, 1)
      G.h2[i] = hash(i, 2)
    }
  }
  if (p.edgeEmphasis > 0) {
    const L = G.l.slice()
    const at = (x: number, y: number) => L[Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))]
    const k = p.edgeEmphasis / 100
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)
        const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)
        G.l[y * cols + x] = clamp01(L[y * cols + x] + Math.hypot(gx, gy) * k)
      }
  }
  return G
}

/* ---------- shapes ---------- */

function star(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  c.beginPath()
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 ? r * 0.45 : r
    c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  c.closePath()
  c.fill()
}

function heart(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  c.beginPath()
  c.moveTo(cx, cy + r * 0.7)
  c.bezierCurveTo(cx - r * 1.2, cy - r * 0.1, cx - r * 0.5, cy - r * 1, cx, cy - r * 0.35)
  c.bezierCurveTo(cx + r * 0.5, cy - r * 1, cx + r * 1.2, cy - r * 0.1, cx, cy + r * 0.7)
  c.fill()
}

function hexagon(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  c.beginPath()
  for (let k = 0; k < 6; k++) c.lineTo(cx + Math.cos(Math.PI / 6 + (k * Math.PI) / 3) * r, cy + Math.sin(Math.PI / 6 + (k * Math.PI) / 3) * r)
  c.closePath()
  c.fill()
}

/* ---------- component ---------- */

export interface AsciiBackgroundProps {
  params: AsciiParams
  /** Source photo URL. Must be same-origin or served with CORS headers. */
  src: string
  className?: string
}

export function AsciiBackground({ params: p, src, className }: AsciiBackgroundProps) {
  const ref = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")!
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !p.animated
    const bgColor = p.bgColor ?? "#07070a"
    const font =
      getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono").trim() || "ui-monospace, monospace"

    let source: CanvasImageSource & { width: number; height: number } = fallbackSource()
    let maskImg: HTMLImageElement | null = null
    let w = 0
    let h = 0
    let dpr = 1
    let grid: Grid | null = null
    let photo: HTMLCanvasElement | null = null
    let backdrop: HTMLCanvasElement | null = null
    let masked: HTMLCanvasElement | null = null
    let snap: HTMLCanvasElement | null = null
    let ready = false // photo loaded (or failed and we use the fallback scene)
    let raf = 0
    let last = 0
    let visible = true
    let dead = false
    const t0 = performance.now()

    // film grain tiles, made once
    const grain = Array.from({ length: 4 }, () => {
      const c = canvas2d(128, 128)
      const x = c.getContext("2d")!
      const im = x.createImageData(128, 128)
      for (let k = 0; k < im.data.length; k += 4) {
        const v = Math.random() * 255
        im.data[k] = im.data[k + 1] = im.data[k + 2] = v
        im.data[k + 3] = 255
      }
      x.putImageData(im, 0, 0)
      return c
    })

    const rebuild = () => {
      const r = canvas.getBoundingClientRect()
      w = Math.max(1, Math.round(r.width))
      h = Math.max(1, Math.round(r.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      if (!ready) return
      photo = coverFit(source, w, h)
      try {
        grid = sample(photo, w, h, p)
      } catch {
        // tainted canvas (no CORS): fall back to the built-in scene
        source = fallbackSource()
        photo = coverFit(source, w, h)
        grid = sample(photo, w, h, p)
      }
      if (p.bgMode === "blurred") {
        const k = Math.max(2, p.bgBlur)
        const small = canvas2d(w / k, h / k)
        small.getContext("2d")!.drawImage(photo, 0, 0, small.width, small.height)
        backdrop = canvas2d(w, h)
        const bx = backdrop.getContext("2d")!
        bx.imageSmoothingQuality = "high"
        bx.drawImage(small, 0, 0, w, h)
      } else backdrop = p.bgMode === "original" ? photo : null
      masked = null
      if (p.mask.enabled && maskImg) {
        masked = canvas2d(w, h)
        const mx = masked.getContext("2d")!
        mx.drawImage(photo, 0, 0)
        mx.globalCompositeOperation = p.mask.invert ? "destination-out" : "destination-in"
        mx.drawImage(maskImg, 0, 0, w, h)
      }
      snap = canvas2d(w * dpr, h * dpr)
      canvas.style.filter = p.blurType && p.blurType !== "off" ? `blur(${(p.blurAmount / 100) * 8}px)` : ""
      draw(performance.now())
      canvas.style.opacity = "1"
    }

    /* animation offset for a cell, -1..1 */
    const speed = p.animSpeed.enabled ? 0.2 + (p.animSpeed.intensity / 100) * 1.3 : 1
    const amp = still || !p.animIntensity.enabled ? 0 : (p.animIntensity.intensity / 100) * 0.45
    const motion = (i: number, x: number, y: number, t: number, G: Grid) => {
      switch (p.animStyle) {
        case "wave":
          return Math.sin(x * 0.22 + y * 0.08 - t * 2.2)
        case "pulse":
          return Math.sin(t * 2.4)
        case "ripple": {
          const dx = x - G.cols / 2
          const dy = (y - G.rows / 2) * 1.6
          return Math.sin(Math.sqrt(dx * dx + dy * dy) * 0.35 - t * 3)
        }
        case "flicker":
          return hash(i, Math.floor(t * 12)) * 2 - 1
        case "shimmer":
        default:
          return Math.sin(t * 3.1 + G.h2[i] * TAU) * (0.6 + 0.4 * Math.sin(t * 0.9 + G.h1[i] * 9))
      }
    }

    const draw = (now: number) => {
      const G = grid
      if (!G || !photo) return
      const t = ((now - t0) / 1000) * speed
      const cell = Math.max(3, p.cellSize)
      const mode: RenderMode = p.renderMode
      const cov = p.coverage / 100
      const ramp = p.charSet === "custom" && p.customChars ? p.customChars : CHARSETS[p.charSet] ?? CHARSETS.standard
      const expo = 1 + (50 - p.density) / 100 // density < 50 leans to lighter glyphs/shapes

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = "source-over"
      ctx.globalAlpha = 1
      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, w, h)
      if (backdrop && p.bgMode !== "solid" && p.bgMode !== "none") {
        ctx.globalAlpha = p.bgOpacity / 100
        ctx.drawImage(backdrop, 0, 0, w, h)
        ctx.globalAlpha = 1
      }

      ctx.globalCompositeOperation = p.styleBlend || "source-over"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      // characters are drawn in three size buckets to avoid a font change per glyph
      const buckets: number[][] = [[], [], []]

      for (let y = 0; y < G.rows; y++) {
        for (let x = 0; x < G.cols; x++) {
          const i = y * G.cols + x
          const m = amp ? motion(i, x, y, t, G) : 0
          if (mode !== "matrix" && G.h1[i] > cov + m * amp * 0.35) continue
          let lum = clamp01(G.l[i] + m * amp * 0.5)
          if (p.invert) lum = 1 - lum
          const v = Math.pow(lum, expo)
          const px = x * cell
          const py = y * cell
          const cx = px + cell / 2
          const cy = py + cell / 2
          const col = (a: number) => `rgb(${G.r[i] | 0} ${G.g[i] | 0} ${G.b[i] | 0} / ${a})`
          const alpha = 0.45 + 0.55 * v

          switch (mode) {
            case "characters": {
              const idx = Math.round(v * (ramp.length - 1))
              if (ramp[idx] === " ") break
              buckets[v < 0.34 ? 0 : v < 0.67 ? 1 : 2].push(i, idx)
              break
            }
            case "hexdump":
              ctx.font = `${cell}px ${font}`
              ctx.fillStyle = col(alpha)
              ctx.fillText(HEX[Math.min(15, Math.floor(v * 16))], cx, cy)
              break
            case "matrix": {
              const trail = 14
              const head = (t * 9 + G.h1[x] * G.rows * 4) % (G.rows * 1.6)
              const dist = head - y
              if (dist < 0 || dist > trail) break
              const k = (1 - dist / trail) * (0.35 + 0.65 * lum)
              ctx.font = `${cell}px ${font}`
              ctx.fillStyle = dist < 1 ? `rgb(220 255 225 / ${k})` : `rgb(60 255 120 / ${k})`
              ctx.fillText(MATRIX[Math.floor(G.h2[i] * MATRIX.length + t * 4) % MATRIX.length], cx, cy)
              break
            }
            case "dither":
              if (v > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16) {
                ctx.fillStyle = col(1)
                ctx.fillRect(px, py, cell, cell)
              }
              break
            case "mosaic":
              ctx.fillStyle = col(alpha)
              ctx.fillRect(px, py, cell, cell)
              break
            case "pixel":
              ctx.fillStyle = col(alpha)
              ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1)
              break
            case "dots":
              ctx.fillStyle = col(alpha)
              ctx.beginPath()
              ctx.arc(cx, cy, Math.max(0.4, (v * cell) / 2), 0, TAU)
              ctx.fill()
              break
            case "bubbles": {
              const r = Math.max(0.6, (v * cell) / 2)
              ctx.fillStyle = col(alpha * 0.8)
              ctx.beginPath()
              ctx.arc(cx, cy, r, 0, TAU)
              ctx.fill()
              ctx.fillStyle = `rgb(255 255 255 / ${0.5 * v})`
              ctx.beginPath()
              ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.28, 0, TAU)
              ctx.fill()
              break
            }
            case "rings":
              ctx.strokeStyle = col(alpha)
              ctx.lineWidth = 1
              ctx.beginPath()
              ctx.arc(cx, cy, Math.max(0.6, (v * cell) / 2), 0, TAU)
              ctx.stroke()
              break
            case "cross": {
              const s = (v * cell) / 2
              ctx.strokeStyle = col(alpha)
              ctx.lineWidth = 1
              ctx.beginPath()
              ctx.moveTo(cx - s, cy)
              ctx.lineTo(cx + s, cy)
              ctx.moveTo(cx, cy - s)
              ctx.lineTo(cx, cy + s)
              ctx.stroke()
              break
            }
            case "diamond": {
              const s = (v * cell) / 2
              ctx.fillStyle = col(alpha)
              ctx.beginPath()
              ctx.moveTo(cx, cy - s)
              ctx.lineTo(cx + s, cy)
              ctx.lineTo(cx, cy + s)
              ctx.lineTo(cx - s, cy)
              ctx.fill()
              break
            }
            case "voxel":
              ctx.fillStyle = col(alpha)
              ctx.fillRect(px, py, cell, cell)
              ctx.fillStyle = `rgb(255 255 255 / ${0.25 * v})`
              ctx.fillRect(px, py, cell, cell * 0.22)
              ctx.fillStyle = "rgb(0 0 0 / 0.35)"
              ctx.fillRect(px + cell * 0.78, py, cell * 0.22, cell)
              break
            case "lego":
              ctx.fillStyle = col(1)
              ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1)
              ctx.strokeStyle = `rgb(255 255 255 / ${0.25 + 0.3 * v})`
              ctx.beginPath()
              ctx.arc(cx, cy, cell * 0.28, 0, TAU)
              ctx.stroke()
              break
            case "mixed":
              ctx.fillStyle = col(alpha)
              ctx.strokeStyle = col(alpha)
              if (v < 0.33) {
                ctx.beginPath()
                ctx.arc(cx, cy, Math.max(0.5, cell * 0.15), 0, TAU)
                ctx.fill()
              } else if (v < 0.66) {
                ctx.beginPath()
                ctx.moveTo(cx - cell * 0.3, cy)
                ctx.lineTo(cx + cell * 0.3, cy)
                ctx.moveTo(cx, cy - cell * 0.3)
                ctx.lineTo(cx, cy + cell * 0.3)
                ctx.stroke()
              } else {
                ctx.font = `${cell * 1.1}px ${font}`
                ctx.fillText(ramp[Math.round(v * (ramp.length - 1))] || "#", cx, cy)
              }
              break
            case "lines":
              ctx.fillStyle = col(alpha)
              ctx.fillRect(px, cy - (v * cell) / 2, cell, Math.max(0.5, v * cell))
              break
            case "diagonal":
              ctx.strokeStyle = col(alpha)
              ctx.lineWidth = Math.max(0.5, v * cell * 0.4)
              ctx.beginPath()
              ctx.moveTo(px, py + cell)
              ctx.lineTo(px + cell, py)
              ctx.stroke()
              break
            case "braille": {
              const on = Math.round(v * 8)
              ctx.fillStyle = col(alpha)
              for (let k = 0; k < on; k++) {
                const bx = px + cell * (k % 2 ? 0.68 : 0.32)
                const by = py + cell * (0.15 + 0.23 * Math.floor(k / 2))
                ctx.beginPath()
                ctx.arc(bx, by, Math.max(0.5, cell * 0.08), 0, TAU)
                ctx.fill()
              }
              break
            }
            case "disco": {
              const hue = (G.h2[i] * 360 + t * 140) % 360
              ctx.fillStyle = `hsl(${hue} 90% ${30 + v * 45}% / ${alpha})`
              ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1)
              break
            }
            case "hearts":
              ctx.fillStyle = col(alpha)
              heart(ctx, cx, cy, Math.max(0.6, v * cell * 0.5))
              break
            case "stars":
              ctx.fillStyle = col(alpha)
              star(ctx, cx, cy, Math.max(0.6, v * cell * 0.55))
              break
            case "hexagons":
              ctx.fillStyle = col(alpha)
              hexagon(ctx, cx + (y % 2 ? cell / 2 : 0), cy, cell * 0.58 * (0.35 + 0.65 * v))
              break
            case "triangles":
              ctx.fillStyle = col(alpha)
              ctx.beginPath()
              if ((x + y) % 2) {
                ctx.moveTo(px, py)
                ctx.lineTo(px + cell, py)
                ctx.lineTo(cx, py + cell)
              } else {
                ctx.moveTo(cx, py)
                ctx.lineTo(px + cell, py + cell)
                ctx.lineTo(px, py + cell)
              }
              ctx.fill()
              break
            case "hatch":
              ctx.strokeStyle = col(0.55 + 0.45 * v)
              ctx.lineWidth = 0.8
              ctx.beginPath()
              if (v > 0.15) {
                ctx.moveTo(px, py + cell)
                ctx.lineTo(px + cell, py)
              }
              if (v > 0.4) {
                ctx.moveTo(px, py)
                ctx.lineTo(px + cell, py + cell)
              }
              if (v > 0.65) {
                ctx.moveTo(px, cy)
                ctx.lineTo(px + cell, cy)
              }
              if (v > 0.85) {
                ctx.moveTo(cx, py)
                ctx.lineTo(cx, py + cell)
              }
              ctx.stroke()
              break
            case "contour": {
              const levels = 5 + Math.round(p.density / 10)
              const q = Math.floor(lum * levels)
              const right = x + 1 < G.cols ? Math.floor(clamp01(G.l[i + 1]) * levels) : q
              const down = y + 1 < G.rows ? Math.floor(clamp01(G.l[i + G.cols]) * levels) : q
              ctx.strokeStyle = col(0.8)
              ctx.lineWidth = 1
              ctx.beginPath()
              if (right !== q) {
                ctx.moveTo(px + cell, py)
                ctx.lineTo(px + cell, py + cell)
              }
              if (down !== q) {
                ctx.moveTo(px, py + cell)
                ctx.lineTo(px + cell, py + cell)
              }
              ctx.stroke()
              break
            }
            case "halfblocks":
              ctx.fillStyle = `rgb(${G.rt[i] | 0} ${G.gt[i] | 0} ${G.bt[i] | 0} / ${alpha})`
              ctx.fillRect(px, py, cell, cell / 2)
              ctx.fillStyle = `rgb(${G.rb[i] | 0} ${G.gb[i] | 0} ${G.bb[i] | 0} / ${alpha})`
              ctx.fillRect(px, py + cell / 2, cell, cell / 2)
              break
          }
        }
      }

      // glyphs, sized and coloured by luminance
      if (mode === "characters") {
        const sizes = [cell * 0.95, cell * 1.15, cell * 1.35]
        for (let k = 0; k < 3; k++) {
          const list = buckets[k]
          if (!list.length) continue
          ctx.font = `${sizes[k]}px ${font}`
          for (let j = 0; j < list.length; j += 2) {
            const i = list[j]
            const x = i % G.cols
            const y = (i / G.cols) | 0
            const v = list[j + 1] / (ramp.length - 1)
            ctx.fillStyle = `rgb(${G.r[i] | 0} ${G.g[i] | 0} ${G.b[i] | 0} / ${0.5 + 0.5 * v})`
            ctx.fillText(ramp[list[j + 1]], x * cell + cell / 2, y * cell + cell / 2)
          }
        }
      }

      // tint
      ctx.globalCompositeOperation = "source-over"
      if (p.tintOpacity > 0) {
        ctx.globalCompositeOperation = p.overlayBlend || "source-over"
        ctx.globalAlpha = p.tintOpacity / 100
        ctx.fillStyle = p.tint
        ctx.fillRect(0, 0, w, h)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = "source-over"
      }

      postEffects(now)

      // lights
      if (p.lights.enabled) {
        ctx.globalCompositeOperation = "lighter"
        for (const L of p.lights.points) {
          const r = Math.max(1, L.radius * Math.min(w, h))
          const g = ctx.createRadialGradient(L.x * w, L.y * h, 0, L.x * w, L.y * h, r)
          const c = L.color ?? "#ffffff"
          g.addColorStop(0, c)
          g.addColorStop(1, "transparent")
          ctx.globalAlpha = (L.intensity / 100) * 0.6
          ctx.fillStyle = g
          ctx.fillRect(L.x * w - r, L.y * h - r, r * 2, r * 2)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = "source-over"
      }

      // mask: reveal the plain photo
      if (masked) ctx.drawImage(masked, 0, 0, w, h)
    }

    const postEffects = (now: number) => {
      const fx = p.pfx
      const on = (k: keyof typeof fx) => fx[k]?.enabled && fx[k].intensity > 0
      const I = (k: keyof typeof fx) => fx[k].intensity / 100
      const copy = () => {
        const sx = snap!.getContext("2d")!
        sx.clearRect(0, 0, snap!.width, snap!.height)
        sx.drawImage(canvas, 0, 0)
        return snap!
      }

      if (on("pixelate")) {
        const k = 2 + Math.round(I("pixelate") * 14)
        const small = canvas2d(w / k, h / k)
        small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(small, 0, 0, w, h)
        ctx.imageSmoothingEnabled = true
      }
      if (on("bloom")) {
        const small = canvas2d(w / 10, h / 10)
        small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height)
        ctx.globalCompositeOperation = "lighter"
        ctx.globalAlpha = I("bloom") * 0.6
        ctx.drawImage(small, 0, 0, w, h)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = "source-over"
      }
      if (on("chromatic")) {
        const o = I("chromatic") * 8
        const src = copy()
        ctx.globalCompositeOperation = "lighter"
        ctx.globalAlpha = 0.22
        ctx.drawImage(src, -o, 0, w, h)
        ctx.drawImage(src, o, 0, w, h)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = "source-over"
      }
      if (on("glitch") && Math.random() < I("glitch") * 0.35) {
        const src = copy()
        const bands = 1 + Math.floor(Math.random() * 4)
        for (let k = 0; k < bands; k++) {
          const y = Math.random() * h
          const bh = 4 + Math.random() * 30
          const shift = (Math.random() - 0.5) * 60 * I("glitch")
          ctx.drawImage(src, 0, y * dpr, w * dpr, bh * dpr, shift, y, w, bh)
        }
      }
      if (on("halftone")) {
        const step = 6
        ctx.fillStyle = `rgb(0 0 0 / ${I("halftone") * 0.5})`
        for (let y = 0; y < h; y += step)
          for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) {
            ctx.beginPath()
            ctx.arc(x, y, step * 0.22, 0, TAU)
            ctx.fill()
          }
      }
      if (on("scanLines")) {
        ctx.fillStyle = `rgb(0 0 0 / ${I("scanLines") * 0.55})`
        for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
      }
      if (on("filmGrain")) {
        const tile = grain[Math.floor(now / 50) % grain.length]
        const pat = ctx.createPattern(tile, "repeat")!
        ctx.save()
        ctx.globalCompositeOperation = "overlay"
        ctx.globalAlpha = I("filmGrain") * 0.45
        ctx.translate(Math.random() * 128, Math.random() * 128)
        ctx.fillStyle = pat
        ctx.fillRect(-128, -128, w + 256, h + 256)
        ctx.restore()
      }
      if (on("filmDust")) {
        ctx.fillStyle = `rgb(255 255 255 / ${0.25 + I("filmDust") * 0.5})`
        const n = Math.round(I("filmDust") * 12)
        for (let k = 0; k < n; k++) {
          ctx.beginPath()
          ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.6, 0, TAU)
          ctx.fill()
        }
        if (Math.random() < I("filmDust") * 0.2) ctx.fillRect(Math.random() * w, 0, 1, h)
      }
      if (on("vignette")) {
        const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) / 2)
        g.addColorStop(0, "transparent")
        g.addColorStop(1, `rgb(0 0 0 / ${I("vignette")})`)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }
    }

    const tick = (now: number) => {
      raf = 0
      if (dead) return
      if (visible && !document.hidden && now - last >= 1000 / FPS) {
        last = now
        draw(now)
      }
      schedule()
    }
    const schedule = () => {
      if (!still && !raf && visible && !dead) raf = requestAnimationFrame(tick)
    }

    const ro = new ResizeObserver(() => rebuild())
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      schedule()
    })
    const onVis = () => schedule()

    const img = new Image()
    img.crossOrigin = "anonymous"
    img.decoding = "async"
    img.onload = () => {
      if (dead) return
      source = img
      ready = true
      rebuild()
    }
    img.onerror = () => {
      if (dead) return
      ready = true
      rebuild()
    }
    img.src = src

    if (p.mask.enabled && p.mask.dataUrl) {
      maskImg = new Image()
      maskImg.onload = () => !dead && rebuild()
      maskImg.src = p.mask.dataUrl
    }

    rebuild()
    ro.observe(canvas)
    io.observe(canvas)
    document.addEventListener("visibilitychange", onVis)
    schedule()

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", onVis)
      img.onload = img.onerror = null
      if (maskImg) maskImg.onload = null
    }
  }, [p, src])

  return <canvas ref={ref} aria-hidden className={cn("block h-full w-full opacity-0 transition-opacity duration-1000", className)} />
}
