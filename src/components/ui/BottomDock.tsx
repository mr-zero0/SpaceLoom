import { useState, type ReactNode } from 'react'
import { Button, Glass } from 'glisse'
import { getAudienceProfile, registry } from '../../config'
import { useCompact } from '../../hooks/useMediaQuery'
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

function BodyBar() {
  const selected = useSpaceStore((s) => s.selectedBodyId)
  const select = useSpaceStore((s) => s.select)
  return (
    <nav aria-label="Celestial bodies" className="no-scrollbar overflow-x-auto">
      <ul className="flex min-w-max gap-1 px-3 py-1 sm:justify-center sm:px-6 sm:py-1.5">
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
      <ul className="flex min-w-max gap-1 px-3 py-1 sm:justify-center sm:px-6 sm:py-1.5">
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
  const panel = useSpaceStore((s) => s.panel)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const compact = useCompact()
  const [timeOpen, setTimeOpen] = useState(false)
  const profile = getAudienceProfile(ageTierId)
  const { povLabels, scaleLevelLabels, dockLabels } = profile.controls
  const povOptions = [
    { value: 'orbital', label: compact && povLabels.orbital === 'Orbital' ? 'Orbit' : povLabels.orbital },
    { value: 'freeFlight', label: povLabels.freeFlight },
    { value: 'vantage', label: povLabels.vantage },
    { value: 'scaleJump', label: compact && povLabels.scaleJump === 'Scale jump' ? 'Scale' : povLabels.scaleJump },
  ] as const satisfies readonly { value: Pov; label: string }[]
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
        <div
          className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-hairline px-3 py-1.5 sm:flex-wrap sm:gap-x-4 sm:gap-y-2 sm:overflow-visible sm:px-6 sm:py-2"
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
          <div className="ml-auto flex shrink-0 gap-2">
            {pov !== 'vantage' && (
              <DockButton pressed={spacetimeOpen} onClick={toggleSpacetime} title="Toggle 3D gravitational curvature lattice">
                {dockLabels.spacetime}
              </DockButton>
            )}
            <DockButton pressed={panel === 'explore'} onClick={() => setPanel(panel === 'explore' ? null : 'explore')}>
              {dockLabels.explore}
            </DockButton>
            <DockButton pressed={panel === 'gallery'} onClick={() => setPanel(panel === 'gallery' ? null : 'gallery')}>
              {compact ? dockLabels.galleryCompact : dockLabels.gallery}
            </DockButton>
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
