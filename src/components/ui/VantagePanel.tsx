import { useEffect, useState } from 'react'
import { KM_PER_AU } from 'astronomy-engine'
import { exoplanetsConfig, getAudienceProfile, getBody, getCraft, getExoplanet, getStarVantage, registry, rootBody, sceneConfig, spacecraftConfig, starVantages } from '../../config'
import { usePolled } from '../../hooks/usePolled'
import {
  formatAudienceAngle,
  formatAudienceBrightness,
  formatAudienceDistance,
  formatAudienceStarDistance,
} from '../../lib/audience'
import { fmt1 } from '../../lib/format'
import { LY_PER_PC } from '../../lib/lightEcho'
import { helioEclAu } from '../../lib/observer'
import { limitingMagnitude, magnification } from '../../lib/photometry'
import { readout } from '../../lib/readout'
import { useCraftStore } from '../../store/useCraftStore'
import { craftKey, hasSurfacePov, simDateNow, useSpaceStore, type Vantage } from '../../store/useSpaceStore'
import { VANTAGE_STAR_TARGET, liveStarVantage } from '../canvas/simContext'
import { ExoplanetFacts } from './ExoplanetFacts'
import { LightEchoLine } from './LightEchoLine'
import { Segmented } from './primitives/Segmented'
import { SpotlightCard } from './primitives/SpotlightCard'

const { optics } = sceneConfig
const LOG_MIN_FOV = Math.log10(optics.minFovDeg)
const LOG_MAX_FOV = Math.log10(optics.maxFovDeg)

function formatMag(mag: number): string {
  if (mag >= 1_000_000) return `${(mag / 1_000_000).toFixed(2)}M`
  if (mag >= 10_000) return `${(mag / 1_000).toFixed(0)}k`
  if (mag >= 1000) return Math.round(mag).toLocaleString('en-US')
  return fmt1(mag)
}

function formatFovField(deg: number): string {
  if (deg >= 1) return `${deg.toFixed(1)}°`
  if (deg >= 0.05) return `${deg.toFixed(2)}°`
  const arcsec = deg * 3600
  if (arcsec >= 10) return `${arcsec.toFixed(1)}"`
  return `${arcsec.toFixed(2)}"`
}

function Pill({ pressed, onClick, children, disabled = false }: { pressed: boolean; onClick: () => void; children: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="rounded-panel px-2 py-1 font-mono text-micro uppercase text-ink-muted hover:text-ink disabled:opacity-35 aria-pressed:bg-hairline aria-pressed:text-ink"
    >
      {children}
    </button>
  )
}

const locationName = (v: Vantage) =>
  v.kind === 'exoplanet' ? `On ${getExoplanet(v.id)?.name ?? v.id}` : v.kind === 'body' ? `On ${getBody(v.id).name}` : v.kind === 'star' ? `Near ${getStarVantage(v.id)?.name ?? v.id}` : `Aboard ${getCraft(v.id)?.name ?? v.id}`

/** First-person HUD: where you are, the optics, what to point at, and what you are seeing. */
export function VantagePanel() {
  const vantage = useSpaceStore((s) => s.vantage)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setVantage = useSpaceStore((s) => s.setVantage)
  const inspectCraft = useSpaceStore((s) => s.inspectCraft)
  const showLabels = useSpaceStore((s) => s.showLabels)
  const toggleLabels = useSpaceStore((s) => s.toggleLabels)
  const lookTargetId = useSpaceStore((s) => s.lookTargetId)
  const setLookTarget = useSpaceStore((s) => s.setLookTarget)
  const fovDeg = useSpaceStore((s) => s.fovDeg)
  const setFov = useSpaceStore((s) => s.setFov)
  const tracks = useCraftStore((s) => s.tracks)
  const load = useCraftStore((s) => s.load)
  const [tab, setTab] = useState<Vantage['kind']>(vantage.kind)
  useEffect(() => void load(), [load])

  const profile = getAudienceProfile(ageTierId)
  const vp = profile.vantage

  // Near a star or on one of its planets, positions come from the star catalog, not the ephemeris.
  const starLike = vantage.kind === 'star' || vantage.kind === 'exoplanet'
  const live = usePolled(() => {
    const date = simDateNow()
    const observer =
      starLike ? liveStarVantage.observerEclAu : helioEclAu(vantage.kind === 'craft' ? craftKey(vantage.id) : vantage.id, date, tracks)
    const available = new Set(spacecraftConfig.craft.filter((c) => helioEclAu(craftKey(c.id), date, tracks)).map((c) => c.id))
    const target = lookTargetId && observer && lookTargetId !== VANTAGE_STAR_TARGET ? readout(lookTargetId, observer, date, tracks) : null
    const earth = starLike && observer ? readout(sceneConfig.vantage.earthId, observer, date, tracks) : null
    return { observer, available, target, earth }
  }, [vantage, starLike, lookTargetId, tracks])

  const mag = magnification(fovDeg, optics)
  const limit = limitingMagnitude(fovDeg, optics)
  const preset = optics.presets.reduce((best, p) => (Math.abs(Math.log(p.fovDeg / fovDeg)) < Math.abs(Math.log(best.fovDeg / fovDeg)) ? p : best))
  const findTargets = starLike
    ? [
        { id: rootBody.id, name: 'The Sun' },
        { id: VANTAGE_STAR_TARGET, name: (vantage.kind === 'exoplanet' ? getExoplanet(vantage.id)?.host.name : getStarVantage(vantage.id)?.name) ?? 'Star' },
      ]
    : [
        ...[sceneConfig.vantage.earthId, ...registry.bodies.map((b) => b.id).filter((id) => id !== sceneConfig.vantage.earthId)]
          .filter((id) => !(vantage.kind === 'body' && id === vantage.id))
          .map((id) => ({ id, name: getBody(id).name })),
        ...spacecraftConfig.craft.filter((c) => live.available.has(c.id) && !(vantage.kind === 'craft' && c.id === vantage.id)).map((c) => ({ id: craftKey(c.id), name: c.name })),
      ]
  const t = live.target
  const sub =
    starLike
      ? `${formatAudienceStarDistance(liveStarVantage.sunDistancePc, profile.units.starDistanceUnit)} from the Sun`
      : live.observer
        ? `${formatAudienceDistance(Math.hypot(...live.observer) * KM_PER_AU, profile.units.distanceMode)} from the Sun`
        : 'No ephemeris for this date'

  return (
    <SpotlightCard aria-labelledby="vantage-title" className="pointer-events-auto w-full max-w-80 p-4">
      <p className="font-mono text-micro uppercase text-ink-faint">{vp.heading}</p>
      <h2 id="vantage-title" className="mt-0.5 text-lg font-semibold text-ink">
        {locationName(vantage)}
      </h2>
      <p className="text-xs text-ink-muted">{sub}</p>
      {vantage.kind === 'craft' && (
        <button type="button" onClick={() => inspectCraft(vantage.id)} className="hud-button mt-2 text-xs">
          {vp.craftOutsideCta}
        </button>
      )}
      <button
        type="button"
        onClick={() => setVantage({ kind: 'body', id: sceneConfig.vantage.earthVantageTargetId, elevationDeg: sceneConfig.vantage.earthriseElevationDeg })}
        className="hud-button mt-2 block text-xs"
        title="Stand near the Moon's limb with Earth low over the horizon, lit by earthshine"
      >
        {vp.earthriseCta}
      </button>
      <p className="mt-1 font-mono text-[10px] text-ink-faint">{vp.walkHint}</p>
      <button type="button" aria-pressed={showLabels} onClick={toggleLabels} className="hud-button mt-2 text-xs aria-pressed:bg-hairline">
        {vp.skyLabelsLabel}: {showLabels ? 'on' : 'off'}
      </button>

      <h3 className="mt-3 mb-1 font-mono text-micro uppercase text-ink-faint">{vp.goToHeading}</h3>
      <Segmented
        label="Vantage type"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'body', label: 'Worlds' },
          { value: 'star', label: 'Stars' },
          { value: 'craft', label: 'Craft' },
          { value: 'exoplanet', label: 'Exoplanets' },
        ]}
      />
      <div className="mt-1.5 flex flex-wrap gap-1">
        {tab === 'body' &&
          registry.bodies
            .filter((b) => hasSurfacePov(b.id))
            .map((b) => (
              <Pill key={b.id} pressed={vantage.kind === 'body' && vantage.id === b.id} onClick={() => setVantage({ kind: 'body', id: b.id })}>
                {b.name}
              </Pill>
            ))}
        {tab === 'star' &&
          starVantages.stars.map((s) => (
            <Pill key={s.id} pressed={vantage.kind === 'star' && vantage.id === s.id} onClick={() => setVantage({ kind: 'star', id: s.id })}>
              {s.name}
            </Pill>
          ))}
        {tab === 'exoplanet' &&
          exoplanetsConfig.planets.map((p) => (
            <Pill key={p.id} pressed={vantage.kind === 'exoplanet' && vantage.id === p.id} onClick={() => setVantage({ kind: 'exoplanet', id: p.id })}>
              {p.name}
            </Pill>
          ))}
        {tab === 'craft' &&
          spacecraftConfig.craft.map((c) => (
            <Pill key={c.id} disabled={!live.available.has(c.id)} pressed={vantage.kind === 'craft' && vantage.id === c.id} onClick={() => setVantage({ kind: 'craft', id: c.id })}>
              {c.name}
            </Pill>
          ))}
      </div>

      <h3 className="mt-3 mb-1 font-mono text-micro uppercase text-ink-faint">{vp.opticsHeading}</h3>
      <div role="group" aria-label="Optics presets" className="flex flex-wrap gap-1">
        {optics.presets.map((p) => (
          <Pill key={p.id} pressed={preset.id === p.id} onClick={() => setFov(p.fovDeg)}>
            {vp.opticsLabels[p.id as keyof typeof vp.opticsLabels] ?? p.label}
          </Pill>
        ))}
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="font-mono text-[10px] text-ink-faint">1×</span>
        <input
          type="range"
          aria-label="Optical zoom magnification"
          min={0}
          max={1000}
          value={Math.round(((LOG_MAX_FOV - Math.log10(fovDeg)) / (LOG_MAX_FOV - LOG_MIN_FOV)) * 1000)}
          onChange={(e) => {
            const t = Number(e.target.value) / 1000
            setFov(Math.pow(10, LOG_MAX_FOV - t * (LOG_MAX_FOV - LOG_MIN_FOV)))
          }}
          className="h-1 flex-1 cursor-pointer accent-signal"
        />
        <span className="font-mono text-[10px] text-signal">1.2M×</span>
      </div>
      <p className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
        {vp.showMagnitudeLimit ? `${formatMag(mag)}× · field ${formatFovField(fovDeg)} · stars to mag ${fmt1(limit)}` : `${formatMag(mag)}× zoom`}
      </p>

      <h3 className="mt-3 mb-1 font-mono text-micro uppercase text-ink-faint">{vp.pointAtHeading}</h3>
      <div className="flex flex-wrap gap-1">
        {findTargets.map((f) => (
          <Pill key={f.id} pressed={lookTargetId === f.id} onClick={() => setLookTarget(f.id)}>
            {f.name}
          </Pill>
        ))}
      </div>

      {t && lookTargetId && (
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-hairline pt-2 text-xs" aria-live="off">
          <dt className="text-ink-muted">{vp.distanceLabel}</dt>
          <dd className="text-right font-mono text-ink tabular-nums">{formatAudienceDistance(t.distanceKm, profile.units.distanceMode)}</dd>
          <dt className="text-ink-muted">{vp.sizeLabel}</dt>
          <dd className="text-right font-mono text-ink tabular-nums">{formatAudienceAngle(t.angularDiameterArcsec, profile.units.angleMode)}</dd>
          <dt className="text-ink-muted">{vp.brightnessLabel}</dt>
          <dd className="text-right font-mono text-ink tabular-nums">{formatAudienceBrightness(t.magnitude, profile.units.brightnessMode)}</dd>
          {vp.showIllumination && (
            <>
              <dt className="text-ink-muted">{vp.litLabel}</dt>
              <dd className="text-right font-mono text-ink tabular-nums">{Math.round(t.illuminated * 100)}%</dd>
            </>
          )}
          {vp.showSunSeparation && (
            <>
              <dt className="text-ink-muted">{vp.fromSunLabel}</dt>
              <dd className="text-right font-mono text-ink tabular-nums">{lookTargetId === rootBody.id ? '—' : `${fmt1(t.sunSeparationDeg)}°`}</dd>
            </>
          )}
        </dl>
      )}
      {t && (
        <p className="mt-2 text-[11px] leading-4 text-ink-muted">
          {t.magnitude !== null && t.magnitude > limit
            ? 'Too faint for these optics. Zoom in for more light.'
            : t.discAtMagnification <= mag
              ? vp.showMagnitudeLimit
                ? 'Resolved: you are seeing its disc.'
                : 'Zoomed in enough to see it as a round world.'
              : `A point of light. Zoom above ${Math.ceil(t.discAtMagnification)}× to see its shape.`}
        </p>
      )}
      {live.earth && (
        <p className="mt-2 border-t border-hairline pt-2 text-[11px] leading-4 text-ink-muted">
          {vp.showMagnitudeLimit
            ? `Earth from here: ${formatAudienceBrightness(live.earth.magnitude ?? 0, profile.units.brightnessMode)}, ${formatAudienceAngle(live.earth.sunSeparationDeg * 3600, profile.units.angleMode)} from the Sun. No telescope could separate it from the Sun's glare.`
            : 'From here, Earth is hidden right next to the glare of the Sun.'}
        </p>
      )}
      {vantage.kind === 'exoplanet' && <ExoplanetFacts id={vantage.id} />}
      {starLike && liveStarVantage.sunDistancePc > 0 && (
        <LightEchoLine lightYears={liveStarVantage.sunDistancePc * LY_PER_PC} subject="Light reaching you from Earth" />
      )}
      <p className="mt-3 font-mono text-[10px] text-ink-faint">{vp.controlsHint}</p>
    </SpotlightCard>
  )
}
