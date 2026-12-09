import { useEffect, useRef } from 'react'
import { Glass } from 'glisse'
import { useSpaceStore } from '../../store/useSpaceStore'
import { scopeSteer, scopeTarget } from '../canvas/simContext'

function formatOffset(deg: number): string {
  if (deg >= 10) return `${Math.round(deg)}°`
  if (deg >= 1) return `${deg.toFixed(1)}°`
  const arcmin = deg * 60
  if (arcmin >= 1) return `${arcmin.toFixed(1)}'`
  return `${(deg * 3600).toFixed(1)}"`
}

/**
 * Floating directional edge compass & scope-steering guide.
 * Shows exact off-screen direction toward the active target whenever panning or zooming
 * leaves empty space in view; clicking glides the telescope/camera straight back on target.
 */
export function ScopeCompass() {
  const stageRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLButtonElement>(null)
  const arrowRef = useRef<SVGSVGElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const subRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const st = useSpaceStore.getState()
      const modalOpen = st.panel === 'guide' || st.panel === 'explore' || st.panel === 'gallery'
      const show = scopeTarget.visible && !modalOpen
      const pill = pillRef.current
      const stage = stageRef.current
      if (pill && stage) {
        pill.style.opacity = show ? '1' : '0'
        pill.style.pointerEvents = show ? 'auto' : 'none'
        if (show) {
          const rect = stage.getBoundingClientRect()
          const w = Math.max(rect.width, 200)
          const h = Math.max(rect.height, 160)
          const padX = Math.min(96, w * 0.24)
          const padY = Math.min(44, h * 0.2)
          const leftClear = st.sidebarOpen && w >= 640 ? Math.min(436, w * 0.44) : padX
          if (scopeTarget.offScreen) {
            const dx = scopeTarget.dirX
            const dy = -scopeTarget.dirY
            const kx = Math.abs(dx) > 1e-4 ? (w * 0.5 - padX) / Math.abs(dx) : Infinity
            const ky = Math.abs(dy) > 1e-4 ? (h * 0.5 - padY) / Math.abs(dy) : Infinity
            const k = Math.min(kx, ky)
            const px = Math.max(leftClear, Math.min(w - padX, w * 0.5 + dx * k))
            let py = Math.max(padY, Math.min(h - padY, h * 0.5 + dy * k))
            // Keep clear of the bottom-right Ask AI button + right-aligned joystick stack.
            if (px > w - 190 && py > h - 195) py = Math.max(padY, h - 205)
            pill.style.left = `${px.toFixed(1)}px`
            pill.style.top = `${py.toFixed(1)}px`
          } else {
            pill.style.left = `${(w * 0.5).toFixed(1)}px`
            pill.style.top = `${Math.max(28, padY).toFixed(1)}px`
          }

          if (arrowRef.current) {
            arrowRef.current.style.transform = `rotate(${(scopeTarget.offScreen ? scopeTarget.arrowDeg : 0).toFixed(1)}deg)`
          }
          if (labelRef.current) {
            labelRef.current.textContent = scopeTarget.offScreen
              ? `${scopeTarget.name} · ${formatOffset(scopeTarget.angleDeg)}`
              : `Center ${scopeTarget.name}`
          }
          if (subRef.current) {
            const zoomedBlank = scopeTarget.offScreen && st.fovDeg < 5
            subRef.current.textContent = zoomedBlank ? 'Steer scope' : 'Find'
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div ref={stageRef} className="pointer-events-none absolute inset-0 overflow-hidden">
      <button
        ref={pillRef}
        type="button"
        onClick={() => {
          scopeSteer.nonce += 1
        }}
        title="Click (or press C) to steer view back onto target"
        aria-label="Steer camera toward off-screen target"
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150"
        style={{ opacity: 0, pointerEvents: 'none', left: '50%', top: '20%' }}
      >
        <Glass className="flex items-center gap-2 rounded-full border border-signal/50 px-3 py-1.5 shadow-lg transition-colors group-hover:border-signal group-hover:bg-signal/20">
          <svg
            ref={arrowRef}
            viewBox="0 0 16 16"
            className="h-3.5 w-3.5 shrink-0 text-signal transition-transform duration-75"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M8 13V3M8 3L3.5 7.5M8 3L12.5 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span ref={labelRef} className="whitespace-nowrap font-mono text-[10px] font-medium uppercase tracking-wider text-ink">
            Target
          </span>
          <span ref={subRef} className="hidden whitespace-nowrap font-mono text-[9px] uppercase text-signal sm:inline">
            Steer
          </span>
        </Glass>
      </button>
    </div>
  )
}
