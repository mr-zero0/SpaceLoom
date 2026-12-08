import { useMemo } from 'react'
import { Button, Glass } from 'glisse'
import { getAudienceProfile, rootBody } from '../../config'
import { usePolled } from '../../hooks/usePolled'
import {
  formatAudienceAngle,
  formatAudienceAu,
  formatAudienceBrightness,
  formatAudienceDistance,
  formatAudienceKelvin,
} from '../../lib/audience'
import { formatDuration } from '../../lib/format'
import type { AudienceProfile } from '../../schemas/audienceUi'
import { identifyFacts, type IdentifyRequest } from '../../shared/identify'
import { useAskStore } from '../../store/useAskStore'
import { useCraftStore } from '../../store/useCraftStore'
import { craftKey, simDateNow, useSpaceStore } from '../../store/useSpaceStore'
import { useStarNames } from '../../store/useStarNames'
import { LightEchoLine } from './LightEchoLine'

const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

/** Facts first, in audience-adapted units, from the same code the server uses to ground the AI answer. */
function rows(f: Record<string, number | string>, profile: AudienceProfile): [string, string][] {
  const { identify: lb, units } = profile
  const out: [string, string][] = []
  if (typeof f.distance_km === 'number') out.push([lb.distance, formatAudienceDistance(f.distance_km, units.distanceMode)])
  if (typeof f.distance_au === 'number') out.push([lb.distance, formatAudienceAu(f.distance_au, units.distanceMode)])
  if (typeof f.distance_light_years === 'number') out.push([lb.distance, `${n.format(f.distance_light_years)} light-years`])
  if (typeof f.light_time_seconds === 'number') out.push([lb.lightTime, formatDuration(f.light_time_seconds)])
  if (typeof f.light_time_minutes === 'number') out.push([lb.lightTime, formatDuration(f.light_time_minutes * 60)])
  if (typeof f.light_time_hours === 'number') out.push([lb.lightTime, formatDuration(f.light_time_hours * 3600)])
  if (typeof f.light_time_years === 'number') out.push([lb.lightLeft, `${n.format(f.light_time_years)} years ago`])
  if (typeof f.apparent_magnitude === 'number') out.push([lb.brightness, formatAudienceBrightness(f.apparent_magnitude, units.brightnessMode)])
  if (typeof f.angular_diameter_arcsec === 'number') out.push([lb.size, formatAudienceAngle(f.angular_diameter_arcsec, units.angleMode)])
  if (typeof f.illuminated_percent === 'number' && profile.vantage.showIllumination) out.push([lb.lit, `${f.illuminated_percent}%`])
  if (typeof f.surface_temperature_k_estimate === 'number') {
    out.push([lb.surfaceTemp, formatAudienceKelvin(f.surface_temperature_k_estimate, units.temperatureMode)])
  }
  if (typeof f.launched === 'string') out.push([lb.launched, f.launched])
  return out
}

export function IdentifyCard() {
  const identified = useSpaceStore((s) => s.identified)
  const vantage = useSpaceStore((s) => s.vantage)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setIdentified = useSpaceStore((s) => s.setIdentified)
  const setLookTarget = useSpaceStore((s) => s.setLookTarget)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const tracks = useCraftStore((s) => s.tracks)
  const star = useStarNames((s) => s.lookup)
  const ask = useAskStore((s) => s.ask)
  const profile = getAudienceProfile(ageTierId)

  const req = useMemo<Omit<IdentifyRequest, 'dateIso'> | null>(
    () => (identified ? { observer: { kind: vantage.kind, id: vantage.id }, target: identified } : null),
    [identified, vantage],
  )
  const facts = usePolled(() => (req ? identifyFacts({ ...req, dateIso: simDateNow().toISOString() }, { tracks, star }) : null), [req, tracks, star])
  if (!identified || !req || !facts) return null

  const explain = () => {
    const s = useSpaceStore.getState()
    const bodyId = identified.kind === 'body' ? identified.id : vantage.kind === 'body' ? vantage.id : rootBody.id
    void ask({ question: `What am I looking at? (${facts.subject})`, selectedBodyId: bodyId, activePov: 'vantage', ageTierId: s.ageTierId, identify: { ...req, dateIso: simDateNow().toISOString() } })
    setPanel('guide')
  }
  const lookId = identified.kind === 'body' ? identified.id : identified.kind === 'craft' ? craftKey(identified.id) : null

  return (
    <div className="pointer-events-auto absolute top-3 left-1/2 w-[min(22rem,calc(100%-1.5rem))] -translate-x-1/2 sm:top-auto sm:bottom-3">
      <Glass variant="regular" className="rounded-panel border border-hairline-strong p-3.5">
        <section aria-label={`Identified: ${facts.subject}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-micro uppercase text-ink-faint">{identified.kind === 'star' ? 'Star' : identified.kind === 'craft' ? 'Spacecraft' : 'World'}</p>
              <h2 className="text-base font-semibold text-ink">{facts.subject}</h2>
              <p className="text-[11px] text-ink-muted">Seen {facts.observer.charAt(0).toLowerCase() + facts.observer.slice(1)}</p>
            </div>
            <Button variant="glass" size="sm" onClick={() => setIdentified(null)} aria-label="Close" className="font-mono text-xs">
              ×
            </Button>
          </div>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-xs">
            {rows(facts.facts, profile).map(([k, val]) => (
              <div key={k} className="contents">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="text-right font-mono text-ink tabular-nums">{val}</dd>
              </div>
            ))}
          </dl>
          {typeof facts.facts.light_time_years === 'number' && <LightEchoLine lightYears={facts.facts.light_time_years} subject="This light" />}
          <div className="mt-3 flex gap-2">
            {lookId && (
              <Button variant="glass" size="sm" onClick={() => setLookTarget(lookId)} className="flex-1 text-xs">
                {profile.identify.pointCta}
              </Button>
            )}
            <Button variant="filled" tint="#2f66c4" size="sm" onClick={explain} className="flex-1 text-xs">
              {profile.identify.explainCta}
            </Button>
          </div>
        </section>
      </Glass>
    </div>
  )
}
