import { describe, expect, it } from 'vitest'
import {
  STAR_FLOATS_PER_VERTEX,
  buildGalaxyStarBuffer,
  galaxyDiscSpanPx,
  hexToRgbNorm,
  screenToGalaxyDisc,
} from './binaryOrbits'

describe('binaryOrbits math & star generation', () => {
  it('parses hex colors to normalized RGB', () => {
    expect(hexToRgbNorm('#000000')).toEqual([0, 0, 0])
    expect(hexToRgbNorm('#FFFFFF')).toEqual([1, 1, 1])
    const [r, g, b] = hexToRgbNorm('#4D93FF')
    expect(r).toBeCloseTo(77 / 255, 4)
    expect(g).toBeCloseTo(147 / 255, 4)
    expect(b).toBeCloseTo(1, 4)
  })

  it('inverse-projects screen center onto the galaxy origin and matches tilted forward projection', () => {
    const cfg = { centerX: 0.54, centerY: 0.44, scale: 1.08, tiltDeg: 62, rollDeg: -10 }
    const w = 1440
    const h = 900

    const origin = screenToGalaxyDisc(cfg.centerX * w, cfg.centerY * h, w, h, cfg)
    expect(origin).not.toBeNull()
    expect(origin?.x).toBeCloseTo(0, 6)
    expect(origin?.y).toBeCloseTo(0, 6)

    // Forward-project a sample midplane point (dx, dy) and confirm screenToGalaxyDisc recovers it.
    const dx = 0.32
    const dy = -0.24
    const tilt = (cfg.tiltDeg * Math.PI) / 180
    const roll = (cfg.rollDeg * Math.PI) / 180
    const zCam = -(dy * Math.sin(tilt))
    const persp = 1 / (1 - zCam * 0.36)
    const x1 = dx
    const y1 = dy * Math.cos(tilt)
    const x2 = x1 * Math.cos(roll) - y1 * Math.sin(roll)
    const y2 = x1 * Math.sin(roll) + y1 * Math.cos(roll)
    const span = galaxyDiscSpanPx(w, h, cfg.scale)
    const clientX = cfg.centerX * w + x2 * persp * span
    const clientY = cfg.centerY * h - y2 * persp * span

    const recovered = screenToGalaxyDisc(clientX, clientY, w, h, cfg)
    expect(recovered).not.toBeNull()
    expect(recovered?.x).toBeCloseTo(dx, 5)
    expect(recovered?.y).toBeCloseTo(dy, 5)
  })

  it('builds deterministic star buffers respecting innerVoid and finite bounds', () => {
    const buf = buildGalaxyStarBuffer(200, 0.25)
    expect(buf.length).toBe(200 * STAR_FLOATS_PER_VERTEX)
    for (let i = 0; i < 200; i++) {
      const r = buf[i * STAR_FLOATS_PER_VERTEX] ?? 0
      const angle = buf[i * STAR_FLOATS_PER_VERTEX + 1] ?? 0
      expect(r).toBeGreaterThanOrEqual(0.25)
      expect(r).toBeLessThanOrEqual(1.061)
      expect(Number.isFinite(angle)).toBe(true)
    }
  })
})
