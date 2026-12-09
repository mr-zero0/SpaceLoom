import { useEffect, useMemo, useRef } from 'react'
import { Glass } from 'glisse'
import { sceneConfig } from '../../config'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { formatCosmicSpeed, formatTimeDilation } from '../../lib/relativity'
import { useSpaceStore } from '../../store/useSpaceStore'
import { freeFlightWarp, navTelemetry } from '../canvas/simContext'
import { useTouchPadState } from './TouchWalkPad'

const PHYSICS = sceneConfig.physics
const STREAK_ANGLES = [12, 28, 44, 62, 118, 136, 152, 168, 192, 208, 224, 242, 298, 316, 332, 348]

function formatCompactKm(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '—'
  if (km >= PHYSICS.kpcInKm) return `${(km / PHYSICS.kpcInKm).toFixed(km / PHYSICS.kpcInKm >= 100 ? 0 : 1)} kpc`
  if (km >= PHYSICS.lyInKm * 0.1) return `${(km / PHYSICS.lyInKm).toFixed(2)} ly`
  if (km >= PHYSICS.auInKm * 0.05) return `${(km / PHYSICS.auInKm).toFixed(2)} AU`
  if (km >= 1e6) return `${(km / 1e6).toFixed(2)}M km`
  if (km >= 1000) return `${Math.round(km).toLocaleString()} km`
  return `${km.toFixed(0)} km`
}

function formatG(g: number): string {
  if (g >= 10) return `${g.toFixed(1)} m/s²`
  if (g >= 0.01) return `${g.toFixed(3)} m/s²`
  if (g >= 1e-5) return `${(g * 1000).toFixed(2)} mm/s²`
  return `${g.toExponential(1)} m/s²`
}

/**
 * Live scroll velocity Speed Mark, warp-streak peripheral overlay, and local gravitational
 * potential readout. Updates via rAF DOM refs for zero React re-renders per frame.
 */
export function SpeedHud() {
  const pov = useSpaceStore((s) => s.pov)
  const panel = useSpaceStore((s) => s.panel)
  const spacetimeOpen = useSpaceStore((s) => s.spacetimeOpen)
  const reduced = useReducedMotion()
  const { active: touchPadActive } = useTouchPadState()

  const cardRef = useRef<HTMLDivElement>(null)
  const streaksRef = useRef<HTMLDivElement>(null)
  const regimeRef = useRef<HTMLSpanElement>(null)
  const lightRef = useRef<HTMLSpanElement>(null)
  const valueRef = useRef<HTMLSpanElement>(null)
  const unitRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const nearBtnRef = useRef<HTMLButtonElement>(null)
  const nearRef = useRef<HTMLSpanElement>(null)
  const gravRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)

  const goToNearest = () => {
    const st = useSpaceStore.getState()
    const { nearestKind, nearestId } = navTelemetry
    if (!nearestId) return
    if (nearestKind === 'galaxy') {
      if (st.pov === 'freeFlight') {
        freeFlightWarp.kind = 'galaxy'
        freeFlightWarp.id = nearestId
        freeFlightWarp.nonce += 1
      }
      st.setGalaxyFocus(nearestId)
      return
    }
    if (st.pov === 'freeFlight') {
      freeFlightWarp.kind = 'body'
      freeFlightWarp.id = nearestId
      freeFlightWarp.nonce += 1
    }
    st.select(nearestId)
  }

  const streakNodes = useMemo(
    () =>
      STREAK_ANGLES.map((deg, idx) => ({
        deg,
        offsetPx: 38 + (idx % 3) * 8,
        lengthPx: 36 + (idx % 4) * 18,
      })),
    [],
  )

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const state = useSpaceStore.getState()
      const free = state.pov === 'freeFlight'
      const vantage = state.pov === 'vantage'
      const rightDrawerOpen = state.panel === 'guide' || state.panel === 'explore'
      const sinceScroll = performance.now() - navTelemetry.lastImpulseMs
      const speed = navTelemetry.speedKmS
      const moving = speed >= 0.05 || sinceScroll < 3200
      const visible = !vantage && !rightDrawerOpen && (free || moving)

      if (cardRef.current) {
        cardRef.current.style.opacity = visible ? '1' : '0'
        cardRef.current.style.transform = visible ? 'translateY(0)' : 'translateY(8px)'
      }
      if (nearBtnRef.current) {
        nearBtnRef.current.style.pointerEvents = visible ? 'auto' : 'none'
      }

      const readout = formatCosmicSpeed(speed, PHYSICS)
      if (regimeRef.current) regimeRef.current.textContent = navTelemetry.regime
      if (valueRef.current) valueRef.current.textContent = readout.value
      if (unitRef.current) unitRef.current.textContent = readout.unit
      if (lightRef.current) {
        lightRef.current.textContent = readout.lightLabel ?? ''
        lightRef.current.style.display = readout.lightLabel ? 'inline' : 'none'
      }
      if (barRef.current) {
        barRef.current.style.width = `${Math.round(readout.warpRatio * 100)}%`
      }
      if (nearRef.current) {
        nearRef.current.textContent = `${navTelemetry.nearestName} · ${formatCompactKm(navTelemetry.nearestDistanceKm)}`
      }
      if (gravRef.current) {
        const showGrav = navTelemetry.gravityMs2 >= 1e-6 && (state.spacetimeOpen || free)
        gravRef.current.style.display = showGrav ? 'flex' : 'none'
        if (showGrav) {
          gravRef.current.textContent = `g ${formatG(navTelemetry.gravityMs2)} · Δt ${formatTimeDilation(navTelemetry.dilationMsPerYr)}`
        }
      }
      if (hintRef.current) {
        hintRef.current.style.display = free && speed < 1 ? 'block' : 'none'
      }

      if (streaksRef.current) {
        const streakStrength = !vantage && !reduced && readout.warpRatio > 0.34 ? Math.min((readout.warpRatio - 0.34) * 1.4, 0.85) : 0
        streaksRef.current.style.opacity = streakStrength.toFixed(2)
      }

      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduced, pov, spacetimeOpen, panel])

  if (pov === 'vantage') return null

  return (
    <>
      {!reduced && (
        <div
          ref={streaksRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden transition-opacity duration-150"
          style={{ opacity: 0 }}
        >
          {streakNodes.map((s) => (
            <div
              key={s.deg}
              className="absolute top-1/2 left-1/2 origin-left"
              style={{
                transform: `rotate(${s.deg}deg) translateX(${s.offsetPx}vmax)`,
                width: `${s.lengthPx}px`,
                height: '1px',
                background: 'linear-gradient(90deg, transparent, rgba(168, 210, 255, 0.55), transparent)',
              }}
            />
          ))}
        </div>
      )}

      <div
        ref={cardRef}
        aria-live="off"
        className={`pointer-events-none absolute top-2 right-3 z-20 flex justify-end transition-[opacity,transform,bottom] duration-200 sm:top-auto sm:right-6 ${touchPadActive ? 'sm:bottom-52' : 'sm:bottom-20'}`}
        style={{ opacity: pov === 'freeFlight' ? 1 : 0 }}
      >
        <Glass className="min-w-44 max-w-56 rounded-panel border border-hairline px-3 py-2 shadow-lg sm:min-w-56 sm:max-w-72 sm:px-3.5 sm:py-2.5">
          <div className="flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.14em] uppercase text-ink-faint">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal" />
              <span ref={regimeRef}>Solar System</span>
            </span>
            <span ref={lightRef} className="text-signal tabular-nums" style={{ display: 'none' }} />
          </div>

          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span ref={valueRef} className="text-xl font-semibold tracking-tight text-ink">
              0
            </span>
            <span ref={unitRef} className="text-[11px] text-ink-muted">
              km/s
            </span>
          </div>

          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              ref={barRef}
              className="h-full rounded-full bg-signal transition-[width] duration-75"
              style={{ width: '0%' }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <button
              ref={nearBtnRef}
              type="button"
              onClick={goToNearest}
              title="Go to nearest landmark"
              style={{ pointerEvents: pov === 'freeFlight' ? 'auto' : 'none' }}
              className="group flex w-full items-center justify-between gap-2 rounded-control border border-hairline bg-white/5 px-2 py-1 text-left font-mono text-[10px] text-ink-muted tabular-nums transition-colors hover:border-signal/50 hover:bg-white/10 hover:text-ink"
            >
              <span ref={nearRef} className="truncate">
                Earth · —
              </span>
              <span aria-hidden="true" className="shrink-0 text-signal transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                ↗
              </span>
            </button>
          </div>

          <div
            ref={gravRef}
            className="mt-1 font-mono text-[10px] text-amber-300/90 tabular-nums"
            style={{ display: 'none' }}
          />

          <div
            ref={hintRef}
            className="mt-1 border-t border-hairline pt-1 font-mono text-[9px] tracking-wide text-ink-faint"
            style={{ display: pov === 'freeFlight' ? 'block' : 'none' }}
          >
            Scroll thrust · Drag steer · WASD + Shift fly
          </div>
        </Glass>
      </div>
    </>
  )
}
