import { describe, expect, it } from 'vitest'
import { projectScopeTarget, selectBestAngularCandidate } from './scopeCompass'

describe('scopeCompass pure math', () => {
  it('hides compass when target lies comfortably inside camera view', () => {
    const res = projectScopeTarget(0.05, 0.02, -10, 45, 16 / 9, 0.2, false)
    expect(res.visible).toBe(false)
    expect(res.offScreen).toBe(false)
  })

  it('points right (+90 deg) when target lies off-screen to the right', () => {
    const res = projectScopeTarget(10, 0, -5, 45, 16 / 9, 0.05, false)
    expect(res.visible).toBe(true)
    expect(res.offScreen).toBe(true)
    expect(res.dirX).toBeCloseTo(1, 3)
    expect(res.dirY).toBeCloseTo(0, 3)
    expect(res.arrowDeg).toBeCloseTo(90, 1)
  })

  it('detects targets strictly behind the camera (+Z)', () => {
    const res = projectScopeTarget(-2, 0, 8, 45, 1, 0.1, false)
    expect(res.visible).toBe(true)
    expect(res.offScreen).toBe(true)
    expect(res.dirX).toBeLessThan(0)
    expect(res.angleDeg).toBeGreaterThan(90)
  })

  it('activates tiny-disc hint only when zoomed far out', () => {
    const tiny = projectScopeTarget(0, 0, -5000, 45, 1.5, 0.5, true)
    expect(tiny.visible).toBe(true)
    expect(tiny.offScreen).toBe(false)
  })

  it('selects the angularly closest body to the current gaze ray', () => {
    const picked = selectBestAngularCandidate(
      [
        { id: 'moon', name: 'Moon', posRel: [0, 0, 10], radiusUnits: 0.1 },
        { id: 'uranus', name: 'Uranus', posRel: [0.02, 0.01, -100], radiusUnits: 0.2 },
        { id: 'saturn', name: 'Saturn', posRel: [15, 0, -20], radiusUnits: 0.3 },
      ],
      [0, 0, -1],
    )
    expect(picked?.id).toBe('uranus')
  })
})
