import { aiConfig, getAudienceProfile } from '../../config'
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
  const firstPerson = useSpaceStore((s) => s.pov === 'vantage')
  const profile = getAudienceProfile(ageTierId)
  const scaleOptions: readonly { value: ScaleMode; label: string }[] = [
    { value: 'navigable', label: profile.controls.scaleLabels.navigable },
    { value: 'true', label: profile.controls.scaleLabels.true },
  ]

  return (
    <header className="pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-hairline liquid-glass-bar px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:gap-x-4 sm:px-6 sm:pb-2.5">
      <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:flex-initial sm:justify-start">
        <BrandLogo onClick={onHome} />

        <label className="flex shrink-0 items-center gap-1.5 font-mono text-micro uppercase text-ink-faint sm:ml-2">
          <span className="sr-only sm:not-sr-only">Audience</span>
          <select
            aria-label="Audience level"
            value={ageTierId}
            onChange={(e) => setAgeTier(e.target.value)}
            className="rounded-panel border border-hairline liquid-glass-control bg-panel px-2 py-1.5 font-mono text-[10px] uppercase text-ink [color-scheme:dark] sm:text-micro"
          >
            {aiConfig.tiers.map((t) => (
              <option key={t.id} value={t.id} className="bg-panel text-ink">
                {t.label} · {t.ages}
              </option>
            ))}
          </select>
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

        <ShareActions />
      </div>
    </header>
  )
}
