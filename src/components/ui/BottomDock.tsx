import { useState, type ReactNode } from 'react'
import { Button, Glass } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { GithubIcon } from '@hugeicons/core-free-icons'
import { getAudienceProfile, landingConfig, registry, sceneConfig } from '../../config'
import { useCompact } from '../../hooks/useMediaQuery'
import { magnification } from '../../lib/photometry'
import type { Pov, ScaleJumpLevel } from '../../schemas/scene'
import { useSpaceStore } from '../../store/useSpaceStore'
import { LOCAL_GROUP } from '../canvas/LocalGroup'
import { freeFlightWarp } from '../canvas/simContext'
import { Segmented } from './primitives/Segmented'
import { TimeScrubber } from './TimeScrubber'

const LEVELS = [
  { value: 'planetary', label: 'Planetary' },
  { value: 'solar', label: 'Solar system' },
  { value: 'galactic', label: 'Milky Way' },
  { value: 'localGroup', label: 'Local Group' },
] as const satisfies readonly { value: ScaleJumpLevel; label: string }[]

const LOG_OPTICS_MIN = Math.log10(sceneConfig.optics.minFovDeg)
const LOG_OPTICS_WIDE = Math.log10(sceneConfig.camera.fovDeg)

function formatZoomTag(fovDeg: number): string {
  const effective = Math.min(sceneConfig.camera.fovDeg, fovDeg)
  const ratio = sceneConfig.camera.fovDeg / effective
  if (ratio < 1.1) return '1×'
  const m = magnification(effective, sceneConfig.optics)
  if (m >= 1_000_000) return `${(m / 1_000_000).toFixed(1)}M×`
  if (m >= 1000) return `${Math.round(m / 1000)}k×`
  return `${Math.round(m)}×`
}

function ZoomStrip({
  fovDeg,
  setFov,
  compact,
  onClose,
}: {
  fovDeg: number
  setFov: (deg: number) => void
  compact: boolean
  onClose: () => void
}) {
  const effective = Math.min(sceneConfig.camera.fovDeg, fovDeg)
  const sliderVal = Math.round(((LOG_OPTICS_WIDE - Math.log10(effective)) / (LOG_OPTICS_WIDE - LOG_OPTICS_MIN)) * 1000)
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline px-3 py-1 sm:gap-2 sm:px-6 sm:py-1.5">
      <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-ink-faint">Optics</span>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          aria-pressed={effective >= sceneConfig.camera.fovDeg - 0.1}
          onClick={() => {
            setFov(sceneConfig.optics.eyeFovDeg)
            if (compact) onClose()
          }}
          className="rounded-panel px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted hover:text-ink aria-pressed:border aria-pressed:border-signal/40 aria-pressed:bg-signal/15 aria-pressed:text-ink sm:py-1"
        >
          1× Wide
        </button>
        {sceneConfig.optics.presets.slice(1).map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={Math.abs(effective - p.fovDeg) < p.fovDeg * 0.25}
            onClick={() => {
              setFov(p.fovDeg)
              if (compact) onClose()
            }}
            className="rounded-panel px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted hover:text-ink aria-pressed:border aria-pressed:border-signal/40 aria-pressed:bg-signal/15 aria-pressed:text-ink sm:py-1"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="ml-auto flex min-w-32 flex-1 items-center gap-2 sm:max-w-56">
        <input
          type="range"
          aria-label="Telescope optical magnification"
          min={0}
          max={1000}
          value={sliderVal}
          onChange={(e) => {
            const t = Number(e.target.value) / 1000
            if (t <= 0.01) setFov(sceneConfig.optics.eyeFovDeg)
            else setFov(Math.pow(10, LOG_OPTICS_WIDE - t * (LOG_OPTICS_WIDE - LOG_OPTICS_MIN)))
          }}
          className="h-1 flex-1 cursor-pointer accent-signal"
        />
        <span className="w-11 text-right font-mono text-[10px] text-signal tabular-nums">{formatZoomTag(fovDeg)}</span>
        {compact && (
          <button
            type="button"
            aria-label="Close zoom controls"
            onClick={onClose}
            className="rounded-panel px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:text-ink"
          >
            ×
          </button>
        )}
      </div>
    </div>
  )
}

function BodyBar() {
  const selected = useSpaceStore((s) => s.selectedBodyId)
  const select = useSpaceStore((s) => s.select)
  return (
    <nav aria-label="Celestial bodies" className="no-scrollbar overflow-x-auto">
      <ul className="flex min-w-max gap-1 px-3 py-0.5 sm:justify-center sm:px-6 sm:py-1.5">
        {registry.bodies.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              aria-pressed={selected === b.id}
              onClick={() => select(b.id)}
              className="rounded-panel px-2.5 py-1.5 font-mono text-[10px] uppercase text-ink-muted transition-colors hover:text-ink aria-pressed:border aria-pressed:border-signal/40 aria-pressed:bg-signal/15 aria-pressed:text-ink sm:px-3 sm:py-2 sm:text-micro"
            >
              {b.name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function GalaxyBar() {
  const focusId = useSpaceStore((s) => s.galaxyFocusId)
  const pov = useSpaceStore((s) => s.pov)
  const setGalaxyFocus = useSpaceStore((s) => s.setGalaxyFocus)
  return (
    <nav aria-label="Galaxies" className="no-scrollbar overflow-x-auto border-t border-hairline">
      <ul className="flex min-w-max gap-1 px-3 py-0.5 sm:justify-center sm:px-6 sm:py-1.5">
        {LOCAL_GROUP.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              aria-pressed={focusId === g.id}
              title={g.note ?? `${g.distanceKpc.toLocaleString()} kpc`}
              onClick={() => {
                if (pov === 'freeFlight') {
                  freeFlightWarp.kind = 'galaxy'
                  freeFlightWarp.id = g.id
                  freeFlightWarp.nonce += 1
                }
                setGalaxyFocus(g.id)
              }}
              className="rounded-panel px-2.5 py-1 font-mono text-[10px] uppercase text-ink-muted transition-colors hover:text-ink aria-pressed:border aria-pressed:border-signal/40 aria-pressed:bg-signal/15 aria-pressed:text-ink sm:px-3 sm:py-1.5 sm:text-micro"
            >
              {g.name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function DockButton({
  pressed,
  onClick,
  ariaLabel,
  title,
  className = '',
  children,
}: {
  pressed: boolean
  onClick: () => void
  ariaLabel?: string | undefined
  title?: string | undefined
  className?: string
  children: ReactNode
}) {
  return (
    <Button
      variant={pressed ? 'filled' : 'glass'}
      size="sm"
      aria-pressed={pressed}
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap font-mono text-[10px] uppercase sm:text-micro ${className}`}
      {...(pressed ? { tint: '#244b8f' } : {})}
      {...(ariaLabel !== undefined ? { 'aria-label': ariaLabel } : {})}
      {...(title !== undefined ? { title } : {})}
    >
      {children}
    </Button>
  )
}

/** Bottom toolbar: body selection, camera POV, time controls, Explore, and Gallery. */
export function BottomDock() {
  const pov = useSpaceStore((s) => s.pov)
  const level = useSpaceStore((s) => s.scaleJumpLevel)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setPov = useSpaceStore((s) => s.setPov)
  const setLevel = useSpaceStore((s) => s.setScaleJumpLevel)
  const spacetimeOpen = useSpaceStore((s) => s.spacetimeOpen)
  const toggleSpacetime = useSpaceStore((s) => s.toggleSpacetime)
  const fovDeg = useSpaceStore((s) => s.fovDeg)
  const setFov = useSpaceStore((s) => s.setFov)
  const panel = useSpaceStore((s) => s.panel)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const compact = useCompact()
  const [timeOpen, setTimeOpen] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
  const zoomedIn = pov !== 'vantage' && fovDeg < sceneConfig.camera.fovDeg - 0.1
  const profile = getAudienceProfile(ageTierId)
  const { povLabels, povTitle, scaleLevelLabels, dockLabels } = profile.controls
  const povOptions = [
    { value: 'orbital', label: compact && povLabels.orbital === 'Orbital' ? 'Orbit' : povLabels.orbital, title: povTitle.orbital },
    { value: 'freeFlight', label: povLabels.freeFlight, title: povTitle.freeFlight },
    { value: 'vantage', label: povLabels.vantage, title: povTitle.vantage },
    { value: 'scaleJump', label: compact && povLabels.scaleJump === 'Scale jump' ? 'Scale' : povLabels.scaleJump, title: povTitle.scaleJump },
  ] as const satisfies readonly { value: Pov; label: string; title: string }[]
  const levelOptions = LEVELS.map((l) => ({
    value: l.value,
    label: scaleLevelLabels[l.value],
  }))
  const showGalaxies = pov === 'freeFlight' || (pov === 'scaleJump' && level === 'localGroup')

  return (
    <div className="pointer-events-auto">
      <Glass variant="regular" className="border-t border-hairline pb-[env(safe-area-inset-bottom)]">
        <BodyBar />
        {showGalaxies && <GalaxyBar />}
        {pov !== 'vantage' && zoomOpen && <ZoomStrip fovDeg={fovDeg} setFov={setFov} compact={compact} onClose={() => setZoomOpen(false)} />}
        <div
          className="flex flex-wrap items-center gap-1 border-t border-hairline px-3 py-1 sm:gap-x-4 sm:gap-y-2 sm:px-6 sm:py-2"
          role="toolbar"
          aria-label="View controls"
        >
          <div className="shrink-0">
            <Segmented label="Camera point of view" value={pov} options={povOptions} onChange={setPov} />
          </div>
          {pov === 'scaleJump' && (
            <div className="shrink-0">
              <Segmented label="Scale level" value={level} options={levelOptions} onChange={setLevel} />
            </div>
          )}
          {compact ? (
            <DockButton pressed={timeOpen} onClick={() => setTimeOpen(!timeOpen)}>
              Time
            </DockButton>
          ) : (
            <TimeScrubber />
          )}
          <div className="flex flex-wrap gap-1.5 sm:ml-auto sm:gap-2">
            {pov !== 'vantage' && (
              <>
                <DockButton
                  pressed={zoomOpen || zoomedIn}
                  onClick={() => setZoomOpen(!zoomOpen)}
                  title="Telescope optical zoom (or hold Alt + Scroll anywhere)"
                >
                  Zoom {formatZoomTag(fovDeg)}
                </DockButton>
                <DockButton pressed={spacetimeOpen} onClick={toggleSpacetime} title="Toggle 3D gravitational curvature lattice">
                  {dockLabels.spacetime}
                </DockButton>
              </>
            )}
            <DockButton pressed={panel === 'explore'} onClick={() => setPanel(panel === 'explore' ? null : 'explore')}>
              {dockLabels.explore}
            </DockButton>
            <DockButton pressed={panel === 'gallery'} onClick={() => setPanel(panel === 'gallery' ? null : 'gallery')}>
              {compact ? dockLabels.galleryCompact : dockLabels.gallery}
            </DockButton>
            <a
              href={landingConfig.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`GitHub: ${landingConfig.repoLabel}`}
              title={landingConfig.repoUrl}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase text-ink-muted transition-colors hover:border-signal/40 hover:bg-white/10 hover:text-ink sm:text-micro"
            >
              <HugeiconsIcon icon={GithubIcon} size={14} strokeWidth={1.8} />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>
        {compact && timeOpen && (
          <div className="border-t border-hairline px-3 py-2">
            <TimeScrubber />
          </div>
        )}
      </Glass>
    </div>
  )
}
