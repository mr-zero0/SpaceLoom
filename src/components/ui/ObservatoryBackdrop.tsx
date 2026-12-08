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
  glow: boolean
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

function buildStars(count: number, palette: readonly string[]): Star[] {
  const rand = makeRng(20261208)
  const stars: Star[] = []
  for (let i = 0; i < count; i++) {
    // Power-law brightness: mostly faint pinpoints, few bright anchor stars.
    const mag = Math.pow(rand(), 2.6)
    const size = 0.65 + mag * 1.65
    stars.push({
      r: 0.03 + Math.sqrt(rand()) * 1.35,
      angle: rand() * Math.PI * 2,
      size,
      alpha: 0.36 + mag * 0.62,
      color: palette[Math.floor(rand() * palette.length)] ?? '#E8EEF8',
      glow: mag > 0.68,
    })
  }
  return stars
}

const RETICLE_RADII = [140, 260, 400, 560] as const
const TICK_ANGLES = Array.from({ length: 24 }, (_, i) => (i * 15 * Math.PI) / 180)

/**
 * Lightweight 2D star-chart backdrop for the landing page:
 * subtle deep-sky zenith glow, celestial coordinate reticle, and slow sidereal star drift.
 */
export function ObservatoryBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()
  const { starCount, driftDegPerSec, zenithGlowHex, reticleHex, spectralColors } = landingConfig.backdrop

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
    const startMs = performance.now()

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.max(1, Math.floor(w * dpr))
      canvas.height = Math.max(1, Math.floor(h * dpr))
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }

    const draw = (nowMs: number) => {
      const elapsedS = reducedMotion ? 0 : (nowMs - startMs) / 1000
      const rot = elapsedS * radPerSec
      const poleX = w * 0.74
      const poleY = h * 0.28
      const span = Math.hypot(w, h)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      for (const s of stars) {
        const a = s.angle + rot
        const dist = s.r * span
        const x = poleX + Math.cos(a) * dist
        const y = poleY + Math.sin(a) * dist
        if (x < -8 || x > w + 8 || y < -8 || y > h + 8) continue

        if (s.glow) {
          ctx.globalAlpha = s.alpha * 0.22
          ctx.fillStyle = s.color
          ctx.beginPath()
          ctx.arc(x, y, s.size * 2.8, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.globalAlpha = s.alpha
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(x, y, s.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    resize()
    draw(performance.now())

    const onResize = () => {
      resize()
      draw(performance.now())
    }
    window.addEventListener('resize', onResize)

    if (!reducedMotion && radPerSec > 0) {
      const tick = (nowMs: number) => {
        if (!document.hidden) draw(nowMs)
        raf = window.requestAnimationFrame(tick)
      }
      raf = window.requestAnimationFrame(tick)
    }

    return () => {
      window.removeEventListener('resize', onResize)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [reducedMotion, starCount, driftDegPerSec, spectralColors])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 80% 65% at 72% 24%, ${zenithGlowHex} 0%, transparent 74%)`,
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block" />
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        <g transform="translate(0 0)" stroke={reticleHex} fill="none">
          {RETICLE_RADII.map((r, i) => (
            <circle
              key={r}
              cx="74%"
              cy="28%"
              r={r}
              strokeOpacity={i === 1 ? 0.16 : 0.09}
              strokeWidth="1"
              strokeDasharray={i % 2 === 1 ? '3 6' : undefined}
            />
          ))}
          <line x1="74%" y1="0%" x2="74%" y2="100%" strokeOpacity="0.08" strokeWidth="1" />
          <line x1="0%" y1="28%" x2="100%" y2="28%" strokeOpacity="0.08" strokeWidth="1" />
        </g>
        {/* Outer degree tick ring centered over the celestial pole */}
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
                strokeOpacity={idx % 3 === 0 ? 0.22 : 0.11}
                strokeWidth="1"
              />
            )
          })}
        </svg>
      </svg>
    </div>
  )
}
