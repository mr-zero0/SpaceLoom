import { useState, type ReactNode } from 'react'
import { getAudienceProfile, registry } from '../../config'
import { useCompact } from '../../hooks/useMediaQuery'
import type { Pov, ScaleJumpLevel } from '../../schemas/scene'
import { useSpaceStore } from '../../store/useSpaceStore'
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
    <nav aria-label="Celestial bodies" className="overflow-x-auto">
      <ul className="flex min-w-max gap-1 px-4 py-1.5 sm:justify-center sm:px-6">
        {registry.bodies.map((b) => (
          <li key={b.id}>
            <button
              type="button"
              aria-pressed={selected === b.id}
              onClick={() => select(b.id)}
              className="rounded-panel px-3 py-2 font-mono text-micro uppercase text-ink-muted transition-colors hover:text-ink aria-pressed:border aria-pressed:border-signal/40 aria-pressed:bg-signal/15 aria-pressed:text-ink"
            >
              {b.name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
      <path
        d="M4.5 4.25h11a1.75 1.75 0 0 1 1.75 1.75v6.75a1.75 1.75 0 0 1-1.75 1.75H9.25L5.75 17v-2.5H4.5a1.75 1.75 0 0 1-1.75-1.75V6a1.75 1.75 0 0 1 1.75-1.75Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="7.25" cy="9.4" r="0.9" fill="currentColor" />
      <circle cx="10" cy="9.4" r="0.9" fill="currentColor" />
      <circle cx="12.75" cy="9.4" r="0.9" fill="currentColor" />
    </svg>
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
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={ariaLabel}
      title={title}
      onClick={onClick}
      className={`cursor-pointer rounded-panel border border-hairline liquid-glass-control px-3 py-1.5 font-mono text-micro uppercase text-ink-muted transition-colors hover:border-hairline-strong hover:text-ink aria-pressed:border-signal/45 aria-pressed:bg-signal/15 aria-pressed:text-ink ${className}`}
    >
      {children}
    </button>
  )
}

/** Bottom toolbar: body selection, camera POV, time controls and the two drawers. */
export function BottomDock() {
  const pov = useSpaceStore((s) => s.pov)
  const level = useSpaceStore((s) => s.scaleJumpLevel)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setPov = useSpaceStore((s) => s.setPov)
  const setLevel = useSpaceStore((s) => s.setScaleJumpLevel)
  const panel = useSpaceStore((s) => s.panel)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const compact = useCompact()
  const [timeOpen, setTimeOpen] = useState(false)
  const profile = getAudienceProfile(ageTierId)
  const { povLabels, scaleLevelLabels, dockLabels } = profile.controls
  const povOptions = [
    { value: 'orbital', label: compact && povLabels.orbital === 'Orbital' ? 'Orbit' : povLabels.orbital },
    { value: 'vantage', label: povLabels.vantage },
    { value: 'scaleJump', label: compact && povLabels.scaleJump === 'Scale jump' ? 'Scale' : povLabels.scaleJump },
  ] as const satisfies readonly { value: Pov; label: string }[]
  const levelOptions = LEVELS.map((l) => ({
    value: l.value,
    label: scaleLevelLabels[l.value],
  }))

  return (
    <div className="pointer-events-auto border-t border-hairline liquid-glass-bar pb-[env(safe-area-inset-bottom)]">
      <BodyBar />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline px-3 py-2 sm:px-6" role="toolbar" aria-label="View controls">
        <Segmented label="Camera point of view" value={pov} options={povOptions} onChange={setPov} />
        {pov === 'scaleJump' && <Segmented label="Scale level" value={level} options={levelOptions} onChange={setLevel} />}
        {/* Phones: time controls fold into one button to keep the dock to two rows. */}
        {compact ? (
          <DockButton pressed={timeOpen} onClick={() => setTimeOpen(!timeOpen)}>
            Time
          </DockButton>
        ) : (
          <TimeScrubber />
        )}
        <div className="ml-auto flex gap-2">
          <DockButton pressed={panel === 'explore'} onClick={() => setPanel(panel === 'explore' ? null : 'explore')}>
            {dockLabels.explore}
          </DockButton>
          <DockButton pressed={panel === 'gallery'} onClick={() => setPanel(panel === 'gallery' ? null : 'gallery')}>
            {compact ? dockLabels.galleryCompact : dockLabels.gallery}
          </DockButton>
          <DockButton
            pressed={panel === 'guide'}
            onClick={() => setPanel(panel === 'guide' ? null : 'guide')}
            ariaLabel="AI guide"
            title={dockLabels.guideTitle}
            className="flex items-center justify-center px-2.5 text-ink hover:border-signal/60 hover:text-signal aria-pressed:border-signal aria-pressed:bg-signal/15 aria-pressed:text-signal"
          >
            <ChatIcon />
          </DockButton>
        </div>
        {compact && timeOpen && (
          <div className="w-full">
            <TimeScrubber />
          </div>
        )}
      </div>
    </div>
  )
}
