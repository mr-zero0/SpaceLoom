import { Button, Glass, Select } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowTurnBackwardIcon, EarthIcon } from '@hugeicons/core-free-icons'
import { aiConfig, getAudienceProfile, sceneConfig } from '../../config'
import type { ScaleMode } from '../../schemas/scene'
import { useSpaceStore } from '../../store/useSpaceStore'
import { BrandLogo } from './BrandLogo'
import { Segmented } from './primitives/Segmented'
import { ShareActions } from './ShareActions'

export function TopBar({ onHome }: { onHome?: (() => void) | undefined }) {
  const scaleMode = useSpaceStore((s) => s.scaleMode)
  const setScaleMode = useSpaceStore((s) => s.setScaleMode)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setAgeTier = useSpaceStore((s) => s.setAgeTier)
  const pov = useSpaceStore((s) => s.pov)
  const selectedBodyId = useSpaceStore((s) => s.selectedBodyId)
  const craftFocusId = useSpaceStore((s) => s.craftFocusId)
  const fovDeg = useSpaceStore((s) => s.fovDeg)
  const returnToEarth = useSpaceStore((s) => s.returnToEarth)
  const firstPerson = pov === 'vantage'
  const atEarthHome =
    pov === 'orbital' &&
    selectedBodyId === sceneConfig.vantage.earthId &&
    craftFocusId === null &&
    fovDeg >= sceneConfig.camera.fovDeg - 0.1
  const profile = getAudienceProfile(ageTierId)
  const scaleOptions: readonly { value: ScaleMode; label: string }[] = [
    { value: 'navigable', label: profile.controls.scaleLabels.navigable },
    { value: 'true', label: profile.controls.scaleLabels.true },
  ]
  const tierItems = aiConfig.tiers.map((t) => ({ value: t.id, label: `${t.label} · ${t.ages}` }))

  return (
    <header className="pointer-events-auto">
      <Glass
        variant="regular"
        className="flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-hairline px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:gap-x-4 sm:px-6 sm:pb-2.5"
      >
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:flex-initial sm:justify-start">
          <BrandLogo onClick={onHome} />

          <label className="flex shrink-0 items-center gap-1.5 font-mono text-micro uppercase text-ink-faint sm:ml-2">
            <span className="sr-only sm:not-sr-only">Audience</span>
            <Select
              size="sm"
              aria-label="Audience level"
              value={ageTierId}
              onValueChange={setAgeTier}
              items={tierItems}
              className="font-mono text-[10px] uppercase sm:text-micro"
            />
          </label>
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:flex-1 sm:justify-between">
          <Segmented
            label="Scale mode"
            value={scaleMode}
            options={scaleOptions.map((o) =>
              firstPerson
                ? { ...o, disabled: o.value !== 'true', title: 'First person is always true scale' }
                : { ...o, title: profile.controls.scaleTitle[o.value] },
            )}
            onChange={setScaleMode}
          />

          <div className="flex shrink-0 items-center gap-2">
            <ShareActions />
            <div className="group relative flex items-center">
              <Button
                variant={atEarthHome ? 'glass' : 'filled'}
                size="sm"
                onClick={returnToEarth}
                aria-label="Return to Earth"
                title="Return to Earth"
                className="shrink-0"
                {...(!atEarthHome ? { tint: '#244b8f' } : {})}
              >
                <span className="flex items-center gap-1">
                  <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={13} strokeWidth={2} />
                  <HugeiconsIcon icon={EarthIcon} size={15} strokeWidth={1.8} />
                </span>
              </Button>
              <span
                role="tooltip"
                className="pointer-events-none absolute top-full right-0 z-30 mt-1.5 whitespace-nowrap rounded-control border border-hairline bg-void/90 px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase text-ink opacity-0 shadow-md backdrop-blur-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
              >
                Return to Earth
              </span>
            </div>
          </div>
        </div>
      </Glass>
    </header>
  )
}
