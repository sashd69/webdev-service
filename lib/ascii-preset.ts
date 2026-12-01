/**
 * Parameters for the ASCII background (components/ascii-background.tsx).
 *
 * The shape follows the 21st.dev ASCII editor's export, so a new look can be pasted straight in.
 * HERO_ASCII is the "Hero - Personal Website" preset used behind Stage 1.
 */

export type RenderMode =
  | "characters" | "dither" | "mosaic" | "pixel" | "dots" | "cross" | "diamond" | "voxel"
  | "lego" | "mixed" | "lines" | "diagonal" | "braille" | "disco" | "hexdump" | "matrix"
  | "rings" | "hearts" | "stars" | "hexagons" | "triangles" | "bubbles" | "hatch" | "contour"
  | "halfblocks"

export type AnimStyle = "wave" | "pulse" | "shimmer" | "ripple" | "flicker"
export type BgMode = "blurred" | "solid" | "original" | "none"
export type PfxKey =
  | "scanLines" | "vignette" | "bloom" | "chromatic" | "filmGrain" | "glitch" | "halftone"
  | "pixelate" | "filmDust"

export interface Toggle {
  enabled: boolean
  /** 0-100 */
  intensity: number
}

export interface LightPoint {
  /** 0-1 across the canvas */
  x: number
  y: number
  /** 0-1 of the canvas's shorter side */
  radius: number
  /** 0-100 */
  intensity: number
  color?: string
}

export interface AsciiParams {
  renderMode: RenderMode
  bgMode: BgMode
  bgBlur: number
  bgOpacity: number
  cellSize: number
  coverage: number
  invert: boolean
  styleBlend: GlobalCompositeOperation
  charSet: string
  customChars: string
  brightness: number
  contrast: number
  edgeEmphasis: number
  density: number
  toneCurve: { x: number; y: number }[]
  tint: string
  tintOpacity: number
  overlayBlend: GlobalCompositeOperation
  saturation: number
  grayscale: number
  blurType: string
  blurAmount: number
  pfx: Record<PfxKey, Toggle>
  animated: boolean
  animStyle: AnimStyle
  animSpeed: Toggle
  animIntensity: Toggle
  lights: { enabled: boolean; points: LightPoint[] }
  mask: { enabled: boolean; invert: boolean; dataUrl: string | null }
  /** Colour behind everything for bgMode "solid", and the page colour elsewhere. */
  bgColor?: string
}

/**
 * The source photo, self-hosted from public/ (originally 21st.dev's ascii-editor demo image).
 * It must be same-origin or served with CORS headers, or the canvas can't read its pixels.
 */
export const HERO_ASCII_SOURCE = "/gen-nature-wave.webp"

export const HERO_ASCII: AsciiParams = {
  renderMode: "characters",
  bgMode: "original",
  bgBlur: 12,
  bgOpacity: 30,
  cellSize: 9,
  coverage: 37,
  invert: false,
  styleBlend: "color-dodge",
  charSet: "standard",
  customChars: "",
  brightness: 0,
  contrast: 158,
  edgeEmphasis: 0,
  density: 20,
  toneCurve: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ],
  tint: "#3ca6ff",
  tintOpacity: 0,
  overlayBlend: "multiply",
  saturation: 100,
  grayscale: 0,
  blurType: "off",
  blurAmount: 35,
  pfx: {
    vignette: { enabled: false, intensity: 38 },
    scanLines: { enabled: false, intensity: 40 },
    chromatic: { enabled: false, intensity: 15 },
    bloom: { enabled: false, intensity: 25 },
    filmGrain: { enabled: false, intensity: 30 },
    glitch: { enabled: false, intensity: 20 },
    pixelate: { enabled: false, intensity: 15 },
    halftone: { enabled: false, intensity: 20 },
    filmDust: { enabled: false, intensity: 20 },
  },
  animated: true,
  animStyle: "shimmer",
  animSpeed: { enabled: true, intensity: 100 },
  animIntensity: { enabled: true, intensity: 60 },
  lights: { enabled: false, points: [] },
  mask: { enabled: false, invert: false, dataUrl: null },
  bgColor: "#07070a",
}
