import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { sceneConfig } from '../../config'
import { useCoarsePointer, useCompact } from '../../hooks/useMediaQuery'
import { useSpaceStore } from '../../store/useSpaceStore'
import { panInput, walkInput } from '../canvas/simContext'

const PAD_PX = 104
const KNOB_PX = 40

/** Returns whether the touch/zoom pan joystick is visible and whether it walks vs pans. */
export function useTouchPadState() {
  const coarse = useCoarsePointer()
  const compact = useCompact()
  const pov = useSpaceStore((s) => s.pov)
  const vantageKind = useSpaceStore((s) => s.vantage.kind)
  const fovDeg = useSpaceStore((s) => s.fovDeg)
  const panel = useSpaceStore((s) => s.panel)
  const sidebarOpen = useSpaceStore((s) => s.sidebarOpen)

  const telescopePan = pov === 'vantage' && fovDeg < sceneConfig.optics.eyepieceBelowFovDeg
  const zoomedOutOfVantage = pov !== 'vantage' && fovDeg < sceneConfig.camera.fovDeg - 0.1
  const walkingOnGround = coarse && pov === 'vantage' && (vantageKind === 'body' || vantageKind === 'exoplanet') && !telescopePan
  const active = !panel && !(compact && sidebarOpen) && (walkingOnGround || (coarse && pov === 'vantage') || telescopePan || zoomedOutOfVantage)

  return { active, walkingOnGround }
}

/**
 * Analog 360° touch/mouse joystick:
 * - Walks across the surface in unzoomed First Person on touchscreens
 * - Smoothly pans in any direction across any zoomed view (Orbital, Free Flight, First Person, Scale Jump)
 */
export function TouchWalkPad() {
  const { active, walkingOnGround } = useTouchPadState()

  const pad = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  useEffect(() => {
    if (active) return
    walkInput.x = 0
    walkInput.z = 0
    panInput.x = 0
    panInput.y = 0
  }, [active])

  useEffect(
    () => () => {
      walkInput.x = 0
      walkInput.z = 0
      panInput.x = 0
      panInput.y = 0
    },
    [],
  )

  if (!active) return null

  const applyVector = (nx: number, ny: number) => {
    if (walkingOnGround) {
      walkInput.x = nx
      walkInput.z = -ny
      panInput.x = 0
      panInput.y = 0
    } else {
      panInput.x = nx
      panInput.y = -ny
      walkInput.x = 0
      walkInput.z = 0
    }
  }

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = pad.current?.getBoundingClientRect()
    if (!r || (e.pointerType === 'mouse' && e.buttons === 0)) return
    const max = (PAD_PX - KNOB_PX) / 2
    let x = e.clientX - (r.left + r.width / 2)
    let y = e.clientY - (r.top + r.height / 2)
    const len = Math.hypot(x, y)
    if (len > max) {
      x = (x / len) * max
      y = (y / len) * max
    }
    setKnob({ x, y })
    applyVector(x / max, y / max)
  }

  const release = () => {
    setKnob({ x: 0, y: 0 })
    applyVector(0, 0)
  }

  return (
    <div
      ref={pad}
      role="application"
      aria-label={walkingOnGround ? 'Walk: drag the knob' : 'Pan zoomed view in any direction'}
      title={walkingOnGround ? 'Walk across surface' : 'Drag joystick to pan in any direction'}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      className="pointer-events-auto absolute right-3 bottom-16 z-20 flex touch-none items-center justify-center rounded-full border border-hairline-strong liquid-glass-control sm:right-6 sm:bottom-20"
      style={{ width: PAD_PX, height: PAD_PX }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute top-1.5 font-mono text-[9px] text-ink-faint">
        ↑
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 font-mono text-[9px] text-ink-faint">
        ↓
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute left-2 font-mono text-[9px] text-ink-faint">
        ←
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute right-2 font-mono text-[9px] text-ink-faint">
        →
      </span>
      <span
        className="pointer-events-none absolute rounded-full border border-hairline-strong liquid-glass-signal"
        style={{ width: KNOB_PX, height: KNOB_PX, left: (PAD_PX - KNOB_PX) / 2 + knob.x, top: (PAD_PX - KNOB_PX) / 2 + knob.y }}
      />
    </div>
  )
}
