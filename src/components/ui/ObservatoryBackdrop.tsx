import { useEffect, useRef } from 'react'
import { landingConfig } from '../../config'
import { useReducedMotion } from '../../hooks/useReducedMotion'

type Star = {
  /** Normalized polar radius (0..1.4) around the celestial pole. */
  r: number
  /** Base angle in radians. */
  angle: number
  /** Visual radius in CSS px. */
  size: number
  alpha: number
  color: string
  /** Parallax depth factor (0.2 = far, 0.9 = near). */
  depth: number
  glow: boolean
  spike: boolean
}

/** Deterministic PRNG (mulberry32) so star layout never flickers across renders. */
function makeRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Box-Muller normal sample (clamped) for natural galactic-band scatter. */
function randNormal(rand: () => number): number {
  const u1 = Math.max(1e-6, rand())
  const u2 = rand()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

function buildStars(count: number, palette: readonly string[]): Star[] {
  const rand = makeRng(20261208)
  const stars: Star[] = []
  for (let i = 0; i < count; i++) {
    const mag = Math.pow(rand(), 2.7)
    const size = 0.55 + mag * 1.75
    stars.push({
      r: 0.03 + Math.sqrt(rand()) * 1.38,
      angle: rand() * Math.PI * 2,
      size,
      alpha: 0.34 + mag * 0.64,
      color: palette[Math.floor(rand() * palette.length)] ?? '#E8EEF8',
      depth: 0.22 + mag * 0.72,
      glow: mag > 0.66,
      spike: mag > 0.88,
    })
  }
  return stars
}

/**
 * Offscreen cache of the diagonal Milky Way star-cloud band, dark dust lanes,
 * and dense faint galactic-plane micro-stars. Recomputed only on viewport resize.
 */
function renderMilkyWayLayer(w: number, h: number, dpr: number, starCount: number, palette: readonly string[]): HTMLCanvasElement {
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.floor(w * dpr))
  off.height = Math.max(1, Math.floor(h * dpr))
  const ctx = off.getContext('2d')
  if (!ctx) return off

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const rand = makeRng(91827364)
  const bandSlope = -0.46
  const bandIntercept = h * 0.68
  const bandHalfWidth = Math.min(h, w) * 0.22

  // 1. Soft overlapping star-cloud patches along the galactic plane.
  for (let i = 0; i < 34; i++) {
    const t = i / 33
    const x = -w * 0.1 + t * w * 1.2
    const y = bandIntercept + (x - w * 0.5) * bandSlope + randNormal(rand) * bandHalfWidth * 0.28
    const rad = bandHalfWidth * (0.75 + rand() * 0.85)
    const warm = rand() > 0.55
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, warm ? 'rgba(205, 194, 178, 0.042)' : 'rgba(138, 184, 255, 0.05)')
    g.addColorStop(0.5, warm ? 'rgba(150, 165, 195, 0.022)' : 'rgba(78, 122, 188, 0.024)')
    g.addColorStop(1, 'rgba(6, 8, 13, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }

  // 2. Subtle dark interstellar dust rift cutting through the center of the band.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 18; i++) {
    const t = i / 17
    const x = w * 0.05 + t * w * 0.95
    const y = bandIntercept + (x - w * 0.5) * bandSlope + randNormal(rand) * bandHalfWidth * 0.09
    const rad = bandHalfWidth * (0.28 + rand() * 0.25)
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, 'rgba(0, 0, 0, 0.55)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // 3. Dense unresolved faint micro-stars clustered along the galactic equator.
  for (let i = 0; i < starCount; i++) {
    const x = rand() * w
    const y = bandIntercept + (x - w * 0.5) * bandSlope + randNormal(rand) * bandHalfWidth * 0.48
    if (y < -4 || y > h + 4) continue
    ctx.globalAlpha = 0.14 + rand() * 0.34
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)] ?? '#E8EEF8'
    const sz = 0.4 + Math.pow(rand(), 2) * 0.65
    ctx.fillRect(x, y, sz, sz)
  }
  ctx.globalAlpha = 1
  return off
}

function drawFlare(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, color: string, alpha: number) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha * 0.48
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.moveTo(x - len, y)
  ctx.lineTo(x + len, y)
  ctx.moveTo(x, y - len)
  ctx.lineTo(x, y + len)
  ctx.stroke()
  ctx.restore()
}

function drawOrbitalLimb(ctx: CanvasRenderingContext2D, w: number, h: number, limbHex: string, limbCoreHex: string) {
  // Large planetary disc peeking above the lower edge (orbital cupola horizon).
  const radius = Math.max(w, h) * 1.95
  const cx = w * 0.62
  const cy = h + radius - Math.min(92, h * 0.11)

  ctx.save()
  // Atmospheric Rayleigh scatter glow outside the planetary limb.
  const halo = ctx.createRadialGradient(cx, cy, radius - 6, cx, cy, radius + 95)
  halo.addColorStop(0, `${limbCoreHex}55`)
  halo.addColorStop(0.18, `${limbHex}38`)
  halo.addColorStop(0.55, `${limbHex}12`)
  halo.addColorStop(1, 'rgba(6, 8, 13, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(cx, cy, radius + 95, Math.PI * 1.2, Math.PI * 1.8)
  ctx.fill()

  // Dark planetary night-side body masking stars below the horizon.
  ctx.fillStyle = '#04060A'
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  // Crisp sunlit upper-atmosphere arc (brighter on the sunward right).
  const arcGrad = ctx.createLinearGradient(0, h - 120, w, h - 20)
  arcGrad.addColorStop(0, `${limbHex}22`)
  arcGrad.addColorStop(0.55, `${limbHex}99`)
  arcGrad.addColorStop(0.85, `${limbCoreHex}DD`)
  arcGrad.addColorStop(1, `${limbHex}44`)
  ctx.strokeStyle = arcGrad
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy, radius, Math.PI * 1.25, Math.PI * 1.75)
  ctx.stroke()
  ctx.restore()
}

const RETICLE_RADII = [140, 260, 400, 560] as const
const TICK_ANGLES = Array.from({ length: 24 }, (_, i) => (i * 15 * Math.PI) / 180)

/**
 * Multi-layer observatory star-chart backdrop for the landing page:
 * Milky Way dust band, parallax spectral starfield, real constellations with callouts,
 * celestial coordinate reticle, and an ISS-style Rayleigh orbital horizon limb.
 */
export function ObservatoryBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reticleRef = useRef<SVGSVGElement>(null)
  const reducedMotion = useReducedMotion()
  const {
    starCount,
    milkyWayStarCount,
    driftDegPerSec,
    parallaxPx,
    zenithGlowHex,
    limbHex,
    limbCoreHex,
    reticleHex,
    spectralColors,
    constellations,
  } = landingConfig.backdrop

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const stars = buildStars(starCount, spectralColors)
    const radPerSec = (driftDegPerSec * Math.PI) / 180
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let milkyCanvas: HTMLCanvasElement | null = null
    let targetPx = 0
    let targetPy = 0
    let curPx = 0
    let curPy = 0
    const startMs = performance.now()

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.max(1, Math.floor(w * dpr))
      canvas.height = Math.max(1, Math.floor(h * dpr))
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      milkyCanvas = renderMilkyWayLayer(w, h, dpr, milkyWayStarCount, spectralColors)
    }

    const draw = (nowMs: number) => {
      const elapsedS = reducedMotion ? 0 : (nowMs - startMs) / 1000
      const rot = elapsedS * radPerSec
      if (!reducedMotion) {
        curPx += (targetPx - curPx) * 0.08
        curPy += (targetPy - curPy) * 0.08
      }
      const poleX = w * 0.74
      const poleY = h * 0.28
      const span = Math.hypot(w, h)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // 1. Milky Way galactic band (deep background parallax).
      if (milkyCanvas) {
        ctx.drawImage(milkyCanvas, curPx * 0.2, curPy * 0.2, w, h)
      }

      // 2. Parallax spectral stars (dim slightly on narrow mobile so hero copy stays effortless to read).
      const starDim = w < 760 ? 0.65 : 1
      for (const s of stars) {
        const a = s.angle + rot * (0.55 + s.depth * 0.45)
        const dist = s.r * span
        const x = poleX + Math.cos(a) * dist + curPx * s.depth
        const y = poleY + Math.sin(a) * dist + curPy * s.depth
        if (x < -12 || x > w + 12 || y < -12 || y > h + 12) continue

        if (s.glow) {
          ctx.globalAlpha = s.alpha * 0.22 * starDim
          ctx.fillStyle = s.color
          ctx.beginPath()
          ctx.arc(x, y, s.size * 2.9, 0, Math.PI * 2)
          ctx.fill()
        }
        if (s.spike && starDim === 1) drawFlare(ctx, x, y, s.size * 4.2, s.color, s.alpha)

        ctx.globalAlpha = s.alpha * starDim
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(x, y, s.size, 0, Math.PI * 2)
        ctx.fill()
      }

      // 3. Real constellations & foreground designation callouts (skip dense overlays on narrow screens).
      const showConstellations = w >= 1024
      if (showConstellations) for (const c of constellations) {
        const pts = c.stars.map((st) => ({
          ...st,
          px: st.x * w + curPx * 0.85,
          py: st.y * h + curPy * 0.85,
        }))

        ctx.strokeStyle = reticleHex
        ctx.globalAlpha = 0.2
        ctx.lineWidth = 0.9
        ctx.beginPath()
        for (const [i, j] of c.edges) {
          const p1 = pts[i]
          const p2 = pts[j]
          if (!p1 || !p2) continue
          ctx.moveTo(p1.px, p1.py)
          ctx.lineTo(p2.px, p2.py)
        }
        ctx.stroke()

        for (const pt of pts) {
          ctx.globalAlpha = 0.22
          ctx.fillStyle = pt.color
          ctx.beginPath()
          ctx.arc(pt.px, pt.py, pt.mag * 3.1, 0, Math.PI * 2)
          ctx.fill()

          if (pt.label) drawFlare(ctx, pt.px, pt.py, pt.mag * 4.6, pt.color, 0.85)

          ctx.globalAlpha = 0.92
          ctx.fillStyle = pt.color
          ctx.beginPath()
          ctx.arc(pt.px, pt.py, pt.mag, 0, Math.PI * 2)
          ctx.fill()

          if (pt.label) {
            ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace'
            ctx.fillStyle = reticleHex
            ctx.globalAlpha = 0.56
            const alignRight = pt.x > 0.85
            ctx.textAlign = alignRight ? 'right' : 'left'
            ctx.fillText(pt.label, pt.px + (alignRight ? -8 : 8), pt.py + 3)
            ctx.textAlign = 'left'
          }
        }
      }

      ctx.globalAlpha = 1

      // 4. Orbital planetary horizon limb along the lower viewport edge.
      drawOrbitalLimb(ctx, w, h, limbHex, limbCoreHex)

      // 5. Sync SVG coordinate reticle parallax without React re-renders.
      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate3d(${(curPx * 0.95).toFixed(2)}px, ${(curPy * 0.95).toFixed(2)}px, 0)`
      }
    }

    resize()
    draw(performance.now())

    const onResize = () => {
      resize()
      draw(performance.now())
    }
    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion || parallaxPx <= 0 || w <= 0 || h <= 0) return
      targetPx = ((e.clientX / w) - 0.5) * -parallaxPx
      targetPy = ((e.clientY / h) - 0.5) * -parallaxPx
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })

    if (!reducedMotion && (radPerSec > 0 || parallaxPx > 0)) {
      const tick = (nowMs: number) => {
        if (!document.hidden) draw(nowMs)
        raf = window.requestAnimationFrame(tick)
      }
      raf = window.requestAnimationFrame(tick)
    }

    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [reducedMotion, starCount, milkyWayStarCount, driftDegPerSec, parallaxPx, limbHex, limbCoreHex, reticleHex, spectralColors, constellations])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 85% 65% at 72% 24%, ${zenithGlowHex} 0%, transparent 74%)`,
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block" />
      <svg ref={reticleRef} className="absolute inset-0 h-full w-full will-change-transform" preserveAspectRatio="xMidYMid slice">
        <g stroke={reticleHex} fill="none">
          {RETICLE_RADII.map((r, i) => (
            <circle
              key={r}
              cx="74%"
              cy="28%"
              r={r}
              strokeOpacity={i === 1 ? 0.14 : 0.08}
              strokeWidth="1"
              strokeDasharray={i % 2 === 1 ? '3 6' : undefined}
            />
          ))}
          <line x1="74%" y1="0%" x2="74%" y2="100%" strokeOpacity="0.07" strokeWidth="1" />
          <line x1="0%" y1="28%" x2="100%" y2="28%" strokeOpacity="0.07" strokeWidth="1" />
        </g>
        <svg x="74%" y="28%" overflow="visible">
          {TICK_ANGLES.map((rad, idx) => {
            const inner = idx % 3 === 0 ? 250 : 255
            const outer = 264
            return (
              <line
                key={idx}
                x1={Math.cos(rad) * inner}
                y1={Math.sin(rad) * inner}
                x2={Math.cos(rad) * outer}
                y2={Math.sin(rad) * outer}
                stroke={reticleHex}
                strokeOpacity={idx % 3 === 0 ? 0.2 : 0.1}
                strokeWidth="1"
              />
            )
          })}
        </svg>
      </svg>
    </div>
  )
}
