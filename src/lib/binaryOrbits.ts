import type { LandingConfig } from '../schemas/landing'

export type GalaxyBackdropConfig = LandingConfig['galaxyBackdrop']

/** Deterministic 32-bit PRNG (Mulberry32) for reproducible star distributions. */
export function makeMulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Parse a `#RRGGBB` hex color into normalized linear-ready `[r, g, b]` floats (`0..1`). */
export function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  const n = Number.parseInt(clean, 16)
  if (!Number.isFinite(n) || clean.length !== 6) return [1, 1, 1]
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/**
 * Compute the galaxy disc reference radius in CSS pixels for a viewport,
 * scaling smoothly across desktop and mobile aspect ratios.
 */
export function galaxyDiscSpanPx(width: number, height: number, scale: number): number {
  return Math.max(width, height) * 0.48 * scale
}

/**
 * Inverse-project a screen pointer coordinate `(clientX, clientY)` onto the
 * tilted, rolled galaxy midplane (`z = 0`). Returns `null` when grazing the horizon.
 */
export function screenToGalaxyDisc(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
  cfg: Pick<GalaxyBackdropConfig, 'centerX' | 'centerY' | 'scale' | 'tiltDeg' | 'rollDeg'>,
): { x: number; y: number } | null {
  if (width <= 0 || height <= 0) return null
  const span = galaxyDiscSpanPx(width, height, cfg.scale)
  if (span <= 1e-6) return null

  const sx = (clientX - cfg.centerX * width) / span
  const sy = (cfg.centerY * height - clientY) / span

  const roll = (cfg.rollDeg * Math.PI) / 180
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  const ux = sx * cosR + sy * sinR
  const uy = -sx * sinR + sy * cosR

  const tilt = (cfg.tiltDeg * Math.PI) / 180
  const cosT = Math.cos(tilt)
  const sinT = Math.sin(tilt)

  const denom = cosT - uy * sinT * 0.36
  if (Math.abs(denom) < 0.08) return null

  const dy = uy / denom
  const persp = 1 / (1 + dy * sinT * 0.36)
  if (!Number.isFinite(persp) || persp <= 0.1) return null

  const dx = ux / persp
  if (dx * dx + dy * dy > 4.0) return null
  return { x: dx, y: dy }
}

export const STAR_FLOATS_PER_VERTEX = 5

/**
 * Generate interleaved star attributes `[radius, angle, scatter, height, seed]`
 * for GPU upload.
 */
export function buildGalaxyStarBuffer(count: number, innerVoid: number): Float32Array {
  const rand = makeMulberry32(20261215)
  const data = new Float32Array(count * STAR_FLOATS_PER_VERTEX)
  const minR = Math.max(0, Math.min(0.6, innerVoid))

  for (let i = 0; i < count; i++) {
    const u = rand()
    // Concentrate stars in the inner disc & bulge while letting outer arms taper naturally.
    const r = minR + (1.06 - minR) * Math.pow(u, 1.48)
    const angle = rand() * Math.PI * 2
    // Box-Muller vertical Gaussian offset for disc thickness.
    const u1 = Math.max(1e-6, rand())
    const u2 = rand()
    const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    const height = Math.max(-3.2, Math.min(3.2, gauss))
    // Signed scatter controls angular dispersion & spiral-arm crowding.
    const scatter = (rand() - 0.5) * 2
    const seed = rand()

    const base = i * STAR_FLOATS_PER_VERTEX
    data[base] = r
    data[base + 1] = angle
    data[base + 2] = scatter
    data[base + 3] = height
    data[base + 4] = seed
  }
  return data
}
