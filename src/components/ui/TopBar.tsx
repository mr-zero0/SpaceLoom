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
    <header className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline liquid-glass-bar px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 sm:gap-x-4 sm:px-6">
      <BrandLogo onClick={onHome} />

      <label className="flex items-center gap-2 font-mono text-micro uppercase text-ink-faint">
        <span className="sr-only sm:not-sr-only">Audience</span>
        <select
          value={ageTierId}
          onChange={(e) => setAgeTier(e.target.value)}
          className="rounded-panel border border-hairline liquid-glass-control bg-panel px-2 py-1.5 font-mono text-micro uppercase text-ink"
        >
          {aiConfig.tiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} · {t.ages}
            </option>
          ))}
        </select>
      </label>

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
    </header>
  )
}
