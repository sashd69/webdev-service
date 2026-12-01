const parse = (hex: string) => {
  const h = hex.replace("#", "")
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16))
}

/** Linear mix of two hex colours, returned as hex (canvas gradients need plain colours). */
export function mix(a: string, b: string, t: number) {
  const A = parse(a)
  const B = parse(b)
  return (
    "#" +
    A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")
  )
}

/** Hex to "r g b" for use inside rgb(... / alpha). */
export function rgbTriplet(hex: string) {
  return parse(hex).join(" ")
}

/** Relative luminance, 0-1. */
export function luminance(hex: string) {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = parse(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Lift very dark accents so they still glow on near-black. */
export function glowable(hex: string) {
  return luminance(hex) < 0.08 ? mix(hex, "#9fb8ff", 0.45) : hex
}
