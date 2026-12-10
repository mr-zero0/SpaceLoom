import { getAudienceProfile, getBody, sceneConfig } from '../../config'
import { usePolled } from '../../hooks/usePolled'
import { formatAudienceDistance, formatAudienceMass, formatAudienceOrbitalPeriod } from '../../lib/audience'
import { fmt1, formatDuration, formatSimDate } from '../../lib/format'
import { computeLiveTelemetry } from '../../lib/liveTelemetry'
import { einsteinDeflectionArcsec, formatDeflectionAngle, formatTimeDilation, timeLossPerYearMs } from '../../lib/relativity'
import type { PhysicalFieldKey } from '../../schemas/audienceUi'
import { simDateNow, useSpaceStore } from '../../store/useSpaceStore'
import { SpotlightCard } from './primitives/SpotlightCard'

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs">
      {rows.map(([k, val]) => (
        <div key={k} className="contents">
          <dt className="text-ink-muted">{k}</dt>
          <dd className="text-right font-mono text-ink tabular-nums">{val}</dd>
        </div>
      ))}
    </dl>
  )
}

export function TelemetryPanel() {
  const id = useSpaceStore((s) => s.selectedBodyId)
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const profile = getAudienceProfile(ageTierId)
  const tl = profile.telemetry
  const body = getBody(id)
  const earthMassKg = getBody(sceneConfig.vantage.earthId).telemetry.massKg
  const t = body.telemetry
  const live = usePolled(() => {
    const date = simDateNow()
    return { date, ...computeLiveTelemetry(body, date) }
  }, [body])

  const massValue = formatAudienceMass(t.massKg, earthMassKg, profile.units.massMode)
  const fieldValues: Record<PhysicalFieldKey, [string, string] | null> = {
    radius: [tl.radius, `${fmt1(t.radiusKm)} km`],
    mass: massValue ? [tl.mass, massValue] : null,
    gravity: [tl.gravity, `${fmt1(t.surfaceGravityMs2)} m/s²`],
    escapeVelocity: [tl.escapeVelocity, `${fmt1(t.escapeVelocityKms)} km/s`],
    rotation: [tl.rotation, `${fmt1(Math.abs(t.siderealRotationHours))} h${t.siderealRotationHours < 0 ? tl.retrogradeTag : ''}`],
    orbit: [tl.orbit, formatAudienceOrbitalPeriod(t.orbitalPeriodDays, profile.units.distanceMode)],
    temperature: [tl.temperature, `${fmt1(t.meanTemperatureC)} °C`],
    tilt: [tl.tilt, `${fmt1(t.axialTiltDeg)}°`],
  }
  const fixed = tl.showPhysicalFields
    .map((key) => fieldValues[key])
    .filter((row): row is [string, string] => row !== null)

  const relativityRows: [string, string][] =
    ageTierId === 'explorer'
      ? []
      : [
          ['Clock lag', formatTimeDilation(timeLossPerYearMs(t.massKg, t.radiusKm, sceneConfig.physics))],
          [
            'Light bend',
            formatDeflectionAngle(
              einsteinDeflectionArcsec(
                t.massKg,
                t.radiusKm,
                sceneConfig.physics.gravitationalConstant,
                sceneConfig.physics.speedOfLightKms,
              ),
            ),
          ],
        ]

  const liveRows: [string, string][] = [
    [tl.fromSun, body.kind === 'star' ? '—' : formatAudienceDistance(live.distanceFromSunKm, profile.units.distanceMode)],
    [tl.fromEarth, live.distanceFromEarthKm === null ? '—' : formatAudienceDistance(live.distanceFromEarthKm, profile.units.distanceMode)],
    [tl.lightTime, live.lightTimeFromEarthS === null ? '—' : formatDuration(live.lightTimeFromEarthS)],
    [tl.speed, body.kind === 'star' ? '—' : `${fmt1(live.heliocentricSpeedKms)} km/s`],
  ]

  return (
    <SpotlightCard aria-labelledby="telemetry-title" className="pointer-events-auto w-full max-w-76 p-4">
      <p className="font-mono text-micro uppercase text-ink-faint">{body.kind}</p>
      <h2 id="telemetry-title" className="mt-0.5 text-xl font-semibold text-ink">
        {body.name}
      </h2>

      <h3 className="mt-3 mb-1.5 font-mono text-micro uppercase text-ink-faint">
        {tl.liveHeading} · <time dateTime={live.date.toISOString()}>{formatSimDate(live.date)}</time>
      </h3>
      <Rows rows={liveRows} />

      <h3 className="mt-3 mb-1.5 font-mono text-micro uppercase text-ink-faint">{tl.physicalHeading}</h3>
      <Rows rows={fixed} />

      {relativityRows.length > 0 && (
        <>
          <h3 className="mt-3 mb-1.5 font-mono text-micro uppercase text-ink-faint">Gravity &amp; Spacetime</h3>
          <Rows rows={relativityRows} />
        </>
      )}

      {tl.showMissions && body.missions.length > 0 && (
        <p className="mt-3 text-[11px] leading-4 text-ink-muted">
          <span className="text-ink-faint">{tl.missionsLabel} </span>
          {body.missions.join(' · ')}
        </p>
      )}
      {body.render.tileSource && (
        <p className="mt-2 text-[10px] leading-4 text-ink-muted">
          <span className="text-ink-faint">Deep-zoom tiles: </span>
          {body.render.tileSource.attribution}
        </p>
      )}
      <p className="mt-3 border-t border-hairline pt-2 text-[10px] leading-4 text-ink-faint">{tl.sourceNote}</p>
    </SpotlightCard>
  )
}
