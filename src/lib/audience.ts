import { KM_PER_AU } from 'astronomy-engine'
import { formatDistance, fmt1, fmtSci } from './format'
import { LY_PER_PC } from './lightEcho'
import type { AudienceProfile } from '../schemas/audienceUi'

const n0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const n1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const n2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 1 })
const n3 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

const KELVIN_OFFSET = 273.15

/** Formats km / AU distances according to the selected audience tier. */
export function formatAudienceDistance(km: number, mode: AudienceProfile['units']['distanceMode']): string {
  if (mode === 'km_au') return formatDistance(km)
  if (km < 1_000_000) return `${n0.format(km)} km`
  const millions = km / 1_000_000
  if (mode === 'km_only') {
    if (millions >= 1000) return `${n2.format(millions / 1000)} billion km`
    return `${n1.format(millions)} million km`
  }
  // Cadet: relatable million-km inside ~0.5 AU, AU beyond if helpful or million km up to billions
  const au = km / KM_PER_AU
  if (au >= 5) return `${n2.format(au)} AU (${n1.format(millions / 1000)}B km)`
  if (au >= 0.05) return `${n1.format(millions)} million km (${n2.format(au)} AU)`
  return `${n0.format(km)} km`
}

/** Formats AU distances (e.g. IdentifyCard) according to audience tier. */
export function formatAudienceAu(au: number, mode: AudienceProfile['units']['distanceMode']): string {
  if (mode === 'km_au') return `${n3.format(au)} AU`
  return formatAudienceDistance(au * KM_PER_AU, mode)
}

/** Formats star/exoplanet distances in light-years or parsecs. */
export function formatAudienceStarDistance(pc: number, unit: AudienceProfile['units']['starDistanceUnit']): string {
  if (unit === 'pc') return `${fmt1(pc)} pc`
  const ly = pc * LY_PER_PC
  return `${ly >= 100 ? n0.format(ly) : n1.format(ly)} light-years`
}

/** Plain-English brightness label for apparent magnitude. */
export function describeBrightness(mag: number): string {
  if (mag <= -3) return 'Dazzlingly bright'
  if (mag <= 0) return 'Very bright'
  if (mag <= 2.5) return 'Bright to naked eye'
  if (mag <= 6.0) return 'Faint to naked eye'
  return 'Needs binoculars or telescope'
}

export function formatAudienceBrightness(mag: number | null, mode: AudienceProfile['units']['brightnessMode']): string {
  if (mag === null) return '—'
  if (mode === 'words') return describeBrightness(mag)
  if (mode === 'words_and_mag') return `${describeBrightness(mag)} (mag ${n2.format(mag)})`
  return `mag ${n2.format(mag)}`
}

export function formatAudienceAngle(arcsec: number, mode: AudienceProfile['units']['angleMode']): string {
  if (mode === 'words') {
    if (arcsec >= 1800) return `${n1.format(arcsec / 3600)}° wide (Moon-sized+)`
    if (arcsec >= 60) return 'Tiny disc'
    if (arcsec >= 5) return 'Pinpoint disc'
    return 'Tiny dot'
  }
  if (arcsec >= 3600) return `${n2.format(arcsec / 3600)}°`
  if (arcsec >= 60) return `${n2.format(arcsec / 60)}′`
  return `${n2.format(arcsec)}″`
}

export function formatAudienceKelvin(k: number, mode: AudienceProfile['units']['temperatureMode']): string {
  if (mode === 'raw') return `${n0.format(k)} K`
  const c = Math.round(k - KELVIN_OFFSET)
  return `${n0.format(c)} °C`
}

export function formatAudienceMass(massKg: number, earthMassKg: number, mode: AudienceProfile['units']['massMode']): string | null {
  if (mode === 'hidden') return null
  if (mode === 'earth_multiple') {
    const ratio = massKg / earthMassKg
    if (ratio >= 10) return `${n1.format(ratio)}× Earth`
    if (ratio >= 0.95 && ratio <= 1.05) return '1× Earth'
    return `${n2.format(ratio)}× Earth`
  }
  return `${fmtSci(massKg)} kg`
}

export function formatAudienceOrbitalPeriod(days: number | null, mode: AudienceProfile['units']['distanceMode']): string {
  if (days === null) return '—'
  if (mode === 'km_only') {
    if (days >= 700) return `${n1.format(days / 365.25)} Earth years`
    return `${n0.format(days)} Earth days`
  }
  if (mode === 'km_or_million') {
    if (days >= 700) return `${n1.format(days / 365.25)} yr (${n0.format(days)} d)`
    return `${fmt1(days)} days`
  }
  return `${fmt1(days)} d`
}
