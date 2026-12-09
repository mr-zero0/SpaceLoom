import { sceneConfig } from '../../config'
import { useSpaceStore } from '../../store/useSpaceStore'

/** Round field stop when looking through binoculars or a telescope, so magnified views read as optics. */
export function EyepieceFrame() {
  const fovDeg = useSpaceStore((s) => s.fovDeg)
  const active = useSpaceStore((s) => s.pov === 'vantage' && fovDeg < sceneConfig.optics.eyepieceBelowFovDeg)
  if (!active) return null
  const wideStop = fovDeg < 0.5
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        background: wideStop
          ? 'radial-gradient(circle at 50% 50%, transparent 0, transparent 46vmin, rgb(0 0 0 / 0.5) 48vmin, rgb(0 0 0 / 0.94) 50vmin)'
          : 'radial-gradient(circle at 50% 50%, transparent 0, transparent 41vmin, rgb(0 0 0 / 0.55) 43vmin, rgb(0 0 0 / 0.96) 46vmin)',
      }}
    />
  )
}
